import * as THREE from 'three';
import {
	COLOR, block, canvas, clamp, ease, extrude, finish, font, glow, gold, instances, lathe, material, merge, mesh, place, plastic, polygon,
	print, random, repeat, rest, roundedRect, sheet, slab, steel, texture, tin, zone,
} from './kit.js';
import { can, capacitor, chip, coil, crystal, flatSocket, lamp, resistor, screw, shield } from './parts.js';
import { Traces } from './traces.js';

export const SIZE = { x: 110, z: 72 };
export const CHIP = { x: -28, z: -4 };
const HOLES = [[-102, -64], [-102, 64], [40, -66.4], [40, 66.4]];

/** Areas that stay free of loose parts: x from, x to, z from, z to. */
const RESERVED = [
	[-48, -8, -24, 16], // processor
	[-100, 22, -70, -37], // header pins and their labels
	[18, 62, -60, -20], // watchtime
	[0, 76, -18, 7], // job search
	[26, 81, 18, 64], // homelab
	[-24, 22, 23, 64], // imax
	[-76, -29, 25, 62], // smart home
	[-105.5, -60.5, -20, 20], // finance
	[80, 111, -62, 60], // sockets
	[55, 81, 64, 73], // name of the board
	...HOLES.map(([x, z]) => [x - 6, x + 6, z - 6, z + 6]),
	[-100, -72, 58, 73], [-70, -16, 60, 73], [17, 32, 58, 73],
];

/** The bus from the processor to every station. The order of CHANNELS gives the pulse channel. */
const BUSES = [
	{ to: 'watchtime', lanes: 7, path: [[-20, -20], [-20, -30], [-9, -41], [22, -41]] },
	{ to: 'jobs', lanes: 8, path: [[-12, -6], [4, -6]] },
	{ to: 'homelab', lanes: 9, path: [[-12, 6], [6, 6], [20, 20], [20, 34], [30, 44]] },
	{ to: 'imax', lanes: 7, path: [[-19, 12], [-19, 16], [-8, 27]] },
	{ to: 'smarthome', lanes: 7, path: [[-37, 12], [-37, 17], [-48, 28]] },
	{ to: 'finance', lanes: 7, path: [[-44, -2], [-64, -2]] },
	{ to: 'stack', lanes: 9, path: [[-34, -20], [-34, -61]] },
	{ to: 'homelab', lanes: 5, path: [[74, 42], [86, 42]] },
];
export const CHANNELS = ['watchtime', 'jobs', 'homelab', 'imax', 'smarthome', 'finance', 'stack'];

/** The processor. Its metal lid carries the name, etched like a part marking. */
function processor() {
	const group = new THREE.Group();
	group.position.set(CHIP.x, 0, CHIP.z);
	group.add(mesh(slab(34, 1.4, 34, 1, 0.1), material('#0b3833', 0.38)));

	const pads = [];
	for (let i = 0; i < 40; i++) {
		const p = -15.8 + i * 0.81;
		for (const s of [-16.1, 16.1]) pads.push([p, s, 0, 1.4], [s, p, Math.PI / 2, 1.4]);
	}
	const pad = repeat([[new THREE.BoxGeometry(0.42, 0.05, 0.95), gold()]], pads);
	const around = [];
	for (let i = 0; i < 9; i++) if (i !== 4) around.push([(i - 4) * 3.1, -14.75, 0, 1.4], [(i - 4) * 3.1, 14.75, 0, 1.4]);
	const small = capacitor().map(([g, m]) => [g.clone().scale(0.55, 0.55, 0.55), m]);
	group.add(pad, repeat(small, around));
	const corner = new THREE.Mesh(new THREE.CircleGeometry(0.7, 3).rotateX(-Math.PI / 2).rotateY(0.785), gold());
	corner.position.set(-14.9, 1.43, 14.9);
	group.add(corner);

	const size = 2048;
	const k = size / 1536;
	const r = random(7);
	const etch = (ctx, ink) => {
		ctx.save();
		ctx.scale(k, k);
		ctx.fillStyle = ink;
		const line = (text, y, width) => {
			ctx.font = font(100, 900);
			ctx.font = font((100 * width) / ctx.measureText(text).width, 900);
			ctx.fillText(text, 130, y);
		};
		line('LUCAS', 560, 1276);
		line('KELLER', 850, 1276);
		ctx.font = font(74, 700);
		ctx.fillText('Full-stack engineer', 134, 1080);
		ctx.font = font(74, 500);
		ctx.fillText('Cloud platforms, DevOps, AI', 134, 1184);
		ctx.fillText('Stuttgart', 134, 1288);
		ctx.beginPath();
		ctx.arc(1366, 1262, 30, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	};
	const brushed = (c, from, spread, alpha) => {
		for (let i = 0; i < 9000; i++) {
			const v = from + r() * spread;
			c.fillStyle = `rgba(${v},${v},${v},${alpha})`;
			c.fillRect(r() * size * 1.4 - size * 0.4, r() * size, 120 + r() * 1300, 0.6 + r() * 1.3);
		}
	};
	const color = canvas(size, size, (c) => {
		c.fillStyle = '#f4f4f2';
		c.fillRect(0, 0, size, size);
		brushed(c, 205, 50, 0.16);
		etch(c, '#171e1e');
	});
	const rough = canvas(size, size, (c) => {
		c.fillStyle = '#6a6a6a';
		c.fillRect(0, 0, size, size);
		brushed(c, 60, 110, 0.2);
		etch(c, '#dcdcdc');
	});
	const relief = canvas(size, size, (c) => {
		c.fillStyle = '#a8a8a8';
		c.fillRect(0, 0, size, size);
		brushed(c, 130, 70, 0.1);
		c.filter = 'blur(1.5px)';
		etch(c, '#000');
	});
	const lid = merge([slab(30, 0.9, 30, 1.8, 0.2), slab(27.4, 2.7, 27.4, 1.6, 0.62)]);
	const cap = new THREE.Group();
	cap.add(mesh(lid, material('#c6cbc8', 0.3, 1), 0, 1.4));
	const top = new THREE.Mesh(
		new THREE.PlaneGeometry(26.2, 26.2).rotateX(-Math.PI / 2),
		new THREE.MeshPhysicalMaterial({
			color: '#d2d6d3', metalness: 1, roughness: 0.9, anisotropy: 0.55, map: texture(color), roughnessMap: texture(rough, false),
			bumpMap: texture(relief, false), bumpScale: 2.2, polygonOffset: true, polygonOffsetFactor: -2,
		}),
	);
	top.position.y = 4.105;
	top.receiveShadow = true;
	cap.add(top);
	group.add(cap);

	// the lid floats up and leans towards the pointer
	let finger = null;
	const touch = zone(30, 5, 30, 0, 3, 0, { hover: (p) => (finger = p && p.clone().sub(group.position)) });
	group.add(touch);
	const update = (dt) => {
		cap.position.y = ease(cap.position.y, finger ? 1.1 : 0, 9, dt);
		cap.rotation.x = ease(cap.rotation.x, finger ? finger.z * 0.006 : 0, 9, dt);
		cap.rotation.z = ease(cap.rotation.z, finger ? -finger.x * 0.006 : 0, 9, dt);
	};
	return { group, touch, update };
}

/** A pressed steel shell with real openings. The front looks to +x. */
function shell(depth, w, h, openings) {
	const face = roundedRect(w, h, 0.9, -w / 2, 0);
	face.holes.push(...openings);
	const lip = roundedRect(w + 1.4, h + 1, 1.1, -w / 2 - 0.7, -0.2);
	lip.holes.push(...openings.map((o) => o.clone()));
	const front = extrude(face, 5, 0.14).translate(0, 0, depth / 2 - 5);
	const flange = extrude(lip, 0.5, 0.12).translate(0, 0, depth / 2 - 0.7);
	const hull = extrude(roundedRect(w - 0.1, h - 0.05, 0.9, -w / 2 + 0.05, 0), depth - 4.9, 0.2).translate(0, 0, -depth / 2);
	return merge([front, flange, hull]).rotateY(Math.PI / 2);
}

/** Springs and seams that are cut into the sheet metal of a socket. */
function stamping(w, h, columns) {
	const dark = [];
	const metal = [];
	for (const c of columns) {
		for (const s of [-1, 1]) dark.push(new THREE.BoxGeometry(8.5, 0.06, 0.3).translate(4, h + 0.03, c + s * 1.9));
		dark.push(new THREE.BoxGeometry(0.3, 0.06, 4.1).translate(-0.3, h + 0.03, c));
		metal.push(block(8, 0.5, 3.3, 0.2).rotateZ(0.05).translate(4.1, h - 0.28, c));
	}
	for (const s of [-1, 1]) {
		const z = (s * w) / 2;
		dark.push(new THREE.BoxGeometry(9, 0.3, 0.06).translate(3.5, h * 0.68, z + s * 0.03), new THREE.BoxGeometry(9, 0.3, 0.06).translate(3.5, h * 0.4, z + s * 0.03));
		dark.push(new THREE.BoxGeometry(0.3, h * 0.28 + 0.3, 0.06).translate(-1, h * 0.54, z + s * 0.03));
		metal.push(block(8, h * 0.24, 0.5, 0.2).translate(3.6, h * 0.42, z));
		// dovetailed seam towards the back
		dark.push(new THREE.BoxGeometry(0.2, h * 0.9, 0.05).translate(-9, h * 0.47, z + s * 0.03));
		dark.push(new THREE.BoxGeometry(3.4, 0.2, 0.05).translate(-9, h * 0.6, z + s * 0.03), new THREE.BoxGeometry(2.6, 0.2, 0.05).translate(-9, h * 0.35, z + s * 0.03));
	}
	// beads pressed into the back, which make the thin sheet stiff
	for (const s of [-1, 0, 1]) metal.push(block(5.4, 0.7, 1.1, 0.35).translate(-12.4, h - 0.42, s * w * 0.27));
	return { dark: merge(dark), metal: merge(metal) };
}

function sockets() {
	const group = new THREE.Group();
	const metal = sheet();
	const inside = material('#0b0e0e', 0.75);
	const add = (geometry, mat, x, y, z) => group.add(mesh(geometry, mat, x, y, z));

	const engrave = (text, height, x, y, z, turn = Math.PI / 2) => {
		const label = print(text, height, { align: 'center', color: '#2c3231', weight: 750, y });
		label.position.set(x, y, z);
		label.rotation.y = turn;
		group.add(label);
	};

	const usb = (z, color, name) => {
		const [w, h] = [28, 26];
		const holes = [3.2, 14.7].map((y) => roundedRect(21.5, 8.4, 0.5, -10.75, y, THREE.Path));
		add(shell(34, w, h, holes), metal, 98, 0.4, z);
		const { dark, metal: springs } = stamping(w, h, [-6, 6]);
		add(dark, inside, 98, 0.4, z);
		add(springs, metal, 98, 0.4, z);
		engrave(name, 3, 93.6, h + 0.46, z);
		for (const y of [3.2, 14.7]) {
			add(new THREE.BoxGeometry(0.2, 8.6, 21.6), inside, 110.2, y + 4.6, z);
			add(block(5, 2.5, 17.5, 0.25), material(color, 0.42), 112, y + 4.6, z);
			const contacts = [-6.2, -2.1, 2.1, 6.2].map((c) => block(4, 0.16, 1.7, 0.06).translate(112.4, y + 4.5, z + c));
			add(merge(contacts), gold(), 0, 0, 0);
		}
	};
	usb(-44, '#1766c4', 'USB 3');
	usb(-10, '#22282a', 'USB 2');

	const jack = new THREE.Path();
	[[-8, 3], [8, 3], [8, 14.5], [4.6, 14.5], [4.6, 17.2], [-4.6, 17.2], [-4.6, 14.5], [-8, 14.5]].forEach(([x, y], i) => (i ? jack.lineTo(x, y) : jack.moveTo(x, y)));
	jack.closePath();
	const eyes = [-9.4, 9.4].map((x) => roundedRect(3, 2.2, 0.4, x - 1.5, 18.4, THREE.Path));
	add(shell(36, 28, 23, [jack, ...eyes]), metal, 97.5, 0.4, 42);
	const { dark, metal: springs } = stamping(28, 23, [0]);
	add(dark, inside, 97.5, 0.4, 42);
	add(springs, metal, 97.5, 0.4, 42);
	engrave('LAN', 3, 93.1, 23.46, 42);
	add(new THREE.BoxGeometry(0.2, 16, 18), inside, 110.8, 10, 42);
	const wires = Array.from({ length: 8 }, (_, i) => new THREE.CylinderGeometry(0.2, 0.2, 5, 8).rotateZ(Math.PI / 2 - 0.45).translate(112.6, 13.4, 42 + (i - 3.5) * 1.35));
	add(merge(wires), gold(), 0, 0, 0);
	add(block(1, 1.9, 2.7, 0.2), glow('#41d47c', 2.5), 114.6, 18.9, 42 - 9.4);
	add(block(1, 1.9, 2.7, 0.2), glow('#ffab2e', 2.5), 114.6, 18.9, 42 + 9.4);

	// power, two displays and audio along the front edge
	const small = (x, outline, hole, w, h, name) => {
		outline.holes.push(hole);
		add(extrude(outline, 12, 0.18), metal, x, 0.25, 61.6);
		add(new THREE.BoxGeometry(w, 5, 0.2), inside, x, 3, 64);
		// the folded seam, two spring tongues and the name of the port
		const cuts = [new THREE.BoxGeometry(0.12, 0.05, 7.6).translate(0, 0, 8)];
		for (const s of [-1, 1]) for (const [a, b, c, d] of [[2.2, 0.14, 0, 9.6], [0.14, 3, 1.1, 8.1], [0.14, 3, -1.1, 8.1]]) cuts.push(new THREE.BoxGeometry(a, 0.05, b).translate(s * 3.2 + c, 0, d));
		add(merge(cuts), inside, x, h + 0.27, 61.6);
		engrave(name, 1.5, x, h + 0.3, 64.2, 0);
	};
	small(-86, roundedRect(15.5, 5.8, 2.6, -7.75, 0), roundedRect(13.6, 4, 1.9, -6.8, 0.9, THREE.Path), 13, 5.8, 'PWR IN');
	add(block(10, 0.9, 6.5, 0.3), plastic(), -86, 2.7, 69.4);
	const trapeze = (k) => [[-6.4 + k, 5.6 - k], [6.4 - k, 5.6 - k], [6.4 - k, 2.4 + k * 0.4], [4.8 - k * 0.7, k], [-4.8 + k * 0.7, k], [-6.4 + k, 2.4 + k * 0.4]];
	for (const x of [-56, -30]) {
		small(x, polygon(trapeze(0)), new THREE.Path(polygon(trapeze(0.75)).getPoints()), 11, 5.6, x < -40 ? 'DISP 0' : 'DISP 1');
		add(block(8.4, 0.9, 6.5, 0.25), plastic(), x, 2.7, 69.4);
	}
	const feet = [-94.6, -77.4, -63.2, -48.8, -37.2, -22.8].flatMap((x) => [63.5, 69].map((z) => [x, z]));
	group.add(repeat([[block(2.2, 0.5, 2, 0.2), tin()]], feet));
	add(merge([block(7.6, 7.4, 11, 0.5), block(8.4, 1, 6, 0.3)]), plastic(), 24.6, 0, 65.8);
	add(lathe([[1.75, 0], [3.1, 0], [3.1, 3], [2.85, 3.3], [1.95, 3.3], [1.75, 3.1], [1.75, 0]], 48).rotateX(Math.PI / 2), plastic(), 24.6, 3.8, 71.2);
	add(lathe([[1.2, 0], [1.75, 0], [1.75, 3.35], [1.45, 3.4], [1.2, 3.2], [1.2, 0]], 40).rotateX(Math.PI / 2), gold(), 24.6, 3.8, 71.2);
	return group;
}

/** The 40 header pins, with the tools printed next to them. */
function header(tools) {
	const group = new THREE.Group();
	const c = 0.7;
	const cell = extrude(polygon([[-3, -2.65 + c], [-3 + c, -2.65], [3 - c, -2.65], [3, -2.65 + c], [3, 2.65 - c], [3 - c, 2.65], [-3 + c, 2.65], [-3, 2.65 - c]]), 4, 0.16).rotateX(-Math.PI / 2);
	const pin = merge([block(1.2, 9, 1.2, 0.1, 1), new THREE.CylinderGeometry(0.28, 0.84, 0.9, 4).rotateY(Math.PI / 4).translate(0, 9.4, 0)]);
	const cup = lathe([[0.55, 0], [1.05, 0], [1, 0.12], [0.62, 0.16], [0.55, 0]], 20);
	const spots = Array.from({ length: 40 }, (_, i) => [-96 + (i >> 1) * 6, i % 2 ? -58.35 : -63.65]);
	const rows = repeat([[cell.translate(0, 0.35, 0), plastic()], [pin.translate(0, 2.8, 0), gold()], [cup.translate(0, 4.3, 0), material('#0a0c0c', 0.7)]], spots);
	group.add(rows);
	const pins = rows.children[1];
	tools.forEach((name, i) => {
		const label = print(name, 2.5, { align: 'right', weight: 700 });
		label.rotation.y = Math.PI / 2;
		label.position.set(-90 + i * 6, 0.12, -54);
		group.add(label);
	});

	// the pins of the chosen tool rise
	const tool = {
		chosen: -1,
		onHover: () => {},
		group,
		touch: zone(tools.length * 6, 9, 24, -90 + (tools.length - 1) * 3, 4, -54, {
			hover: (p) => tool.onHover(p ? clamp(Math.round((p.x + 90) / 6), 0, tools.length - 1) : -1),
		}),
		update(dt) {
			let moved = false;
			lifts.forEach((lift, i) => {
				const next = ease(lift, (i >> 1) - 1 === tool.chosen ? 4 : 0, 12, dt);
				if (Math.abs(next - lift) < 0.001) return;
				lifts[i] = next;
				moved = true;
				place(pins, i, spots[i][0], next, spots[i][1]);
			});
			if (moved) pins.instanceMatrix.needsUpdate = true;
		},
	};
	const lifts = spots.map(() => 0);
	group.add(tool.touch);
	return tool;
}

/** Fills the free areas with routing and parts, and remembers what the printing has to say about them. */
function population(traces) {
	const group = new THREE.Group();
	const notes = [];
	const rnd = random(20);
	const used = new Set();
	const key = (x, z) => `${Math.round(x / 1.5)},${Math.round(z / 1.5)}`;
	const free = (x, z, pad = 0) =>
		Math.abs(x) < SIZE.x - 5 && Math.abs(z) < SIZE.z - 4 && !used.has(key(x, z)) &&
		!RESERVED.some(([a, b, c, d]) => x > a - pad && x < b + pad && z > c - pad && z < d + pad);
	const block2 = (x, z, w, d, pad) => {
		for (let i = -w / 2 - pad; i <= w / 2 + pad; i += 1.4) for (let j = -d / 2 - pad; j <= d / 2 + pad; j += 1.4) used.add(key(x + i, z + j));
	};

	for (const { path } of BUSES) {
		for (let i = 1; i < path.length; i++) {
			const [a, b] = [path[i - 1], path[i]];
			const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
			for (let s = 0; s <= steps; s++) block2(a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps, 11, 11, 0);
		}
	}

	// bigger packages first, then small parts around them
	const big = [
		['U3', -84, -27.5, 21, 12, shield(21, 12)],
		['U5', -54, -30, 10, 10, chip(10, 10, ['PMU4', 'A2'], { quad: true })],
		['U7', -2, -30, 9, 9, chip(9, 9, ['CLK 25', 'B1'], { quad: true })],
		['U2', 71, -30, 12, 12, chip(12, 12, ['PHY 1G', 'LK 02'], { quad: true })],
		['U9', 12, 13, 7, 6, chip(7, 6, ['SPI', '512K'])],
		['U6', -88, 38, 15, 11, chip(15, 11, ['LPDDR4', 'LK8G-3200', 'DE'])],
		['U8', 70, 12, 8, 5.5, chip(8, 5.5, ['HUB 4'])],
		['U4', -54, 21, 7, 5, chip(7, 5, ['TVS'])],
		['Y1', 9, -26, 8, 4, crystal('54.000')],
		['Y2', 68, -46, 8, 4, crystal('25.000')],
		['L1', -68, -30, 5, 5, coil('4R7')],
		['L2', -68, -22.5, 5, 5, coil('2R2')],
		['C1', -90, 51.5, 6, 6, can()],
		['C2', -82.5, 51.5, 6, 6, can()],
		['C3', 9, 67, 6, 6, can()],
		['J3', 52, 13, 24, 5, flatSocket(22)],
	];
	for (const [name, x, z, w, d, layers] of big) {
		group.add(repeat(layers, [[x, z]], 0.6));
		block2(x, z, w, d, 2.4);
		notes.push({ name, x, z, w: w + 2.4, d: d + 1.6 });
	}

	const kinds = [['R', resistor()], ['C', capacitor()]];
	const spots = { R: [], C: [] };
	let number = { R: 10, C: 20 };
	for (let i = 0; i < 2600; i++) {
		const x = Math.round((rnd() * 2 - 1) * 70) * 1.5;
		const z = Math.round((rnd() * 2 - 1) * 45) * 1.5;
		const row = 2 + Math.floor(rnd() * 5);
		const turned = rnd() > 0.5;
		const kind = rnd() > 0.5 ? 'R' : 'C';
		for (let n = 0; n < row; n++) {
			const [px, pz] = turned ? [x + n * 3, z] : [x, z + n * 3];
			const reach = turned ? [[0, -1.5], [0, 0], [0, 1.5]] : [[-1.5, 0], [0, 0], [1.5, 0]];
			if (!reach.every(([a, b]) => free(px + a, pz + b, 1))) break;
			for (const ox of [-1.5, 0, 1.5]) for (const oz of [-1.5, 0, 1.5]) used.add(key(px + ox, pz + oz));
			spots[kind].push([px, pz, turned ? Math.PI / 2 : 0]);
			notes.push({ name: `${kind}${number[kind]++}`, x: px, z: pz, w: 4.6, d: 2.3, turned, small: true });
		}
	}
	for (const [kind, layers] of kinds) group.add(repeat(layers, spots[kind], 1));

	const lamps = [[-104, 24, '#4dff8f', 'ACT'], [-104, 28, '#ff4a30', 'PWR']];
	for (const [x, z, color, name] of lamps) {
		group.add(repeat(lamp(color), [[x, z]]));
		notes.push({ name, x, z, w: 4, d: 2.6 });
	}

	const vias = [];
	const turns = [[1, 0], [0.707, 0.707], [0, 1], [-0.707, 0.707], [-1, 0], [-0.707, -0.707], [0, -1], [0.707, -0.707]];
	for (let i = 0; i < 1500; i++) {
		let [x, z] = [(rnd() * 2 - 1) * SIZE.x, (rnd() * 2 - 1) * SIZE.z];
		if (!free(x, z)) continue;
		let dir = Math.floor(rnd() * 8);
		const points = [[x, z]];
		for (let s = 0; s < 4; s++) {
			const steps = 2 + Math.floor(rnd() * 9);
			let moved = 0;
			while (moved < steps && free(x + turns[dir][0] * 1.5, z + turns[dir][1] * 1.5)) {
				x += turns[dir][0] * 1.5;
				z += turns[dir][1] * 1.5;
				used.add(key(x, z));
				moved++;
			}
			if (moved) points.push([x, z]);
			if (moved < steps) break;
			dir = (dir + (rnd() > 0.5 ? 1 : 7)) % 8;
		}
		if (points.length < 2) continue;
		traces.line(points, 0.3);
		vias.push(points[0], points.at(-1));
	}
	return { group, vias, notes };
}

const PAINT = { pour: COLOR.pour, mask: COLOR.mask, silk: 'rgba(233,241,234,.9)' };
/** The same as heights: copper lies under the mask as a step, ink on top of it as a thin layer. */
const RELIEF = { pour: '#8c8c8c', mask: '#3c3c3c', silk: '#b4b4b4' };

/** Paints the copper areas under the solder mask and the printing on top of it. */
function surface(traces, notes, vias, detail, ink) {
	const k = detail; // pixels per unit
	const [w, h] = [SIZE.x * 2 * k, SIZE.z * 2 * k];
	return canvas(w, h, (c) => {
		c.fillStyle = ink.pour;
		c.fillRect(0, 0, w, h);
		c.scale(k, k);
		c.translate(SIZE.x, SIZE.z);
		// a gap around everything that is not connected to the copper area
		c.strokeStyle = c.fillStyle = ink.mask;
		c.lineJoin = 'round';
		for (const { points, width } of traces.lines) {
			c.lineWidth = width + 1.1;
			c.beginPath();
			points.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
			c.stroke();
		}
		for (const n of notes) {
			const [a, b] = n.turned ? [n.d, n.w] : [n.w, n.d];
			c.fillRect(n.x - a / 2, n.z - b / 2, a, b);
		}
		for (const [x, z] of vias) {
			c.beginPath();
			c.arc(x, z, 1, 0, 7);
			c.fill();
		}
		c.fillRect(-SIZE.x, -SIZE.z, SIZE.x * 2, 1.6);
		c.fillRect(-SIZE.x, SIZE.z - 1.6, SIZE.x * 2, 1.6);
		c.fillRect(-SIZE.x, -SIZE.z, 1.6, SIZE.z * 2);
		c.fillRect(SIZE.x - 1.6, -SIZE.z, 1.6, SIZE.z * 2);

		c.strokeStyle = c.fillStyle = ink.silk;
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		for (const n of notes) {
			const [a, b] = n.turned ? [n.d, n.w] : [n.w, n.d];
			c.lineWidth = n.small ? 0.1 : 0.2;
			if (n.small) {
				// two short lines beside the part, as on a dense board
				c.beginPath();
				if (n.turned) c.moveTo(n.x - 1, n.z - 0.6), c.lineTo(n.x - 1, n.z + 0.6), c.moveTo(n.x + 1, n.z - 0.6), c.lineTo(n.x + 1, n.z + 0.6);
				else c.moveTo(n.x - 0.6, n.z - 1), c.lineTo(n.x + 0.6, n.z - 1), c.moveTo(n.x - 0.6, n.z + 1), c.lineTo(n.x + 0.6, n.z + 1);
				c.stroke();
				continue;
			}
			c.strokeRect(n.x - a / 2, n.z - b / 2, a, b);
			c.font = font(1.7, 600, false);
			c.fillText(n.name, n.x - a / 2 + 1.3, n.z - b / 2 - 1.1);
		}
		c.textAlign = 'left';
		c.font = font(1.9, 700);
		c.fillText('LK-1 rev 3.0', 57, 67.4);
		c.font = font(1.5, 500, false);
		c.fillText('Designed in Stuttgart, 2026', 57, 69.6);
	});
}

function body(ctx, heights) {
	const outline = roundedRect(SIZE.x * 2, SIZE.z * 2, 8);
	for (const [x, z] of HOLES) outline.holes.push(new THREE.Path().absarc(x, -z, 2.7, 0, Math.PI * 2, true));
	const g = extrude(outline, 3.2, 0.12, 24).rotateX(-Math.PI / 2).translate(0, -3.2, 0);
	const uv = g.attributes.uv;
	const p = g.attributes.position;
	for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (SIZE.x * 2) + 0.5, 0.5 - p.getZ(i) / (SIZE.z * 2));
	const relief = texture(heights, false);
	relief.format = THREE.RedFormat;
	const top = finish(
		new THREE.MeshPhysicalMaterial({
			map: texture(ctx), bumpMap: relief, bumpScale: 2.4, roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.28, envMapIntensity: 0.8,
		}),
		{ gloss: 0.16, relief: 0.01, scale: 1.6 },
	);
	const edge = finish(new THREE.MeshStandardMaterial({ color: '#8d8a5f', roughness: 0.75 }), { gloss: 0.4, relief: 0.05, layers: true });
	const board = mesh(g, [top, edge]);
	const rings = HOLES.map(([x, z]) => new THREE.RingGeometry(2.7, 4.6, 48).rotateX(-Math.PI / 2).translate(x, 0.03, z));
	const dots = HOLES.flatMap(([x, z]) => Array.from({ length: 12 }, (_, i) => [x + Math.cos((i / 6) * Math.PI) * 5.2, z + Math.sin((i / 6) * Math.PI) * 5.2]));
	return [board, mesh(merge(rings), gold()), dots];
}

export async function createBoard(tools, detail) {
	const group = new THREE.Group();
	const traces = new Traces();
	for (const { to, lanes, path } of BUSES) traces.bus(path, lanes, CHANNELS.indexOf(to));
	const { group: parts, vias, notes } = population(traces);
	await rest();
	const { mesh: copper, uniforms } = traces.build(CHANNELS.length);
	await rest();
	const paint = surface(traces, notes, vias, detail, PAINT);
	await rest();
	const relief = surface(traces, notes, vias, detail / 2, RELIEF);
	await rest();
	const [board, rings, stitching] = body(paint, relief);
	await rest();

	// rows of vias along the edge tie the copper areas together
	for (let x = -98; x < 106; x += 3) for (const z of [-70.4, 70.4]) if (z < 0 || x < 55 || x > 81) stitching.push([x, z]);
	const dots = [...traces.pads, ...vias, ...stitching];
	const via = lathe([[0.2, -0.3], [0.2, 0.06], [0.28, 0.1], [0.5, 0.1], [0.56, 0.03]], 16);
	const vias3d = instances(via, gold(), dots.length);
	vias3d.material.side = THREE.DoubleSide;
	dots.forEach(([x, z], i) => place(vias3d, i, x, 0.01, z));
	vias3d.castShadow = false;

	const posts = repeat([[lathe([[0, -13], [3.2, -13], [3.4, -12.8], [3.4, -3.4], [3.2, -3.2], [0, -3.2]], 6), gold()]], HOLES);
	await rest();
	const chipset = processor();
	await rest();
	const tool = header(tools);
	await rest();
	const ports = sockets();
	await rest();
	group.add(posts, board, rings, copper, vias3d, chipset.group, ports, tool.group, parts, repeat(screw(), HOLES));

	const powers = CHANNELS.map(() => 0);
	return {
		group,
		tool,
		zones: [chipset.touch, tool.touch],
		/** `focus` names the station in view; `all` lights every bus for the overview. */
		update(time, dt, focus, all) {
			uniforms.uTime.value = time;
			chipset.update(dt);
			tool.update(dt);
			CHANNELS.forEach((name, i) => {
				const target = name === focus ? 1 + all : Math.max(all, 0.15);
				powers[i] += (target - powers[i]) * clamp(dt * 3);
				uniforms.uPower.value[i] = powers[i];
			});
		},
	};
}
