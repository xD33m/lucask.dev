import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** The materials of a real circuit board, plus one signal colour. */
export const COLOR = {
	mask: '#07403b',
	pour: '#0a4c45',
	trace: '#127064',
	silk: '#e9f1ea',
	gold: '#f0bb58',
	steel: '#cdd2cf',
	chip: '#15191a',
	graphite: '#23292a',
	signal: '#ff5530',
	haze: '#134e48',
	mint: '#b4ddd4',
};

/** Where the pointer touches the board, and the ring that runs outwards from a click. Loose parts hop there. */
export const TOUCH = {
	uTouch: { value: new THREE.Vector3(0, 0, 0) }, // x, z, strength
	uWave: { value: new THREE.Vector4(0, 0, 0, 0) }, // x, z, radius, strength
};

/**
 * Adds fine irregularities to a surface: uneven gloss, a slight grain in the relief and, with `dirt`, faint wear.
 * `brush` draws fine scratches along the x axis, as on rolled sheet metal. `layers` shows the glass and copper inside a board's edge.
 * It is computed from the position, so it needs no texture and never repeats.
 */
export function finish(mat, { gloss = 0.35, relief = 0.02, scale = 2.2, dirt = 0, brush = 0, layers = false } = {}) {
	const own = mat.onBeforeCompile;
	mat.onBeforeCompile = (shader, renderer) => {
		own?.call(mat, shader, renderer);
		Object.assign(shader.uniforms, TOUCH);
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;\nattribute float aLoose;\nuniform vec3 uTouch;\nuniform vec4 uWave;')
			.replace(
				'#include <project_vertex>',
				`#ifdef USE_INSTANCING
				{
					vec2 at = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xz;
					vec2 d = at - uTouch.xy;
					float ring = (distance(at, uWave.xy) - uWave.z) / 5.;
					transformed.y += aLoose * (exp(-dot(d, d) / 22.) * uTouch.z * 1.5 + exp(-ring * ring) * uWave.w * 4.);
				}
				#endif
				#include <project_vertex>
				vSpot = transformed;
				#ifdef USE_INSTANCING
					vSpot += instanceMatrix[3].xyz * 1.37;
				#endif`,
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`#include <common>
				varying vec3 vSpot;
				float hash3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
				float grain(vec3 p){
					vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
					return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
						mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
				}`,
			)
			.replace(
				'#include <roughnessmap_fragment>',
				`#include <roughnessmap_fragment>
				float cloud = grain(vSpot * ${scale.toFixed(3)}) * .6 + grain(vSpot * ${(scale * 4.3).toFixed(3)}) * .4;
				roughnessFactor = clamp(roughnessFactor * (1. + (cloud - .5) * ${(gloss * 2).toFixed(3)}), .04, 1.);
				${dirt ? `diffuseColor.rgb *= 1. - ${dirt.toFixed(3)} * smoothstep(.45, .85, cloud);` : ''}
				${
					brush
						? `float stroke = grain(vSpot * vec3(.5, 17., 17.)) * .6 + grain(vSpot * vec3(1.3, 43., 43.)) * .4;
				stroke = mix(stroke, .5, clamp(length(fwidth(vSpot)) * 9., 0., 1.));
				roughnessFactor = clamp(roughnessFactor * (1. + (stroke - .5) * ${brush.toFixed(3)}), .04, 1.);
				diffuseColor.rgb *= 1. + (stroke - .5) * ${(brush * 0.55).toFixed(3)};`
						: ''
				}
				${
					layers
						? `float ply = abs(fract(vSpot.y / .64 + .5) - .5) * .64;
				diffuseColor.rgb = mix(diffuseColor.rgb * (.72 + .5 * grain(vSpot * vec3(9., 30., 9.))), vec3(.62, .33, .12), smoothstep(.07, .045, ply));`
						: ''
				}`,
			)
			.replace(
				'#include <normal_fragment_maps>',
				`#include <normal_fragment_maps>
				${
					relief
						? `{
					float fine = grain(vSpot * 26.);
					float reach = clamp(1. - length(fwidth(vSpot)) * 14., 0., 1.);
					vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition);
					vec3 r1 = cross(py, normal), r2 = cross(normal, px);
					float det = dot(px, r1);
					vec3 slope = sign(det) * (dFdx(fine) * r1 + dFdy(fine) * r2);
					normal = normalize(abs(det) * normal - slope * ${relief.toFixed(4)} * reach);
				}`
						: ''
				}`,
			);
	};
	const key = `finish/${gloss}/${relief}/${scale}/${dirt}/${brush}/${layers}/${own ? own.toString().length : 0}`;
	mat.customProgramCacheKey = () => key;
	return mat;
}

const cache = new Map();

/** Returns one shared standard material per colour and finish. */
export function material(color, roughness = 0.6, metalness = 0, extra) {
	const make = () => finish(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }), metalness > 0.5 ? { gloss: 0.14, relief: 0.004, scale: 5 } : undefined);
	if (extra) return make();
	const key = `${color}/${roughness}/${metalness}`;
	if (!cache.has(key)) cache.set(key, make());
	return cache.get(key);
}

export const gold = () => material(COLOR.gold, 0.24, 1);
export const steel = () => material(COLOR.steel, 0.3, 1);
export const tin = () => material('#dfe3e2', 0.22, 1);
/** Rolled sheet metal, for the large housings. */
export const sheet = () => {
	if (!cache.has('sheet')) {
		cache.set('sheet', finish(new THREE.MeshStandardMaterial({ color: '#9ba19f', roughness: 0.4, metalness: 1, envMapIntensity: 0.8 }), { gloss: 0.1, relief: 0.003, scale: 1.4, brush: 1.1, dirt: 0.03 }));
	}
	return cache.get('sheet');
};
export const plastic = () => material(COLOR.chip, 0.55);
export const glow = (color, power = 2) => {
	const key = `glow/${color}/${power}`;
	if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: power }));
	return cache.get(key);
};

export function mesh(geometry, mat, x = 0, y = 0, z = 0) {
	const m = new THREE.Mesh(geometry, mat);
	m.position.set(x, y, z);
	m.castShadow = true;
	m.receiveShadow = true;
	return m;
}

/** Phones get rounded shapes from fewer pieces. The difference is smaller than a pixel there, and the work halves. */
let fine = true;
export const setFine = (on) => (fine = on);
const pieces = (n) => (fine ? n : Math.max(6, Math.ceil(n * 0.45)));

/** A box with rounded edges that stands on y = 0. */
export function block(w, h, d, radius = 0.3, segments = 3) {
	return new RoundedBoxGeometry(w, h, d, fine ? segments : 1, Math.min(radius, w / 2.01, h / 2.01, d / 2.01)).translate(0, h / 2, 0);
}

export function roundedRect(w, h, r, x = -w / 2, y = -h / 2, Type = THREE.Shape) {
	const s = new Type();
	s.moveTo(x + r, y);
	s.lineTo(x + w - r, y).absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
	s.lineTo(x + w, y + h - r).absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
	s.lineTo(x + r, y + h).absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
	s.lineTo(x, y + r).absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
	return s;
}

export function polygon(points) {
	return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
}

/** Extrudes a shape along z with a small bevel. The result starts at z = 0. */
export function extrude(shape, depth, bevel = 0.12, curveSegments = 12) {
	return new THREE.ExtrudeGeometry(shape, {
		depth: Math.max(depth - bevel * 2, 0.001),
		bevelEnabled: bevel > 0,
		bevelSize: bevel,
		bevelOffset: -bevel,
		bevelThickness: bevel,
		bevelSegments: fine ? 3 : 1,
		curveSegments: fine ? curveSegments : Math.ceil(curveSegments / 3),
	}).translate(0, 0, bevel);
}

/** A flat slab with rounded corners in the x/z plane, standing on y = 0. */
export const slab = (w, h, d, r, bevel = 0.2) => extrude(roundedRect(w, d, r), h, bevel).rotateX(-Math.PI / 2);

/** Turns a profile of [radius, height] points around the y axis. */
/** An invisible box that reacts to the pointer. The handlers get the point in the coordinates of their station. */
export function zone(w, h, d, x, y, z, handlers) {
	const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
	m.position.set(x, y, z);
	m.visible = false;
	Object.assign(m.userData, handlers);
	return m;
}

export const lathe = (profile, segments = 64) =>
	new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), pieces(segments));

export function wire(points, radius = 0.3, segments = 40) {
	return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), pieces(segments), radius, fine ? 10 : 6);
}

export const merge = (geometries) =>
	mergeGeometries(
		geometries.map((g) => {
			const plain = g.index ? g.toNonIndexed() : g;
			for (const name of Object.keys(plain.attributes)) if (!['position', 'normal', 'uv'].includes(name)) plain.deleteAttribute(name);
			return plain;
		}),
	);

const FONT = '"Mona Sans Variable", system-ui, sans-serif';
export const font = (size, weight = 800, wide = true) => `${weight} ${wide ? 'expanded ' : ''}${size}px ${FONT}`;

export function canvas(w, h, draw) {
	const el = document.createElement('canvas');
	el.width = w;
	el.height = h;
	const ctx = el.getContext('2d');
	draw?.(ctx, w, h);
	return ctx;
}

export function texture(ctx, color = true) {
	const t = new THREE.CanvasTexture(ctx.canvas);
	if (color) t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 16;
	return t;
}

/** A display: dark glass that reflects the room, with a picture that shines through. */
export function display(map, power = 1) {
	return new THREE.MeshStandardMaterial({
		color: '#030505', roughness: 0.09, metalness: 0, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: power, envMapIntensity: 0.55,
	});
}

/** The same glass, with the picture computed by GLSL that sets `vec3 c` from `vec2 uv`. */
export function movingDisplay(functions, body, uniforms, power = 1, extra) {
	const mat = new THREE.MeshStandardMaterial({
		color: '#030505', roughness: 0.16, metalness: 0, emissive: '#ffffff', emissiveIntensity: power, envMapIntensity: 0.4, ...extra,
	});
	mat.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec2 vPicture;')
			.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPicture = uv;');
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`#include <common>
				varying vec2 vPicture;
				${Object.entries(uniforms).map(([u, { value }]) => `uniform ${value?.isTexture ? 'sampler2D' : 'float'} ${u};`).join('\n')}
				${functions}`,
			)
			.replace(
				'#include <emissivemap_fragment>',
				`{ vec2 uv = vPicture; vec3 c; ${body}
				totalEmissiveRadiance *= pow(clamp(c, 0., 4.), vec3(2.2)); }`,
			);
	};
	mat.customProgramCacheKey = () => body;
	return mat;
}

/** Lettering printed on a surface. `height` is the height of the line in board units. */
export function print(text, height, { align = 'left', color = COLOR.silk, weight = 800, y = 0.1, wide = true } = {}) {
	const px = 224;
	const probe = canvas(1, 1);
	probe.font = font(px * 0.78, weight, wide);
	const w = Math.ceil(probe.measureText(text).width) + 16;
	const ctx = canvas(w, px, (c) => {
		c.font = probe.font;
		c.fillStyle = color;
		c.textBaseline = 'middle';
		c.fillText(text, 8, px / 2);
	});
	const width = (w / px) * height;
	const g = new THREE.PlaneGeometry(width, height).rotateX(-Math.PI / 2);
	g.translate(align === 'left' ? width / 2 : align === 'right' ? -width / 2 : 0, 0, 0);
	const m = new THREE.Mesh(
		g,
		new THREE.MeshStandardMaterial({
			map: texture(ctx), transparent: true, roughness: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
		}),
	);
	m.position.y = y;
	m.receiveShadow = true;
	m.userData.width = width;
	return m;
}

/** Repeatable random numbers, so the board looks the same on every visit. */
/** Ends the running task, so that the browser can answer clicks and paint between two pieces of work. */
export const rest = () => new Promise((done) => setTimeout(done));

export function random(seed) {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
	const t = clamp((v - a) / (b - a));
	return t * t * (3 - 2 * t);
};
/** Moves a value towards its target at a speed that does not depend on the frame rate. */
export const ease = (value, target, speed, dt) => mix(value, target, 1 - Math.exp(-speed * dt));

const dummy = new THREE.Object3D();

/** Writes one instance of an InstancedMesh. */
export function place(instanced, i, x, y, z, { sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
	dummy.position.set(x, y, z);
	dummy.rotation.set(rx, ry, rz);
	dummy.scale.set(sx, sy, sz);
	dummy.updateMatrix();
	instanced.setMatrixAt(i, dummy.matrix);
}

export function instances(geometry, mat, count) {
	const m = new THREE.InstancedMesh(geometry, mat, count);
	m.castShadow = true;
	m.receiveShadow = true;
	m.frustumCulled = false;
	return m;
}

/** Repeats a part made of several materials. `layers` is [[geometry, material], …], `spots` is [[x, z, turn, y], …]. Parts with `loose` hop when touched. */
export function repeat(layers, spots, loose = 0) {
	const group = new THREE.Group();
	for (const [geometry, mat] of layers) {
		const m = instances(geometry, mat, spots.length);
		spots.forEach(([x, z, ry = 0, y = 0], i) => place(m, i, x, y, z, { ry }));
		if (loose) geometry.setAttribute('aLoose', new THREE.InstancedBufferAttribute(new Float32Array(spots.length).fill(loose), 1));
		group.add(m);
	}
	return group;
}
