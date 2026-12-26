import * as THREE from 'three';
import {
	COLOR, block, canvas, clamp, font, gold, instances, material, merge, mesh, place, random, roundedRect, silkscreen,
	slab, steel, texture,
} from './kit.js';
import { Traces } from './traces.js';

export const SIZE = { x: 110, z: 72 };
export const CHIP = { x: -28, z: -4 };

/** Areas that stay free of loose parts: x from, x to, z from, z to. */
const RESERVED = [
	[-48, -8, -24, 16], // processor
	[-100, 22, -70, -37], // header pins and their labels
	[18, 62, -60, -20], // watchtime
	[0, 76, -18, 7], // job search
	[26, 81, 18, 64], // homelab
	[-24, 22, 23, 64], // imax
	[-76, -29, 25, 62], // westwing
	[-104, -60, -18, 19], // chat
	[80, 111, -62, 60], // sockets
	[-110, -94, -72, -56], [-110, -94, 56, 72], [33, 47, -72, -58], [33, 47, 58, 72], // screw holes
	[-100, -72, 58, 73], [-70, -16, 63, 73], [19, 30, 58, 73],
];

/** The bus from the processor to every station. The order gives the pulse channel. */
const BUSES = [
	{ to: 'watchtime', lanes: 7, path: [[-20, -20], [-20, -30], [-9, -41], [22, -41]] },
	{ to: 'jobs', lanes: 8, path: [[-12, -6], [4, -6]] },
	{ to: 'homelab', lanes: 9, path: [[-12, 6], [6, 6], [20, 20], [20, 34], [30, 44]] },
	{ to: 'imax', lanes: 7, path: [[-19, 12], [-19, 16], [-8, 27]] },
	{ to: 'westwing', lanes: 7, path: [[-37, 12], [-37, 17], [-48, 28]] },
	{ to: 'chat', lanes: 7, path: [[-44, -2], [-64, -2]] },
	{ to: 'stack', lanes: 9, path: [[-34, -20], [-34, -61]] },
	{ to: 'homelab', lanes: 5, path: [[74, 42], [86, 42]] },
];
export const CHANNELS = ['watchtime', 'jobs', 'homelab', 'imax', 'westwing', 'chat', 'stack'];

function body() {
	const shape = roundedRect(SIZE.x * 2, SIZE.z * 2, 8);
	const holes = [[-102, -64], [-102, 64], [40, -66.8], [40, 66.8]];
	for (const [x, z] of holes) {
		shape.holes.push(new THREE.Path().absarc(x, -z, 2.7, 0, Math.PI * 2, true));
	}
	const g = new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: false, curveSegments: 20 });
	g.rotateX(-Math.PI / 2).translate(0, -3, 0);
	const board = mesh(g, [material(COLOR.mask, 0.5, 0, { envMapIntensity: 0.55 }), material('#a9a27a', 0.8)]);
	board.castShadow = false;

	const rings = merge(
		holes.map(([x, z]) => new THREE.RingGeometry(2.7, 4.3, 40).rotateX(-Math.PI / 2).translate(x, 0.06, z)),
	);
	const ring = mesh(rings, gold());
	ring.castShadow = false;
	return [board, ring];
}

/** The processor. Its metal lid carries the name, etched like a part marking. */
function processor() {
	const group = new THREE.Group();
	group.position.set(CHIP.x, 0, CHIP.z);
	group.add(mesh(slab(34, 1.5, 34, 1), material('#0a3b37', 0.5)));

	const rim = [];
	for (let i = 0; i < 26; i++) {
		const p = -15.6 + i * 1.25;
		rim.push([p, -15.8], [p, 15.8], [-15.8, p], [15.8, p]);
	}
	const pads = instances(new THREE.BoxGeometry(0.55, 0.1, 0.55), gold(), rim.length);
	rim.forEach(([x, z], i) => place(pads, i, x, 1.52, z));
	pads.castShadow = false;
	group.add(pads);

	const size = 1536;
	const r = random(7);
	const grain = canvas(size, size, (c) => {
		c.fillStyle = '#7d7d7d';
		c.fillRect(0, 0, size, size);
		for (let i = 0; i < 2600; i++) {
			const v = 105 + r() * 60;
			c.fillStyle = `rgba(${v},${v},${v},.35)`;
			c.fillRect(r() * size - 300, r() * size, 200 + r() * 900, 1 + r() * 1.5);
		}
	});
	const etch = (ctx, ink) => {
		ctx.fillStyle = ink;
		ctx.textBaseline = 'alphabetic';
		const line = (text, y, width, weight = 900) => {
			ctx.font = font(100, weight);
			const px = (100 * width) / ctx.measureText(text).width;
			ctx.font = font(px, weight);
			ctx.fillText(text, 130, y);
			return px;
		};
		line('LUCAS', 560, 1276);
		line('KELLER', 850, 1276);
		ctx.font = font(74, 700);
		ctx.fillText('Full-stack developer', 134, 1080);
		ctx.font = font(74, 500);
		ctx.fillText('Automation, DevOps, AI', 134, 1184);
		ctx.fillText('Stuttgart', 134, 1288);
		ctx.beginPath();
		ctx.arc(1366, 1262, 34, 0, Math.PI * 2);
		ctx.fill();
	};
	const color = canvas(size, size, (c) => {
		c.fillStyle = '#ffffff';
		c.fillRect(0, 0, size, size);
		etch(c, '#1c2625');
	});
	const relief = canvas(size, size, (c) => {
		c.drawImage(grain.canvas, 0, 0);
		etch(c, '#000');
	});
	etch(grain, '#e8e8e8');

	const metal = { color: '#d3d8d4', metalness: 1, envMapIntensity: 1.15 };
	const lid = mesh(slab(27.6, 2.6, 27.6, 1.6, 0.5), material(metal.color, 0.42, 1, { envMapIntensity: 1.15 }), 0, 1.5);
	const top = new THREE.Mesh(
		new THREE.PlaneGeometry(26.4, 26.4).rotateX(-Math.PI / 2),
		new THREE.MeshStandardMaterial({
			...metal,
			map: texture(color),
			roughness: 0.84,
			roughnessMap: texture(grain, false),
			bumpMap: texture(relief, false),
			bumpScale: 1.4,
			polygonOffset: true,
			polygonOffsetFactor: -2,
		}),
	);
	top.position.y = 4.105;
	top.receiveShadow = true;
	group.add(lid, top);
	return group;
}

function sockets() {
	const group = new THREE.Group();
	const shell = [];
	const dark = [];
	const usb = (z, tongue) => {
		shell.push(block(32, 26, 27, 0.8).translate(98, 0, z));
		for (const y of [3, 14.5]) {
			dark.push(block(1, 8.6, 21, 0.3).translate(113.7, y, z));
			group.add(mesh(block(1.4, 2.4, 17, 0.2), material(tongue, 0.5), 113.8, y + 4.4, z));
		}
	};
	// spring tabs and seams, stamped into the shells
	for (const [z, d] of [[-44, 27], [-10, 27], [42, 28]]) {
		for (const s of [-1, 1]) {
			dark.push(new THREE.BoxGeometry(9, 0.1, 0.4).translate(101, z === 42 ? 23.02 : 26.02, z + s * d * 0.3 - 2));
			dark.push(new THREE.BoxGeometry(9, 0.1, 0.4).translate(101, z === 42 ? 23.02 : 26.02, z + s * d * 0.3 + 2));
			dark.push(new THREE.BoxGeometry(0.4, 0.1, 4.4).translate(96.5, z === 42 ? 23.02 : 26.02, z + s * d * 0.3));
		}
		for (const s of [-1, 1]) dark.push(new THREE.BoxGeometry(0.4, 9, 0.1).translate(98 + s * 2.4, 13, z + d / 2 + 0.02));
		dark.push(new THREE.BoxGeometry(5.2, 0.4, 0.1).translate(98, 17.5, z + d / 2 + 0.02));
	}
	usb(-44, '#1668b8');
	usb(-10, COLOR.graphite);
	shell.push(block(34, 23, 28, 0.8).translate(98, 0, 42));
	dark.push(block(1, 15, 20, 0.3).translate(114.7, 3.5, 42));
	// power, two displays and audio along the front edge
	shell.push(block(15, 5.6, 12, 2.4, 4).translate(-86, 0, 67.5));
	dark.push(block(11.5, 2.8, 1, 0.8).translate(-86, 1.4, 73.2));
	for (const x of [-56, -30]) {
		shell.push(block(13, 5.6, 11, 1).translate(x, 0, 68));
		dark.push(block(10, 2.8, 1, 0.4).translate(x, 1.4, 73.2));
	}
	group.add(mesh(merge(shell), steel()), mesh(merge(dark), material('#0a0d0d', 0.8)));
	group.add(mesh(block(7.4, 7.4, 12, 0.5), material(COLOR.chip, 0.6), 24.6, 0, 67));
	const barrel = new THREE.CylinderGeometry(3, 3, 3, 32).rotateX(Math.PI / 2);
	group.add(mesh(barrel, material(COLOR.chip, 0.5), 24.6, 3.7, 74));
	return group;
}

/** The 40 header pins, with the tools printed next to them. */
function header(tools) {
	const group = new THREE.Group();
	group.add(mesh(block(120, 4, 11.4, 0.4), material(COLOR.chip, 0.55), -39, 0, -61));
	const pin = merge([
		new THREE.BoxGeometry(1.15, 9, 1.15).translate(0, 4.5, 0),
		new THREE.ConeGeometry(0.81, 1.1, 4).rotateY(Math.PI / 4).translate(0, 9.55, 0),
	]);
	const pins = instances(pin, gold(), 40);
	for (let i = 0; i < 40; i++) place(pins, i, -96 + (i >> 1) * 6, 3, i % 2 ? -58.4 : -63.6);
	group.add(pins);
	tools.forEach((name, i) => {
		const label = silkscreen(name, 2.5, { align: 'right', weight: 700 });
		label.rotation.y = Math.PI / 2;
		label.position.set(-90 + i * 6, 0.12, -54);
		group.add(label);
	});
	return group;
}

/** Fills the free areas with thin routing and small parts. */
function population(traces) {
	const group = new THREE.Group();
	const rnd = random(20);
	const used = new Set();
	const key = (x, z) => `${Math.round(x / 1.5)},${Math.round(z / 1.5)}`;
	const free = (x, z, pad = 0) =>
		Math.abs(x) < SIZE.x - 5 && Math.abs(z) < SIZE.z - 4 && !used.has(key(x, z)) &&
		!RESERVED.some(([a, b, c, d]) => x > a - pad && x < b + pad && z > c - pad && z < d + pad);

	for (const { path } of BUSES) {
		for (let i = 1; i < path.length; i++) {
			const [a, b] = [path[i - 1], path[i]];
			const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
			for (let s = 0; s <= steps; s++) {
				for (let ox = -6; ox <= 6; ox += 1.5) {
					for (let oz = -6; oz <= 6; oz += 1.5) {
						used.add(key(a[0] + ((b[0] - a[0]) * s) / steps + ox, a[1] + ((b[1] - a[1]) * s) / steps + oz));
					}
				}
			}
		}
	}

	// bigger packages first, then resistors and capacitors around them
	const chips = [[-84, -27.5, 22, 12], [-2, -30, 9, 9], [70, -30, 11, 11], [12, 13, 7, 7], [-54, -30, 9, 9], [-88, 40, 13, 13], [70, 12, 9, 6], [-54, 21, 7, 5]];
	const packages = [];
	const legs = [];
	for (const [x, z, w, d] of chips) {
		packages.push(block(w, 2, d, 0.35).translate(x, 0.2, z));
		for (let i = 1; i < d - 0.5; i += 1.3) legs.push([x - w / 2 - 0.5, z - d / 2 + i], [x + w / 2 + 0.5, z - d / 2 + i]);
		for (let i = -w / 2 - 3; i <= w / 2 + 3; i += 1.4) {
			for (let j = -d / 2 - 2; j <= d / 2 + 2; j += 1.4) used.add(key(x + i, z + j));
		}
	}
	group.add(mesh(merge(packages), material(COLOR.chip, 0.62)));
	const leg = instances(new THREE.BoxGeometry(1.3, 0.35, 0.6), steel(), legs.length);
	legs.forEach(([x, z], i) => place(leg, i, x, 0.25, z));
	group.add(leg);

	const parts = { resistor: [], capacitor: [] };
	for (let i = 0; i < 900; i++) {
		const x = Math.round((rnd() * 2 - 1) * 70) * 1.5;
		const z = Math.round((rnd() * 2 - 1) * 45) * 1.5;
		const row = 1 + Math.floor(rnd() * 4);
		const turned = rnd() > 0.5;
		const kind = rnd() > 0.45 ? 'resistor' : 'capacitor';
		for (let n = 0; n < row; n++) {
			const [px, pz] = turned ? [x + n * 3, z] : [x, z + n * 3];
			if (!free(px, pz, 1) || !free(px + 1.5, pz, 1) || !free(px, pz + 1.5, 1)) break;
			for (const ox of [-1.5, 0, 1.5]) for (const oz of [-1.5, 0, 1.5]) used.add(key(px + ox, pz + oz));
			parts[kind].push([px, pz, turned ? Math.PI / 2 : 0]);
		}
	}
	const ends = merge([
		new THREE.BoxGeometry(0.55, 1, 1.3).translate(-1.05, 0.5, 0),
		new THREE.BoxGeometry(0.55, 1, 1.3).translate(1.05, 0.5, 0),
	]);
	const middle = new THREE.BoxGeometry(1.6, 0.96, 1.24).translate(0, 0.5, 0);
	for (const [kind, color] of [['resistor', COLOR.chip], ['capacitor', '#a88b62']]) {
		const list = parts[kind];
		const [a, b] = [instances(ends, steel(), list.length), instances(middle, material(color, 0.6), list.length)];
		list.forEach(([x, z, ry], i) => {
			place(a, i, x, 0, z, { ry });
			place(b, i, x, 0, z, { ry });
		});
		group.add(a, b);
	}

	const vias = [];
	const turns = [[1, 0], [0.707, 0.707], [0, 1], [-0.707, 0.707], [-1, 0], [-0.707, -0.707], [0, -1], [0.707, -0.707]];
	for (let i = 0; i < 520; i++) {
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
		traces.line(points, 0.32);
		vias.push(points[0], points.at(-1));
	}
	return [group, vias];
}

export function createBoard(tools) {
	const group = new THREE.Group();
	const traces = new Traces();
	for (const { to, lanes, path } of BUSES) traces.bus(path, lanes, CHANNELS.indexOf(to));
	const [parts, vias] = population(traces);
	const { mesh: copper, uniforms } = traces.build(CHANNELS.length);

	const dots = [...traces.pads, ...vias];
	const pad = instances(new THREE.RingGeometry(0.2, 0.55, 14).rotateX(-Math.PI / 2), gold(), dots.length);
	dots.forEach(([x, z], i) => place(pad, i, x, 0.075, z));
	pad.castShadow = false;

	group.add(...body(), copper, pad, processor(), sockets(), header(tools), parts);

	const powers = CHANNELS.map(() => 0);
	return {
		group,
		/** `focus` names the station in view; `all` lights every bus for the overview. */
		update(time, dt, focus, all) {
			uniforms.uTime.value = time;
			CHANNELS.forEach((name, i) => {
				const target = Math.max(all, name === focus ? 1 : 0.12);
				powers[i] += (target - powers[i]) * clamp(dt * 3);
				uniforms.uPower.value[i] = powers[i];
			});
		},
	};
}
