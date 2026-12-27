import * as THREE from 'three';
import {
	COLOR, block, canvas, clamp, display, ease, extrude, finish, font, glow, gold, instances, lathe, material, merge, mesh, mix,
	movingDisplay, place, plastic, polygon, print, random, repeat, rest, roundedRect, sheet, slab, smooth, steel, texture, tin, wire, zone,
} from './kit.js';

const PAPER = '#f4f3ec';

/** Prints the project's name and outline on the board, like a part's marking. */
function footprint(group, name, w, d, height = 2.6) {
	const line = 0.2;
	const cut = 8;
	const bars = [
		new THREE.PlaneGeometry(w - cut, line).translate(cut / 2, d / 2, 0),
		new THREE.PlaneGeometry(w, line).translate(0, -d / 2, 0),
		new THREE.PlaneGeometry(line, d - cut).translate(-w / 2, -cut / 2, 0),
		new THREE.PlaneGeometry(line, d).translate(w / 2, 0, 0),
		new THREE.PlaneGeometry(Math.hypot(cut, cut), line).rotateZ(Math.PI / 4).translate(-w / 2 + cut / 2, d / 2 - cut / 2, 0),
	];
	const outline = new THREE.Mesh(merge(bars).rotateX(-Math.PI / 2), material(COLOR.silk, 0.8));
	outline.position.y = 0.05;
	outline.receiveShadow = true;
	const label = print(name, height);
	label.position.x = -w / 2 + 1;
	label.position.z = d / 2 - height * 0.72;
	group.add(outline, label);
}

/** Small cap screws, for everything that is bolted together. */
function bolts(spots, size = 0.5) {
	const head = lathe([[0, 0], [1, 0], [1, 0.55], [0.85, 0.72], [0.5, 0.72], [0.5, 0.35], [0, 0.35]], 20).scale(size, size, size);
	return repeat([[head, steel()]], spots);
}

/** One gold pin per second on the page; the display shows the time like the product's counter. */
function watchtime() {
	const group = new THREE.Group();
	footprint(group, 'Watchtime Tracker', 42, 38);
	const base = new THREE.Group();
	base.position.set(0, 0, -2);
	group.add(base);
	base.add(mesh(lathe([[0, 0], [15.2, 0], [15.6, 0.3], [15.6, 0.7], [15.2, 1], [15.2, 1.2], [16, 1.6], [16, 2.5], [15.6, 2.9], [14.7, 2.9], [14.5, 2.7], [12.3, 2.7], [12.1, 2.9], [0, 2.9]], 128), material('#1b2021', 0.36, 0.75)));
	const knurl = Array.from({ length: 150 }, (_, i) => [Math.cos((i / 75) * Math.PI) * 15.98, Math.sin((i / 75) * Math.PI) * 15.98, (-i / 75) * Math.PI, 1.72]);
	base.add(repeat([[block(0.22, 0.7, 0.3, 0.08, 1), material('#2c3334', 0.3, 0.85)]], knurl));
	base.add(mesh(lathe([[14.72, 2.88], [14.95, 2.98], [15.2, 2.88]], 128), gold()));

	const dial = canvas(1024, 1024, (c) => {
		c.translate(512, 512);
		c.fillStyle = COLOR.silk;
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		for (let i = 0; i < 60; i++) {
			c.save();
			c.rotate((i / 60) * Math.PI * 2);
			c.globalAlpha = i % 5 ? 0.45 : 1;
			c.fillRect(-2, -486, i % 5 ? 3 : 5, i % 5 ? 14 : 26);
			if (i % 5 === 0) {
				c.translate(0, -432);
				c.rotate((-i / 60) * Math.PI * 2);
				c.font = font(38, 700);
				c.fillText(String(i || 60), 0, 0);
			}
			c.restore();
		}
	});
	const face = new THREE.Mesh(new THREE.CircleGeometry(12, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: texture(dial), transparent: true, roughness: 0.6, depthWrite: false }));
	face.position.y = 2.93;
	face.receiveShadow = true;
	base.add(face);

	const ring = Array.from({ length: 60 }, (_, i) => {
		const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
		return [Math.cos(a) * 13.4, Math.sin(a) * 13.4];
	});
	base.add(repeat([[lathe([[0.44, 2.7], [0.44, 3.02], [0.5, 3.08], [0.6, 3.08], [0.64, 3], [0.64, 2.7]], 16), steel()]], ring));
	const pins = instances(lathe([[0.42, -1], [0.42, 0.9], [0.36, 0.98], [0.24, 1], [0, 1]], 16), gold(), 60);
	const heights = Array(60).fill(0);
	base.add(pins);

	const screen = canvas(1280, 760);
	const map = texture(screen);
	const stand = new THREE.Group();
	stand.position.set(0, 3.3, 0.4);
	stand.rotation.x = -0.42;
	stand.add(mesh(extrude(roundedRect(15.6, 9.9, 1.1), 1.3, 0.22, 16).translate(0, 5.4, -1.2), material('#2a3031', 0.3, 0.85)));
	stand.add(mesh(extrude(roundedRect(15, 9.3, 0.85), 0.16, 0.05, 16).translate(0, 5.4, 0.08), material('#050707', 0.12)));
	const glass = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 8.43), display(map, 1.05));
	glass.position.set(0, 5.4, 0.27);
	stand.add(glass);
	base.add(stand);
	base.add(mesh(merge([block(5, 3.6, 2.4, 0.5).rotateX(-0.42).translate(0, 2.7, -0.4), slab(9, 0.7, 6, 1.4, 0.2).translate(0, 2.85, 0)]), steel()));
	base.add(bolts([[-3.6, 2, 0, 3.5], [3.6, 2, 0, 3.5]], 0.42));

	let seconds = 0;
	let running = true;
	let drawn = '';
	let finger = null;
	const draw = () => {
		const s = Math.floor(seconds);
		const text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
		if (drawn === text + running) return;
		drawn = text + running;
		const c = screen;
		const g = c.createLinearGradient(0, 0, 0, 760);
		g.addColorStop(0, '#0b2a27');
		g.addColorStop(1, '#050f0e');
		c.fillStyle = g;
		c.fillRect(0, 0, 1280, 760);
		c.fillStyle = PAPER;
		c.font = font(330, 850);
		c.textAlign = 'center';
		c.fillText(text, 640, 430);
		c.font = font(50, 600, false);
		c.fillStyle = 'rgba(244,243,236,.7)';
		c.fillText(running ? 'watched on this page' : 'paused', 640, 535);
		c.fillStyle = 'rgba(244,243,236,.16)';
		c.beginPath();
		c.roundRect(120, 616, 1040, 26, 13);
		c.fill();
		c.fillStyle = COLOR.signal;
		c.beginPath();
		c.roundRect(120, 616, Math.max(26, (1040 * (s % 60)) / 59), 26, 13);
		c.fill();
		map.needsUpdate = true;
	};
	draw();

	const touch = zone(34, 9, 34, 0, 4.5, -2, {
		hover: (p) => (finger = p && (Math.atan2(p.x, -(p.z + 2)) / (Math.PI * 2)) * 60),
		press: () => 'trigger',
	});
	group.add(touch);

	return {
		group,
		zones: [touch],
		get seconds() {
			return Math.floor(seconds);
		},
		set seconds(v) {
			seconds = v;
		},
		tick(dt) {
			if (running) seconds += dt;
		},
		trigger() {
			running = !running;
			return running ? 'Pause the counter' : 'Resume the counter';
		},
		update(time, dt) {
			draw();
			const now = Math.floor(seconds) % 60;
			ring.forEach(([x, z], i) => {
				const away = finger === null ? 30 : Math.abs(((i - finger + 90) % 60) - 30);
				const wave = 3.4 * Math.exp((-away * away) / 9);
				heights[i] = ease(heights[i], (i < now ? 3.6 : i === now ? 3.6 + (running ? 2.2 : 0) : 0) + wave, 12, dt);
				place(pins, i, x, 2.5 + heights[i], z, { sy: Math.max(1, heights[i]) });
			});
			pins.instanceMatrix.needsUpdate = true;
		},
	};
}

/** Postings run through the model on a belt. Most drop out, a few come through in gold. */
function jobs() {
	const COUNT = 84;
	const group = new THREE.Group();
	footprint(group, 'job-search', 70, 21, 2.4);
	const belt = new THREE.Group();
	belt.position.z = -2.2;
	group.add(belt);

	const alloy = material('#aab1af', 0.34, 0.95);
	const rail = polygon([[-0.7, 0], [0.7, 0], [0.7, 0.9], [0.35, 0.9], [0.35, 1.5], [0.7, 1.5], [0.7, 3], [0.45, 3.2], [-0.45, 3.2], [-0.7, 3], [-0.7, 1.5], [-0.35, 1.5], [-0.35, 0.9], [-0.7, 0.9]]);
	const rails = [-6.1, 6.1].map((z) => extrude(rail, 66, 0.07).rotateY(Math.PI / 2).translate(-33, 0.3, z));
	belt.add(mesh(merge(rails), alloy));
	const feet = [-30, -16, 10, 28].flatMap((x) => [-7.3, 7.3].map((z) => [x, z]));
	belt.add(repeat([[slab(3.4, 0.5, 2.2, 0.4, 0.12), alloy]], feet), bolts(feet.map(([x, z]) => [x, z * 1.03, 0, 0.45]), 0.5));
	const rolls = [];
	for (let x = -31.6; x < 32; x += 2.1) rolls.push([x, 0]);
	belt.add(repeat([[new THREE.CylinderGeometry(0.72, 0.72, 11.2, 20).rotateX(Math.PI / 2).translate(0, 1.25, 0), steel()]], rolls));
	const rubber = canvas(256, 256, (c) => {
		c.fillStyle = '#26292a';
		c.fillRect(0, 0, 256, 256);
		for (let i = 0; i < 16; i++) {
			c.fillStyle = i % 2 ? '#1c1f20' : '#2f3334';
			c.fillRect(i * 16, 0, 9, 256);
		}
		c.fillStyle = '#c9a24e';
		c.fillRect(0, 10, 150, 4);
		c.fillRect(0, 242, 150, 4);
	});
	const weave = texture(rubber);
	weave.wrapS = THREE.RepeatWrapping;
	weave.repeat.set(9, 1);
	const band = mesh(new THREE.BoxGeometry(64, 0.24, 10.6), finish(new THREE.MeshStandardMaterial({ map: weave, bumpMap: weave, bumpScale: 1.5, roughness: 0.82 })), 0, 2.15);
	belt.add(band);

	// the model: a milled housing with cooling fins, light curtains at both openings and a row of status lamps
	const gate = new THREE.Group();
	gate.position.x = -3;
	const arch = roundedRect(17, 10.6, 1.3, -8.5, 0.2);
	arch.holes.push(roundedRect(11.4, 5.4, 0.5, -5.7, 1.5, THREE.Path));
	gate.add(mesh(extrude(arch, 15, 0.35, 8).translate(0, 0, -7.5).rotateY(Math.PI / 2), material('#191e1f', 0.36, 0.7)));
	const fins = [];
	for (let i = 0; i < 8; i++) for (const s of [-1, 1]) fins.push([(i - 3.5) * 1.55, s * 8.75]);
	gate.add(repeat([[block(0.5, 6.6, 1.1, 0.12, 2).translate(0, 2.6, 0), material('#2a3132', 0.34, 0.85)]], fins));
	gate.add(mesh(slab(13, 1, 14.6, 1, 0.3), alloy, 0, 10.6), bolts([[-5.6, -6.4, 0, 11.55], [5.6, -6.4, 0, 11.55], [-5.6, 6.4, 0, 11.55], [5.6, 6.4, 0, 11.55]], 0.45));
	const label = print('LLM', 4.6, { align: 'center', color: '#131a1a', weight: 900, y: 11.63 });
	gate.add(label);
	const light = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffb648', emissiveIntensity: 4 });
	const curtain = [-1, 1].flatMap((s) => [
		block(0.16, 0.24, 11.2, 0.08).translate(s * 7.55, 6.9, 0),
		...[-5.72, 5.72].map((z) => block(0.16, 4.8, 0.24, 0.08).translate(s * 7.55, 2, z)),
	]);
	gate.add(mesh(merge(curtain), light));
	const status = [0, 1, 2, 3, 4].map((i) => {
		const m = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), new THREE.MeshStandardMaterial({ color: '#111', emissive: i === 4 ? COLOR.signal : '#6dffb0' }));
		m.position.set(-6.4 + i * 1.1, 1.35, 8.72);
		gate.add(m);
		return m;
	});
	belt.add(gate);
	belt.add(mesh(merge([wire([[-3, 9.4, -8.4], [-3, 9.7, -9.9], [-3, 5, -10.3], [-3, 0.2, -9.9]], 0.34), wire([[-1.6, 9.4, -8.4], [-1.6, 9.7, -9.9], [-1.6, 5, -10.3], [-1.6, 0.2, -9.9]], 0.34), slab(3.6, 0.9, 1.6, 0.3).translate(-2.3, 0, -9.9)]), material('#121516', 0.6)));

	// finished postings end up in a tray
	const tray = [block(6.4, 0.4, 7.4, 0.15), block(0.4, 3.4, 7.4, 0.15).translate(3.1, 0, 0), block(6.4, 2, 0.4, 0.15).translate(0, 0, 3.6), block(6.4, 2, 0.4, 0.15).translate(0, 0, -3.6)];
	belt.add(mesh(merge(tray).translate(35.6, 0.9, 0), alloy));
	const pile = Array.from({ length: 7 }, (_, i) => [35.3 + Math.sin(i * 2.4) * 0.25, Math.cos(i * 1.7) * 0.3, Math.sin(i * 3.1) * 0.1, 1.35 + i * 0.21]);

	const posting = (paper, ink, accent, tick) =>
		texture(
			canvas(256, 352, (c) => {
				c.fillStyle = paper;
				c.fillRect(0, 0, 256, 352);
				c.fillStyle = accent;
				c.beginPath();
				c.roundRect(24, 26, 46, 46, 10);
				c.fill();
				c.fillStyle = ink;
				c.fillRect(84, 32, 140, 13);
				c.globalAlpha = 0.5;
				c.fillRect(84, 56, 92, 9);
				[200, 170, 206, 140, 190, 206, 110].forEach((w, i) => c.fillRect(24, 104 + i * 24, w, 8));
				c.globalAlpha = 1;
				c.fillStyle = accent;
				c.beginPath();
				c.roundRect(24, 292, 104, 32, 16);
				c.fill();
				if (!tick) return;
				c.strokeStyle = ink;
				c.lineWidth = 13;
				c.beginPath();
				c.moveTo(166, 300);
				c.lineTo(186, 322);
				c.lineTo(226, 270);
				c.stroke();
			}),
		);
	const card = extrude(roundedRect(2.7, 3.7, 0.22), 0.13, 0.03, 4);
	const uv = card.attributes.uv;
	const p = card.attributes.position;
	for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.7 + 0.5, p.getY(i) / 3.7 + 0.5);
	card.rotateX(-Math.PI / 2);
	const raw = instances(card, new THREE.MeshStandardMaterial({ map: posting('#f1eee4', '#33403e', '#8fa7a2'), roughness: 0.7 }), COUNT);
	const golden = new THREE.MeshStandardMaterial({ map: posting('#ffcf72', '#3a2605', '#b97a14', true), roughness: 0.3, metalness: 0.55 });
	const best = instances(card, golden, COUNT);
	belt.add(raw, best, repeat([[card, golden]], pile));

	const r = random(3);
	const traits = Array.from({ length: COUNT }, (_, i) => ({
		p: i / COUNT, z: (r() - 0.5) * 6.6, y: r() * 0.9, turn: (r() - 0.5) * 1.5, tilt: (r() - 0.5) * 0.22, keep: i % 9 === 4, side: r() > 0.5 ? 1 : -1,
	}));
	let boost = 0;
	let finger = null;
	let gust = 0;
	const reach = new THREE.Vector2();
	const touch = [
		zone(18, 13, 19, -3, 6, -2.2, { hover: () => {}, press: () => 'trigger' }),
		zone(66, 4, 12, 0, 2.6, -2.2, {
			hover(p) {
				finger = p;
				if (p) reach.set(p.x, p.z + 2.2);
			},
			press: () => (gust = 1),
		}),
	];
	group.add(...touch);
	return {
		group,
		zones: touch,
		trigger() {
			boost = 1;
		},
		update(time, dt) {
			boost = Math.max(0, boost - dt * 0.35);
			gust = Math.max(0, gust - dt * 0.9);
			const stir = (x, z) => Math.exp(-((x - reach.x) ** 2 + (z - reach.y) ** 2) / 26);
			const speed = 0.026 + smooth(0, 0.5, boost) * 0.17;
			weave.offset.x -= dt * speed * 9;
			light.emissiveIntensity = 3.2 + Math.sin(time * 5) * 0.6 + boost * 5;
			status.forEach((m, i) => (m.material.emissiveIntensity = 0.3 + 3 * Math.max(0, Math.sin(time * (3 + boost * 8) + i * 1.3))));
			traits.forEach((t, i) => {
				t.p = (t.p + dt * speed) % 1;
				const x = mix(-31, 33.4, t.p);
				const sorted = smooth(0.42, 0.52, t.p);
				const scale = smooth(0, 0.03, t.p) * (1 - smooth(0.985, 1, t.p));
				const done = t.keep && t.p > 0.47;
				if (t.keep) {
					const push = stir(x, t.z * (1 - sorted)) * ((finger ? 1.6 : 0) + Math.sin(gust * Math.PI) * 9);
					const y = push + 2.35 + t.y * (1 - sorted) + sorted * (1.7 + Math.sin(time * 1.6 + i) * 0.16);
					place(done ? best : raw, i, x, y, t.z * (1 - sorted), { ry: t.turn * (1 - sorted) + (Math.PI / 2) * sorted, rx: t.tilt * (1 - sorted) + push * 0.25, sx: scale, sy: scale, sz: scale });
				} else {
					const out = smooth(0.54 + t.y * 0.1, 0.7 + t.y * 0.1, t.p);
					const s = scale * (1 - smooth(0.8, 1, out));
					const push = stir(x, t.z) * (1 - out) * ((finger ? 1.6 : 0) + Math.sin(gust * Math.PI) * 9);
					place(raw, i, x, push + 2.35 + t.y + Math.sin(out * Math.PI * 0.75) * 3.4 - out * 3, mix(t.z, t.side * 11, out), { ry: t.turn + push * 0.3, rx: t.tilt + push * 0.25 + out * t.side * 2.6, sx: s, sy: s, sz: s });
				}
				place(done ? raw : best, i, 0, -20, 0, { sx: 0, sy: 0, sz: 0 });
			});
			raw.instanceMatrix.needsUpdate = best.instanceMatrix.needsUpdate = true;
		},
	};
}

/** The sheet metal of a container: a trapezoid wave, `length` long and `height` high, that looks to +z. */
function corrugated(length, height, waves, depth) {
	const points = [];
	for (let i = 0; i < waves; i++) {
		for (const [t, out] of [[0, 0], [0.18, 1], [0.5, 1], [0.68, 0]]) points.push([(-0.5 + (i + t) / waves) * length, out * depth]);
	}
	points.push([length / 2, 0], [length / 2, -0.12], [-length / 2, -0.12]);
	return extrude(polygon(points), height, 0).rotateX(-Math.PI / 2).rotateX(0).scale(1, 1, -1);
}

/** Every stack is a shipping container in the yard, next to the network socket. */
function homelab(names) {
	const group = new THREE.Group();
	footprint(group, 'Private cloud', 52, 43);
	const [W, H, D] = [15.4, 6, 6.4];
	const paint = [
		['#d5e0da', '#12332f'], ['#d99a2b', '#241803'], ['#1c766b', '#eef6f0'], ['#272e2f', '#eef6f0'], ['#e8431f', '#fff3ec'],
	].map(([color, ink]) => ({
		ink,
		mat: finish(new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.15 }), { gloss: 0.5, relief: 0.02, scale: 0.9, dirt: 0.22 }),
	}));
	const order = [4, 2, 1, 0, 3, 1, 2, 0, 3, 0, 1, 2, 0, 3, 2, 1, 0];

	const flip = (g) => {
		// a mirrored shape needs its triangles turned around
		const plain = g.index ? g.toNonIndexed() : g;
		const p = plain.attributes.position.array;
		for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
		plain.computeVertexNormals();
		return plain;
	};
	const long = flip(corrugated(W - 1.4, H - 1.3, 15, 0.26)).translate(0, 0.65, D / 2 - 0.42);
	const roof = flip(corrugated(W - 1.4, D - 1, 17, 0.1)).rotateX(-Math.PI / 2).translate(0, H - 0.22, D / 2 - 0.5);
	const end = flip(corrugated(D - 1.2, H - 1.3, 6, 0.26)).rotateY(Math.PI / 2).translate(W / 2 - 0.42, 0.65, 0);
	const beams = [];
	for (const y of [0, H - 0.65]) {
		for (const s of [-1, 1]) {
			beams.push(block(W, 0.65, 0.5, 0.1, 2).translate(0, y, s * (D / 2 - 0.25)), block(0.5, 0.65, D, 0.1, 2).translate(s * (W / 2 - 0.25), y, 0));
		}
	}
	for (const x of [-1, 1]) for (const z of [-1, 1]) beams.push(block(0.62, H, 0.62, 0.1, 2).translate(x * (W / 2 - 0.31), 0, z * (D / 2 - 0.31)));
	const plates = [block(10.8, 3.1, 0.12, 0.05).translate(-0.9, 1.45, D / 2 - 0.13), block(10.8, 0.12, 3.1, 0.05).translate(-0.9, H - 0.14, 0)];
	const shell = [long, long.clone().rotateY(Math.PI), roof, end, block(0.2, H - 1.2, D - 1.1, 0.05).translate(-W / 2 + 0.35, 0.6, 0), ...beams, ...plates];
	const corner = [];
	const sockets = [];
	for (const x of [-1, 1]) {
		for (const z of [-1, 1]) {
			for (const y of [0, H - 0.95]) {
				corner.push(block(1.15, 0.97, 1, 0.1, 2).translate(x * (W / 2 - 0.55), y - 0.01, z * (D / 2 - 0.47)));
				sockets.push(new THREE.CapsuleGeometry(0.17, 0.26, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, 0.15).translate(x * (W / 2 - 0.55), y + 0.48, z * (D / 2 + 0.03)));
			}
			sockets.push(new THREE.CapsuleGeometry(0.17, 0.3, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.1, 1).translate(x * (W / 2 - 0.55), H + 0.02, z * (D / 2 - 0.47)));
		}
	}
	const locks = [-2, -0.75, 0.75, 2].flatMap((z) => [
		new THREE.CylinderGeometry(0.11, 0.11, H - 0.7, 10).translate(-W / 2 + 0.08, H / 2, z),
		block(0.2, 0.3, 0.9, 0.06, 1).translate(-W / 2 + 0.03, 2.2, z + 0.3),
	]);
	const hull = merge([...shell, ...corner]);
	const dark = merge(sockets);
	const rods = merge(locks);
	const lampShape = block(0.5, 0.34, 0.14, 0.06, 1).translate(W / 2 - 1.55, H - 0.5, D / 2 + 0.03);

	// Traefik stands in front, because all traffic passes it first.
	const spots = [];
	for (const level of [0, 1]) {
		for (const row of [2, 1, 0]) for (const column of [2, 1, 0]) spots.push([(column - 1) * 16.6, 0.1 + level * (H + 0.06), (row - 1) * 9 - 3.4]);
	}
	const boxes = names.map((name, i) => {
		const { ink, mat } = paint[order[i % order.length]];
		const box = new THREE.Group();
		const [x, y, z] = spots[i];
		box.position.set(x, y, z);
		const lampMat = new THREE.MeshStandardMaterial({ color: '#0a1a12', emissive: '#4dff9a', emissiveIntensity: 3 });
		box.add(mesh(hull, mat), mesh(dark, material('#070909', 0.9)), mesh(rods, steel()), mesh(lampShape, lampMat));
		const side = canvas(1024, 294, (c) => {
			c.fillStyle = ink;
			c.textBaseline = 'middle';
			let size = 190;
			do c.font = font((size -= 4), 850);
			while (c.measureText(name).width > 940);
			c.fillText(name, 40, 138);
			c.font = font(30, 600, false);
			c.fillText(`LKCU ${String(410275 + i * 3719).slice(0, 6)}   22G1`, 44, 262);
		});
		const paintwork = new THREE.MeshStandardMaterial({ map: texture(side), transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
		const front = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 3.04), paintwork);
		front.position.set(-0.9, 3, D / 2 + 0.01);
		const top = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 3.04).rotateX(-Math.PI / 2), paintwork);
		top.position.set(-0.9, H + 0.01, 0);
		front.receiveShadow = top.receiveShadow = true;
		box.add(front, top);
		// The zone stays where the container rests. If it rose too, it would leave the pointer, and the container would fall back and rise again.
		const touch = zone(W, H, D, x, y + H / 2, z, { hover: (p) => station.onHover(p ? i : -1), press: () => station.restart(i) });
		group.add(box, touch);
		return { box, y, lift: 0, name, lampMat, touch, since: 9 };
	});

	const packets = instances(block(1.1, 1.1, 1.1, 0.24), new THREE.MeshStandardMaterial({ color: '#3a2404', roughness: 0.3, emissive: '#ffad33', emissiveIntensity: 2.2 }), 14);
	packets.castShadow = false;
	group.add(packets);
	let picked = -1;
	let wave = 9;
	const station = {
		group,
		zones: boxes.map((b) => b.touch),
		onHover: () => {},
		restart(i) {
			boxes[i].since = 0;
		},
		pick(i) {
			picked = i;
		},
		trigger() {
			wave = 0;
		},
		update(time, dt) {
			wave += dt;
			boxes.forEach((b, i) => {
				const hop = wave - i * 0.07;
				b.since += dt;
				const kick = b.since < 0.5 ? 5 : 0;
				const target = kick || (i === picked ? 3.4 : hop > 0 && hop < 0.45 ? 3 : 0);
				b.box.rotation.y = Math.sin(b.since * 14) * 0.16 * Math.exp(-b.since * 4);
				// the container on top moves along with the one below it
				const below = i >= 9 ? boxes[i - 9].lift : 0;
				b.lift = ease(b.lift, Math.max(target, below), 10, dt);
				b.box.position.y = b.y + b.lift;
				const restarting = (hop > 0 && hop < 1.6) || b.since < 1.8;
				b.lampMat.emissive.set(restarting ? '#ffab2e' : '#4dff9a');
				b.lampMat.emissiveIntensity = restarting ? 3 + Math.sin(time * 30) * 3 : 2.4 + Math.sin(time * 2 + i * 2.1);
			});
			for (let i = 0; i < 14; i++) {
				const p = (time * 0.16 + i / 14) % 1;
				const lane = (i % 3) * 2 - 2;
				const s = smooth(0, 0.05, p) * (1 - smooth(0.9, 1, p));
				place(packets, i, mix(28, -23, p), 0.4 + Math.abs(Math.sin(p * 16 + i)) * 0.7, 14.5 + lane * 0.8, { sx: s, sy: s, sz: s, ry: time + i });
			}
			packets.instanceMatrix.needsUpdate = true;
		},
	};
	return station;
}

/** The showtimes that the cinema publishes, one batch after the other. */
const SHOWTIMES = [
	[['Thu', '16:45', '20:15'], ['Fri', '14:30', '19:00'], ['Sat', '13:15', '20:30']],
	[['Sun', '11:00', '17:30'], ['Mon', '16:45', '20:15'], ['Tue', '15:00', '19:45']],
	[['Wed', '14:30', '19:00'], ['Thu', '17:15', '21:00'], ['Fri', '16:00', '20:30']],
];

/** A small cinema. A film runs until new showtimes are published: they appear on the screen, and the free seats light up. */
function imax() {
	const group = new THREE.Group();
	footprint(group, 'imax-seats', 44, 39);
	const hall = new THREE.Group();
	hall.position.z = -2.5;
	group.add(hall);
	const dark = material('#1a1e20', 0.7);
	const carpet = finish(new THREE.MeshStandardMaterial({ color: '#27171a', roughness: 0.95 }), { gloss: 0.1, relief: 0.12, scale: 5 });
	hall.add(mesh(slab(41, 1.4, 32.6, 0.8, 0.2), dark));

	const poster = canvas(1332, 600, () => {});
	const programme = texture(poster, false);
	const uniforms = { uTime: { value: 0 }, uLeader: { value: 0 }, uList: { value: 0 }, uProgramme: { value: programme } };
	let drawn = '';
	/** Writes the first `rows` days of a batch on the screen. */
	const announce = (batch, rows) => {
		if (drawn === `${batch} ${rows}`) return;
		drawn = `${batch} ${rows}`;
		const c = poster;
		c.fillStyle = '#0a1526';
		c.fillRect(0, 0, 1332, 600);
		c.textBaseline = 'middle';
		c.textAlign = 'left';
		c.fillStyle = COLOR.signal;
		c.font = font(74, 850);
		c.fillText('New showtimes', 170, 98);
		SHOWTIMES[batch].slice(0, rows).forEach(([day, ...times], i) => {
			const y = 232 + i * 138;
			c.textAlign = 'left';
			c.fillStyle = PAPER;
			c.font = font(92, 800);
			c.fillText(day, 170, y + 4);
			c.textAlign = 'center';
			times.forEach((time, n) => {
				c.fillStyle = '#ffb73a';
				c.beginPath();
				c.roundRect(470 + n * 392, y - 56, 368, 112, 18);
				c.fill();
				c.fillStyle = '#1d1502';
				c.fillText(time, 654 + n * 392, y + 5);
			});
		});
		programme.needsUpdate = true;
	};
	announce(0, 0);
	const radius = 34;
	const arc = 1.02;
	const film = new THREE.Mesh(
		new THREE.CylinderGeometry(radius, radius, 15.6, 64, 1, true, Math.PI - arc / 2, arc),
		movingDisplay(
			'float ring(float d, float r, float w){ return 1. - smoothstep(w, w + .008, abs(d - r)); }',
			`vec2 p = (uv - .5) * vec2(2.22, 1.);
			float d = length(p);
			float turn = fract(atan(p.x, p.y) / 6.28318 + 1.);
			float sweep = step(turn, fract(uTime * .5));
			vec3 paper = mix(vec3(.74, .77, .70), vec3(.50, .56, .51), sweep) * (1. - .28 * dot(p, p));
			float ink = max(ring(d, .4, .006), ring(d, .33, .006));
			ink = max(ink, 1. - smoothstep(.002, .008, min(abs(p.x), abs(p.y))));
			c = mix(paper, vec3(.07, .1, .1), ink * .85);
			float flick = fract(sin(dot(floor(uv * vec2(420., 190.)) + floor(uTime * 18.), vec2(12.9898, 78.233))) * 43758.5453);
			c *= .95 + .08 * flick;
			vec3 night = mix(vec3(.05, .09, .22), vec3(.93, .42, .20), smoothstep(.62, .12, uv.y));
			float planet = smoothstep(.302, .296, length(p - vec2(.34, -.06)));
			vec2 q = (p - vec2(.34, -.06)) / .3;
			float lit = clamp(dot(vec3(q, sqrt(max(0., 1. - dot(q, q)))), normalize(vec3(-.7, .45, .4))), 0., 1.);
			float bands = .5 + .5 * sin(q.y * 11. + sin(q.x * 3. + uTime * .3) * .8);
			vec3 world = mix(vec3(.95, .62, .30), vec3(.62, .25, .16), bands) * (lit * 1.25 + .04);
			vec3 show = mix(night, world, planet);
			float e = length(vec2(q.x * .52 + q.y * .1, (q.y + q.x * .22) * 2.7));
			show = mix(show, vec3(1., .84, .60), smoothstep(.08, .0, abs(e - .93)) * .85 * (1. - planet * step(0., q.y + q.x * .22)));
			show += vec3(1.) * step(.9972, fract(sin(dot(floor(uv * vec2(240., 108.)), vec2(39.3468, 11.135))) * 43758.5453)) * (1. - planet) * smoothstep(.3, .6, uv.y);
			c = mix(show, c, uLeader);
			c = mix(c, texture2D(uProgramme, vec2(1. - uv.x, uv.y)).rgb, uList);`,
			uniforms, 1.5, { side: THREE.BackSide },
		),
	);
	film.position.set(0, 10.1, radius - 14.4);
	hall.add(film);
	const back = (r, h, wide, mat) => {
		const m = mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true, Math.PI - arc / 2 - wide, arc + wide * 2), mat, 0, 10.1, radius - 14.4);
		hall.add(m);
	};
	const cloth = material('#101314', 0.85, 0, { side: THREE.DoubleSide });
	back(radius + 0.25, 17.4, 0.03, cloth);
	back(radius + 1.4, 18.4, 0.045, material('#2a3032', 0.45, 0.4, { side: THREE.DoubleSide }));

	// side walls with wooden slats and wall lights
	const slats = [];
	const wood = material('#5a3a22', 0.5);
	for (const s of [-1, 1]) {
		hall.add(mesh(block(0.9, 13.4, 23, 0.25), dark, s * 19.7, 1.2, 3.6));
		for (let i = 0; i < 15; i++) slats.push([s * 19.12, -6.9 + i * 1.5, 0, 2.2]);
		for (const z of [-4, 3.5, 11]) {
			hall.add(mesh(block(0.3, 2.6, 0.5, 0.14), glow('#ffb45e', 3.2), s * 18.86, 7, z));
		}
	}
	hall.add(repeat([[block(0.3, 11.4, 0.75, 0.1, 2), wood]], slats));

	const [ROWS, COLUMNS] = [6, 13];
	const steps = [];
	const strips = [];
	for (let i = 0; i < ROWS; i++) {
		steps.push(block(37.6, 1.4 + i * 0.55, 3.3, 0.12).translate(0, 0, -3.2 + i * 3.2));
		strips.push(block(37, 0.12, 0.12, 0.05, 1).translate(0, 1.3 + i * 0.55, -4.86 + i * 3.2));
	}
	hall.add(mesh(merge(steps), carpet), mesh(merge(strips), glow('#ffa53d', 1.5)));

	const curve = (w, h, d, r, bend) => {
		const g = block(w, h, d, r, 2);
		const p = g.attributes.position;
		for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + bend * (p.getX(i) / w) ** 2 + (p.getY(i) / h) * 0.55);
		g.computeVertexNormals();
		return g;
	};
	const cushions = merge([block(1.72, 0.66, 1.75, 0.3, 2).translate(0, 0.62, -0.15), curve(1.72, 1.85, 0.62, 0.28, -0.5).translate(0, 1, 0.72), curve(1.4, 0.72, 0.52, 0.25, -0.4).translate(0, 2.62, 1.18)]);
	const frame = merge([
		block(0.34, 0.24, 1.7, 0.11, 1).translate(-1.14, 1.42, 0), block(0.34, 0.24, 1.7, 0.11, 1).translate(1.14, 1.42, 0),
		block(0.2, 1.4, 1, 0.07, 1).translate(-1.14, 0.05, 0.25), block(0.2, 1.4, 1, 0.07, 1).translate(1.14, 0.05, 0.25),
		block(1.7, 2.3, 0.18, 0.08, 1).rotateX(0.22).translate(0, 0.55, 1.12), block(1.2, 0.6, 1.1, 0.1, 1),
	]);
	const count = ROWS * COLUMNS;
	const velvet = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.75, sheen: 0.7, sheenRoughness: 0.4, sheenColor: new THREE.Color('#ffd9b0') });
	const seats = instances(cushions, velvet, count);
	const frames = instances(frame, material('#1c2122', 0.4, 0.5), count);
	const cloth1 = new THREE.Color('#8e2016');
	const free = new THREE.Color('#ffb73a');
	const mine = new THREE.Color('#2fd9b4');
	const c = new THREE.Color();
	const spots = [];
	for (let row = 0; row < ROWS; row++) {
		for (let n = 0; n < COLUMNS; n++) {
			const x = (n - (COLUMNS - 1) / 2) * 2.62;
			spots.push([x, 1.4 + row * 0.55, -3.1 + row * 3.2 - (x * x) / 260]);
			place(seats, spots.length - 1, ...spots.at(-1), { ry: -x * 0.012 });
			place(frames, spots.length - 1, ...spots.at(-1), { ry: -x * 0.012 });
			seats.setColorAt(spots.length - 1, cloth1);
		}
	}
	hall.add(seats, frames);

	// the projector and its beam
	const box = new THREE.Group();
	box.position.set(0, 0, 14.9);
	box.add(mesh(merge([block(0.7, 12.4, 0.7, 0.2), block(4.4, 0.5, 3.4, 0.2).translate(0, 12.2, 0)]), steel()));
	box.add(mesh(block(4, 2.4, 3.4, 0.4), dark, 0, 12.7), mesh(new THREE.CylinderGeometry(0.75, 0.62, 1, 28).rotateX(Math.PI / 2), steel(), 0, 13.9, -2));
	const lens = mesh(new THREE.CircleGeometry(0.5, 24).rotateY(Math.PI), glow('#fff1d0', 7), 0, 13.9, -2.52);
	box.add(lens);
	hall.add(box);
	const beamShape = new THREE.BufferGeometry();
	const [ax, ay, az] = [0, 13.9, 12.3];
	const far = [[-15.4, 17.2, -9.6], [15.4, 17.2, -9.6], [15.4, 3, -9.6], [-15.4, 3, -9.6]];
	const verts = [];
	const fade = [];
	far.forEach((f, i) => {
		verts.push(ax, ay, az, ...f, ...far[(i + 1) % 4]);
		fade.push(1, 0, 0);
	});
	beamShape.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
	beamShape.setAttribute('fade', new THREE.Float32BufferAttribute(fade, 1));
	const beam = new THREE.Mesh(
		beamShape,
		new THREE.ShaderMaterial({
			transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uPower: { value: 0.1 } },
			vertexShader: 'attribute float fade; varying float v; void main(){ v = fade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
			fragmentShader: 'varying float v; uniform float uPower; void main(){ gl_FragColor = vec4(vec3(1., .86, .62) * uPower * v * v, 1.); }',
		}),
	);
	hall.add(beam);

	let batch = -1; // the published showtimes, none at first
	let since = 99;
	let open = []; // the seats that are still free
	const publish = () => {
		if (since < 1) return;
		batch = (batch + 1) % SHOWTIMES.length;
		since = 0;
		booked.clear();
		const r = random(batch + 11);
		// the middle of the rows at the back, where the best seats are, is always free
		open = spots.map((_, i) => r() < 0.45 || (Math.floor(i / COLUMNS) > 2 && Math.abs((i % COLUMNS) - 6) < 3));
	};

	// a seat under the pointer rises, a click books it if it is free
	let finger = -1;
	const booked = new Set();
	const lifts = Array(count).fill(0);
	const nearest = (p) => {
		let best = -1;
		let least = 4;
		spots.forEach(([x, , z], i) => {
			const d = Math.hypot(x - p.x, z - 2.5 - p.z);
			if (d < least) [best, least] = [i, d];
		});
		return best;
	};
	const rows = zone(36, 2.4, 20, 0, 4.6, 2.4, {
		hover: (p) => (finger = p ? nearest(p) : -1),
		press(p) {
			const i = nearest(p);
			if (batch < 0) return 'trigger';
			if (open[i] && !booked.delete(i)) booked.add(i);
		},
	});
	rows.rotation.x = -0.17;
	const picture = zone(32, 16, 4, 0, 10, -14.5, { hover: () => {}, press: () => 'trigger' });
	group.add(rows, picture);

	return {
		group,
		zones: [rows, picture],
		trigger: publish,
		update(time, dt) {
			since += dt;
			const out = batch >= 0;
			// the film leader counts in, then one day after the other appears
			const leader = out ? smooth(0, 0.2, since) * (1 - smooth(0.9, 1.15, since)) : 0;
			if (out && since > 0.5) announce(batch, clamp(Math.floor((since - 1.1) / 0.35) + 1, 0, 3));
			uniforms.uTime.value = time;
			uniforms.uLeader.value = leader;
			uniforms.uList.value = out ? smooth(0.9, 1.15, since) : 0;
			beam.material.uniforms.uPower.value = 0.26 - leader * 0.1 + Math.sin(time * 40) * 0.008;
			spots.forEach(([x, y, z], i) => {
				const delay = 1.3 + Math.hypot(x, z + 12) * 0.045;
				const on = open[i] ? smooth(delay, delay + 0.3, since) : 0;
				lifts[i] = ease(lifts[i], i === finger ? 1 : 0, 16, dt);
				const hop = (open[i] ? Math.sin(clamp((since - delay) / 0.45) * Math.PI) * 1.1 : 0) + lifts[i] * 0.9;
				place(seats, i, x, y + hop, z, { ry: -x * 0.012 });
				place(frames, i, x, y + hop, z, { ry: -x * 0.012 });
				seats.setColorAt(i, booked.has(i) ? mine : c.lerpColors(cloth1, free, on));
			});
			seats.instanceMatrix.needsUpdate = frames.instanceMatrix.needsUpdate = true;
			seats.instanceColor.needsUpdate = true;
		},
	};
}

/** Bookings are coins. They roll along the rail, drop into the tube of their category, and what is left goes into the vault. */
function finance() {
	const group = new THREE.Group();
	footprint(group, 'finance', 44, 39);
	const works = new THREE.Group();
	works.position.z = -2.5;
	group.add(works);
	const dark = material('#273032', 0.36, 0.6);
	const brass = material('#d8a648', 0.3, 1);
	works.add(mesh(slab(41, 1.4, 32, 1.4, 0.3), dark));
	const inlay = roundedRect(39.4, 30.4, 1);
	inlay.holes.push(roundedRect(39, 30, 0.85, -19.5, -15, THREE.Path));
	works.add(mesh(new THREE.ShapeGeometry(inlay, 12).rotateX(-Math.PI / 2), brass, 0, 1.41));

	const KINDS = [['Home', '#3fb59f'], ['Food', '#ffb53a'], ['Travel', '#ff6a3d'], ['Bills', '#8fd3c6'], ['Fun', '#f4e3b2'], ['Gifts', '#c9543a'], ['Savings', '#f0bb58']];
	const TUBES = 6;
	const tubeX = (k) => -16 + k * 4.2;
	const Z = -1.2;
	const railY = (x) => 12.1 - (x + 19.2) * 0.11;
	const slope = -Math.atan(0.11);

	// the rail: a back plate and a lip carry the coins, every tube has a flap in the floor
	const [from, to] = [-19.4, 9.2];
	const length = Math.hypot(to - from, (to - from) * 0.11);
	const along = (g, x, y = 0, z = 0) => g.rotateZ(slope).translate(x, railY(x) + y, Z + z);
	const middle = (from + to) / 2;
	works.add(
		mesh(along(block(length, 3.5, 0.28, 0.12), middle, -0.6, -0.52), steel()),
		mesh(along(block(length, 0.75, 0.2, 0.08), middle, -0.3, 0.5), steel()),
	);
	const floors = [];
	for (let k = 0; k <= TUBES; k++) {
		const a = k ? tubeX(k - 1) + 1.55 : from;
		const b = k < TUBES ? tubeX(k) - 1.55 : to;
		floors.push(along(block(b - a, 0.22, 1, 0.06), (a + b) / 2, -0.3));
	}
	works.add(mesh(merge(floors), brass));
	const flaps = instances(block(3, 0.18, 0.95, 0.06).translate(1.5, 0, 0), brass, TUBES);
	works.add(flaps);
	const posts = [-18.6, -9.7, -1.3, 7.4].map((x) => new THREE.CylinderGeometry(0.34, 0.34, railY(x) - 1.6, 20).translate(x, (railY(x) - 1.6) / 2 + 1.4, Z - 1.6));
	const arms = [-18.6, -9.7, -1.3, 7.4].map((x) => block(0.6, 0.5, 1.4, 0.12).translate(x, railY(x) - 0.4, Z - 1.1));
	works.add(mesh(merge([...posts, ...arms]), steel()));
	works.add(bolts([-18.6, -9.7, -1.3, 7.4].map((x) => [x, Z - 1.6, 0, railY(x) - 0.25]), 0.42));

	// tubes of glass with machined collars
	const H = 6.7;
	const glass = new THREE.MeshPhysicalMaterial({ color: '#dff4ee', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.8, depthWrite: false, side: THREE.DoubleSide });
	const spots = Array.from({ length: TUBES }, (_, k) => [tubeX(k), Z]);
	const tubes = repeat([[new THREE.CylinderGeometry(1.74, 1.74, H, 48, 1, true).translate(0, H / 2 + 1.4, 0), glass]], spots);
	tubes.children[0].castShadow = false;
	const collar = lathe([[1.62, 0], [2.02, 0], [2.02, 0.5], [1.9, 0.62], [1.62, 0.62], [1.62, 0]], 48);
	works.add(tubes, repeat([[merge([collar.clone().translate(0, 1.4, 0), collar.clone().translate(0, H + 1.1, 0)]), steel()], [lathe([[2.04, 1.62], [2.1, 1.7], [2.04, 1.78]], 48), brass]], spots));
	const plates = [];
	KINDS.slice(0, TUBES).forEach(([name], k) => {
		plates.push(block(3.7, 0.3, 1.7, 0.12).rotateX(0.5).translate(tubeX(k), 1.75, Z + 3.4));
		const label = print(name, 1.25, { align: 'center', weight: 750, color: '#1a1408', y: 0 });
		label.position.set(tubeX(k), 2.075, Z + 3.49);
		label.rotation.x = 0.5;
		works.add(label);
	});
	works.add(mesh(merge(plates), brass));

	// the vault: a steel block with a round door, gold bars inside
	const vault = new THREE.Group();
	vault.position.set(14.1, 1.4, -4.4);
	works.add(vault);
	const front = roundedRect(11.8, 13.6, 0.9, -5.9, 0);
	front.holes.push(new THREE.Path().absarc(0, 6.8, 4.75, 0, Math.PI * 2, true));
	vault.add(mesh(extrude(front, 12, 0.3, 40).translate(0, 0, -6), sheet()));
	vault.add(mesh(new THREE.CylinderGeometry(4.75, 4.75, 11, 64, 1, true).rotateX(Math.PI / 2).translate(0, 6.8, -0.3), material('#2b3233', 0.35, 0.9, { side: THREE.BackSide })));
	const shine = new THREE.MeshStandardMaterial({ color: '#1c1407', emissive: '#ffb648', emissiveIntensity: 0.8, roughness: 0.6 });
	vault.add(mesh(new THREE.CircleGeometry(4.8, 48), shine, 0, 6.8, -5.4));
	vault.add(mesh(lathe([[4.7, 0], [5.5, 0], [5.5, 0.35], [5.3, 0.55], [4.7, 0.55], [4.7, 0]], 96).rotateX(Math.PI / 2), steel(), 0, 6.8, 5.95));
	const vaultLabel = print('Savings', 2, { align: 'center', weight: 800, color: '#23292a', y: 0 });
	vaultLabel.position.set(0, 13.63, 0);
	vault.add(vaultLabel, bolts([[-5, -5.1, 0, 13.55], [5, -5.1, 0, 13.55], [-5, 5.1, 0, 13.55], [5, 5.1, 0, 13.55]], 0.5));
	// where the rail enters
	vault.add(mesh(block(0.5, 4.4, 2.4, 0.2), steel(), -5.95, railY(8.2) - 2.2, Z + 4.4), mesh(block(0.3, 3.4, 1.4, 0.1), material('#050606', 0.9), -6.12, railY(8.2) - 1.75, Z + 4.4));

	const ingot = polygon([[-0.85, 0], [0.85, 0], [0.62, 0.85], [-0.62, 0.85]]);
	const bar = extrude(ingot, 3.6, 0.07, 4).translate(0, 0, -1.8);
	const bars = [];
	for (let level = 0; level < 3; level++) for (let i = 0; i < 4 - level; i++) for (const z of [0.2, 4]) bars.push([(i - (3 - level) / 2) * 1.8, z - 1.4, 0, 3 + level * 0.9]);
	vault.add(repeat([[bar, gold()]], bars), mesh(block(8, 0.3, 9.6, 0.1), dark, 0, 2.72, 0.3));

	const hinge = new THREE.Group();
	hinge.position.set(5.3, 6.8, 6.6);
	vault.add(hinge);
	const door = new THREE.Group();
	door.position.x = -5.3;
	hinge.add(door);
	const turned = (profile, segments = 96) => lathe(profile, segments).rotateX(Math.PI / 2);
	door.add(mesh(turned([[0, -1.7], [4.45, -1.7], [4.45, -0.2], [5.1, -0.1], [5.2, 0], [5.2, 0.7], [5, 0.95], [4.1, 0.95], [3.95, 0.8], [3.2, 0.8], [3.05, 0.95], [0, 0.95]]), sheet()));
	door.add(mesh(turned([[3.98, 0.84], [4.02, 0.98], [4.1, 0.98], [4.14, 0.9]]), brass), mesh(turned([[3.02, 0.9], [3.06, 1.02], [3.14, 1.02], [3.2, 0.84]]), brass));
	const pinsOut = Array.from({ length: 12 }, (_, i) => new THREE.CylinderGeometry(0.34, 0.34, 1.1, 18).translate(0, 4.7, 0).rotateZ((i / 12) * Math.PI * 2).translate(0, 0, -1));
	door.add(mesh(merge(pinsOut), brass));
	const studs = Array.from({ length: 24 }, (_, i) => new THREE.SphereGeometry(0.17, 12, 8).scale(1, 1, 0.6).translate(0, 4.55, 0.98).rotateZ(((i + 0.5) / 24) * Math.PI * 2));
	door.add(mesh(merge(studs), steel()));
	const wheel = new THREE.Group();
	wheel.position.z = 2.1;
	const spokes = Array.from({ length: 5 }, (_, i) => merge([
		new THREE.CylinderGeometry(0.15, 0.2, 2.6, 14).translate(0, 1.3, 0), new THREE.SphereGeometry(0.36, 18, 12).translate(0, 2.85, 0),
	]).rotateZ((i / 5) * Math.PI * 2));
	wheel.add(mesh(merge([...spokes, new THREE.TorusGeometry(2.05, 0.17, 14, 64), turned([[0, -0.4], [0.75, -0.4], [0.75, 0.25], [0.5, 0.5], [0, 0.5]], 32)]), brass));
	door.add(wheel, mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.4, 24).rotateX(Math.PI / 2), steel(), 0, 0, 1.4));
	vault.add(mesh(merge([-3, 0, 3].map((y) => new THREE.CylinderGeometry(0.48, 0.48, 1.7, 24).translate(5.5, 6.8 + y, 6.6))), steel()));
	hinge.add(mesh(merge([-3, 3].map((y) => block(2, 1, 0.5, 0.15).translate(-0.9, y - 0.5, 0.1))), steel()));

	// the app: where the money goes, drawn as streams
	const [SW, SH] = [1600, 760];
	const screen = canvas(SW, SH);
	const map = texture(screen);
	const share = [0.27, 0.15, 0.1, 0.12, 0.09, 0.06, 0.21];
	const stand = new THREE.Group();
	stand.position.set(-6.2, 0, -12.6);
	stand.add(mesh(extrude(roundedRect(27, 13.6, 1.1, -13.5, 9.4), 1.3, 0.24, 14).translate(0, 0, -1.3), dark), mesh(extrude(roundedRect(26.4, 13, 0.85, -13.2, 9.7), 0.16, 0.05, 14), material('#050707', 0.12)));
	const glassFront = new THREE.Mesh(new THREE.PlaneGeometry(25.6, 12.16), display(map, 1.05));
	glassFront.position.set(0, 16.2, 0.18);
	stand.add(glassFront);
	stand.add(mesh(merge([-7, 7].flatMap((x) => [new THREE.CylinderGeometry(0.55, 0.55, 9, 28).translate(x, 5.6, -0.6), slab(3.4, 0.5, 2.6, 0.6, 0.12).translate(x, 1.4, -0.6)])), steel()));
	works.add(stand);
	const stream = (x1, y1, x2, y2, h1, h2, color, alpha) => {
		const c = screen;
		const m = (x1 + x2) / 2;
		c.globalAlpha = alpha;
		c.fillStyle = color;
		c.beginPath();
		c.moveTo(x1, y1);
		c.bezierCurveTo(m, y1, m, y2, x2, y2);
		c.lineTo(x2, y2 + h2);
		c.bezierCurveTo(m, y2 + h2, m, y1 + h1, x1, y1 + h1);
		c.fill();
		c.globalAlpha = 1;
	};
	let sorted = 0;
	const draw = (hot) => {
		const c = screen;
		const back = c.createLinearGradient(0, 0, 0, SH);
		back.addColorStop(0, '#0c2724');
		back.addColorStop(1, '#050e0d');
		c.fillStyle = back;
		c.fillRect(0, 0, SW, SH);
		c.textBaseline = 'middle';
		c.fillStyle = PAPER;
		c.textAlign = 'left';
		c.font = font(58, 800);
		c.fillText('Where it goes', 70, 84);
		c.textAlign = 'right';
		c.font = font(38, 600, false);
		c.fillStyle = 'rgba(244,243,236,.65)';
		c.fillText(hot < 0 ? 'demo data' : `sorted by itself: ${sorted}`, SW - 70, 86);
		const [top, full] = [168, 470];
		stream(96, top + 40, 560, top + 40, full * 0.76, full * 0.76, '#2c8f80', 0.55);
		stream(96, top + 40 + full * 0.76 + 34, 560, top + 40 + full * 0.76, full * 0.24, full * 0.24, '#57b9a8', 0.5);
		c.fillStyle = PAPER;
		c.fillRect(70, top + 40, 26, full * 0.76);
		c.fillRect(70, top + 74 + full * 0.76, 26, full * 0.24);
		c.fillRect(560, top + 40, 26, full);
		let a = top + 40;
		let b = top - 20;
		KINDS.forEach(([name, color], k) => {
			const h = share[k] * full;
			const on = hot < 0 || k === hot;
			stream(586, a, 1240, b, h, h, color, on ? 0.95 : 0.42);
			c.fillStyle = color;
			c.fillRect(1240, b, 24, h);
			c.textAlign = 'left';
			c.font = font(k === hot ? 50 : 40, k === hot ? 800 : 600, false);
			c.fillStyle = k === hot ? '#fff' : 'rgba(244,243,236,.8)';
			c.fillText(name, 1290, b + h / 2);
			a += h;
			b += h + 18;
		});
		map.needsUpdate = true;
	};
	draw(-1);

	// a coin with a reeded edge, a raised rim and the euro sign
	const R = 1.42;
	const T = 0.36;
	const rim = lathe([[0, 0.05], [1.12, 0.05], [1.16, 0], [1.38, 0], [R, 0.05], [R, T - 0.05], [1.38, T], [1.16, T], [1.12, T - 0.05], [0, T - 0.05]], 44);
	const euro = [0, 1].map((side) => {
		const arc = new THREE.Shape();
		arc.absarc(0.08, 0, 0.68, 0.75, Math.PI * 2 - 0.75, false);
		arc.absarc(0.08, 0, 0.48, Math.PI * 2 - 0.75, 0.75, true);
		const g = merge([
			new THREE.ExtrudeGeometry(arc, { depth: 0.05, bevelEnabled: false, curveSegments: 14 }),
			new THREE.BoxGeometry(0.85, 0.13, 0.05).translate(-0.42, 0.14, 0.025), new THREE.BoxGeometry(0.85, 0.13, 0.05).translate(-0.42, -0.14, 0.025),
		]).rotateX(-Math.PI / 2);
		return side ? g.rotateX(Math.PI).translate(0, 0.05, 0) : g.translate(0, T - 0.055, 0);
	});
	const FULL = 16;
	const MOVERS = 26;
	const coins = instances(merge([rim, ...euro]), finish(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.26, metalness: 1 }), { gloss: 0.3, relief: 0.006, scale: 3 }), TUBES * FULL + MOVERS);
	const metals = ['#f0bb58', '#dfe2df', '#d98a55'].map((c) => new THREE.Color(c));
	const metal = (k, i) => metals[[0, 1, 0, 2, 0, 1, 0][(k * 5 + i * 3) % 7]];
	for (let k = 0; k < TUBES; k++) for (let i = 0; i < FULL; i++) coins.setColorAt(k * FULL + i, metal(k, i));
	for (let i = 0; i < MOVERS; i++) coins.setColorAt(TUBES * FULL + i, metals[0]);
	works.add(coins);
	const loose = [[-7.4, 8.2, 0, 1.42], [-7.2, 8.4, 1, 1.78], [-7.5, 8.1, 2, 2.14], [-4.4, 11.4, 2.2, 1.42], [-8.6, 12, 4, 1.42], [-4, 7.6, 1.2, 1.42], [-4.2, 7.4, 3, 1.78]];
	works.add(repeat([[coins.geometry, gold()]], loose));

	// a bank card and a receipt, already matched
	const card = new THREE.Group();
	card.position.set(12.2, 1.42, 10.2);
	card.rotation.y = 0.32;
	card.add(mesh(slab(9.4, 0.24, 5.9, 0.6, 0.06), finish(new THREE.MeshPhysicalMaterial({ color: '#0f5a50', roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.12 }), { gloss: 0.1, relief: 0 })));
	card.add(mesh(slab(1.5, 0.05, 1.15, 0.2, 0.02), gold(), -3, 0.23, -0.4));
	const name = print('L KELLER', 0.95, { weight: 700, y: 0.26 });
	name.position.set(-4, 0.26, 1.9);
	const bank = print('demo card', 0.85, { align: 'right', weight: 600, wide: false, y: 0.26 });
	bank.position.set(4.1, 0.26, -2);
	card.add(name, bank);
	works.add(card);
	const paper = canvas(420, 1100, (c) => {
		c.fillStyle = '#f6f4ec';
		c.fillRect(0, 0, 420, 1100);
		c.fillStyle = '#20302d';
		c.textAlign = 'center';
		c.font = font(50, 800);
		c.fillText('RECEIPT', 210, 100);
		for (let i = 0; i < 13; i++) {
			c.globalAlpha = 0.6;
			c.fillRect(46, 170 + i * 44, 120 + ((i * 53) % 110), 14);
			c.fillRect(318, 170 + i * 44, 56, 14);
		}
		c.globalAlpha = 1;
		c.fillRect(46, 770, 328, 5);
		c.fillStyle = '#1b7a67';
		c.beginPath();
		c.roundRect(70, 830, 280, 96, 48);
		c.fill();
		c.fillStyle = '#fff';
		c.font = font(42, 750);
		c.fillText('matched', 210, 892);
	});
	const strip = new THREE.PlaneGeometry(4, 10.4, 1, 40).rotateX(-Math.PI / 2);
	const sp = strip.attributes.position;
	for (let i = 0; i < sp.count; i++) sp.setY(i, 0.05 + 1.5 * smooth(1.4, 5.2, Math.abs(sp.getZ(i) + 0.6)) ** 1.6);
	strip.computeVertexNormals();
	const receipt = mesh(strip, new THREE.MeshStandardMaterial({ map: texture(paper), color: '#c4c0b2', roughness: 0.85, side: THREE.DoubleSide }), 2.6, 1.42, 10);
	receipt.rotation.y = -0.22;
	works.add(receipt);

	// the app on a phone, next to a few coins that are still to be counted
	const app = canvas(540, 1100, (c) => {
		c.fillStyle = '#0a2320';
		c.fillRect(0, 0, 540, 1100);
		c.fillStyle = PAPER;
		c.font = font(50, 800);
		c.fillText('This month', 44, 120);
		let turn = -Math.PI / 2;
		c.lineWidth = 58;
		KINDS.forEach(([, color], k) => {
			c.strokeStyle = color;
			c.beginPath();
			c.arc(270, 380, 150, turn + 0.03, turn + share[k] * Math.PI * 2 - 0.03);
			c.stroke();
			turn += share[k] * Math.PI * 2;
		});
		KINDS.slice(0, 5).forEach(([label, color], k) => {
			const y = 640 + k * 82;
			c.fillStyle = color;
			c.beginPath();
			c.arc(66, y - 12, 18, 0, 7);
			c.fill();
			c.fillStyle = PAPER;
			c.font = font(38, 600, false);
			c.fillText(label, 108, y);
			c.globalAlpha = 0.25;
			c.fillRect(280, y - 20, 214, 14);
			c.globalAlpha = 1;
			c.fillStyle = color;
			c.fillRect(280, y - 20, 214 * share[k] * 3.4, 14);
		});
	});
	const phone = new THREE.Group();
	phone.position.set(-14.6, 1.42, 9.4);
	phone.rotation.y = 0.24;
	phone.add(mesh(slab(5.6, 0.62, 11, 0.85, 0.16), material('#3a4344', 0.3, 0.9)), mesh(slab(5.3, 0.06, 10.7, 0.72, 0.02), material('#050707', 0.12), 0, 0.6));
	const appShape = new THREE.ShapeGeometry(roundedRect(4.95, 10.1, 0.55), 10);
	const [ap, auv] = [appShape.attributes.position, appShape.attributes.uv];
	for (let i = 0; i < ap.count; i++) auv.setXY(i, ap.getX(i) / 4.95 + 0.5, ap.getY(i) / 10.1 + 0.5);
	const appGlass = new THREE.Mesh(appShape.rotateX(-Math.PI / 2), display(texture(app), 1));
	appGlass.position.y = 0.67;
	phone.add(appGlass);
	works.add(phone);

	const fill = [9, 6, 4, 11, 7, 3];
	const sink = Array(TUBES).fill(0);
	const lift = Array(TUBES).fill(0);
	const flap = Array(TUBES).fill(0);
	const movers = Array.from({ length: MOVERS }, () => ({ on: false, s: 0, k: 0 }));
	const order = [1, 0, 6, 3, 1, 2, 4, 6, 1, 3, 5, 0, 2, 6, 4];
	let next = 0;
	let wait = 0;
	let burst = 0;
	let open = 0;
	let spin = 0;
	let since = 9;
	let finger = -1;
	const SPEED = 11;
	const send = () => {
		const free = movers.findIndex((m) => !m.on);
		if (free < 0) return;
		const k = order[next++ % order.length];
		Object.assign(movers[free], { on: true, s: 0, k });
		coins.setColorAt(TUBES * FULL + free, k < TUBES ? metal(k, fill[k]) : metals[0]);
		coins.instanceColor.needsUpdate = true;
	};
	const touch = [
		zone(27, 13, 8, -5.5, 7.5, -3, {
			hover: (p) => (finger = p ? clamp(Math.round((p.x + 16) / 4.2), 0, TUBES - 1) : -1),
			press: () => 'trigger',
		}),
		zone(12.5, 15, 15, 14.1, 8.5, -5, { hover: (p) => (open = p ? Math.max(open, 0.6) : open), press: () => (since = 0) }),
		zone(27, 14, 3, -6.2, 16, -15, { hover: () => {}, press: () => 'trigger' }),
	];
	group.add(...touch);
	return {
		group,
		zones: touch,
		trigger() {
			burst = 12;
			wait = 0;
			since = 0;
		},
		update(time, dt) {
			wait -= dt;
			since += dt;
			if (wait <= 0) {
				send();
				burst = Math.max(0, burst - 1);
				wait = burst ? 0.17 : 1.15;
			}
			movers.forEach((m, i) => {
				const n = TUBES * FULL + i;
				if (!m.on) return place(coins, n, 0, -20, 0, { sx: 0, sy: 0, sz: 0 });
				m.s += dt;
				const goal = m.k < TUBES ? tubeX(m.k) : 9.4;
				const roll = (goal + 19) / SPEED;
				const x = Math.min(-19 + m.s * SPEED, goal);
				const turn = { rx: Math.PI / 2, ry: -(x + 19) / R };
				if (m.s < roll) return place(coins, n, x, railY(x) - 0.08 + R, Z - 0.18, turn);
				if (m.k === TUBES) {
					m.on = false;
					sorted++;
					draw(m.k);
					return place(coins, n, 0, -20, 0, { sx: 0, sy: 0, sz: 0 });
				}
				flap[m.k] = 1;
				const f = m.s - roll;
				const ground = 1.45 + fill[m.k] * T;
				const y = railY(goal) + R - 26 * f * f;
				if (y > ground) return place(coins, n, x, y, Z, { rx: (Math.PI / 2) * (1 - smooth(0, 0.3, f)), ry: turn.ry });
				m.on = false;
				fill[m.k]++;
				sorted++;
				draw(m.k);
				place(coins, n, 0, -20, 0, { sx: 0, sy: 0, sz: 0 });
			});
			for (let k = 0; k < TUBES; k++) {
				flap[k] = ease(flap[k], 0, 5, dt);
				place(flaps, k, tubeX(k) - 1.5, railY(tubeX(k) - 1.5) - 0.3, Z, { rz: slope - flap[k] * 1.25 });
				// a full tube is booked: its stack sinks into the ground
				if (fill[k] >= FULL && !sink[k]) sink[k] = 0.001;
				if (sink[k]) sink[k] = Math.min(1, sink[k] + dt * 1.4);
				if (sink[k] === 1) {
					fill[k] -= 12;
					sink[k] = 0;
				}
				lift[k] = ease(lift[k], k === finger ? 1 : 0, 10, dt);
				const room = Math.min(0.28, (H - 0.6 - fill[k] * T) / Math.max(fill[k], 1));
				for (let i = 0; i < FULL; i++) {
					const y = 1.45 + i * (T + lift[k] * room) - smooth(0, 1, sink[k]) * 12 * T;
					const s = i < fill[k] && y > 0.9 ? 1 : 0;
					const off = Math.sin(i * 12.9 + k * 4.1);
					place(coins, k * FULL + i, tubeX(k) + off * 0.16, y, Z + Math.cos(i * 7.3 + k) * 0.16, { ry: off * 9 + lift[k] * i * 0.4, sx: s, sy: s, sz: s });
				}
			}
			coins.instanceMatrix.needsUpdate = flaps.instanceMatrix.needsUpdate = true;
			const wide = since < 5 ? 1.45 : 0.34;
			open = ease(open, Math.max(wide, open > 0.5 && since > 5 ? 0.34 : 0), 2.6, dt);
			hinge.rotation.y = open;
			spin = ease(spin, since < 5 ? 5 : 0, 3, dt);
			wheel.rotation.z = -spin;
			shine.emissiveIntensity = 0.7 + open * 1.5 + Math.sin(time * 2) * 0.1;
		},
	};
}

/** The armchair of the living room. */
function armchair() {
	const chair = new THREE.Group();
	const fabric = finish(new THREE.MeshPhysicalMaterial({ color: '#e24a22', roughness: 0.85, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb08a') }), { gloss: 0.1, relief: 0.1, scale: 6 });
	const soft = merge([
		block(3.1, 1, 2.9, 0.42, 5).translate(0, 1.15, 0.2),
		block(2.5, 0.72, 2.5, 0.34, 5).translate(0, 1.95, 0.35),
		block(3.3, 3.2, 0.95, 0.46, 5).rotateX(-0.16).translate(0, 1.2, -1.15),
		block(0.85, 1.9, 3, 0.4, 5).translate(-1.62, 1, 0.1),
		block(0.85, 1.9, 3, 0.4, 5).translate(1.62, 1, 0.1),
	]);
	const legs = [[-1.35, -1.1], [1.35, -1.1], [-1.35, 1.2], [1.35, 1.2]].map(([x, z]) => new THREE.CylinderGeometry(0.16, 0.08, 1.25, 12).translate(x, 0.62, z));
	chair.add(mesh(soft, fabric), mesh(merge(legs), gold()));
	return chair;
}

/** Joins the parts of a group that share a material and never move, which saves draw calls. */
function join(group) {
	const sorted = new Map();
	for (const m of group.children) {
		if (!m.isMesh || m.material.transparent) continue;
		const key = `${m.material.uuid}/${m.castShadow}`;
		sorted.set(key, [...(sorted.get(key) ?? []), m]);
	}
	for (const parts of sorted.values()) {
		if (parts.length < 2) continue;
		for (const m of parts) m.updateMatrix();
		const whole = mesh(merge(parts.map((m) => m.geometry.clone().applyMatrix4(m.matrix))), parts[0].material);
		whole.castShadow = parts[0].castShadow;
		group.remove(...parts);
		group.add(whole);
	}
}

/** A flat with its roof off. The figure walks from room to room, and the light follows. The plan is invented. */
function smarthome() {
	const group = new THREE.Group();
	footprint(group, 'Smart Home', 47, 37, 1.9);
	const flat = new THREE.Group();
	flat.position.z = -2.2;
	group.add(flat);
	const FLOOR = 1.5;
	flat.add(mesh(slab(44, 1.2, 32, 0.6, 0.15), material('#20282a', 0.5, 0.4)));

	const WARM = new THREE.Color('#ffb765');
	const ROOMS = [
		{ name: 'living', box: [-21, 1, 3, 15], floor: 'wood', lamp: [-8, 7] },
		{ name: 'kitchen', box: [3, 1, 21, 15], floor: 'tile', lamp: [13.4, 9.4] },
		{ name: 'bedroom', box: [-21, -15, -5, 1], floor: 'wood', lamp: [-12, -7] },
		{ name: 'bath', box: [-5, -15, 6, -3], floor: 'small', lamp: [0.5, -8] },
		{ name: 'hall', box: [-5, -3, 21, 1], floor: 'wood', lamp: [12, -1] },
		{ name: 'study', box: [6, -15, 21, -3], floor: 'wood', lamp: [13, -8.5] },
	].map((r) => ({ ...r, level: 0, on: false, mats: [], glows: [], layers: [] }));
	const room = Object.fromEntries(ROOMS.map((r) => [r.name, r]));

	/** A material that is lit by the lamp of its room. */
	const lit = (r, color, rough = 0.6, metal = 0, power = 0.62, extra) => {
		const key = `${color}/${rough}/${metal}/${power}`;
		const known = !extra && r.mats.find((m) => m.key === key);
		if (known) return known.mat;
		const emissive = new THREE.Color(color).multiply(WARM);
		const mat = finish(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: 0, ...extra }));
		r.mats.push({ key, mat, power });
		return mat;
	};

	// floors
	const boards = canvas(1024, 1024, (c) => {
		const r = random(4);
		for (let y = 0; y < 16; y++) {
			let x = -r() * 300;
			while (x < 1024) {
				const w = 260 + r() * 240;
				const v = r();
				c.fillStyle = `rgb(${150 + v * 34},${104 + v * 28},${64 + v * 22})`;
				c.fillRect(x, y * 64, w - 3, 61);
				for (let i = 0; i < 9; i++) {
					c.fillStyle = `rgba(60,34,14,${0.05 + r() * 0.1})`;
					c.fillRect(x + r() * w * 0.4, y * 64 + r() * 60, w * (0.3 + r() * 0.3), 1 + r() * 2);
				}
				x += w;
			}
		}
	});
	const tiles = (n, a, b) => canvas(1024, 1024, (c) => {
		const r = random(n);
		c.fillStyle = b;
		c.fillRect(0, 0, 1024, 1024);
		const s = 1024 / n;
		for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
			c.fillStyle = a;
			c.globalAlpha = 0.82 + r() * 0.18;
			c.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
		}
	});
	const covers = { wood: [boards, 12], tile: [tiles(4, '#cfd4cd', '#7e8a86'), 8], small: [tiles(8, '#9fc4bc', '#dfe8e4'), 8] };
	const pool = texture(canvas(256, 256, (c) => {
		const g = c.createRadialGradient(128, 128, 4, 128, 128, 128);
		g.addColorStop(0, 'rgba(255,255,255,1)');
		g.addColorStop(0.45, 'rgba(255,255,255,.42)');
		g.addColorStop(1, 'rgba(255,255,255,0)');
		c.fillStyle = '#000';
		c.fillRect(0, 0, 256, 256);
		c.fillStyle = g;
		c.fillRect(0, 0, 256, 256);
	}));
	const wash = texture(canvas(8, 256, (c) => {
		const g = c.createLinearGradient(0, 0, 0, 256);
		g.addColorStop(0, '#777');
		g.addColorStop(0.35, '#aaa');
		g.addColorStop(1, '#2c2c2c');
		c.fillStyle = g;
		c.fillRect(0, 0, 8, 256);
	}));
	/** Light that falls on a surface, as a layer that is added on top. `shine` builds the layers of a room at once. */
	const light = (r, geometry, map, power) => r.layers.push({ geometry, map, power });
	const shine = (r) => {
		for (const map of [pool, wash]) {
			const layers = r.layers.filter((l) => l.map === map);
			const mat = new THREE.MeshBasicMaterial({ map, color: '#000', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 });
			r.glows.push({ mat, power: layers[0].power });
			flat.add(new THREE.Mesh(merge(layers.map((l) => l.geometry)), mat));
		}
	};
	for (const r of ROOMS) {
		const [x1, z1, x2, z2] = r.box;
		const [w, d, x, z] = [x2 - x1, z2 - z1, (x1 + x2) / 2, (z1 + z2) / 2];
		const [ctx, size] = covers[r.floor];
		const map = texture(ctx);
		map.wrapS = map.wrapT = THREE.RepeatWrapping;
		map.repeat.set(w / size, d / size);
		map.offset.set(x1 / size, z1 / size);
		const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), finish(new THREE.MeshStandardMaterial({ map, color: '#b9b9b9', roughness: r.floor === 'wood' ? 0.5 : 0.3 }), { gloss: 0.25, relief: 0.006 }));
		floor.position.set(x, FLOOR - 0.28, z);
		floor.receiveShadow = true;
		flat.add(floor);
		const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
		const [p, uv] = [g.attributes.position, g.attributes.uv];
		const reach = Math.max(w, d) * 0.72;
		for (let i = 0; i < p.count; i++) uv.setXY(i, clamp((p.getX(i) + x - r.lamp[0]) / reach / 2 + 0.5), clamp((p.getZ(i) + z - r.lamp[1]) / reach / 2 + 0.5));
		light(r, g.translate(x, FLOOR - 0.27, z), pool, 0.8);
	}

	// walls, cut open at the top, with a dark edge like in a drawing
	const plaster = [];
	const cuts = [];
	const wall = (vertical, at, from, to, h, before, after, thick = 0.5) => {
		const [l, m] = [to - from, (from + to) / 2];
		const put = (g) => (vertical ? g.rotateY(Math.PI / 2).translate(at, 0, m) : g.translate(m, 0, at));
		plaster.push(put(new THREE.BoxGeometry(l, h, thick).translate(0, h / 2 + 1.2, 0)));
		cuts.push(put(new THREE.BoxGeometry(l, 0.1, thick).translate(0, h + 1.25, 0)));
		for (const [name, side] of [[before, -1], [after, 1]]) {
			if (!name) continue;
			const g = new THREE.PlaneGeometry(l, h).translate(0, h / 2 + 1.2, 0);
			const s = side * (thick / 2 + 0.015);
			light(room[name], vertical ? g.rotateY((side * Math.PI) / 2).translate(at + s, 0, m) : g.rotateY(side < 0 ? Math.PI : 0).translate(m, 0, at + s), wash, 0.95);
		}
	};
	const [TALL, MID, LOW] = [7, 5.6, 1.5];
	const frames = [];
	const panes = [];
	/** A window: parapet, frame, glass and lintel. */
	const opening = (vertical, at, from, to, inside) => {
		const [l, m] = [to - from, (from + to) / 2];
		const put = (g) => (vertical ? g.rotateY(Math.PI / 2).translate(at, 0, m) : g.translate(m, 0, at));
		wall(vertical, at, from, to, 2, null, inside);
		plaster.push(put(new THREE.BoxGeometry(l, 0.9, 0.5).translate(0, TALL + 0.75, 0)));
		cuts.push(put(new THREE.BoxGeometry(l, 0.1, 0.5).translate(0, TALL + 1.25, 0)));
		for (const y of [3.2, TALL + 0.18]) frames.push(put(new THREE.BoxGeometry(l, 0.24, 0.3).translate(0, y + 0.02, 0)));
		for (const x of [-l / 2 + 0.12, 0, l / 2 - 0.12]) frames.push(put(new THREE.BoxGeometry(0.24, TALL - 2.8, 0.3).translate(x, 5.3, 0)));
		panes.push(put(new THREE.PlaneGeometry(l, TALL - 2.8).translate(0, 5.3, 0)));
	};
	// outside
	wall(false, -15, -21, -16.5, TALL, null, 'bedroom');
	opening(false, -15, -16.5, -9.5, 'bedroom');
	wall(false, -15, -9.5, -5, TALL, null, 'bedroom');
	wall(false, -15, -5, 6, TALL, null, 'bath');
	wall(false, -15, 6, 9.5, TALL, null, 'study');
	opening(false, -15, 9.5, 17.5, 'study');
	wall(false, -15, 17.5, 21, TALL, null, 'study');
	wall(true, -21, -15, 1, TALL, null, 'bedroom');
	wall(true, -21, 1, 4, TALL, null, 'living');
	opening(true, -21, 4, 12, 'living');
	wall(true, -21, 12, 15, TALL, null, 'living');
	wall(true, 21, -15, -3, LOW, 'study');
	wall(true, 21, -3, 1, LOW, 'hall');
	wall(true, 21, 1, 15, LOW, 'kitchen');
	wall(false, 15, -21, 3, LOW, 'living');
	wall(false, 15, 3, 21, LOW, 'kitchen');
	// inside, with gaps for the doors
	wall(false, 1, -21, -5, MID, 'bedroom', 'living');
	wall(false, 1, -5, -2.2, MID, 'hall', 'living');
	wall(false, 1, 0.8, 3, MID, 'hall', 'living');
	wall(false, 1, 3, 5, MID, 'hall', 'kitchen');
	wall(false, 1, 8, 21, MID, 'hall', 'kitchen');
	wall(true, 3, 1, 4.6, MID, 'living', 'kitchen');
	wall(true, 3, 9.6, 15, LOW, 'living', 'kitchen');
	wall(true, -5, -15, -2.6, MID, 'bedroom', 'bath');
	wall(false, -3, -5, 0.4, MID, 'bath', 'hall');
	wall(false, -3, 3.2, 6, MID, 'bath', 'hall');
	wall(true, 6, -15, -3, MID, 'bath', 'study');
	wall(false, -3, 6, 9.6, MID, 'study', 'hall');
	wall(false, -3, 12.4, 21, MID, 'study', 'hall');
	ROOMS.forEach(shine);
	flat.add(mesh(merge(plaster), material('#8f9b97', 0.85)), mesh(merge(cuts), material('#141a1b', 0.6)), mesh(merge(frames), material('#e9e7de', 0.5)));
	const pane = new THREE.Mesh(merge(panes), new THREE.MeshPhysicalMaterial({ color: '#bfe6de', roughness: 0.05, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }));
	flat.add(pane);

	const y0 = FLOOR - 0.28;
	const put = (r, geometry, mat, x, z, turn = 0, y = 0) => {
		const m = mesh(geometry, mat, x, y0 + y, z);
		m.rotation.y = turn;
		flat.add(m);
		return m;
	};
	const legs = (w, d, h, r = 0.09) => [-1, 1].flatMap((a) => [-1, 1].map((b) => new THREE.CylinderGeometry(r, r * 0.7, h, 12).translate((a * w) / 2, h / 2, (b * d) / 2)));
	const rug = (r, w, d, x, z, a, b) => {
		const map = texture(canvas(512, Math.round((512 * d) / w), (c, cw, ch) => {
			c.fillStyle = a;
			c.fillRect(0, 0, cw, ch);
			c.strokeStyle = b;
			c.lineWidth = 9;
			c.strokeRect(24, 24, cw - 48, ch - 48);
			c.lineWidth = 5;
			for (let i = -ch; i < cw; i += 58) {
				c.beginPath();
				c.moveTo(i, ch - 44);
				c.lineTo(i + ch - 88, 44);
				c.stroke();
			}
		}));
		const g = slab(w, 0.12, d, 0.25, 0.04);
		const [p, uv] = [g.attributes.position, g.attributes.uv];
		for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, 0.5 - p.getZ(i) / d);
		put(r, g, finish(new THREE.MeshStandardMaterial({ map, roughness: 0.95 }), { gloss: 0.1, relief: 0.1, scale: 6 }), x, z);
	};
	const plant = (r, x, z, h) => {
		const leaf = new THREE.SphereGeometry(0.5, 12, 8).scale(0.45, 0.08, 1.35).translate(0, 0, 1.15);
		const rnd = random(Math.round(x * 7 + z));
		const leaves = Array.from({ length: 22 }, (_, i) => leaf.clone().scale(h, h, h).rotateX(-0.25 - rnd() * 0.95).rotateY(i * 2.4).translate(0, 1.1 + (i / 22) * h * 1.5, 0));
		put(r, merge(leaves), lit(r, '#2f7d4c', 0.6), x, z);
		put(r, lathe([[0, 0], [0.55, 0], [0.75, 1.15], [0.62, 1.15], [0.6, 1], [0, 1]], 28), lit(r, '#d9d2c4', 0.7), x, z);
	};

	// living room
	const { living, kitchen, bedroom, bath, hall, study } = room;
	rug(living, 11, 8, -8.6, 7.8, '#1f5a51', '#e6d9b4');
	const fabric = lit(living, '#d9552f', 0.9);
	put(living, merge([
		block(9.6, 1, 3.1, 0.35).translate(0, 0.35, 0), block(9.6, 2.2, 0.9, 0.4).translate(0, 0.9, -1.35), block(0.9, 1.5, 3.1, 0.38).translate(-4.7, 0.6, 0), block(0.9, 1.5, 3.1, 0.38).translate(4.7, 0.6, 0),
		...[-2.75, 0, 2.75].flatMap((x) => [block(2.65, 0.7, 2.4, 0.3).translate(x, 1.15, 0.25), block(2.5, 1.5, 0.65, 0.28).rotateX(-0.2).translate(x, 1.75, -0.7)]),
	]), fabric, -8.6, 12.6, Math.PI);
	put(living, merge([block(1.5, 1.4, 0.5, 0.24).rotateX(-0.3), block(1.4, 1.3, 0.5, 0.24).rotateX(-0.25).rotateZ(0.2).translate(6.2, 0, 0)]), lit(living, '#efe3c2', 0.95), -5.5, 12.7, Math.PI, 1.8);
	const wood = lit(living, '#7a4d2a', 0.45);
	put(living, merge([new THREE.CylinderGeometry(2, 2, 0.28, 56).translate(0, 1.5, 0), ...legs(2.2, 2.2, 1.4, 0.14)]), wood, -8.6, 7.8);
	put(living, merge([block(1.3, 0.16, 0.95, 0.04), block(1.2, 0.14, 0.9, 0.04).rotateY(0.3).translate(0, 0.16, 0)]), lit(living, '#2b8a78', 0.7), -9.1, 7.5, 0.4, 1.65);
	put(living, lathe([[0, 0], [0.24, 0], [0.32, 0.5], [0.27, 0.5], [0.22, 0.08], [0, 0.08]], 24), lit(living, '#f4f1e8', 0.4), -7.7, 8.3, 0, 1.65);
	put(living, merge([block(9, 1.1, 1.5, 0.12).translate(0, 0.4, 0), ...legs(8, 1, 0.5, 0.1)]), wood, -11.6, 2.2);
	put(living, block(7, 4, 0.22, 0.1), material('#0a0d0d', 0.2), -11.6, 1.75, 0, 1.75);
	const film = new THREE.MeshStandardMaterial({ color: '#050707', roughness: 0.15, emissive: '#ffffff', emissiveIntensity: 0.9, emissiveMap: texture(canvas(512, 288, (c) => {
		const g = c.createLinearGradient(0, 0, 0, 288);
		g.addColorStop(0, '#0b2c4a');
		g.addColorStop(0.6, '#e8743a');
		g.addColorStop(1, '#ffd08a');
		c.fillStyle = g;
		c.fillRect(0, 0, 512, 288);
		c.fillStyle = '#fff3d0';
		c.beginPath();
		c.arc(340, 170, 34, 0, 7);
		c.fill();
		[['#7c3a3a', 190, 60], ['#3a2036', 225, 42], ['#160f1f', 255, 26]].forEach(([color, y, h], k) => {
			c.fillStyle = color;
			c.beginPath();
			c.moveTo(0, 288);
			for (let x = 0; x <= 512; x += 16) c.lineTo(x, y + Math.sin(x * 0.02 + k * 2) * h * 0.6 + Math.sin(x * 0.07 + k) * h * 0.25);
			c.lineTo(512, 288);
			c.fill();
		});
	})) });
	put(living, new THREE.PlaneGeometry(6.7, 3.7), film, -11.6, 1.875, 0, 3.75).castShadow = false;
	const chair = armchair();
	chair.scale.setScalar(1.02);
	chair.position.set(-16.6, y0, 8.4);
	chair.rotation.y = 1.25;
	flat.add(chair);
	plant(living, -19.2, 2.7, 1.5);
	plant(living, 0.9, 13.2, 1.15);

	// kitchen
	const front = lit(kitchen, '#1f6e62', 0.5);
	const stone = lit(kitchen, '#ece7da', 0.25);
	put(kitchen, merge([0, 1, 2, 3].map((i) => block(2.3, 2.6, 2.1, 0.08).translate(i * 2.4, 0.2, 0))), front, 10, 2.45);
	put(kitchen, merge([0, 1, 2, 3].map((i) => block(1.1, 0.12, 0.12, 0.05).translate(i * 2.4, 2.35, 1.1))), gold(), 10, 2.45);
	put(kitchen, block(9.8, 0.26, 2.4, 0.08), stone, 13.6, 2.5, 0, 2.8);
	put(kitchen, merge([new THREE.BoxGeometry(2, 0.03, 1.4)]), material('#0b0e0f', 0.15), 12.4, 2.6, 0, 3.08);
	const rings = [[-0.5, -0.32], [0.5, -0.32], [-0.5, 0.32], [0.5, 0.32]].map(([x, z]) => new THREE.RingGeometry(0.2, 0.27, 28).rotateX(-Math.PI / 2).translate(x, 0, z));
	put(kitchen, merge(rings), glow('#ff5a2a', 1.6), 12.4, 2.6, 0, 3.11).castShadow = false;
	put(kitchen, block(1.8, 0.05, 1.3, 0.02), material('#5a6463', 0.25, 1), 15.6, 2.6, 0, 3.05);
	put(kitchen, wire([[0, 0, 0], [0, 1.1, 0], [0, 1.5, 0.35], [0, 1.25, 0.75]], 0.08, 24), steel(), 15.6, 1.8, 0, 3.05);
	put(kitchen, merge([block(2.3, 5.2, 2.2, 0.18)]), lit(kitchen, '#d7dbd8', 0.3, 0.6), 19.6, 2.4);
	put(kitchen, merge([block(0.1, 1.4, 0.12, 0.04).translate(-0.9, 3.4, 1.15), block(0.1, 1, 0.12, 0.04).translate(-0.9, 1.6, 1.15), new THREE.BoxGeometry(2.2, 0.05, 0.04).translate(0, 3, 1.1)]), material('#3b4444', 0.4, 0.8), 19.6, 2.4);
	const oak = lit(kitchen, '#a8713d', 0.45);
	put(kitchen, merge([new THREE.CylinderGeometry(2.7, 2.7, 0.3, 64).translate(0, 2.75, 0), lathe([[0, 0], [1.4, 0], [1.4, 0.12], [0.35, 0.4], [0.25, 1.4], [0.5, 2.7], [0, 2.75]], 40)]), oak, 13.4, 9.4);
	const stool = merge([block(1.5, 0.22, 1.45, 0.1).translate(0, 1.5, 0), ...legs(1.2, 1.15, 1.5, 0.08), block(1.45, 1.1, 0.16, 0.08).rotateX(0.12).translate(0, 2.1, 0.68)]);
	[0.5, 2.1, 3.65, 5.2].forEach((a) => put(kitchen, stool, lit(kitchen, '#e8b04a', 0.6), 13.4 + Math.sin(a) * 3.7, 9.4 + Math.cos(a) * 3.7, a));
	put(kitchen, lathe([[0, 0], [0.35, 0], [0.85, 0.42], [0.78, 0.46], [0.3, 0.1], [0, 0.1]], 32), lit(kitchen, '#f2efe6', 0.35), 13.4, 9.4, 0, 3.05);
	put(kitchen, merge([[0, 0], [0.32, 0.1], [-0.2, 0.3]].map(([x, z]) => new THREE.SphereGeometry(0.24, 16, 12).translate(x, 0.36, z))), lit(kitchen, '#e0542a', 0.4), 13.4, 9.4, 0, 3.05);

	// bedroom
	rug(bedroom, 11, 7.4, -13, -6.6, '#e7dcc6', '#c98a5a');
	put(bedroom, merge([block(6.6, 0.9, 7.6, 0.2), block(7, 3.4, 0.5, 0.2).translate(0, 0, -3.9)]), lit(bedroom, '#6b4527', 0.5), -13, -10.4);
	put(bedroom, block(6.2, 0.9, 7.1, 0.4), lit(bedroom, '#f1ece0', 0.9), -13, -10.3, 0, 0.8);
	put(bedroom, merge([block(6.6, 0.75, 4.9, 0.36), block(6.4, 0.35, 1.2, 0.17).translate(0, 0.55, -2.1)]), lit(bedroom, '#2a7f72', 0.95), -13, -9.1, 0, 1.15);
	put(bedroom, merge([-1.6, 1.6].map((x) => block(2.7, 0.75, 1.5, 0.36).rotateX(0.18).translate(x, 0, 0))), lit(bedroom, '#fbf7ee', 0.95), -13, -12.9, 0, 1.6);
	for (const x of [-17.7, -8.3]) {
		put(bedroom, block(1.8, 1.7, 1.6, 0.12), lit(bedroom, '#6b4527', 0.5), x, -13.4);
		put(bedroom, new THREE.CylinderGeometry(0.1, 0.35, 0.6, 20).translate(0, 0.3, 0), gold(), x, -13.4, 0, 1.7);
		bedroom.glows.push({ mat: put(bedroom, new THREE.CylinderGeometry(0.42, 0.62, 0.85, 28).translate(0, 0.42, 0), new THREE.MeshStandardMaterial({ color: '#f3e3c2', roughness: 0.8, emissive: '#ffc070' }), x, -13.4, 0, 2.2).material, shade: 2.6 });
	}
	put(bedroom, merge([0, 1, 2].map((i) => block(1.9, 5, 2.5, 0.08).rotateY(Math.PI / 2).translate(0, 0, i * 1.95))), lit(bedroom, '#d9d3c5', 0.6), -19.4, -4);

	// bath
	const white = lit(bath, '#f5f4ef', 0.18);
	const tubShape = roundedRect(3.4, 7, 1.3);
	tubShape.holes.push(roundedRect(2.7, 6.3, 1.05, -1.35, -3.15, THREE.Path));
	put(bath, merge([extrude(tubShape, 1.9, 0.12).rotateX(-Math.PI / 2), slab(3.2, 0.4, 6.8, 1.2, 0.1)]), white, -2.9, -10.7);
	put(bath, slab(2.75, 0.05, 6.35, 1.05, 0.01), new THREE.MeshPhysicalMaterial({ color: '#4fb7ad', roughness: 0.04, clearcoat: 1 }), -2.9, -10.7, 0, 1.45);
	put(bath, merge([block(2.8, 1.5, 1.7, 0.1).translate(0, 1.1, 0), block(3, 0.3, 1.9, 0.12).translate(0, 2.6, 0)]), white, 2.8, -13.8);
	const mirror = put(bath, new THREE.CircleGeometry(1.15, 48), material('#e6efec', 0.03, 1), 2.8, -14.72, 0, 5);
	mirror.castShadow = false;
	bath.glows.push({ mat: put(bath, new THREE.TorusGeometry(1.2, 0.07, 10, 64), new THREE.MeshStandardMaterial({ color: '#222', emissive: '#ffe2b8' }), 2.8, -14.7, 0, 5).material, shade: 3.5 });
	put(bath, merge([slab(1.5, 1.3, 2, 0.7, 0.2).translate(0, 0, 0.3), block(1.7, 2.5, 0.7, 0.15).translate(0, 0, -0.95)]), white, 4.9, -6.6, -Math.PI / 2);

	// study
	rug(study, 8, 5.6, 13.4, -9, '#23383a', '#5fb3a4');
	const desk = lit(study, '#a8713d', 0.45);
	put(study, merge([block(7.6, 0.25, 2.9, 0.08).translate(0, 2.7, 0), ...legs(7, 2.3, 2.7, 0.11)]), desk, 13.4, -12.8);
	put(study, merge([block(3.8, 2.2, 0.16, 0.07).translate(0, 0.7, 0), block(0.3, 0.8, 0.2, 0.05), block(1.4, 0.08, 0.8, 0.03)]), material('#101415', 0.4), 13.4, -13.4, 0, 2.95);
	const code = texture(canvas(512, 288, (c) => {
		c.fillStyle = '#07201d';
		c.fillRect(0, 0, 512, 288);
		const r = random(9);
		for (let i = 0; i < 13; i++) {
			let x = 24 + Math.floor(r() * 3) * 24;
			for (let n = 0; n < 4; n++) {
				const w = 24 + r() * 84;
				c.fillStyle = ['#6dffb0', '#ffb648', '#e9f1ea', '#5fb3a4'][Math.floor(r() * 4)];
				c.fillRect(x, 18 + i * 20, w, 9);
				x += w + 12;
			}
		}
	}));
	put(study, new THREE.PlaneGeometry(3.6, 2), new THREE.MeshStandardMaterial({ color: '#050707', roughness: 0.15, emissive: '#fff', emissiveMap: code, emissiveIntensity: 1.1 }), 13.4, -13.31, 0, 4.75).castShadow = false;
	put(study, merge([block(2.2, 0.1, 0.75, 0.04), block(0.4, 0.14, 0.6, 0.06).translate(1.8, 0, 0)]), lit(study, '#e9e6dc', 0.5), 13.2, -12.2, 0, 2.95);
	put(study, merge([block(1.9, 0.45, 1.8, 0.2).translate(0, 1.55, 0), block(1.8, 2.3, 0.35, 0.16).rotateX(0.12).translate(0, 2, 0.95), new THREE.CylinderGeometry(0.12, 0.12, 1.3, 14).translate(0, 0.95, 0), ...[0, 1, 2, 3, 4].map((i) => block(0.2, 0.18, 1.2, 0.07).translate(0, 0.2, 0.6).rotateY((i / 5) * Math.PI * 2))]), lit(study, '#262e2f', 0.6), 13.6, -9.9, 0.35);
	put(study, merge([block(0.2, 5.2, 1.4, 0.05), block(0.2, 5.2, 1.4, 0.05).translate(5, 0, 0), ...[0.2, 1.8, 3.4, 5].map((y) => block(5.2, 0.18, 1.4, 0.05).translate(2.5, y, 0))]), desk, 20.1, -4.2, Math.PI / 2);
	const colors = ['#d9552f', '#2a7f72', '#e8b04a', '#efe3c2', '#23383a'];
	const shelf = colors.map(() => []);
	const rb = random(12);
	for (const y of [0.4, 2, 3.6]) {
		for (let x = 0.3; x < 4.5; ) {
			const w = 0.18 + rb() * 0.22;
			shelf[Math.floor(rb() * 5)].push(block(w, 0.8 + rb() * 0.4, 0.95, 0.03, 1).translate(x + w / 2, y, 0));
			x += w + 0.03 + (rb() > 0.9 ? 0.5 : 0);
		}
	}
	shelf.forEach((books, i) => books.length && put(study, merge(books), lit(study, colors[i], 0.7), 20.1, -4.2, Math.PI / 2));
	plant(study, 7.6, -13.4, 1.3);

	// hall
	rug(hall, 12, 2.2, 13, -1, '#a63d20', '#f0c56a');
	put(hall, merge([block(3, 0.2, 1, 0.06).translate(0, 2.4, 0), block(0.2, 2.4, 0.9, 0.05).translate(-1.2, 0, 0), block(0.2, 2.4, 0.9, 0.05).translate(1.2, 0, 0)]), lit(hall, '#7a4d2a', 0.45), 17.8, -2.2);

	// one lamp per room
	for (const r of ROOMS) {
		const [x, z] = r.lamp;
		const [y, size] = r.name === 'hall' || r.name === 'bath' ? [6.4, 0.75] : [6.9, 1.05];
		put(r, lathe([[0.1, 1], [0.32, 0.9], [1, 0.12], [1.06, 0], [0.98, 0], [0.9, 0.12], [0.28, 0.82], [0.1, 0.86]], 40).scale(size, size, size), gold(), x, z, 0, y);
		put(r, new THREE.CylinderGeometry(0.035, 0.035, 2.4, 8), material('#101415', 0.6), x, z, 0, y + size + 1.1);
		const bulb = put(r, new THREE.SphereGeometry(0.42 * size, 24, 16), new THREE.MeshStandardMaterial({ color: '#fff2d8', emissive: '#ffcf8a' }), x, z, 0, y + 0.22);
		bulb.castShadow = false;
		r.glows.push({ mat: bulb.material, shade: 9 });
	}

	// the hub in the hall, and a sensor in every room
	put(hall, slab(1.3, 0.5, 1.3, 0.35, 0.12), material('#eef1ee', 0.35), 17.6, -2.2, 0, 2.6);
	const hub = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ff5530', emissiveIntensity: 3 });
	put(hall, new THREE.TorusGeometry(0.34, 0.05, 10, 40).rotateX(-Math.PI / 2), hub, 17.6, -2.2, 0, 3.12).castShadow = false;
	const eyes = [[-20.5, 14.2, living], [20.4, 14.2, kitchen], [-20.5, -14.5, bedroom], [-4.5, -3.5, bath], [20.4, 0.5, hall], [6.5, -14.5, study]].map(([x, z, r]) => {
		const y = r === living || r === kitchen || r === hall ? 1.3 : 5;
		put(r, new THREE.SphereGeometry(0.42, 24, 16), material('#f4f5f1', 0.3), x, z, 0, y);
		const eye = put(r, new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshStandardMaterial({ color: '#111', emissive: '#4dff9a' }), x - Math.sign(x + 1) * 0.3, z - Math.sign(z + 1) * 0.3, 0, y);
		eye.castShadow = false;
		return { r, mat: eye.material };
	});

	join(flat);

	// the figure and the rings its presence sends out
	const person = new THREE.Group();
	person.add(mesh(lathe([[0, 0], [0.95, 0], [0.98, 0.14], [0.8, 0.36], [0.46, 1.35], [0.34, 2], [0.52, 2.12], [0.52, 2.24], [0, 2.26]], 40), finish(new THREE.MeshPhysicalMaterial({ color: COLOR.signal, roughness: 0.35, clearcoat: 0.8 }), { relief: 0 })));
	person.add(mesh(new THREE.SphereGeometry(0.66, 32, 22), finish(new THREE.MeshPhysicalMaterial({ color: COLOR.signal, roughness: 0.35, clearcoat: 0.8 }), { relief: 0 }), 0, 2.72));
	flat.add(person);
	const waves = [0, 1, 2].map(() => {
		const m = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff8a5a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
		flat.add(m);
		return m;
	});
	const path = [
		[-8.6, 4.6, 2.6], [-0.7, 4.5], [-0.7, -1], [11, -1], [11, -6.6, 2.6], [11, -1], [6.5, -1], [6.5, 6, 2.6], [6.5, -1], [1.8, -1], [1.8, -6.5, 2], [1.8, -1],
		[-3.4, -0.9], [-6.6, -0.9], [-7.4, -4.4, 2.6], [-6.6, -0.9], [-3.4, -0.9], [-0.7, -1], [-0.7, 4.5],
	];
	const walk = [];
	let total = 0;
	path.forEach(([x, z, pause = 0], i) => {
		if (pause) walk.push({ t: total, d: pause, a: [x, z], b: [x, z] }), (total += pause);
		const [nx, nz] = path[(i + 1) % path.length];
		const d = Math.hypot(nx - x, nz - z) / 5.2;
		walk.push({ t: total, d, a: [x, z], b: [nx, nz] });
		total += d;
	});
	const inside = (x, z) => ROOMS.find(({ box: [x1, z1, x2, z2] }) => x >= x1 && x <= x2 && z >= z1 && z <= z2);

	let scene = 0;
	let near = null;
	let walked = 0;
	const touch = zone(44, 8, 32, 0, 5, -2.2, {
		hover: (p) => (near = p ? inside(p.x, p.z + 2.2) : null),
		press(p) {
			const r = inside(p.x, p.z + 2.2);
			if (r) r.on = !r.on;
		},
	});
	group.add(touch);
	const wave = [living, kitchen, hall, bath, study, bedroom];
	return {
		group,
		zones: [touch],
		trigger() {
			scene = 0;
		},
		update(time, dt) {
			// every now and then the evening scene runs by itself
			scene = scene > 20 ? 0 : scene + dt;
			walked = (walked + dt) % total;
			const leg = walk.findLast((s) => s.t <= walked) ?? walk[0];
			const k = clamp((walked - leg.t) / leg.d);
			const [x, z] = [mix(leg.a[0], leg.b[0], k), mix(leg.a[1], leg.b[1], k)];
			const moving = leg.a[0] !== leg.b[0] || leg.a[1] !== leg.b[1];
			person.position.set(x, y0 + (moving ? Math.abs(Math.sin(walked * 9)) * 0.22 : 0), z);
			person.rotation.z = moving ? Math.sin(walked * 9) * 0.05 : 0;
			waves.forEach((m, i) => {
				const p = (time * 0.5 + i / 3) % 1;
				m.position.set(x, y0 + 0.14, z);
				m.scale.setScalar(1 + p * 3.4);
				m.material.opacity = (1 - p) * 0.75;
			});
			const here = inside(x, z);
			for (const r of ROOMS) {
				const turn = scene - wave.indexOf(r) * 0.32;
				const goal = r === here || r.on || r === near || (turn > 0 && scene < 9) ? 1 : 0.05;
				r.level = ease(r.level, goal, goal > r.level ? 7 : 2.2, dt);
				for (const { mat, power } of r.mats) mat.emissiveIntensity = r.level * power;
				for (const { mat, power, shade } of r.glows) {
					if (shade) mat.emissiveIntensity = 0.05 + r.level * shade;
					else mat.color.copy(WARM).multiplyScalar(r.level * power);
				}
			}
			for (const { r, mat } of eyes) mat.emissiveIntensity = r === here ? 4 + Math.sin(time * 9) * 3 : 1.2;
			hub.emissiveIntensity = 2.5 + Math.sin(time * 3) * 1.5;
		},
	};
}

/** Builds one station after the other, with a break in between. */
export async function createStations(stacks) {
	const plan = {
		watchtime: [watchtime, 40, -39],
		jobs: [jobs, 39, -5.5],
		homelab: [() => homelab(stacks), 54, 41],
		imax: [imax, -1, 44],
		smarthome: [smarthome, -52, 44],
		finance: [finance, -83, 0],
	};
	const stations = {};
	for (const [name, [build, x, z]] of Object.entries(plan)) {
		stations[name] = build();
		stations[name].group.position.set(x, 0, z);
		await rest();
	}
	return stations;
}
