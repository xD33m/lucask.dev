import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** The materials of a real circuit board, plus one signal colour. */
export const COLOR = {
	mask: '#0d5650',
	trace: '#1f8478',
	silk: '#eef6f0',
	gold: '#efb74d',
	steel: '#c9cfcb',
	chip: '#171c1c',
	graphite: '#2a3232',
	signal: '#ff5b3a',
	haze: '#2b7f75',
	mint: '#a5ded3',
};

const cache = new Map();

/** Returns one shared standard material per colour and finish. */
export function material(color, roughness = 0.6, metalness = 0, extra) {
	const make = () => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
	if (extra) return make();
	const key = `${color}/${roughness}/${metalness}`;
	if (!cache.has(key)) cache.set(key, make());
	return cache.get(key);
}

export const gold = () => material(COLOR.gold, 0.28, 1);
export const steel = () => material(COLOR.steel, 0.32, 1);

export function mesh(geometry, mat, x = 0, y = 0, z = 0) {
	const m = new THREE.Mesh(geometry, mat);
	m.position.set(x, y, z);
	m.castShadow = true;
	m.receiveShadow = true;
	return m;
}

/** A box with rounded edges that stands on y = 0. */
export function block(w, h, d, radius = 0.3, segments = 2) {
	return new RoundedBoxGeometry(w, h, d, segments, Math.min(radius, w / 2.01, h / 2.01, d / 2.01)).translate(0, h / 2, 0);
}

export function roundedRect(w, h, r) {
	const s = new THREE.Shape();
	const [x, y] = [-w / 2, -h / 2];
	s.moveTo(x + r, y);
	s.lineTo(x + w - r, y).absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
	s.lineTo(x + w, y + h - r).absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
	s.lineTo(x + r, y + h).absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
	s.lineTo(x, y + r).absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
	return s;
}

/** A flat slab with rounded corners in the x/z plane, standing on y = 0. */
export function slab(w, h, d, r, bevel = 0.2) {
	return new THREE.ExtrudeGeometry(roundedRect(w - bevel * 2, d - bevel * 2, r), {
		depth: h - bevel * 2,
		bevelSize: bevel,
		bevelThickness: bevel,
		bevelSegments: 3,
		curveSegments: 10,
	})
		.translate(0, 0, bevel)
		.rotateX(-Math.PI / 2);
}

export const merge = (geometries) =>
	mergeGeometries(geometries.map((g) => (g.index ? g.toNonIndexed() : g)));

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
	t.anisotropy = 8;
	return t;
}

/** White lettering printed on the board. `height` is the size of the letters' line in board units. */
export function silkscreen(text, height, { align = 'left', color = COLOR.silk, weight = 800 } = {}) {
	const px = 96;
	const probe = canvas(1, 1);
	probe.font = font(px * 0.78, weight);
	const w = Math.ceil(probe.measureText(text).width) + 8;
	const ctx = canvas(w, px, (c) => {
		c.font = probe.font;
		c.fillStyle = color;
		c.textBaseline = 'middle';
		c.fillText(text, 4, px / 2);
	});
	const width = (w / px) * height;
	const g = new THREE.PlaneGeometry(width, height).rotateX(-Math.PI / 2);
	g.translate(align === 'left' ? width / 2 : align === 'right' ? -width / 2 : 0, 0, 0);
	const m = new THREE.Mesh(
		g,
		new THREE.MeshStandardMaterial({
			map: texture(ctx),
			transparent: true,
			roughness: 0.8,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: -2,
		}),
	);
	m.position.y = 0.12;
	m.receiveShadow = true;
	m.userData.width = width;
	return m;
}

/** Repeatable random numbers, so the board looks the same on every visit. */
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
