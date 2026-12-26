import * as THREE from 'three';
import {
	COLOR, block, canvas, clamp, ease, font, gold, instances, material, merge, mesh, mix, place, random, silkscreen, slab,
	smooth, steel, texture,
} from './kit.js';

const PAPER = '#f4f3ec';

/** Prints the project's name and outline on the board, like a part's marking. */
function footprint(group, name, w, d, height = 2.6) {
	const line = 0.22;
	const cut = 8;
	const bars = [
		new THREE.PlaneGeometry(w - cut, line).translate(cut / 2, d / 2, 0),
		new THREE.PlaneGeometry(w, line).translate(0, -d / 2, 0),
		new THREE.PlaneGeometry(line, d - cut).translate(-w / 2, -cut / 2, 0),
		new THREE.PlaneGeometry(line, d).translate(w / 2, 0, 0),
		new THREE.PlaneGeometry(Math.hypot(cut, cut), line).rotateZ(Math.PI / 4).translate(-w / 2 + cut / 2, d / 2 - cut / 2, 0),
	];
	const outline = new THREE.Mesh(merge(bars).rotateX(-Math.PI / 2), material(COLOR.silk, 0.8));
	outline.position.y = 0.09;
	outline.receiveShadow = true;
	const label = silkscreen(name, height);
	label.position.x = -w / 2 + 1;
	label.position.z = d / 2 - height * 0.72;
	group.add(outline, label);
}

/** One gold pin per second on the page; the display shows the time like the extension's counter. */
function watchtime() {
	const group = new THREE.Group();
	footprint(group, 'Watchtime Tracker', 42, 38);
	const base = mesh(new THREE.CylinderGeometry(15.4, 15.8, 1.6, 96).translate(0, 0.8, 0), material(COLOR.chip, 0.5), 0, 0, -2);
	group.add(base);
	const pins = instances(new THREE.CylinderGeometry(0.42, 0.42, 1, 12).translate(0, 0.5, 0), gold(), 60);
	const heights = Array(60).fill(0.5);
	base.add(pins);

	const face = canvas(640, 400);
	const map = texture(face);
	const stand = new THREE.Group();
	stand.position.set(0, 1.6, 0);
	stand.rotation.x = -0.5;
	stand.add(mesh(block(15, 10, 1.2, 0.8, 4), material(COLOR.graphite, 0.4)));
	const glass = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 8.625), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
	glass.position.set(0, 5, 0.62);
	stand.add(glass);
	base.add(stand);

	let seconds = 0;
	let running = true;
	let drawn = '';
	const draw = () => {
		const s = Math.floor(seconds);
		const text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
		if (drawn === text + running) return;
		drawn = text + running;
		const c = face;
		c.fillStyle = '#0a1716';
		c.fillRect(0, 0, 640, 400);
		c.fillStyle = PAPER;
		c.font = font(170, 800);
		c.textAlign = 'center';
		c.fillText(text, 320, 235);
		c.fillStyle = COLOR.signal;
		c.fillRect(60, 322, (520 * (s % 60)) / 59, 14);
		c.globalAlpha = 0.25;
		c.fillStyle = PAPER;
		c.fillRect(60, 322, 520, 14);
		c.globalAlpha = 1;
		c.beginPath();
		if (running) c.rect(302, 268, 12, 34), c.rect(326, 268, 12, 34);
		else c.moveTo(304, 266), c.lineTo(338, 285), c.lineTo(304, 304);
		c.fill();
		map.needsUpdate = true;
	};
	draw();

	return {
		group,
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
			for (let i = 0; i < 60; i++) {
				const target = i < now ? 5 : i === now ? 5 + (running ? 2.6 : 0) : 0.5;
				heights[i] = ease(heights[i], target, 9, dt);
				const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
				place(pins, i, Math.cos(a) * 13.4, 1.6, Math.sin(a) * 13.4, { sy: heights[i] });
			}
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
	const rails = merge([block(66, 2.6, 1.1, 0.3).translate(0, 0, -6), block(66, 2.6, 1.1, 0.3).translate(0, 0, 6)]);
	belt.add(mesh(rails, steel()));
	belt.add(mesh(block(65.6, 1.6, 11, 0.2), material(COLOR.chip, 0.85)));

	const gate = new THREE.Group();
	gate.position.x = -3;
	gate.add(
		mesh(
			merge([
				block(15, 9, 2.4, 0.5).translate(0, 0, -7.4),
				block(15, 9, 2.4, 0.5).translate(0, 0, 7.4),
				block(15, 3.4, 17.2, 0.6).translate(0, 7, 0),
			]),
			material(COLOR.chip, 0.5),
		),
	);
	gate.add(mesh(slab(11.6, 0.9, 13.4, 0.8, 0.25), steel(), 0, 10.4));
	const label = silkscreen('LLM', 4.4, { align: 'center', color: '#1a2423', weight: 900 });
	label.position.y = 11.36;
	gate.add(label);
	const lamp = mesh(new THREE.SphereGeometry(0.55, 16, 12), material(COLOR.signal, 0.4, 0, { emissive: COLOR.signal }), 5, 8.6, 8.7);
	gate.add(lamp);
	belt.add(gate);

	const card = new THREE.BoxGeometry(2.5, 0.16, 3.4);
	const cards = instances(card, material('#ffffff', 0.55), COUNT);
	const paper = new THREE.Color(PAPER);
	const good = new THREE.Color(COLOR.gold);
	const r = random(3);
	const traits = Array.from({ length: COUNT }, (_, i) => ({
		p: i / COUNT, z: (r() - 0.5) * 7.4, y: r() * 0.9, turn: (r() - 0.5) * 1.5, keep: i % 9 === 4, side: r() > 0.5 ? 1 : -1,
	}));
	for (let i = 0; i < COUNT; i++) cards.setColorAt(i, paper);
	belt.add(cards);

	let boost = 0;
	return {
		group,
		trigger() {
			boost = 1;
		},
		update(time, dt) {
			boost = Math.max(0, boost - dt * 0.35);
			const speed = 0.028 + smooth(0, 0.5, boost) * 0.17;
			lamp.material.emissiveIntensity = 0.6 + Math.sin(time * (6 + boost * 12)) * 0.4 + boost * 2;
			traits.forEach((t, i) => {
				t.p = (t.p + dt * speed) % 1;
				const x = mix(-32, 32, t.p);
				const sorted = smooth(0.42, 0.52, t.p);
				const scale = smooth(0, 0.03, t.p) * (1 - smooth(0.975, 1, t.p));
				if (t.keep) {
					const y = 1.75 + t.y * (1 - sorted) + sorted * (2.1 + Math.sin(time * 1.6 + i) * 0.18);
					place(cards, i, x, y, t.z * (1 - sorted), { ry: t.turn * (1 - sorted), sx: scale * (1 + sorted * 0.25), sy: scale, sz: scale * (1 + sorted * 0.25) });
				} else {
					const out = smooth(0.54 + t.y * 0.1, 0.7 + t.y * 0.1, t.p);
					const s = scale * (1 - smooth(0.8, 1, out));
					place(cards, i, x, 1.75 + t.y + Math.sin(out * Math.PI * 0.75) * 3 - out * 3, mix(t.z, t.side * 10.5, out), {
						ry: t.turn, rx: out * t.side * 2.6, sx: s, sy: s, sz: s,
					});
				}
				cards.setColorAt(i, t.keep && t.p > 0.47 ? good : paper);
			});
			cards.instanceMatrix.needsUpdate = true;
			cards.instanceColor.needsUpdate = true;
		},
	};
}

/** Every Compose stack is a shipping container in the yard, next to the network socket. */
function homelab(names) {
	const group = new THREE.Group();
	footprint(group, 'homelab', 52, 43);
	const [W, H, D] = [15.4, 6, 6.4];
	const ribs = canvas(256, 16, (c) => {
		for (let i = 0; i < 16; i++) {
			const g = c.createLinearGradient(i * 16, 0, i * 16 + 16, 0);
			g.addColorStop(0, '#000');
			g.addColorStop(0.25, '#fff');
			g.addColorStop(0.5, '#fff');
			g.addColorStop(0.75, '#000');
			c.fillStyle = g;
			c.fillRect(i * 16, 0, 16, 16);
		}
	});
	const bump = texture(ribs, false);
	const paint = [
		['#d8e6df', '#143b37'], ['#e2ac45', '#2b1f07'], ['#2a7f76', '#eef6f0'], ['#2a3232', '#eef6f0'], ['#ff5b3a', '#2b0c04'],
	].map(([color, ink]) => ({ ink, mat: material(color, 0.55, 0.1, { bumpMap: bump, bumpScale: 3 }) }));
	const order = [4, 2, 1, 0, 3, 1, 2, 0, 3, 0, 1, 2, 0, 3, 2, 1, 0];
	const shape = block(W, H, D, 0.22);
	const frame = merge(
		[-1, 1].flatMap((x) => [-1, 1].map((z) => new THREE.BoxGeometry(0.7, H, 0.7).translate((x * (W - 0.7)) / 2, H / 2, (z * (D - 0.7)) / 2))),
	).scale(1.012, 1.004, 1.02);

	// Traefik stands in front, because all traffic passes it first.
	const spots = [];
	for (const level of [0, 1]) {
		for (const row of [2, 1, 0]) for (const column of [2, 1, 0]) spots.push([(column - 1) * 16.6, level * (H + 0.1), (row - 1) * 9 - 3.4]);
	}
	const boxes = names.map((name, i) => {
		const { ink, mat } = paint[order[i % order.length]];
		const box = new THREE.Group();
		const [x, y, z] = spots[i];
		box.position.set(x, y, z);
		box.add(mesh(shape, mat), mesh(frame, mat));
		const side = canvas(768, 256, (c) => {
			c.fillStyle = ink;
			c.textBaseline = 'middle';
			let size = 130;
			do c.font = font((size -= 4), 800);
			while (c.measureText(name).width > 690);
			c.fillText(name, 36, 132);
		});
		const print = new THREE.MeshStandardMaterial({ map: texture(side), transparent: true, roughness: 0.7, depthWrite: false });
		const front = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.6, (W - 1.6) / 3), print);
		front.position.set(0, H / 2, D / 2 + 0.08);
		const top = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.6, (W - 1.6) / 3).rotateX(-Math.PI / 2), print);
		top.position.y = H + 0.05;
		box.add(front, top);
		box.traverse((o) => (o.userData.stack = i));
		group.add(box);
		return { box, y, lift: 0, name };
	});

	const packets = instances(new THREE.BoxGeometry(1.1, 1.1, 1.1), material('#ffd27a', 0.4, 0, { emissive: '#ffb84d', emissiveIntensity: 1.4 }), 14);
	packets.castShadow = false;
	group.add(packets);
	let picked = -1;
	let wave = 9;
	return {
		group,
		boxes,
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
				const target = i === picked ? 3.4 : hop > 0 && hop < 0.45 ? 3 : 0;
				// the container on top moves along with the one below it
				const below = i >= 9 ? boxes[i - 9].lift : 0;
				b.lift = ease(b.lift, Math.max(target, below), 10, dt);
				b.box.position.y = b.y + b.lift;
			});
			for (let i = 0; i < 14; i++) {
				const p = (time * 0.16 + i / 14) % 1;
				const lane = (i % 3) * 2 - 2;
				place(packets, i, mix(28, -23, p), 1 + Math.abs(Math.sin(p * 16 + i)) * 0.5, 14.5 + lane * 0.8, { sx: smooth(0, 0.05, p) * (1 - smooth(0.9, 1, p)), ry: time + i });
			}
			packets.instanceMatrix.needsUpdate = true;
		},
	};
}

/** A small cinema. The film leader runs until new showtimes light up the seats. */
function imax() {
	const group = new THREE.Group();
	footprint(group, 'imax-seats', 44, 39);
	const hall = new THREE.Group();
	hall.position.z = -2.5;
	group.add(hall);
	const dark = material(COLOR.chip, 0.75);
	hall.add(mesh(block(39, 1.4, 31, 0.4), dark));

	const uniforms = { uTime: { value: 0 }, uFlash: { value: 0 } };
	const radius = 34;
	const arc = 1.02;
	const curve = new THREE.CylinderGeometry(radius, radius, 15.6, 48, 1, true, Math.PI - arc / 2, arc);
	const film = new THREE.Mesh(
		curve,
		new THREE.ShaderMaterial({
			uniforms,
			side: THREE.BackSide,
			vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
			fragmentShader: `
				varying vec2 vUv; uniform float uTime; uniform float uFlash;
				float ring(float d, float r, float w){ return 1. - smoothstep(w, w + .008, abs(d - r)); }
				void main(){
					vec2 p = (vUv - .5) * vec2(2.22, 1.);
					float d = length(p);
					float turn = fract(atan(p.x, p.y) / 6.28318 + 1.);
					float sweep = step(turn, fract(uTime * .5));
					vec3 paper = mix(vec3(.80, .83, .76), vec3(.56, .62, .57), sweep);
					float ink = max(ring(d, .4, .007), ring(d, .33, .007));
					ink = max(ink, 1. - smoothstep(.003, .009, min(abs(p.x), abs(p.y))));
					vec3 c = mix(paper, vec3(.07, .1, .1), ink * .85);
					float beam = smoothstep(1.2, 0., d);
					vec3 show = mix(vec3(.95, .36, .16), vec3(1., .82, .42), beam) + .18 * sin(p.x * 14. + uTime * 3.) * (1. - beam);
					c = mix(c, show, uFlash);
					gl_FragColor = vec4(c, 1.);
					#include <colorspace_fragment>
				}`,
		}),
	);
	film.position.set(0, 9.9, radius - 14.4);
	hall.add(film);
	const back = mesh(new THREE.CylinderGeometry(radius + 0.9, radius + 0.9, 17.6, 48, 1, true, Math.PI - arc / 2 - 0.03, arc + 0.06), material(COLOR.graphite, 0.6, 0, { side: THREE.DoubleSide }), 0, 9.9, radius - 14.4);
	hall.add(back);

	const [ROWS, COLUMNS] = [6, 13];
	const steps = [];
	for (let i = 0; i < ROWS; i++) steps.push(block(37, 1.4 + i * 0.55, 3.3, 0.15).translate(0, 0, -3.2 + i * 3.2));
	hall.add(mesh(merge(steps), dark));
	const seat = merge([
		block(1.9, 0.8, 1.7, 0.25).translate(0, 0.5, -0.1),
		block(1.9, 2.4, 0.6, 0.28).translate(0, 0.6, 0.85),
		block(0.3, 1.5, 1.6, 0.12).translate(-1.08, 0.2, 0),
		block(0.3, 1.5, 1.6, 0.12).translate(1.08, 0.2, 0),
	]);
	const seats = instances(seat, material('#ffffff', 0.6), ROWS * COLUMNS);
	const cloth = new THREE.Color('#2f7d74');
	const free = new THREE.Color('#ffbf4a');
	const c = new THREE.Color();
	const spots = [];
	for (let row = 0; row < ROWS; row++) {
		for (let n = 0; n < COLUMNS; n++) {
			const x = (n - (COLUMNS - 1) / 2) * 2.65;
			spots.push([x, 1.4 + row * 0.55, -3.1 + row * 3.2 - (x * x) / 260]);
			place(seats, spots.length - 1, ...spots.at(-1), { ry: -x * 0.012 });
			seats.setColorAt(spots.length - 1, cloth);
		}
	}
	hall.add(seats);

	let since = 2;
	return {
		group,
		trigger() {
			since = 0;
		},
		update(time, dt) {
			since += dt;
			if (since > 13) since = 0;
			const lit = smooth(0, 0.35, since) * (1 - smooth(6.5, 7.5, since));
			uniforms.uTime.value = time;
			uniforms.uFlash.value = lit;
			spots.forEach(([x, y, z], i) => {
				const delay = 0.25 + Math.hypot(x, z + 12) * 0.045;
				const on = smooth(delay, delay + 0.3, since) * (1 - smooth(6.5 + delay * 0.4, 7.2 + delay * 0.4, since));
				const hop = Math.sin(clamp((since - delay) / 0.45) * Math.PI) * 1.1;
				place(seats, i, x, y + hop, z, { ry: -x * 0.012 });
				seats.setColorAt(i, c.lerpColors(cloth, free, on));
			});
			seats.instanceMatrix.needsUpdate = true;
			seats.instanceColor.needsUpdate = true;
		},
	};
}

/** A price as a staircase. When it steps down, the phone next to it lights up. */
function westwing() {
	const group = new THREE.Group();
	footprint(group, 'westwing-notif', 45, 35);
	const COUNT = 15;
	const plinth = mesh(block(31, 1.2, 9, 0.4), material(COLOR.chip, 0.6), -5.5, 0, -4);
	group.add(plinth);
	const bars = instances(block(1.72, 1, 5.4, 0.12), material('#ffffff', 0.35, 0.25), COUNT);
	plinth.add(bars);
	const r = random(11);
	let price = 13;
	const next = (drop) => {
		price = drop ? Math.max(3.4, price - 4.6) : clamp(price + (r() > 0.6 ? r() * 1.6 : 0), 3.4, 14);
		if (!drop && price < 5) price = 13;
		return price;
	};
	const target = Array.from({ length: COUNT }, (_, i) => next(i === 6 || i === 12));
	const height = [...target];
	const [warm, cool, c] = [new THREE.Color('#d8e6df'), new THREE.Color(COLOR.gold), new THREE.Color()];
	const ball = mesh(new THREE.SphereGeometry(1.15, 32, 20), material(COLOR.signal, 0.35, 0, { emissive: COLOR.signal, emissiveIntensity: 0.35 }));
	plinth.add(ball);

	const phone = new THREE.Group();
	phone.position.set(16, 0, 0);
	phone.rotation.set(-0.16, -0.3, 0);
	phone.add(mesh(block(8.6, 17, 0.9, 0.44, 5), material(COLOR.graphite, 0.35, 0.5)));
	const screen = (on) =>
		texture(
			canvas(410, 860, (x) => {
				const g = x.createLinearGradient(0, 0, 200, 860);
				g.addColorStop(0, on ? '#1f8478' : '#0d2624');
				g.addColorStop(1, on ? '#0b403b' : '#081817');
				x.fillStyle = g;
				x.fillRect(0, 0, 410, 860);
				if (!on) return;
				x.fillStyle = PAPER;
				x.beginPath();
				x.roundRect(24, 190, 362, 172, 30);
				x.fill();
				x.fillStyle = COLOR.signal;
				x.beginPath();
				x.arc(74, 242, 24, 0, 7);
				x.fill();
				x.fillStyle = '#122320';
				x.font = font(33, 800, false);
				x.fillText('Preis gesunken', 114, 253);
				x.font = font(29, 500, false);
				x.fillText('Neuer Tiefstpreis!', 50, 322);
			}),
		);
	const [idle, alert] = [screen(false), screen(true)];
	const glass = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 16.2), new THREE.MeshBasicMaterial({ map: idle, toneMapped: false }));
	glass.position.set(0, 8.5, 0.47);
	phone.add(glass);
	group.add(phone);

	const rings = [0, 1].map(() => {
		const m = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, depthWrite: false }));
		m.position.set(16, 9, 0);
		m.rotation.copy(phone.rotation);
		group.add(m);
		return m;
	});

	let clock = 0;
	let beat = 0;
	let since = 0.6;
	const push = (drop) => {
		target.shift();
		target.push(next(drop));
		height.shift();
		height.push(height.at(-1));
		if (drop) since = 0;
	};
	return {
		group,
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
				place(bars, i, (i - 7 + slide) * 1.94, 1.2, 0, { sy: height[i], sx: i === COUNT - 1 ? 1 - slide * 0.6 : 1 });
				bars.setColorAt(i, c.lerpColors(cool, warm, smooth(6, 11, height[i])));
			}
			bars.instanceMatrix.needsUpdate = true;
			bars.instanceColor.needsUpdate = true;
			ball.position.set((7 + slide) * 1.94, 1.2 + height[COUNT - 1] + 1.15, 0);
			const on = since < 4.5;
			glass.material.map = on ? alert : idle;
			phone.position.x = 16 + (since < 0.7 ? Math.sin(since * 70) * 0.16 : 0);
			rings.forEach((ring, i) => {
				const p = clamp((since - i * 0.3) / 1.3);
				ring.scale.setScalar(6 + p * 13);
				ring.material.opacity = p > 0 ? (1 - p) * 0.8 : 0;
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
	tv.add(mesh(block(33, 19.4, 1.4, 0.7, 4), material(COLOR.graphite, 0.4), 0, 2.6));
	tv.add(mesh(merge([block(14, 0.8, 8, 0.4), block(3, 4, 1.2, 0.3)]), steel()));
	const uniforms = { uTime: { value: 0 } };
	const stream = new THREE.Mesh(
		new THREE.PlaneGeometry(31.8, 17.9),
		new THREE.ShaderMaterial({
			uniforms,
			vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
			fragmentShader: `
				varying vec2 vUv; uniform float uTime;
				float hill(float x, float s){ return sin(x * 2.1 + s) * .5 + sin(x * 4.7 + s * 2.3) * .28 + sin(x * 9.1 + s * 4.) * .09; }
				void main(){
					vec2 p = vec2(vUv.x * 1.777, vUv.y);
					vec3 c = mix(vec3(1., .66, .36), vec3(.20, .42, .52), smoothstep(.3, 1., p.y));
					float sun = length(p - vec2(1.2, .62));
					c = mix(c, vec3(1., .93, .74), smoothstep(.135, .13, sun));
					c += vec3(1., .5, .2) * .22 * smoothstep(.6, .1, sun);
					for (int i = 0; i < 4; i++) {
						float f = float(i);
						float h = .56 - f * .13 + hill(p.x * (1.2 + f * .3) + uTime * (.04 + f * .07), f * 3.7) * (.1 + f * .012);
						c = mix(c, mix(vec3(.72, .38, .33), vec3(.04, .14, .16), f / 3.), smoothstep(h + .004, h, p.y));
					}
					gl_FragColor = vec4(c, 1.);
					#include <colorspace_fragment>
				}`,
		}),
	);
	stream.position.set(0, 12.3, 0.74);
	tv.add(stream);
	group.add(tv);

	const ctx = canvas(512, 720);
	const map = texture(ctx);
	const pane = mesh(new THREE.PlaneGeometry(11.4, 16.03), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, side: THREE.DoubleSide }), 9.5, 11.5, 2);
	pane.receiveShadow = false;
	group.add(pane);

	const r = random(5);
	const colors = ['#ff8a5c', '#7fe0d1', '#ffd27a', '#b7d3ff', '#f7a8c4'];
	const line = (own) => ({
		own, color: own ? '#ffffff' : colors[Math.floor(r() * colors.length)], name: 60 + r() * 60,
		words: Array.from({ length: own ? 3 : 1 + Math.floor(r() * 4) }, () => 34 + r() * 70), emote: r() > 0.55 || own,
	});
	const lines = Array.from({ length: 13 }, () => line(false));
	let offset = 0;
	let clock = 0;
	let burst = 9;
	const draw = () => {
		ctx.clearRect(0, 0, 512, 720);
		ctx.fillStyle = 'rgba(6,20,19,.82)';
		ctx.beginPath();
		ctx.roundRect(0, 0, 512, 720, 34);
		ctx.fill();
		ctx.save();
		ctx.clip();
		lines.forEach((l, i) => {
			const y = 676 - (lines.length - 1 - i) * 58 + offset * 58;
			if (l.own) {
				ctx.fillStyle = COLOR.signal;
				ctx.fillRect(0, y - 27, 512, 54);
			}
			let x = 34;
			const bar = (w, color, h = 17) => {
				ctx.fillStyle = color;
				ctx.beginPath();
				ctx.roundRect(x, y - h / 2, w, h, h / 2);
				ctx.fill();
				x += w + 13;
			};
			bar(l.name, l.color);
			for (const w of l.words) if (x + w < 430) bar(w, 'rgba(238,246,240,.62)', 13);
			if (l.emote) {
				ctx.fillStyle = '#ffd27a';
				ctx.beginPath();
				ctx.arc(x + 17, y, 17, 0, 7);
				ctx.fill();
				ctx.fillStyle = '#2b1f07';
				ctx.beginPath();
				ctx.arc(x + 11, y - 4, 2.6, 0, 7);
				ctx.arc(x + 23, y - 4, 2.6, 0, 7);
				ctx.fill();
				ctx.beginPath();
				ctx.arc(x + 17, y + 2, 8, 0.2, Math.PI - 0.2);
				ctx.fill();
			}
		});
		ctx.restore();
		map.needsUpdate = true;
	};
	const balls = instances(new THREE.SphereGeometry(0.85, 20, 14), material('#ffd27a', 0.35), 16);
	const paths = Array.from({ length: 16 }, () => [(r() - 0.5) * 12, 8 + r() * 9, 2 + r() * 7, r() * 0.35]);
	group.add(balls);

	const push = (own) => {
		lines.shift();
		lines.push(line(own));
		offset = 1;
		clock = 0;
	};
	draw();
	return {
		group,
		trigger() {
			push(true);
			burst = 0;
		},
		update(time, dt) {
			uniforms.uTime.value = time;
			clock += dt;
			burst += dt;
			if (clock > 1.1) push(false);
			if (offset > 0) {
				offset = Math.max(0, offset - dt * 5);
				draw();
			}
			pane.position.y = 11.5 + Math.sin(time * 1.1) * 0.35;
			pane.rotation.y = -0.16 + Math.sin(time * 0.7) * 0.05;
			paths.forEach(([x, up, z, delay], i) => {
				const p = clamp((burst - delay) / 1.5);
				const s = Math.sin(p * Math.PI) ** 0.5 || 0;
				place(balls, i, 7 + x * p, 5 + Math.sin(p * 2.6) * up - p * 3, 3 + z * p, { sx: s, sy: s, sz: s });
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
