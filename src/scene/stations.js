import * as THREE from 'three';
import {
	COLOR, block, canvas, clamp, display, ease, extrude, finish, font, glow, gold, instances, lathe, material, merge, mesh, mix,
	movingDisplay, place, plastic, polygon, print, random, repeat, roundedRect, slab, smooth, steel, texture, tin, wire, zone,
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

	const sheet = (paper, ink, accent, tick) =>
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
	const raw = instances(card, new THREE.MeshStandardMaterial({ map: sheet('#f1eee4', '#33403e', '#8fa7a2'), roughness: 0.7 }), COUNT);
	const golden = new THREE.MeshStandardMaterial({ map: sheet('#ffcf72', '#3a2605', '#b97a14', true), roughness: 0.3, metalness: 0.55 });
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
		const touch = zone(W, H, D, 0, H / 2, 0, { hover: (p) => station.onHover(p ? i : -1), press: () => station.restart(i) });
		box.add(touch);
		group.add(box);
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

/** A small cinema. The film leader runs until new showtimes light up the seats. */
function imax() {
	const group = new THREE.Group();
	footprint(group, 'imax-seats', 44, 39);
	const hall = new THREE.Group();
	hall.position.z = -2.5;
	group.add(hall);
	const dark = material('#1a1e20', 0.7);
	const carpet = finish(new THREE.MeshStandardMaterial({ color: '#27171a', roughness: 0.95 }), { gloss: 0.1, relief: 0.12, scale: 5 });
	hall.add(mesh(slab(41, 1.4, 32.6, 0.8, 0.2), dark));

	const uniforms = { uTime: { value: 0 }, uFlash: { value: 0 } };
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
			c = mix(c, show, uFlash);`,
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

	// a seat under the pointer lights up, a click books it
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
			if (!booked.delete(i)) booked.add(i);
		},
	});
	rows.rotation.x = -0.17;
	const picture = zone(32, 16, 4, 0, 10, -14.5, { hover: () => {}, press: () => 'trigger' });
	group.add(rows, picture);

	let since = 2;
	return {
		group,
		zones: [rows, picture],
		trigger() {
			since = 0;
		},
		update(time, dt) {
			since += dt;
			if (since > 13) since = 0;
			const lit = smooth(0, 0.35, since) * (1 - smooth(8.5, 9.5, since));
			uniforms.uTime.value = time;
			uniforms.uFlash.value = lit;
			beam.material.uniforms.uPower.value = 0.16 + lit * 0.1 + Math.sin(time * 40) * 0.008;
			spots.forEach(([x, y, z], i) => {
				const delay = 0.25 + Math.hypot(x, z + 12) * 0.045;
				const on = smooth(delay, delay + 0.3, since) * (1 - smooth(8.5 + delay * 0.4, 9.2 + delay * 0.4, since));
				lifts[i] = ease(lifts[i], i === finger ? 1 : 0, 16, dt);
				const hop = Math.sin(clamp((since - delay) / 0.45) * Math.PI) * 1.1 + lifts[i] * 0.9;
				place(seats, i, x, y + hop, z, { ry: -x * 0.012 });
				place(frames, i, x, y + hop, z, { ry: -x * 0.012 });
				seats.setColorAt(i, c.lerpColors(cloth1, free, booked.has(i) ? 1 : Math.max(on, lifts[i])));
			});
			seats.instanceMatrix.needsUpdate = frames.instanceMatrix.needsUpdate = true;
			seats.instanceColor.needsUpdate = true;
		},
	};
}

/** The armchair whose price is being watched. */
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

/** A price as a staircase. When it steps down, the phone next to it lights up. */
function westwing() {
	const group = new THREE.Group();
	footprint(group, 'westwing-notif', 45, 35);
	const COUNT = 15;
	const plinth = new THREE.Group();
	plinth.position.set(-5.5, 0, -4);
	group.add(plinth);
	plinth.add(mesh(slab(32.4, 1.3, 9.6, 0.9, 0.25), material('#1d2223', 0.35, 0.75)), bolts([[-15.2, -3.9, 0, 1.25], [15.2, -3.9, 0, 1.25], [-15.2, 3.9, 0, 1.25], [15.2, 3.9, 0, 1.25]], 0.42));
	const ticks = Array.from({ length: 29 }, (_, i) => new THREE.BoxGeometry(0.08, 0.02, i % 7 ? 0.45 : 0.9).translate(-14 + i, 1.31, 4.2));
	plinth.add(mesh(merge(ticks), material(COLOR.silk, 0.7)));
	const bars = instances(block(1.74, 1, 5.4, 0.04, 1), material('#ffffff', 0.3, 0.7), COUNT);
	const caps = instances(slab(1.8, 0.42, 5.5, 0.18, 0.12), material('#ffffff', 0.2, 1), COUNT);
	plinth.add(bars, caps);
	const r = random(11);
	let price = 13;
	const next = (drop) => {
		price = drop ? Math.max(3.4, price - 4.6) : clamp(price + (r() > 0.6 ? r() * 1.6 : 0), 3.4, 14);
		if (!drop && price < 5) price = 13;
		return price;
	};
	const target = Array.from({ length: COUNT }, (_, i) => next(i === 6 || i === 12));
	const height = [...target];
	const [warm, cool, c] = [new THREE.Color('#aeb9b6'), new THREE.Color(COLOR.gold), new THREE.Color()];
	const chair = armchair();
	chair.scale.setScalar(1.08);
	chair.rotation.y = 0.35;
	plinth.add(chair);

	const phone = new THREE.Group();
	phone.position.set(16, 0.9, 0);
	phone.rotation.set(-0.2, -0.3, 0);
	phone.add(mesh(extrude(roundedRect(8.8, 18, 1.35, -4.4, 0), 0.95, 0.2, 20).translate(0, 0, -0.55), material('#3b4244', 0.24, 1)));
	phone.add(mesh(extrude(roundedRect(8.36, 17.56, 1.15, -4.18, 0.22), 0.12, 0.04, 20).translate(0, 0, 0.33), material('#040606', 0.08)));
	phone.add(mesh(merge([block(0.14, 2.4, 0.36, 0.06).translate(4.42, 11.5, 0), block(0.14, 1.3, 0.36, 0.06).translate(-4.42, 12.6, 0), block(0.14, 1.3, 0.36, 0.06).translate(-4.42, 10.8, 0)]), steel()));
	group.add(mesh(merge([slab(7.4, 0.9, 5.4, 1.1, 0.25), block(6, 2.1, 0.8, 0.3).rotateX(-0.2).translate(0, 0.4, -1.3), block(6, 1.5, 0.6, 0.25).translate(0, 0.4, 1.35)]).rotateY(-0.3).translate(16, 0, 0), steel()));
	const screen = (on) =>
		texture(
			canvas(780, 1680, (x) => {
				const g = x.createLinearGradient(0, 0, 500, 1680);
				g.addColorStop(0, on ? '#2f9e8f' : '#0f302d');
				g.addColorStop(0.55, on ? '#125a51' : '#081c1a');
				g.addColorStop(1, on ? '#0a2f2b' : '#050f0e');
				x.fillStyle = g;
				x.beginPath();
				x.roundRect(0, 0, 780, 1680, 96);
				x.fill();
				x.globalAlpha = on ? 0.12 : 0.05;
				x.fillStyle = '#fff';
				for (let i = 0; i < 4; i++) {
					x.beginPath();
					x.arc(640 - i * 40, 1380, 620 - i * 150, 0, 7);
					x.fill();
				}
				x.globalAlpha = 1;
				x.fillStyle = '#000';
				x.beginPath();
				x.roundRect(280, 34, 220, 60, 30);
				x.fill();
				x.fillStyle = 'rgba(255,255,255,.75)';
				x.beginPath();
				x.roundRect(270, 1630, 240, 10, 5);
				x.fill();
				if (!on) return;
				x.fillStyle = 'rgba(248,247,241,.96)';
				x.beginPath();
				x.roundRect(36, 330, 708, 330, 56);
				x.fill();
				x.fillStyle = COLOR.signal;
				x.beginPath();
				x.roundRect(76, 374, 96, 96, 26);
				x.fill();
				x.strokeStyle = '#fff';
				x.lineWidth = 11;
				x.lineCap = x.lineJoin = 'round';
				x.beginPath();
				x.moveTo(98, 402);
				x.lineTo(118, 428);
				x.lineTo(130, 418);
				x.lineTo(150, 446);
				x.stroke();
				x.fillStyle = '#10211f';
				x.font = font(52, 800, false);
				x.fillText('Preis gesunken', 202, 416);
				x.fillStyle = '#56706b';
				x.font = font(38, 500, false);
				x.fillText('westwing-notif', 202, 468);
				x.fillStyle = '#10211f';
				x.font = font(46, 600, false);
				x.fillText('Neuer Tiefstpreis!', 80, 566);
				x.fillStyle = '#56706b';
				x.font = font(38, 500, false);
				x.fillText('Sessel, wieder günstiger', 80, 622);
			}),
		);
	const [idle, alert] = [screen(false), screen(true)];
	const glass = new THREE.Mesh(new THREE.PlaneGeometry(7.9, 17.02), display(idle, 1.1));
	glass.material.transparent = true;
	glass.position.set(0, 9, 0.46);
	phone.add(glass);
	group.add(phone);

	const rings = [0, 1].map(() => {
		const m = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, depthWrite: false }));
		m.position.set(16, 10, 0);
		m.rotation.copy(phone.rotation);
		group.add(m);
		return m;
	});

	let clock = 0;
	let beat = 0;
	let since = 0.6;
	let seat = height.at(-1);
	const push = (drop) => {
		target.shift();
		target.push(next(drop));
		height.shift();
		height.push(height.at(-1));
		if (drop) since = 0;
	};
	let finger = -1;
	const lifts = Array(COUNT).fill(0);
	const touch = [
		zone(30, 19, 7, -5.5, 9.5, -4, {
			hover: (p) => (finger = p ? clamp(Math.round((p.x + 5.5) / 1.94) + 7, 0, COUNT - 1) : -1),
			press: () => 'trigger',
		}),
		zone(9.5, 19, 5, 16, 9.5, 0, { hover: () => {}, press: () => (since = 0) }),
	];
	group.add(...touch);
	return {
		group,
		zones: touch,
		trigger() {
			if (price < 7.5) price = 12.5;
			push(true);
			clock = 0;
		},
		update(time, dt) {
			clock += dt;
			since += dt;
			if (clock > 0.9) {
				clock = 0;
				beat++;
				push(beat % 7 === 0);
			}
			const slide = 1 - smooth(0, 0.35, clock);
			for (let i = 0; i < COUNT; i++) {
				height[i] = ease(height[i], target[i], 7, dt);
				const x = (i - 7 + slide) * 1.94;
				const sx = i === COUNT - 1 ? 1 - slide * 0.6 : 1;
				lifts[i] = ease(lifts[i], i === finger ? 1.8 : Math.abs(i - finger) === 1 && finger >= 0 ? 0.8 : 0, 14, dt);
				const h = height[i] + lifts[i];
				place(bars, i, x, 1.3, 0, { sy: h, sx });
				place(caps, i, x, 1.3 + h - 0.05, 0, { sx });
				c.lerpColors(cool, warm, smooth(6, 11, height[i]));
				bars.setColorAt(i, c);
				caps.setColorAt(i, c);
			}
			for (const m of [bars, caps]) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
			seat = ease(seat, Math.max(target[COUNT - 1], target[COUNT - 2]), 6, dt);
			chair.position.set(12.4, 1.72 + Math.max(seat, height[COUNT - 1] + lifts[COUNT - 1], height[COUNT - 2] + lifts[COUNT - 2]), 0);
			chair.scale.y = 1.08 - 0.16 * Math.exp(-since * 5) * Math.cos(since * 22);
			const map = since < 4.5 ? alert : idle;
			if (glass.material.emissiveMap !== map) glass.material.emissiveMap = map;
			phone.position.x = 16 + (since < 0.7 ? Math.sin(since * 70) * 0.14 : 0);
			rings.forEach((ring, i) => {
				const p = clamp((since - i * 0.3) / 1.3);
				ring.scale.setScalar(6 + p * 13);
				ring.material.opacity = p > 0 ? (1 - p) * 0.7 : 0;
			});
		},
	};
}

/** A fullscreen stream with the chat floating in front of it. */
function chat() {
	const group = new THREE.Group();
	footprint(group, 'Floating Twitch Chat', 42, 35);
	const tv = new THREE.Group();
	tv.position.set(0, 0, -7);
	const alloy = material('#9ea6a4', 0.3, 0.95);
	tv.add(mesh(extrude(roundedRect(33.6, 20, 0.7), 0.9, 0.18, 10).translate(0, 13, -0.2), material('#22282a', 0.3, 0.8)));
	tv.add(mesh(extrude(roundedRect(33.2, 19.6, 0.55), 0.14, 0.04, 10).translate(0, 13, 0.66), material('#040606', 0.1)));
	tv.add(mesh(merge([slab(15, 0.6, 8.6, 1.6, 0.2), extrude(polygon([[-2.6, 0], [2.6, 0], [1.6, 9], [-1.6, 9]]), 0.7, 0.18).rotateX(-0.12).translate(0, 0.5, -1.6), block(8, 6, 1.4, 0.5).translate(0, 7.5, -1.2)]), alloy));
	tv.add(mesh(merge([wire([[0, 9, -2], [0.4, 5, -3.4], [1.5, 1, -4], [8, 0.35, -5], [15, 0.35, -4]], 0.26)]), material('#101314', 0.6)));
	const uniforms = { uTime: { value: 0 } };
	const stream = new THREE.Mesh(
		new THREE.PlaneGeometry(32.2, 18.6),
		movingDisplay(
			`float hill(float x, float s){ return sin(x * 2.1 + s) * .5 + sin(x * 4.7 + s * 2.3) * .28 + sin(x * 9.1 + s * 4.) * .09 + sin(x * 31. + s * 7.) * .025; }
			float rnd(float n){ return fract(sin(n * 91.7) * 43758.5453); }`,
			`vec2 p = vec2(uv.x * 1.73, uv.y);
			c = mix(vec3(1., .62, .30), vec3(.15, .30, .46), smoothstep(.32, 1., p.y));
			c = mix(c, vec3(.96, .42, .30), .5 * smoothstep(.16, 0., abs(p.y - .5)));
			float sun = length(p - vec2(1.15, .62));
			c = mix(c, vec3(1., .95, .78), smoothstep(.12, .114, sun));
			c += vec3(1., .52, .22) * .4 * exp(-sun * 4.2);
			float cloud = sin(p.x * 5. + uTime * .05) * .5 + sin(p.x * 13. - p.y * 30.) * .3;
			c = mix(c, vec3(1., .78, .62), .22 * smoothstep(.2, .8, cloud) * smoothstep(.1, 0., abs(p.y - .8)));
			for (int i = 0; i < 5; i++) {
				float f = float(i);
				float x = p.x * (1.1 + f * .28) + uTime * (.02 + f * f * .012);
				float h = .55 - f * .105 + hill(x, f * 3.7) * (.095 - f * .006);
				if (i > 2) { float t = floor(x * 26.); float w = fract(x * 26.) - .5; h += max(0., (.028 + .03 * rnd(t + f * 9.)) * (1. - abs(w) * 2.4)); }
				vec3 land = mix(vec3(.72, .36, .32), vec3(.03, .10, .13), f / 4.);
				land = mix(land, vec3(1., .55, .32), .35 * (1. - f / 4.) * smoothstep(.14, 0., h - p.y));
				c = mix(c, land, smoothstep(h + .003, h - .001, p.y));
			}
			c *= 1. - .35 * pow(length(uv - .5) * 1.3, 3.);`,
			uniforms, 1.35,
		),
	);
	stream.position.set(0, 13, 0.82);
	tv.add(stream);
	group.add(tv);

	// a small keyboard in front of the screen
	const keys = [];
	for (let row = 0; row < 4; row++) for (let n = 0; n < 14 - (row === 3 ? 6 : 0); n++) keys.push([(n - 6.5) * 1.18 + (row === 3 ? (n > 3 ? 7 : 0) : 0), row * 1.2 - 1.75]);
	const board = new THREE.Group();
	board.position.set(-4, 0, 6.6);
	board.rotation.y = 0.05;
	board.add(mesh(slab(17.6, 0.75, 5.9, 0.6, 0.18), alloy));
	const caps = repeat([[block(1.02, 0.55, 1.02, 0.16, 2).translate(0, 0.72, 0), material('#1d2224', 0.55)]], keys).children[0];
	board.add(caps);
	board.add(mesh(block(4.5, 0.55, 1.02, 0.16).translate(-0.6, 0.72, 1.85), material('#e8431f', 0.5)));
	group.add(board);

	const ctx = canvas(768, 1080);
	const map = texture(ctx);
	const pane = new THREE.Group();
	pane.add(mesh(extrude(roundedRect(11.8, 16.6, 0.8), 0.24, 0.07, 12), new THREE.MeshPhysicalMaterial({ color: '#0b1c1a', roughness: 0.12, transparent: true, opacity: 0.72, clearcoat: 1, clearcoatRoughness: 0.05 })));
	const text = new THREE.Mesh(new THREE.PlaneGeometry(11.38, 16), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
	text.position.z = 0.27;
	pane.add(text);
	group.add(pane);

	const r = random(5);
	const pick = (list) => list[Math.floor(r() * list.length)];
	const people = [['mila', '#ff9a6b'], ['tobi_', '#7fe8d6'], ['nightowl', '#ffd27a'], ['pixelpaul', '#bcd6ff'], ['jonas', '#f7a8c4'], ['ellie', '#b8f28a']];
	const words = ['that jump!', 'hi chat', 'one more round', 'gg', 'what a view', 'finally live', 'so close', 'nice run', 'same time tomorrow?', 'clip it', 'wow'];
	const line = (own) => ({ own, who: own ? ['you', '#ffffff'] : pick(people), text: own ? 'hello from lucask.dev' : pick(words), emote: r() > 0.5 || own });
	const lines = Array.from({ length: 14 }, () => line(false));
	let offset = 0;
	let clock = 0;
	let burst = 9;
	const smile = (x, y, s) => {
		const g = ctx.createRadialGradient(x - s * 0.3, y - s * 0.35, s * 0.1, x, y, s);
		g.addColorStop(0, '#fff0b8');
		g.addColorStop(1, '#f5ab2c');
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(x, y, s, 0, 7);
		ctx.fill();
		ctx.fillStyle = '#3a2204';
		ctx.beginPath();
		ctx.arc(x - s * 0.33, y - s * 0.2, s * 0.14, 0, 7);
		ctx.arc(x + s * 0.33, y - s * 0.2, s * 0.14, 0, 7);
		ctx.fill();
		ctx.beginPath();
		ctx.arc(x, y + s * 0.12, s * 0.5, 0.15, Math.PI - 0.15);
		ctx.fill();
	};
	const draw = () => {
		ctx.clearRect(0, 0, 768, 1080);
		ctx.save();
		ctx.beginPath();
		ctx.roundRect(0, 0, 768, 1080, 50);
		ctx.clip();
		ctx.textBaseline = 'middle';
		lines.forEach((l, i) => {
			const y = 1010 - (lines.length - 1 - i) * 82;
			ctx.globalAlpha = smooth(-20, 200, y);
			if (l.own) {
				ctx.fillStyle = COLOR.signal;
				ctx.beginPath();
				ctx.roundRect(20, y - 38, 728, 76, 22);
				ctx.fill();
			}
			ctx.fillStyle = l.who[1];
			ctx.font = font(38, 800, false);
			ctx.fillText(l.who[0], 48, y);
			let x = 48 + ctx.measureText(l.who[0]).width + 20;
			ctx.fillStyle = '#eef6f0';
			ctx.font = font(38, 500, false);
			ctx.fillText(l.text, x, y);
			x += ctx.measureText(l.text).width + 36;
			if (l.emote) smile(x, y, 23);
		});
		ctx.restore();
		map.needsUpdate = true;
	};
	const face = canvas(256, 128, (c) => {
		c.fillStyle = '#ffc34d';
		c.fillRect(0, 0, 256, 128);
		c.fillStyle = '#3a2204';
		for (const x of [52, 76]) c.beginPath(), c.ellipse(x, 52, 4.5, 8, 0, 0, 7), c.fill();
		c.beginPath();
		c.ellipse(64, 70, 17, 14, 0, 0, Math.PI);
		c.fill();
	});
	const balls = instances(new THREE.SphereGeometry(0.95, 32, 20), new THREE.MeshPhysicalMaterial({ map: texture(face), roughness: 0.25, clearcoat: 1 }), 18);
	const paths = Array.from({ length: 18 }, () => [(r() - 0.5) * 13, 8 + r() * 9, 2 + r() * 7, r() * 0.35, (r() - 0.5) * 2]);
	group.add(balls);

	const push = (own) => {
		lines.shift();
		lines.push(line(own));
		offset = 1;
		clock = 0;
		draw();
	};
	draw();
	let finger = -1;
	const depth = keys.map(() => 0);
	const send = () => 'trigger';
	const touch = [
		zone(34, 21, 3, 0, 13, -6.5, { hover: () => {}, press: send }),
		zone(12, 17, 2, 11, 12.2, 0.5, { hover: () => {}, press: send }),
		zone(18, 2.4, 6.4, -4, 1, 6.6, {
			hover(p) {
				finger = p ? keys.reduce((best, [x, z], i) => (Math.hypot(x - 4 - p.x, z + 6.6 - p.z) < Math.hypot(keys[best][0] - 4 - p.x, keys[best][1] + 6.6 - p.z) ? i : best), 0) : -1;
			},
			press: send,
		}),
	];
	group.add(...touch);
	return {
		group,
		zones: touch,
		trigger() {
			push(true);
			burst = 0;
		},
		update(time, dt) {
			uniforms.uTime.value = time;
			clock += dt;
			burst += dt;
			if (clock > 1.3) push(false);
			if (offset > 0) {
				// the picture slides, so it is painted and uploaded only once per message
				offset = Math.max(0, offset - dt * 5);
				map.offset.y = (offset * 82) / 1080;
			}
			keys.forEach(([x, z], i) => {
				depth[i] = ease(depth[i], i === finger ? 0.3 : 0, i === finger ? 30 : 8, dt);
				place(caps, i, x, -depth[i], z);
			});
			caps.instanceMatrix.needsUpdate = true;
			pane.position.set(11, 12.2 + Math.sin(time * 1.1) * 0.35, 0.5);
			pane.rotation.y = -0.2 + Math.sin(time * 0.7) * 0.05;
			paths.forEach(([x, up, z, delay, spin], i) => {
				const p = clamp((burst - delay) / 1.6);
				const s = Math.sin(p * Math.PI) ** 0.5 || 0;
				place(balls, i, 9 + x * p, 5 + Math.sin(p * 2.6) * up - p * 3, 2 + z * p, { sx: s, sy: s, sz: s, ry: spin * p, rz: spin * p * 0.6 });
			});
			balls.instanceMatrix.needsUpdate = true;
		},
	};
}

export function createStations(stacks) {
	const at = (station, x, z) => {
		station.group.position.set(x, 0, z);
		return station;
	};
	return {
		watchtime: at(watchtime(), 40, -39),
		jobs: at(jobs(), 39, -5.5),
		homelab: at(homelab(stacks), 54, 41),
		imax: at(imax(), -1, 44),
		westwing: at(westwing(), -52, 44),
		chat: at(chat(), -83, 0),
	};
}
