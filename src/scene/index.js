import * as THREE from 'three';
import { N8AOPostPass } from 'n8ao';
import {
	BloomEffect, DepthOfFieldEffect, EffectComposer, EffectPass, RenderPass, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing';
import { CHIP, createBoard } from './board.js';
import { Rig } from './camera.js';
import { COLOR, TOUCH, clamp, ease, mix, rest, setFine, smooth } from './kit.js';
import { createStations } from './stations.js';
import { LENS, SHAPES, crop, fit } from '../views.js';

/** The printed frame of every project: x from, x to, z from, z to. In the overview all of it can be clicked. */
const AREAS = {
	watchtime: [18, 62, -60, -20],
	jobs: [0, 76, -18, 7],
	homelab: [26, 81, 18, 64],
	imax: [-24, 22, 23, 64],
	smarthome: [-76, -29, 25, 62],
	finance: [-105, -61, -20, 20],
};

/** Zooming out of a section past this share of the overview distance leaves it. */
const LEAVE = 0.6;

/**
 * From best to fastest. The first step draws more pixels than the screen has. Only devices that prove fast enough get it.
 * A slow device steps down until the picture runs smoothly.
 */
const QUALITY = [
	{ ratio: 2, over: 1.5, pixels: 5.6e6, shadow: 4096, samples: 4, occlusion: 'High', blur: true },
	{ ratio: 2, shadow: 4096, samples: 4, occlusion: 'Medium', blur: true },
	{ ratio: 1.5, shadow: 4096, samples: 4, occlusion: 'Low', blur: true },
	{ ratio: 1.25, shadow: 2048, samples: 0, occlusion: 'Low', blur: false },
	{ ratio: 1, shadow: 2048, samples: 0, occlusion: null, blur: false },
	{ ratio: 0.8, shadow: 1024, samples: 0, occlusion: null, blur: false },
];

/**
 * The same for phones. Their graphics chips smooth edges almost for free, but every shape costs them, and shadows draw
 * all shapes again. So the picture stays smooth on every step, and the shadows are renewed less often (`every` frames).
 */
const PHONE = [
	{ ratio: 2.25, shadow: 2048, samples: 4, occlusion: 'Low', blur: false, every: 3 },
	{ ratio: 2.25, shadow: 2048, samples: 4, occlusion: null, blur: false, every: 4 },
	{ ratio: 1.75, shadow: 2048, samples: 4, occlusion: null, blur: false, every: 4 },
	{ ratio: 1.4, shadow: 1024, samples: 4, occlusion: null, blur: false, every: 6 },
	{ ratio: 1.1, shadow: 1024, samples: 4, occlusion: null, blur: false, every: 6 },
];

/** The sharpest picture for phones, in pixels per CSS pixel. It is tried while the camera rests, and kept if the phone is fast enough. */
const FULL = 3;

// Three takes 5 samples per shadow. 16 over a wider disk give the soft edge of a large lamp.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
	/shadow = \(\s*texture\( shadowMap[\s\S]*?\) \* 0\.2;/,
	`shadow = 0.;
	for (int i = 0; i < 16; i++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 16, phi) * radius, shadowCoord.z));
	shadow /= 16.;`,
);

/** A dark photo studio with soft boxes. They draw the long, graded highlights on metal and glass. */
function studio(renderer) {
	const scene = new THREE.Scene();
	scene.add(
		new THREE.Mesh(
			new THREE.SphereGeometry(40, 32, 16),
			new THREE.ShaderMaterial({
				side: THREE.BackSide,
				vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
				fragmentShader: 'varying vec3 v; void main(){ gl_FragColor = vec4(mix(vec3(.05, .085, .08), vec3(.34, .42, .40), smoothstep(-.2, 1., normalize(v).y)), 1.); }',
			}),
		),
	);
	const lamp = (color, power, w, h, x, y, z) => {
		const m = new THREE.Mesh(
			new THREE.PlaneGeometry(w, h),
			new THREE.ShaderMaterial({
				side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
				uniforms: { uColor: { value: new THREE.Color(color).multiplyScalar(power) } },
				vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
				fragmentShader: `varying vec2 v; uniform vec3 uColor;
					void main(){ vec2 e = smoothstep(1., .72, abs(v)); gl_FragColor = vec4(uColor * e.x * e.y * (.55 + .45 * smoothstep(1.2, 0., length(v))), 1.); }`,
			}),
		);
		m.position.set(x, y, z);
		m.lookAt(0, 0, 0);
		scene.add(m);
	};
	lamp('#ffffff', 9, 7, 4, -5, 9, -7);
	lamp('#fff0d6', 6, 3, 9, -11, 4, 3);
	lamp('#fff4e2', 3.6, 11, 3, 3, 4, 11);
	lamp('#e8fbff', 5, 2.4, 9, 12, 4, -1);
	lamp('#dff5ee', 1.1, 13, 13, 0, 14, 0);
	const generator = new THREE.PMREMGenerator(renderer);
	const map = generator.fromScene(scene, 0.02).texture;
	generator.dispose();
	return map;
}

/**
 * One stand-in for every kind of mesh that throws a shadow, to compile the shaders of the shadow map ahead of time.
 * Three only does that when the first shadow is drawn, and the page stands still for up to half a second.
 */
function shadowCasters(scene) {
	const sides = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
	const kinds = new Map();
	scene.traverse((o) => {
		if (!o.isMesh || !o.castShadow) return;
		for (const { side, map } of [o.material].flat()) {
			const kind = `${side} ${Boolean(map)} ${Boolean(o.isInstancedMesh)} ${Boolean(o.instanceColor)}`;
			if (kinds.has(kind)) continue;
			const material = new THREE.MeshDepthMaterial({ side: sides[side], map });
			const twin = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, material, 1) : new THREE.Mesh(o.geometry, material);
			if (o.instanceColor) twin.setColorAt(0, new THREE.Color());
			kinds.set(kind, twin);
		}
	});
	return new THREE.Group().add(...kinds.values());
}

/** The moment, in seconds, at which the models start. */
export const START = 4;

/** More pixels than this look no better, but cost time on large screens. */
const MAX_PIXELS = 5e6;

export async function createScene({ host, tools, stacks, still, progress = () => {} }) {
	await Promise.all(['900 expanded 100px', '700 expanded 100px', '500 expanded 100px', '800 100px'].map((f) => document.fonts.load(`${f} "Mona Sans Variable"`)));

	const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' });
	renderer.toneMapping = THREE.NoToneMapping; // the last effect does it
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	renderer.shadowMap.autoUpdate = false; // see frame()
	host.append(renderer.domElement);

	const scene = new THREE.Scene();
	const haze = new THREE.Color(COLOR.haze);
	const mint = new THREE.Color(COLOR.mint);
	scene.background = haze.clone();
	scene.fog = new THREE.Fog(haze.clone(), 90, 260);
	scene.environment = studio(renderer);
	scene.environmentIntensity = 0.85;

	const key = new THREE.DirectionalLight('#fff3e0', 3.6);
	key.castShadow = true;
	key.shadow.bias = -0.0006;
	key.shadow.normalBias = 0.12;
	key.shadow.radius = 9;
	scene.add(key, key.target);

	const rim = new THREE.DirectionalLight('#bfeee6', 0.7);
	rim.position.set(70, 60, -90);
	const floor = new THREE.Mesh(new THREE.CircleGeometry(1400, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.6 }));
	floor.position.y = -13;
	floor.receiveShadow = true;
	scene.add(rim, floor);

	const phone = Math.min(innerWidth, innerHeight) <= 640 && matchMedia('(pointer: coarse)').matches;
	const steps = phone ? PHONE : QUALITY;
	setFine(!phone);
	const small = matchMedia('(max-width: 800px)').matches || renderer.capabilities.maxTextureSize < 8192;
	await rest();
	progress(0.05);
	const board = await createBoard(tools, small ? 14 : renderer.capabilities.maxTextureSize < 16384 ? 24 : 32);
	await rest();
	progress(0.2);
	const stations = await createStations(stacks);
	progress(0.3);
	scene.add(board.group, ...Object.values(stations).map((s) => s.group));

	const camera = new THREE.PerspectiveCamera(LENS, 1, 4, 1800);
	const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
	const occlusion = new N8AOPostPass(scene, camera, 1, 1);
	Object.assign(occlusion.configuration, { aoRadius: 5, distanceFalloff: 1, intensity: 2.6, gammaCorrection: false, color: new THREE.Color('#021513') });
	const depth = new DepthOfFieldEffect(camera, { worldFocusRange: 40, bokehScale: 1.8, resolutionScale: 0.5 });
	const blurPass = new EffectPass(camera, depth);
	const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.05, luminanceSmoothing: 0.25, intensity: 0.55, radius: 0.72 });
	const vignette = new VignetteEffect({ offset: 0.28, darkness: 0.55 });
	composer.addPass(new RenderPass(scene, camera));
	composer.addPass(occlusion);
	composer.addPass(blurPass);
	composer.addPass(new EffectPass(camera, bloom, vignette, new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })));
	composer.addPass(new EffectPass(camera, new SMAAEffect()));

	const [target, a] = [new THREE.Vector3(), new THREE.Vector3()];
	const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
	const rig = new Rig();
	let view = 'home';
	let held = false; // the visitor is dragging
	let arrived = false; // the camera has just cut to a section, whose lights are already on
	let cutout = null; // the part of the picture to draw, for the still pictures
	let canSharpen = true;
	let times = [];
	let sum = 0;
	let latest = 0;
	const forget = () => {
		times = [];
		sum = 0;
	};
	const frustum = new THREE.Frustum();
	const sphere = new THREE.Sphere();
	const matrix = new THREE.Matrix4();
	let count = 0;
	let [width, height] = [1, 1];
	let level = phone ? 0 : matchMedia('(max-width: 800px)').matches ? 2 : 1;
	let sharp = false; // a phone on a lower step shows full sharpness while the camera rests
	let full = false; // the phone has shown that it can draw the sharpest picture all the time
	let refused = false; // it could not, once things moved
	let restRatio = FULL;
	let resting = 0; // seconds since the camera last moved

	function applyQuality() {
		const { ratio, over = 1, pixels = MAX_PIXELS, shadow, samples, occlusion: ao, blur } = steps[level];
		renderer.setPixelRatio(Math.min(devicePixelRatio * over, sharp ? restRatio : full ? FULL : ratio, Math.sqrt(pixels / (width * height))));
		composer.setSize(width, height, false);
		if (composer.multisampling !== samples) composer.multisampling = samples;
		occlusion.enabled = Boolean(ao);
		if (ao) occlusion.setQualityMode(ao);
		blurPass.enabled = blur;
		if (key.shadow.mapSize.x !== shadow) {
			key.shadow.mapSize.set(shadow, shadow);
			key.shadow.map?.dispose();
			key.shadow.map = null;
		}
	}

	function resize() {
		// Phones report a new window whenever the address bar slides away. The scene is as large as before.
		if (width === host.clientWidth && height === host.clientHeight) return;
		width = host.clientWidth;
		height = host.clientHeight;
		camera.aspect = width / height;
		applyQuality();
		rig.home = pose('home');
		if (!rig.moved) rig.fly(pose(view), true);
	}

	/** The place of a section's camera, for the present shape of the window. */
	function pose(name, centered) {
		const { from, to, distance, right, lift } = fit(name, camera.aspect);
		const arm = new THREE.Vector3().fromArray(from).sub(a.fromArray(to));
		const { phi, theta } = new THREE.Spherical().setFromVector3(arm);
		return {
			x: a.x, y: a.y, z: a.z,
			yaw: theta, pitch: phi, zoom: Math.log(distance),
			right: centered ? 0 : right,
			lift,
		};
	}

	/**
	 * `motion` is the time step of the models. It is 0 while they stand still for visitors who prefer less motion.
	 * `fresh` draws a single frame that does not build on the one before. `warm` names the only part to draw, wherever it is.
	 */
	function frame(time, dt, motion = dt, { fresh, warm } = {}) {
		rig.update(dt);
		resting = rig.moving || held ? 0 : resting + dt;
		const clear = phone && canSharpen && resting > 0.3 && !full && steps[level].ratio < Math.min(restRatio, devicePixelRatio);
		if (clear !== sharp) {
			sharp = clear;
			applyQuality();
			forget();
		}
		pointer.sx = ease(pointer.sx, pointer.x, 5, dt);
		pointer.sy = ease(pointer.sy, pointer.y, 5, dt);
		const reach = rig.distance;
		const open = smooth(0.55, 0.85, rig.share);
		target.set(rig.now.x, rig.now.y, rig.now.z);
		const pitch = clamp(rig.now.pitch - pointer.sy * 0.03, 0.08, 1.42);
		camera.position.setFromSphericalCoords(reach, pitch, rig.now.yaw + pointer.sx * 0.045).add(target);
		camera.lookAt(target);
		if (cutout) camera.setViewOffset(...cutout);
		else camera.setViewOffset(width, height, -rig.now.right * width, rig.now.lift * height, width, height);
		camera.updateMatrixWorld();
		frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

		scene.background.lerpColors(haze, mint, open);
		scene.fog.color.copy(scene.background);
		scene.fog.near = reach * 1.05 + open * 400;
		scene.fog.far = reach * 3.1 + open * 700;

		const spread = clamp(reach * 0.62, 48, 150);
		key.target.position.copy(target);
		key.position.set(target.x - 66, 104, target.z + 40);
		const s = key.shadow.camera;
		if (Math.abs(s.right - spread) > 1) {
			Object.assign(s, { left: -spread, right: spread, top: spread, bottom: -spread, near: 10, far: 330 });
			s.updateProjectionMatrix();
		}

		board.update(time, arrived ? 1 : dt, marked ?? over ?? view, view === 'contact' ? 0.8 : open * 0.7);
		arrived = false;
		board.group.visible = !warm || warm === 'board';
		for (const [name, station] of Object.entries(stations)) {
			// a little larger than the station, so that shadows from outside the picture stay
			sphere.center.copy(station.group.position).setY(8);
			sphere.radius = 42;
			station.group.visible = warm ? warm === name : frustum.intersectsSphere(sphere);
			if (station.group.visible) station.update(time, name === 'watchtime' ? dt : motion);
		}
		feel(dt);
		// The lamp stands still, so shadows that are one frame old look the same and save a third of the work.
		renderer.shadowMap.needsUpdate = fresh || count++ % (steps[level].every ?? 2) === 0;
		floor.material.color.copy(scene.background).multiplyScalar(mix(0.75, 0.95, open));
		scene.environmentIntensity = mix(0.85, 0.6, open);
		vignette.darkness = cutout ? 0 : mix(0.55, 0.15, open);
		depth.cocMaterial.focusDistance = reach;
		depth.cocMaterial.focusRange = reach * mix(0.7, 3, open);
		depth.bokehScale = mix(1.8, 0.4, open);
		composer.render(dt);
	}

	const ray = new THREE.Raycaster();
	const mouse = new THREE.Vector2();
	const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
	const spot = new THREE.Vector3();
	const zones = [
		...board.zones.map((m, i) => ({ m, name: ['contact', 'stack'][i], group: board.group })),
		...Object.entries(stations).flatMap(([name, s]) => s.zones.map((m) => ({ m, name, group: s.group }))),
	];
	const boxes = zones.map((z) => z.m);
	const finger = { x: 0, y: 0, on: false };
	let hovered = null;
	let over = null; // the section that a click would open
	let marked = null; // the same, from a label
	let ripple = 9;

	/** Finds what is under the pointer. Only invisible boxes are tested, so this costs next to nothing. */
	function aim() {
		mouse.set((finger.x / width) * 2 - 1, 1 - (finger.y / height) * 2);
		ray.setFromCamera(mouse, camera);
		const hit = ray.intersectObjects(boxes, false)[0];
		if (!hit) return null;
		const zone = zones[boxes.indexOf(hit.object)];
		return { ...zone, point: zone.group.worldToLocal(hit.point.clone()) };
	}

	/** The section that lies under the pointer, if it is not the open one. */
	function section(hit) {
		let name = hit?.name;
		if (!hit && view === 'home' && ray.ray.intersectPlane(ground, spot)) {
			const { x, z } = spot;
			name = Object.keys(AREAS).find((key) => {
				const [x1, x2, z1, z2] = AREAS[key];
				return x > x1 && x < x2 && z > z1 && z < z2;
			});
		}
		return name && name !== view ? name : null;
	}

	/** The point under a place on the screen, on a model or on the board. */
	function under(x, y) {
		Object.assign(finger, { x, y });
		const hit = aim();
		if (hit) return spot.copy(hit.point).add(hit.group.position);
		return ray.ray.intersectPlane(ground, spot);
	}

	/** Passes the pointer on to the models and to the loose parts on the board. */
	function feel(dt) {
		const hit = finger.on && !held ? aim() : null;
		if (hovered && hovered.m !== hit?.m) hovered.m.userData.hover(null);
		hit?.m.userData.hover(hit.point);
		hovered = hit;
		over = finger.on && !held ? section(hit) : null;
		const { uTouch, uWave } = TOUCH;
		const onBoard = finger.on && !hit && ray.ray.intersectPlane(ground, spot);
		if (onBoard) uTouch.value.set(ease(uTouch.value.x, spot.x, 18, dt), ease(uTouch.value.y, spot.z, 18, dt), uTouch.value.z);
		uTouch.value.z = ease(uTouch.value.z, onBoard && !still ? 1 : 0, 10, dt);
		ripple += dt;
		uWave.value.z = ripple * 75;
		uWave.value.w = still ? 0 : Math.exp(-ripple * 1.7) * smooth(3, 2, ripple);
	}

	resize();
	// All models start in the middle of their work, in the same moment as on the still pictures.
	for (const s of Object.values(stations)) {
		for (let i = 0; i < START * 20; i++) s.update(i / 20, 0.05);
		await rest();
	}
	progress(0.35);

	/**
	 * Hands every shader, texture and shape to the graphics card while the still picture is showing.
	 * Otherwise that happens when a model first comes into view, and the camera stops for it.
	 */
	let done = 0;
	const culled = [];
	const textures = new Set();
	scene.traverse((o) => {
		if (o.isMesh && o.frustumCulled) culled.push(o);
		for (const value of Object.values(o.material ?? {})) if (value?.isTexture) textures.add(value);
	});
	for (const map of textures) {
		renderer.initTexture(map);
		progress(0.35 + (0.2 * ++done) / textures.size);
		await rest();
	}
	for (const o of culled) o.frustumCulled = false;
	renderer.setRenderTarget(composer.inputBuffer);
	const { fog } = scene;
	scene.fog = null; // shadows are drawn without it
	const shadows = renderer.compileAsync(shadowCasters(scene), camera, scene);
	scene.fog = fog;
	for (const part of [board.group, ...Object.values(stations).map((s) => s.group)]) {
		renderer.setRenderTarget(composer.inputBuffer);
		await renderer.compileAsync(part, camera, scene);
		await rest();
	}
	await shadows;
	progress(0.75);
	renderer.setRenderTarget(null);
	// one part after the other, then one effect after the other
	const effects = composer.passes.slice(1).filter((pass) => pass.enabled);
	for (const pass of effects) pass.enabled = false;
	for (const warm of ['board', ...Object.keys(stations)]) {
		frame(0, 0, 0, { fresh: true, warm });
		await rest();
	}
	for (const pass of effects) {
		pass.enabled = true;
		frame(0, 0, 0, { fresh: true });
		await rest();
	}
	for (const o of culled) o.frustumCulled = true;
	progress(0.85);

	/**
	 * True if a demanding view takes less than `limit` milliseconds. Reading a pixel waits for the graphics card.
	 * Cards rest at a low speed and need up to half a second to wake up, so a slow one gets some time.
	 */
	const measured = [];
	async function keepsUp(limit) {
		const gl = renderer.getContext();
		const pixel = new Uint8Array(4);
		const times = [];
		const first = performance.now();
		let task = first;
		let typical = Infinity;
		rig.fly(pose('contact'), true);
		while (typical > limit && performance.now() - first < 900) {
			const start = performance.now();
			frame(0, 0, 0, { fresh: true });
			gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
			times.push(performance.now() - start);
			// Several frames without a break keep the card busy, which it needs to show its real speed.
			if (performance.now() - task > 35) {
				await rest();
				task = performance.now();
			}
			if (times.length >= 7) typical = times.slice(-7).sort((x, y) => x - y)[3];
			// one very slow frame is the card preparing itself, two in a row are a slow card
			if (Math.min(times.at(-1), times.at(-2) ?? 0) > 100) break;
		}
		measured.push(typical);
		rig.fly(pose(view), true);
		return typical <= limit;
	}
	// The best step costs about twice as much. Only try it where that leaves time to spare.
	if (!phone && level === 1 && (await keepsUp(7))) {
		await rest();
		level = 0;
		applyQuality();
		if (!(await keepsUp(11))) {
			level = 1;
			applyQuality();
		}
		frame(0, 0, 0, { fresh: true });
	}

	/** `times` has the latest frame times. The quality only drops when most of them are slow, not after a single hiccup. */
	let slow = null; // the step on which the picture first ran slowly, and its frame time
	let patience = 0;
	return {
		canvas: renderer.domElement,
		stations,
		frame,
		resize,
		/** Opens a section. `stay` leaves the camera where the visitor has put it, `cut` skips the flight. */
		go(name, { stay, cut, centered } = {}) {
			view = name;
			over = marked = null;
			if (stay) rig.reframe(pose(name));
			else {
				rig.fly(pose(name, centered), cut || still);
				arrived = Boolean(cut);
			}
		},
		/** Puts the camera on the way from one section to another, `t` from 0 to 1. The visitor's finger moves it there. */
		track(from, to, t) {
			const near = t < 0.5 ? from : to;
			if (near !== view) over = marked = null;
			if (!still) rig.track(pose(from), pose(to), t);
			else if (near !== view || rig.moved) rig.fly(pose(near), true);
			view = near;
		},
		/** Draws the still picture of a section for a kind of window, see SHAPES. */
		picture(name, shape) {
			const { left, right, top, bottom, scale } = crop(name, shape);
			const { aspect, pixels } = SHAPES[shape];
			const [w, h] = [aspect * pixels, pixels];
			width = Math.round((left + right) * scale);
			height = Math.round((top + bottom) * scale);
			applyQuality();
			camera.aspect = aspect;
			rig.home = pose('home');
			this.go(name, { cut: true });
			cutout = [w, h, w / 2 - left * scale, h / 2 - top * scale, width, height];
			frame(START, 0, 0, { fresh: true });
			cutout = null;
			return renderer.domElement;
		},
		get moved() {
			return rig.moved;
		},
		/** True while the whole board is in view, in daylight. */
		get far() {
			return rig.share > 0.7;
		},
		setPointer(x, y) {
			if (still) return;
			pointer.x = x;
			pointer.y = y;
		},
		tool: board.tool,
		/** Set for visitors who prefer less motion: the camera cuts, and nothing follows the pointer. */
		set still(on) {
			still = on;
			if (on) pointer.x = pointer.y = 0;
		},
		/** The present step of QUALITY, 0 is the best, and the frame times that decided on it. */
		get quality() {
			return { level, measured, sharp, ms: latest, ratio: renderer.getPixelRatio() };
		},
		/** Follows the pointer. Without a position it lets go. */
		point(x, y) {
			finger.on = x !== undefined;
			if (finger.on) [finger.x, finger.y] = [x, y];
		},
		/** The section that a click would open. */
		get over() {
			return over;
		},
		/** Lights the traces of a section while its label is pointed at. */
		mark(name) {
			marked = name;
		},
		/** True if something that reacts to a click is under the pointer. */
		get hot() {
			return Boolean(over ?? hovered?.m.userData.press);
		},
		/** The visitor starts or ends a drag. */
		hold(on) {
			held = on;
		},
		/** Turns the board, for a movement in pixels. */
		turn(dx, dy) {
			rig.turn(-dx * 0.005, -dy * 0.004);
		},
		/** Moves the board along with the pointer, for a movement in pixels. */
		pan(dx, dy) {
			const unit = (2 * rig.distance * Math.tan(THREE.MathUtils.degToRad(LENS / 2))) / height;
			rig.pan(-dx * unit, (dy * unit) / Math.max(Math.cos(rig.now.pitch), 0.35));
		},
		/** Zooms at a place on the screen, or at the middle. Returns true when the visitor has left the section that way. */
		zoom(factor, x, y) {
			rig.zoom(factor, x === undefined ? null : under(x, y));
			return factor > 1 && view !== 'home' && Math.exp(rig.goal.zoom - rig.home.zoom) > LEAVE;
		},
		/**
		 * A click. Returns the section to open, or the station whose main action it asks for.
		 * In the overview every project opens. In a section its model answers.
		 */
		press(x, y) {
			this.point(x, y);
			const hit = aim();
			const open = section(hit);
			if (open) return { open };
			const point = under(x, y);
			const answer = hit?.m.userData.press?.(hit.point);
			if (point) {
				TOUCH.uWave.value.set(point.x, point.z, 0, 1);
				ripple = 0;
			}
			return { act: answer === 'trigger' ? hit.name : null, empty: !hit };
		},
		/** Where a point above a section's place lands on the screen, for the labels. */
		project(name) {
			const [x, z] = { contact: [CHIP.x, CHIP.z], stack: [-39, -61] }[name] ?? [stations[name].group.position.x, stations[name].group.position.z];
			const p = a.set(x, stations[name] ? 24 : 9, z);
			p.project(camera);
			return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
		},
		/** Steps the quality down when frames keep taking too long. Returns false if even the last step is too slow. */
		watchSpeed(ms) {
			// Browsers slow down windows in the background, which says nothing about the device.
			if (!document.hasFocus()) {
				forget();
				return true;
			}
			times.push(ms);
			sum += ms;
			if (times.length < 60 && (sum < 3000 || times.length < 4)) return true;
			const typical = times.sort((x, y) => x - y)[times.length >> 1];
			latest = typical;
			forget();
			if (sharp) {
				// only the models move now, so a slower picture will do, but not a slide show
				if (typical <= 19 && !refused) full = true;
				else if (typical > 36 && restRatio === FULL) {
					restRatio = steps[0].ratio;
					applyQuality();
				} else if (typical > 60) canSharpen = false;
				return true;
			}
			if (typical < 22) {
				slow = null;
				return true;
			}
			if (full) {
				full = false;
				refused = true;
				applyQuality();
				return true;
			}
			if (patience > 0) {
				patience--;
				return typical < 70 || level < steps.length - 1;
			}
			// Two steps down and no faster: something else is slow, so the visitor gets the better picture back.
			if (slow && level - slow.level >= 2 && typical > slow.ms * 0.88 && typical < 70) {
				level = slow.level;
				slow = null;
				patience = 12;
				applyQuality();
				return true;
			}
			if (level === steps.length - 1) return typical < 70;
			slow ??= { level, ms: typical };
			level = typical > 200 ? steps.length - 1 : Math.min(level + (typical > 60 ? 2 : 1), steps.length - 1);
			applyQuality();
			return true;
		},
	};
}
