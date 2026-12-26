import * as THREE from 'three';
import { N8AOPostPass } from 'n8ao';
import {
	BloomEffect, DepthOfFieldEffect, EffectComposer, EffectPass, RenderPass, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing';
import { createBoard } from './board.js';
import { COLOR, clamp, ease, mix, smooth } from './kit.js';
import { createStations } from './stations.js';

/**
 * Where the camera stands for every section: [camera, target], in board units.
 * `size` is the width and height that must stay visible around the target.
 * `side` moves the subject to the right on wide screens, `lift` moves it up on tall ones, to leave room for the text.
 * `tall` replaces the view on tall screens.
 */
const VIEWS = {
	intro: { from: [-19, 47, 38], to: [-28, 3, -4], size: [42, 40], side: 0.17 },
	watchtime: { from: [54, 62, -4], to: [40, 4, -40], size: [48, 34], side: 0.2 },
	jobs: { from: [26, 56, 34], to: [38, 3, -7], size: [70, 30], side: 0.2 },
	homelab: { from: [50, 42, 106], to: [54, 6, 38], size: [62, 44], side: 0.2 },
	imax: { from: [-22, 36, 94], to: [-1, 8, 42], size: [48, 34], side: 0.2 },
	westwing: { from: [-34, 30, 98], to: [-51, 7, 43], size: [50, 34], side: 0.2 },
	chat: { from: [-104, 25, 55], to: [-82, 9, -2], size: [48, 34], side: 0.2 },
	stack: { from: [28, 40, -14], to: [-14, 1, -52], size: [52, 36], side: 0.16, pan: [-56, 0, 0] },
	more: { from: [-58, 92, -10], to: [-60, 0, -34], size: [70, 50], side: 0 },
	contact: {
		from: [54, 172, 164], to: [-4, 0, 20], size: [246, 176], side: 0,
		tall: { from: [150, 215, 95], to: [2, 0, 2], size: [178, 0], side: 0, lift: 0.1 },
	},
};

const LENS = 30;
/** From best to fastest. A slow device steps down until the picture runs smoothly. */
const QUALITY = [
	{ ratio: 2, shadow: 4096, samples: 4, occlusion: 'High', blur: true },
	{ ratio: 1.5, shadow: 4096, samples: 4, occlusion: 'Medium', blur: true },
	{ ratio: 1.25, shadow: 2048, samples: 0, occlusion: 'Low', blur: false },
	{ ratio: 1, shadow: 2048, samples: 0, occlusion: null, blur: false },
	{ ratio: 0.8, shadow: 0, samples: 0, occlusion: null, blur: false },
];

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

export async function createScene({ host, tools, stacks, still }) {
	await Promise.all(['900 expanded 100px', '700 expanded 100px', '500 expanded 100px', '800 100px'].map((f) => document.fonts.load(`${f} "Mona Sans Variable"`)));

	const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' });
	renderer.toneMapping = THREE.NoToneMapping; // the last effect does it
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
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

	const small = matchMedia('(max-width: 800px)').matches || renderer.capabilities.maxTextureSize < 8192;
	const board = createBoard(tools, small ? 12 : 24);
	const stations = createStations(stacks);
	scene.add(board.group, ...Object.values(stations).map((s) => s.group));

	const camera = new THREE.PerspectiveCamera(LENS, 1, 4, 1800);
	const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
	const occlusion = new N8AOPostPass(scene, camera, 1, 1);
	Object.assign(occlusion.configuration, { aoRadius: 5, distanceFalloff: 1, intensity: 2.6, gammaCorrection: false, color: new THREE.Color('#021513') });
	const depth = new DepthOfFieldEffect(camera, { worldFocusRange: 40, bokehScale: 3, resolutionScale: 0.5 });
	const blurPass = new EffectPass(camera, depth);
	const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.05, luminanceSmoothing: 0.25, intensity: 0.55, radius: 0.72 });
	const vignette = new VignetteEffect({ offset: 0.28, darkness: 0.55 });
	composer.addPass(new RenderPass(scene, camera));
	composer.addPass(occlusion);
	composer.addPass(blurPass);
	composer.addPass(new EffectPass(camera, bloom, vignette, new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })));
	composer.addPass(new EffectPass(camera, new SMAAEffect()));

	const [eye, target, a, b] = [0, 0, 0, 0].map(() => new THREE.Vector3());
	const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
	let [width, height] = [1, 1];
	let level = matchMedia('(max-width: 800px)').matches ? 1 : 0;

	function applyQuality() {
		const { ratio, shadow, samples, occlusion: ao, blur } = QUALITY[level];
		renderer.setPixelRatio(Math.min(devicePixelRatio, ratio));
		composer.setSize(width, height, false);
		if (composer.multisampling !== samples) composer.multisampling = samples;
		occlusion.enabled = Boolean(ao);
		if (ao) occlusion.setQualityMode(ao);
		blurPass.enabled = blur;
		key.castShadow = shadow > 0;
		if (shadow && key.shadow.mapSize.x !== shadow) {
			key.shadow.mapSize.set(shadow, shadow);
			key.shadow.map?.dispose();
			key.shadow.map = null;
		}
	}

	function resize() {
		width = host.clientWidth;
		height = host.clientHeight;
		camera.aspect = width / height;
		applyQuality();
	}

	/** Backs the camera off until the view's subject fits the free part of the screen. */
	function distance(view, base) {
		const tall = camera.aspect < 1;
		const t = Math.tan(THREE.MathUtils.degToRad(LENS / 2)) * 2;
		const freeWidth = tall || !view.side ? 0.94 : 0.58;
		const freeHeight = tall && view.side ? 0.5 : 0.84;
		const need = Math.max(view.size[0] / (camera.aspect * freeWidth), view.size[1] / freeHeight) / t;
		return Math.max(need / base, 0.62);
	}

	function pose(name, progress, outEye, outTarget) {
		const v = (camera.aspect < 1 && VIEWS[name].tall) || VIEWS[name];
		outTarget.fromArray(v.to);
		outEye.fromArray(v.from).sub(outTarget);
		outEye.multiplyScalar(distance(v, outEye.length())).add(outTarget);
		if (v.pan) {
			const shift = new THREE.Vector3().fromArray(v.pan).multiplyScalar(progress);
			outEye.add(shift);
			outTarget.add(shift);
		}
		return v;
	}

	/**
	 * `from` and `to` are section names, `t` the way between them, `progress` the way through a section.
	 * `motion` is the time step of the models. It is 0 while they stand still for visitors who prefer less motion.
	 */
	function frame(shot, time, dt, motion = dt) {
		const v1 = pose(shot.from, shot.progress, a, eye);
		target.copy(eye);
		eye.copy(a);
		const v2 = pose(shot.to, shot.to === shot.from ? shot.progress : 0, a, b);
		const t = shot.t;
		const hop = Math.sin(t * Math.PI) * Math.min(target.distanceTo(b) * 0.22, 26);
		eye.lerp(a, t).y += hop;
		target.lerp(b, t);

		pointer.sx = ease(pointer.sx, pointer.x, 3, dt);
		pointer.sy = ease(pointer.sy, pointer.y, 3, dt);
		const reach = eye.distanceTo(target);
		camera.position.copy(eye);
		camera.position.x += pointer.sx * reach * 0.07;
		camera.position.y += pointer.sy * reach * 0.045;
		camera.lookAt(target);

		const lift = (v) => v.lift ?? (v.side ? 0.22 : 0);
		if (camera.aspect < 1) camera.setViewOffset(width, height, 0, mix(lift(v1), lift(v2), t) * height, width, height);
		else camera.setViewOffset(width, height, (shot.centered ? 0 : -mix(v1.side, v2.side, t)) * width, 0, width, height);

		const open = shot.to === 'contact' ? smooth(0.35, 1, t) : 0;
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

		const focus = t < 0.5 ? shot.from : shot.to;
		board.update(time, dt, focus, focus === 'intro' ? 0.8 : open);
		for (const [name, station] of Object.entries(stations)) {
			if (open > 0 || name === shot.from || name === shot.to) station.update(time, name === 'watchtime' ? dt : motion);
		}
		floor.material.color.copy(scene.background).multiplyScalar(mix(0.75, 0.95, open));
		scene.environmentIntensity = mix(0.85, 0.6, open);
		vignette.darkness = mix(0.55, 0.15, open);
		depth.cocMaterial.focusDistance = reach;
		depth.cocMaterial.focusRange = reach * mix(0.5, 3, open);
		depth.bokehScale = mix(3, 0.5, open);
		composer.render(dt);
	}

	resize();
	for (const s of Object.values(stations)) for (let i = 0; i < 40; i++) s.update(i / 20, 0.05);

	const ray = new THREE.Raycaster();
	const mouse = new THREE.Vector2();
	let slow = 0;
	return {
		canvas: renderer.domElement,
		stations,
		frame,
		resize,
		setPointer(x, y) {
			if (still) return;
			pointer.x = x;
			pointer.y = y;
		},
		/** The homelab container under the pointer, or -1. */
		containerAt(x, y) {
			mouse.set((x / width) * 2 - 1, 1 - (y / height) * 2);
			ray.setFromCamera(mouse, camera);
			return ray.intersectObject(stations.homelab.group, true).find((h) => h.object.userData.stack !== undefined)?.object.userData.stack ?? -1;
		},
		/** Where a point above a station lands on the screen, for the labels in the overview. */
		project(name) {
			const p = a.copy(stations[name].group.position).setY(24);
			p.project(camera);
			return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
		},
		/** Steps the quality down when frames keep taking too long. Returns false if even the last step is too slow. */
		watchSpeed(ms) {
			const last = level === QUALITY.length - 1;
			slow = Math.max(0, slow + (ms > 24 ? Math.min(ms / 24, 20) : -1));
			if (last) return ms < 70 || slow < 200;
			if (slow > 60) {
				level = Math.min(level + (ms > 200 ? 3 : 1), QUALITY.length - 1);
				slow = 0;
				applyQuality();
			}
			return true;
		},
	};
}
