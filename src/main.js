const root = document.documentElement;
const stage = document.getElementById('stage');
const poster = document.getElementById('poster');
const sections = [...document.querySelectorAll('[data-view]')];
const rail = [...document.querySelectorAll('.rail a')];
const query = new URLSearchParams(location.search);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (v) => {
	const t = clamp(v, 0, 1);
	return t * t * (3 - 2 * t);
};

/** Translates the scroll position into two sections and the way between them. */
function shot() {
	const vh = innerHeight;
	const last = sections.length - 1;
	const tops = sections.map((s) => s.getBoundingClientRect());
	let i = tops.findLastIndex((r) => r.top <= 0);
	i = clamp(i, 0, last);
	const { top, height } = tops[i];
	const from = sections[i].dataset.view;
	if (i === last) return { from, to: from, t: 1 };
	// The camera rests at both ends of a section and travels while the next text scrolls in.
	const leave = (vh - top - height) / vh;
	const t = smooth((leave - 0.1) / 0.8);
	return { from, to: sections[i + 1].dataset.view, t: still ? Math.round(t) : t };
}

function mark({ from, to, t }) {
	const view = t < 0.5 ? from : to;
	for (const [i, a] of rail.entries()) a.classList.toggle('on', sections[i].dataset.view === view);
	root.classList.toggle('at-more', view === 'more');
	root.classList.toggle('at-contact', view === 'contact');
	root.classList.toggle('show-map', to === 'contact' && t > 0.97);
	return view;
}

/** Without WebGL every section shows a still picture of its station. */
function useStills() {
	root.classList.add('no-3d');
	const source = stage.querySelector('source');
	let shown = 'intro';
	const update = () => {
		const view = mark(shot());
		if (view === shown) return;
		shown = view;
		source.srcset = `/posters/${view}-tall.webp`;
		poster.src = `/posters/${view}-wide.webp`;
	};
	addEventListener('scroll', update, { passive: true });
	update();
}

function hasWebGL() {
	if (query.has('stills')) return false;
	// A software renderer would only stutter, so it gets the pictures too.
	const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !query.has('force3d') });
	gl?.getExtension('WEBGL_lose_context')?.loseContext();
	return Boolean(gl);
}

const names = (id) => [...document.querySelectorAll(`#${id} li`)].map((li) => li.textContent);

async function start() {
	const { createScene } = await import('./scene/index.js');
	const scene = await createScene({ host: stage, tools: names('tools'), stacks: names('stacks'), still });
	const { stations } = scene;

	const clock = document.getElementById('time');
	const pins = [...document.querySelectorAll('[data-pin]')];
	let shown = -1;
	const current = { ...shot() };

	let time3d = 0;
	let awake = 0; // seconds of movement left after a click, for visitors who prefer less motion

	const paint = (dt) => {
		const next = shot();
		Object.assign(current, next);
		mark(next);
		root.classList.toggle('hot', scene.hot);
		const motion = still && awake <= 0 ? 0 : dt;
		awake -= dt;
		time3d += motion;
		scene.frame(current, time3d, dt, motion);
		if (stations.watchtime.seconds !== shown) {
			shown = stations.watchtime.seconds;
			clock.textContent = `${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, '0')}`;
		}
		if (root.classList.contains('show-map')) {
			for (const pin of pins) {
				const [x, y] = scene.project(pin.dataset.pin);
				const half = pin.offsetWidth / 2;
				pin.style.transform = `translate(${Math.round(clamp(x - half, 6, innerWidth - half * 2 - 6))}px, ${Math.round(y - 58)}px)`;
			}
		}
	};

	if (query.has('capture')) {
		// scripts/posters.mjs draws single frames through this. It also serves to time frames by hand.
		root.classList.add('ready');
		window.scene = scene;
		window.draw = (view, { type = 'image/webp', centered = false } = {}) => {
			const seconds = 4;
			const s = { from: view, to: view, t: view === 'contact' ? 1 : 0, centered, snap: true };
			stations.watchtime.seconds = 37;
			for (let i = 0; i < seconds * 20; i++) for (const st of Object.values(stations)) st.update(i / 20, 0.05);
			scene.frame(s, seconds, 0.5);
			return scene.canvas.toDataURL(type, 0.8);
		};
		return;
	}

	let before = performance.now();
	let id = 0;
	const giveUp = () => {
		cancelAnimationFrame(id);
		document.removeEventListener('visibilitychange', run);
		scene.canvas.remove();
		useStills();
	};
	const loop = (now) => {
		id = requestAnimationFrame(loop);
		const ms = now - before;
		before = now;
		stations.watchtime.tick(ms / 1000);
		paint(Math.min(ms / 1000, 0.2));
		if (!scene.watchSpeed(ms) && !query.has('force3d')) giveUp();
	};
	const run = () => {
		cancelAnimationFrame(id);
		if (document.hidden) return;
		before = performance.now();
		id = requestAnimationFrame(loop);
	};
	document.addEventListener('visibilitychange', run);
	run();
	requestAnimationFrame(() => root.classList.add('ready'));

	addEventListener('resize', scene.resize);
	scene.canvas.addEventListener('webglcontextlost', giveUp);

	const buttons = Object.fromEntries([...document.querySelectorAll('[data-try]')].map((b) => [b.dataset.try, b]));
	const act = (name) => {
		const label = stations[name].trigger();
		awake = 8;
		if (label) buttons[name].textContent = label;
	};
	for (const [name, button] of Object.entries(buttons)) button.addEventListener('click', () => act(name));

	/** Connects a list in the text with its counterparts in the scene, in both directions. */
	const link = (id, show) => {
		const items = [...document.querySelectorAll(`#${id} li`)];
		let chosen = -1;
		let reading = false; // the pointer is on the list, so the scene has no say
		const choose = (i) => {
			if (i === chosen) return;
			chosen = i;
			show(i);
			awake = Math.max(awake, 1);
			items.forEach((li, n) => li.classList.toggle('on', n === i));
		};
		items.forEach((li, i) => {
			li.addEventListener('pointerenter', () => {
				reading = true;
				choose(i);
			});
			li.addEventListener('pointerleave', () => {
				reading = false;
				choose(-1);
			});
		});
		return (i) => !reading && choose(i);
	};
	stations.homelab.onHover = link('stacks', (i) => stations.homelab.pick(i));
	scene.tool.onHover = link('tools', (i) => (scene.tool.chosen = i));

	// Everything that is not text belongs to the scene: point, click, and drag to look around.
	// On a phone the text covers much of the scene, so only its links and lists count there.
	const isText = (e) => e.target.closest?.(e.pointerType === 'touch' ? 'a, button, li' : 'a, button, li, p, h2');
	let drag = null;
	addEventListener('pointerdown', (e) => {
		if (isText(e) || e.button) return;
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false };
		if (e.pointerType !== 'mouse') scene.point(e.clientX, e.clientY);
	});
	addEventListener('mousedown', (e) => !isText(e) && e.preventDefault());
	addEventListener(
		'pointermove',
		(e) => {
			const mouse = e.pointerType === 'mouse';
			if (mouse) scene.setPointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
			if (drag?.id === e.pointerId) {
				const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
				if (drag.far || Math.hypot(dx, dy) > 6) {
					drag = { ...drag, x: e.clientX, y: e.clientY, far: true };
					scene.turn(dx, mouse ? dy : 0);
					root.classList.add('dragging');
				}
			}
			if (isText(e)) scene.point();
			else if (mouse || drag) scene.point(e.clientX, e.clientY);
		},
		{ passive: true },
	);
	const release = (e) => {
		if (drag?.id !== e.pointerId) return;
		if (e.type === 'pointerup' && !drag.far) {
			awake = Math.max(awake, 3);
			const name = scene.press(e.clientX, e.clientY);
			if (name) act(name);
		}
		drag = null;
		scene.turn();
		root.classList.remove('dragging');
		if (e.pointerType !== 'mouse') setTimeout(() => !drag && scene.point(), 500);
	};
	addEventListener('pointerup', release);
	addEventListener('pointercancel', release);
	document.addEventListener('pointerleave', () => scene.point());
}

if (hasWebGL()) {
	start().catch((error) => {
		console.error(error);
		stage.querySelector('canvas')?.remove();
		useStills();
	});
} else {
	useStills();
}
