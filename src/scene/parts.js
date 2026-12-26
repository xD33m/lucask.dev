/** The standard parts of a circuit board. Every function returns layers for `repeat`: [[geometry, material], …]. */
import * as THREE from 'three';
import {
	block, canvas, extrude, finish, font, glow, lathe, material, merge, plastic, polygon, roundedRect, slab, steel, texture, tin,
} from './kit.js';

/** Solder that climbs from the board up to a part's end face, as seen from the side. */
function fillet(length, height, width) {
	const s = new THREE.Shape();
	s.moveTo(0, 0);
	s.lineTo(length, 0);
	s.quadraticCurveTo(length * 0.25, height * 0.18, 0, height);
	s.lineTo(0, 0);
	return extrude(s, width, 0, 3).translate(0, 0, -width / 2);
}

const ends = (l, w, h) => {
	const solder = fillet(0.55, h * 0.8, w * 0.98);
	return [1, -1].map((s) => solder.clone().rotateY(s > 0 ? 0 : Math.PI).translate((s * l) / 2, 0.02, 0));
};

export function resistor() {
	const [l, w, h] = [2.7, 1.35, 0.62];
	return [
		[block(l - 0.7, h, w * 0.98, 0.08, 1), material('#e4e2da', 0.6)],
		[block(l - 0.95, 0.1, w * 0.9, 0.05, 1).translate(0, h - 0.03, 0), material('#101314', 0.32)],
		[merge([...[1, -1].map((s) => block(0.5, h + 0.05, w + 0.04, 0.1, 1).translate((s * (l - 0.5)) / 2, 0, 0)), ...ends(l, w, h)]), tin()],
	];
}

export function capacitor() {
	const [l, w, h] = [2.7, 1.45, 1.35];
	return [
		[block(l - 0.8, h * 0.96, w * 0.96, 0.12, 2), material('#a08057', 0.42)],
		[merge([...[1, -1].map((s) => block(0.6, h, w, 0.2, 2).translate((s * (l - 0.6)) / 2, 0, 0)), ...ends(l, w, h)]), tin()],
	];
}

export function lamp(color) {
	return [
		[merge([block(2.4, 0.5, 1.4, 0.08), ...ends(2.4, 1.3, 0.5)]), material('#f1efe6', 0.5)],
		[block(1.3, 0.85, 1.2, 0.3), glow(color, 5)],
	];
}

/** A laser marking on top of a package, a shade lighter than the plastic. */
export function marking(lines, w, d, color = '#8f9a98') {
	const k = 1024 / Math.max(w, d);
	const ctx = canvas(Math.round(w * k), Math.round(d * k), (c, cw, ch) => {
		c.fillStyle = color;
		const size = Math.min(ch / (lines.length * 1.55 + 0.7), cw / (Math.max(...lines.map((l) => l.length)) * 0.74));
		lines.forEach((text, i) => {
			c.font = font(size, i ? 500 : 700);
			c.fillText(text, cw * 0.1, (ch - size * 1.45 * (lines.length - 1)) / 2 + i * size * 1.45 + size * 0.3);
		});
		c.beginPath();
		c.arc(cw * 0.1, ch * 0.9, size * 0.25, 0, 7);
		c.fill();
	});
	const mat = finish(
		new THREE.MeshStandardMaterial({
			map: texture(ctx), transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
		}),
		{ relief: 0 },
	);
	return [new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat];
}

/** A moulded package with bent legs on two or four sides. */
export function chip(w, d, lines, { h = 1.9, quad = false } = {}) {
	const body = extrude(roundedRect(w, d, 0.15), h, 0.24, 4).rotateX(-Math.PI / 2);
	const p = body.attributes.position;
	for (let i = 0; i < p.count; i++) {
		// moulds are wider at the parting line in the middle
		const k = 1 - Math.abs(p.getY(i) / h - 0.42) * 0.09;
		p.setX(i, p.getX(i) * k);
		p.setZ(i, p.getZ(i) * k);
	}
	const t = 0.13;
	const side = polygon([[-0.3, 0.85], [0.32, 0.85], [0.62, 0.15], [1.25, 0.15], [1.25, 0.15 - t], [0.55, 0.15 - t], [0.22, 0.85 - t], [-0.3, 0.85 - t]]);
	const leg = extrude(side, 0.46, 0.03).translate(0, 0, -0.23);
	const legs = [];
	const row = (length, reach, turn) => {
		const n = Math.floor((length - 1.1) / 0.98);
		for (let i = 0; i <= n; i++) {
			for (const s of [0, Math.PI]) legs.push(leg.clone().translate(reach, 0, (i - n / 2) * 0.98).rotateY(s + turn));
		}
	};
	row(d, w / 2, 0);
	if (quad) row(w, d / 2, Math.PI / 2);
	const [label, ink] = marking(lines, w * 0.9, d * 0.9);
	return [[body.translate(0, 0.22, 0), plastic()], [merge(legs), tin()], [label.translate(0, h + 0.23, 0), ink]];
}

export function crystal(text) {
	const [label, ink] = marking([text], 5.4, 2.1, '#3c4544');
	return [
		[merge([slab(7.4, 0.4, 3.5, 1.6, 0.08), slab(6.6, 2, 2.8, 1.35, 0.42)]), steel()],
		[label.translate(0, 2.02, 0), ink],
	];
}

export function coil(text) {
	const [label, ink] = marking([text], 3.4, 2, '#aab2b0');
	return [
		[slab(4.6, 2.5, 4.6, 1.1, 0.35), material('#2b2e30', 0.62)],
		[merge([block(1.1, 0.5, 4.9, 0.1).translate(-1.5, 0, 0), block(1.1, 0.5, 4.9, 0.1).translate(1.5, 0, 0)]), tin()],
		[label.translate(0, 2.53, 0), ink],
	];
}

/** An aluminium electrolytic capacitor with its scored top and printed stripe. */
export function can() {
	const r = 2.5;
	const stripe = new THREE.CylinderGeometry(r + 0.02, r + 0.02, 3.6, 20, 1, true, 0, 1.15).translate(0, 3, 0);
	const score = [0, Math.PI / 2].map((a) => new THREE.BoxGeometry(3.2, 0.03, 0.13).rotateY(a + 0.4).translate(0, 5.42, 0));
	return [
		[extrude(polygon([[-2.7, -2.7], [1.9, -2.7], [2.7, -1.9], [2.7, 1.9], [1.9, 2.7], [-2.7, 2.7]]), 0.8, 0.1).rotateX(-Math.PI / 2), plastic()],
		[lathe([[0, 0.8], [r - 0.15, 0.8], [r - 0.15, 1.15], [r, 1.35], [r, 4.95], [r - 0.35, 5.4], [0, 5.4]], 48), steel()],
		[merge([stripe, ...score]), material('#22282a', 0.5)],
	];
}

/** A pressed shielding cover with its row of dimples and holes. */
export function shield(w, d) {
	const dents = [];
	for (let x = -w / 2 + 2; x < w / 2 - 1; x += 2.1) for (const s of [-1, 1]) dents.push([x, (s * d) / 2]);
	const holes = [];
	for (let x = -3; x <= 3; x++) for (let z = -1; z <= 1; z++) holes.push(new THREE.CircleGeometry(0.32, 14).rotateX(-Math.PI / 2).translate(x * 1.25 + w * 0.22, 2.82, z * 1.25 + d * 0.22));
	return [
		[merge([slab(w, 2.8, d, 1, 0.42), slab(w * 0.55, 0.2, d * 0.4, 0.8, 0.09).translate(-w * 0.15, 2.78, -d * 0.16)]), steel()],
		[merge(dents.map(([x, z]) => new THREE.SphereGeometry(0.34, 12, 8).scale(1, 1, 0.5).translate(x, 1.3, z))), steel()],
		[merge(holes), material('#0a0d0d', 0.9)],
	];
}

/** The connector of a flat camera or display cable. */
export function flatSocket(length) {
	const contacts = [];
	for (let i = 0; i < Math.floor(length / 0.9) - 2; i++) contacts.push(block(0.36, 0.3, 1.1, 0.05).translate(-length / 2 + 1.5 + i * 0.9, 0, 1.7));
	return [
		[merge([block(length, 3.4, 2.6, 0.25), block(length - 1.2, 0.9, 0.9, 0.2).translate(0, 0, 1.3)]), material('#e6e2d5', 0.5)],
		[merge([block(length + 1.3, 1.5, 1.4, 0.25).translate(0, 2.9, -0.7), block(length - 2, 0.3, 0.6, 0.05).translate(0, 3.35, 0.5)]), plastic()],
		[merge(contacts), tin()],
	];
}

/** The machined screw that holds the board, with its hexagonal socket and washer. */
export function screw() {
	const head = lathe([[0, 0.5], [1.25, 0.5], [1.25, 1.75], [1.42, 1.95], [2.35, 1.95], [2.6, 1.7], [2.75, 0.75], [2.75, 0.5], [0, 0.5]], 48);
	const hollow = new THREE.CylinderGeometry(1.25, 1.25, 0.02, 6).translate(0, 0.62, 0);
	return [
		[merge([head, lathe([[0, 0.05], [3.6, 0.05], [3.7, 0.15], [3.7, 0.38], [3.6, 0.48], [0, 0.48]], 48)]), steel()],
		[hollow, material('#14191a', 0.5, 0.6)],
		[new THREE.CylinderGeometry(3.1, 3.1, 14, 6).translate(0, -10, 0), material('#c79a4a', 0.3, 1)],
	];
}

