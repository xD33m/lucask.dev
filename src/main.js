const root = document.documentElement;
const stage = document.getElementById('stage');
const poster = document.getElementById('poster');
const sections = [...document.querySelectorAll('[data-view]')];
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
	const dwell = Math.max(height - vh, 1);
	// The camera rests while a text is pinned, and travels while the next one scrolls in.
	const leave = (-top - dwell * 0.8) / (vh + dwell * 0.2);
	const from = sections[i].dataset.view;
	if (i === last) return { from, to: from, t: 1, progress: 1 };
	let t = smooth(leave);
	if (still) t = Math.round(t);
	return { from, to: sections[i + 1].dataset.view, t, progress: clamp(-top / (dwell * 0.9), 0, 1) };
}

function mark({ from, to, t }) {
	const view = t < 0.5 ? from : to;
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
				pin.style.transform = `translate(${clamp(x - half, 6, innerWidth - half * 2 - 6)}px, ${y - 58}px)`;
			}
		}
	};

	if (query.has('capture')) {
		// scripts/posters.mjs draws single frames through this.
		root.classList.add('ready');
		window.draw = (view, { type = 'image/webp', centered = false } = {}) => {
			const seconds = 4;
			const s = { from: view, to: view, t: view === 'contact' ? 1 : 0, progress: view === 'intro' ? 0 : 0.45, centered };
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
		paint(Math.min(ms / 1000, 0.1));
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

	for (const button of document.querySelectorAll('[data-try]')) {
		button.addEventListener('click', () => {
			const label = stations[button.dataset.try].trigger();
			awake = 8;
			if (label) button.textContent = label;
		});
	}

	const items = [...document.querySelectorAll('#stacks li')];
	let picked = -1;
	const pick = (i) => {
		if (i === picked) return;
		picked = i;
		stations.homelab.pick(i);
		awake = Math.max(awake, 1);
		items.forEach((li, n) => li.classList.toggle('on', n === i));
	};
	items.forEach((li, i) => {
		li.addEventListener('pointerenter', () => pick(i));
		li.addEventListener('pointerleave', () => pick(-1));
	});
	addEventListener(
		'pointermove',
		(e) => {
			if (e.pointerType === 'mouse') scene.setPointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
			if (current.from !== 'homelab' || items.includes(e.target)) return;
			pick(scene.containerAt(e.clientX, e.clientY));
		},
		{ passive: true },
	);
	addEventListener('pointerdown', (e) => {
		if (current.from === 'homelab' && !items.includes(e.target)) pick(scene.containerAt(e.clientX, e.clientY));
	});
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
