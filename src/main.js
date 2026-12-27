import { createScroll } from './scroll.js';

const root = document.documentElement;
const stage = document.getElementById('stage');
const loading = document.getElementById('loading');
const sections = [...document.querySelectorAll('[data-view]')];
const query = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const status = document.getElementById('status');
/** Upright phones scroll through the sections. Everything else explores the board freely. */
const phone = matchMedia('(max-aspect-ratio: 1/1) and (max-width: 40rem)');

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const byView = (view) => sections.find((s) => s.dataset.view === view);
const homeTitle = document.title;

/** The section that the address names. Everything else is the whole board. */
const fromAddress = () => sections.find((s) => `#${s.id}` === location.hash)?.dataset.view ?? 'home';

let at = null; // the open section
let scene = null; // stays empty without WebGL
let returning = false; // a label gets the focus because its section has closed

/**
 * Opens a section: its text, its still picture and its place on the board.
 * `stay` leaves the camera where it is, `cut` skips the flight.
 */
function show(view, { stay, cut } = {}) {
	const before = at;
	const section = settle(view);
	scene?.go(view, { stay, cut });
	section.querySelector('.text').scrollTop = 0;
	if (scroll.on) {
		scroll.jump(sections.indexOf(section));
		// the text appears like on large screens, while the camera flies
		for (const s of sections) s.classList.toggle('jumped', s === section);
	}
	// The keyboard and screen readers follow: into the text, and back to the label it was opened from.
	returning = true;
	if (before) (section.querySelector('h2') ?? section.querySelector(`[data-pin="${before}"]`))?.focus({ preventScroll: true });
	returning = false;
}

/** Makes a section the open one: its text, its entry in the menu, its title and its still picture. */
function settle(view) {
	at = view;
	for (const s of sections) s.classList.toggle('on', s.dataset.view === view);
	root.dataset.at = view;
	const section = byView(view);
	for (const a of document.querySelectorAll('.bar nav a')) {
		if (a.hash === `#${section.id}`) a.setAttribute('aria-current', 'true');
		else a.removeAttribute('aria-current');
	}
	document.title = view === 'home' ? homeTitle : `${section.querySelector('h2').textContent} | Lucas Keller`;
	if (scroll.on) root.style.setProperty('--sheet', `${section.dataset.sheet}px`);
	if (!root.classList.contains('ready')) picture();
	return section;
}

let scrubbing = false; // the page is on its way between two sections

/** On phones the finger moves the page, and the page moves the camera. */
const scroll = createScroll(sections, ({ a, b, t }) => {
	const [from, to] = [sections[a].dataset.view, sections[b].dataset.view];
	const near = t < 0.5 ? from : to;
	// After a jump the page already rests where the camera is still flying to.
	if (a === b && near === at && !scrubbing) return;
	if (near !== at) settle(near);
	scrubbing = a !== b;
	for (const s of sections) s.classList.remove('jumped');
	scene?.track(from, to, t);
	// The address follows once the page rests. Browsers allow only so many changes.
	if (!scrubbing && fromAddress() !== at) {
		history.replaceState(at === 'home' ? null : history.state, '', at === 'home' ? location.pathname + location.search : `#${byView(at).id}`);
	}
});

/** Shows the still picture of the open section. */
function picture() {
	for (const source of stage.querySelectorAll('source')) source.srcset = source.srcset.replace(/[a-z]+(?=-)/, at);
	const img = stage.querySelector('img');
	if (!img.src.includes(`/${at}-`)) img.src = img.src.replace(/[a-z]+(?=-wide)/, at);
}

/** Set while a section closes because the visitor zoomed out of it: the camera stays theirs. */
let stay = false;

/** When the last drag ended. */
let dropped = -1000;

/**
 * Every section has an address. Going from one section to the next replaces the entry in the history,
 * so the browser's Back button always leads to the whole board first.
 */
function open(view) {
	if (view === at) return scene?.go(view);
	if (view === 'home' && history.state?.fromBoard) return history.back();
	const url = view === 'home' ? location.pathname + location.search : `#${byView(view).id}`;
	if (at === 'home') history.pushState({ fromBoard: true }, '', url);
	else history.replaceState(history.state, '', url);
	show(view, { stay });
	stay = false;
}

/** The next or the previous section. The whole board is not part of the round. */
function step(by) {
	const round = sections.slice(1).map((s) => s.dataset.view);
	const i = round.indexOf(at);
	open(round[i < 0 ? (by > 0 ? 0 : round.length - 1) : (i + by + round.length) % round.length]);
}

/** Shift and an arrow key turn the board like a drag of so many pixels. */
const TURNS = { ArrowLeft: [-50, 0], ArrowRight: [50, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] };

function navigation() {
	history.scrollRestoration = 'manual';
	root.classList.add('app');
	scroll.on = phone.matches;
	show(fromAddress());
	phone.addEventListener('change', () => {
		const view = at;
		scroll.on = phone.matches;
		show(view, { cut: true });
	});
	addEventListener('popstate', () => {
		const view = fromAddress();
		if (view !== at) show(view, { stay });
		stay = false;
	});
	addEventListener('click', (e) => {
		const link = e.target.closest?.('a[href^="#"]');
		if (!link || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		const { hash } = link;
		open(sections.find((s) => `#${s.id}` === hash)?.dataset.view ?? 'home');
		if (link.matches('.skip')) document.querySelector('[data-pin]').focus();
	});
	for (const b of document.querySelectorAll('[data-step]')) b.addEventListener('click', () => step(Number(b.dataset.step)));
	addEventListener('keydown', (e) => {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.key === 'Escape') open('home');
		else if (e.shiftKey && TURNS[e.key]) scene?.turn(...TURNS[e.key]);
		else if (e.key === 'ArrowLeft') step(-1);
		else if (e.key === 'ArrowRight') step(1);
		// Single characters only count on the buttons of the view. Elsewhere they would get in the way of speech input.
		else if (!e.target.closest?.('.zoom')) return;
		else if (e.key === '+') zoom(0.69);
		else if (e.key === '-') zoom(1.45);
		else if (e.key === '0') scene?.go(at);
	});

	// A swipe across the text leads to the next section. Up and down still scrolls it.
	let swipe = null;
	addEventListener('pointerdown', (e) => {
		swipe = e.pointerType === 'touch' && e.isPrimary && !scroll.on && at !== 'home' && e.target.closest?.('.text') ? e : null;
	});
	addEventListener('pointercancel', () => (swipe = null));
	addEventListener('pointerup', (e) => {
		if (swipe?.pointerId !== e.pointerId) return;
		const [dx, dy] = [e.clientX - swipe.clientX, e.clientY - swipe.clientY];
		swipe = null;
		if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
		dropped = performance.now();
		step(dx < 0 ? 1 : -1);
	});
	// a swipe or a drag that ends on a link is no click on it
	addEventListener('click', (e) => {
		if (performance.now() - dropped > 80) return;
		e.preventDefault();
		e.stopPropagation();
	}, true);
}

/** Zooms at a place on the screen. Far enough out, the open section closes and the board is free again. */
function zoom(factor, x, y) {
	if (!scene?.zoom(factor, x, y) || scroll.on) return;
	stay = true;
	open('home');
}

/** Without WebGL every section shows a still picture of its station. */
function useStills() {
	scene = null;
	root.classList.remove('ready', 'loading');
	root.classList.add('no-3d');
	picture();
}

function hasWebGL() {
	if (query.has('stills')) return false;
	// A software renderer would only stutter, so it gets the pictures too. Chrome hands one out even with the caveat set.
	const force = query.has('force3d');
	const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !force });
	if (!gl) return false;
	const info = gl.getExtension('WEBGL_debug_renderer_info');
	const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
	gl.getExtension('WEBGL_lose_context')?.loseContext();
	return force || !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

const names = (id) => [...document.querySelectorAll(`#${id} li`)].map((li) => li.textContent);

async function start() {
	/** Moves the loading bar, from 0 to 1. */
	const progress = (share) => {
		loading.setAttribute('aria-valuenow', Math.round(share * 100));
		loading.style.setProperty('--done', share);
	};
	root.classList.add('loading');
	const { START, createScene } = await import('./scene/index.js');
	progress(0.02);
	const made = await createScene({ host: stage, tools: names('tools'), stacks: names('stacks'), still: calm.matches, progress });
	const { stations } = made;
	scene = made;
	scene.go(at, { cut: true });

	const pins = [...document.querySelectorAll('[data-pin]')];

	let time3d = START;
	let awake = 0; // seconds of movement left after a click, while the models stand still
	let moving = true;
	let paused = false; // by the button, which also stops the counter
	const motionButton = document.querySelector('[data-motion]');
	const move = (on) => {
		moving = on;
		motionButton.title = on ? 'Pause motion' : 'Play motion';
		motionButton.setAttribute('aria-label', motionButton.title);
		motionButton.classList.toggle('off', !on);
	};
	move(!calm.matches);
	motionButton.addEventListener('click', () => {
		paused = moving;
		awake = 0;
		move(!moving);
	});
	calm.addEventListener('change', () => {
		made.still = calm.matches;
		paused = false;
		move(!calm.matches);
	});

	const paint = (dt) => {
		const motion = moving || awake > 0 ? dt : 0;
		awake -= dt;
		time3d += motion;
		made.frame(time3d, dt, motion);
		root.classList.toggle('hot', made.hot);
		root.classList.toggle('far', made.far);
		root.classList.toggle('moved', made.moved);

		if (at !== 'home') return;
		for (const pin of pins) {
			const [x, y] = made.project(pin.dataset.pin);
			const half = pin.offsetWidth / 2;
			// labels stay in the window while their model does
			const gone = x < 0 || x > innerWidth || y < 0 || y > innerHeight;
			pin.classList.toggle('gone', gone);
			pin.classList.toggle('on', made.over === pin.dataset.pin);
			pin.style.transform = `translate(${Math.round(clamp(x - half, 6, innerWidth - half * 2 - 6))}px, ${Math.round(Math.max(y - 58, 4))}px)`;
		}
	};

	if (query.has('capture')) {
		// scripts/posters.mjs draws single frames through this. It also serves to time frames by hand.
		root.classList.add('ready');
		window.scene = made;
		window.draw = (view, { shape, type = 'image/webp', centered = false } = {}) => {
			if (shape) return made.picture(view, shape).toDataURL(type, 0.8);
			made.go(view, { cut: true, centered });
			made.frame(START, 0, 0, { fresh: true });
			return made.canvas.toDataURL(type, 0.8);
		};
		return;
	}

	if (query.has('stats')) {
		// how the scene runs on this device, for a look at phones without tools
		const box = document.body.appendChild(document.createElement('output'));
		box.className = 'stats';
		setInterval(() => {
			const { level, ms, ratio, sharp } = made.quality;
			box.textContent = `step ${level}, ${Math.round(ms)} ms, ${ratio.toFixed(2)} of ${devicePixelRatio.toFixed(2)}${sharp ? ', sharp' : ''}`;
		}, 500);
	}

	let before = performance.now();
	let id = 0;
	const giveUp = () => {
		cancelAnimationFrame(id);
		document.removeEventListener('visibilitychange', run);
		made.canvas.remove();
		useStills();
	};
	const loop = (now) => {
		id = requestAnimationFrame(loop);
		// the time of a frame can lie before the moment the loop was started
		const ms = Math.max(now - before, 0);
		before = now;
		if (!paused || awake > 0) stations.watchtime.tick(ms / 1000);
		paint(Math.min(ms / 1000, 0.2));
		if (!made.watchSpeed(ms) && !query.has('force3d')) giveUp();
	};
	const run = () => {
		cancelAnimationFrame(id);
		if (document.hidden) return;
		before = performance.now();
		id = requestAnimationFrame(loop);
	};
	document.addEventListener('visibilitychange', run);
	run();
	requestAnimationFrame(() => {
		progress(1);
		root.classList.replace('loading', 'ready');
	});

	addEventListener('resize', made.resize);
	made.canvas.addEventListener('webglcontextlost', giveUp);

	const buttons = Object.fromEntries([...document.querySelectorAll('[data-try]')].map((b) => [b.dataset.try, b]));
	const act = (name) => {
		const label = stations[name].trigger();
		awake = 8;
		if (label) buttons[name].textContent = label;
		// What happens on the board, for those who cannot see it. Emptied first, so that it is read out every time.
		status.textContent = '';
		setTimeout(() => (status.textContent = buttons[name].dataset.said ?? ''), 60);
	};
	for (const pin of pins) {
		pin.addEventListener('pointerenter', () => made.mark(pin.dataset.pin));
		pin.addEventListener('pointerleave', () => made.mark(null));
		pin.addEventListener('blur', () => made.mark(null));
		pin.addEventListener('focus', () => {
			if (returning) return;
			made.mark(pin.dataset.pin);
			// the keyboard reaches labels outside the window too, so the board comes back into view
			if (pin.classList.contains('gone')) made.go('home');
		});
	}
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
	made.tool.onHover = link('tools', (i) => (made.tool.chosen = i));

	hands(made, (x, y) => {
		awake = Math.max(awake, 3);
		const { open: view, act: name, empty } = made.press(x, y);
		if (view) open(view);
		else if (name) act(name);
		return empty;
	});
}

/**
 * Mouse and fingers on the board: one turns it, two fingers or the right button move it, wheel and pinch zoom.
 * `click` answers a click and returns true if it hit nothing but the bare board.
 */
function hands(made, click) {
	const isLabel = (e) => Boolean(e.target.closest?.('[data-pin]'));
	const isText = (e) => !isLabel(e) && Boolean(e.target.closest?.('a, button, .text'));
	const down = new Map(); // the pointers that hold the board
	let far = false; // moved too far for a click
	let start = null;
	let last = { time: 0, x: 0, y: 0 };

	/** Middle and spread of all fingers. */
	const grip = () => {
		const all = [...down.values()];
		const x = all.reduce((sum, p) => sum + p.x, 0) / all.length;
		const y = all.reduce((sum, p) => sum + p.y, 0) / all.length;
		return { x, y, spread: Math.hypot(all[0].x - x, all[0].y - y) };
	};

	addEventListener('pointerdown', (e) => {
		if (isText(e) || (e.pointerType === 'mouse' && e.button > 2)) return;
		down.set(e.pointerId, { x: e.clientX, y: e.clientY });
		far = down.size > 1;
		start = { x: e.clientX, y: e.clientY, move: e.button > 0 || e.shiftKey, label: isLabel(e) };
		if (e.pointerType !== 'mouse') made.point(e.clientX, e.clientY);
	});
	addEventListener('mousedown', (e) => !isText(e) && e.preventDefault());
	addEventListener('contextmenu', (e) => !isText(e) && e.preventDefault());

	addEventListener(
		'pointermove',
		(e) => {
			const mouse = e.pointerType === 'mouse';
			if (mouse) made.setPointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
			const held = down.get(e.pointerId);
			if (!held) {
				if (isText(e) || isLabel(e)) made.point();
				else if (mouse) made.point(e.clientX, e.clientY);
				return;
			}
			if (!far && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
			// up and down belongs to the page there, sideways turns the board
			if (!far && scroll.on && e.pointerType === 'touch' && Math.abs(e.clientY - start.y) >= Math.abs(e.clientX - start.x)) return;
			if (!far) {
				far = true;
				Object.assign(held, start);
			}
			made.hold(true);
			root.classList.add('dragging');
			const before = grip();
			held.x = e.clientX;
			held.y = e.clientY;
			const after = grip();
			const [dx, dy] = [after.x - before.x, after.y - before.y];
			if (down.size > 1) {
				made.pan(dx, dy);
				if (before.spread > 8 && after.spread > 8) zoom(before.spread / after.spread, after.x, after.y);
			} else if (start.move) made.pan(dx, dy);
			else made.turn(dx, dy);
			made.point(e.clientX, e.clientY);
		},
		{ passive: true },
	);

	const release = (e) => {
		if (!down.delete(e.pointerId)) return;
		if (down.size) return;
		made.hold(false);
		root.classList.remove('dragging');
		if (far) dropped = performance.now();
		if (e.type === 'pointerup' && !far && !start.move && !start.label) {
			const bare = click(e.clientX, e.clientY);
			const twice = e.timeStamp - last.time < 350 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 24;
			if (bare && twice) zoom(0.55, e.clientX, e.clientY);
			last = { time: twice ? 0 : e.timeStamp, x: e.clientX, y: e.clientY };
		}
		if (e.pointerType !== 'mouse') setTimeout(() => !down.size && made.point(), 500);
	};
	addEventListener('pointerup', release);
	addEventListener('pointercancel', release);
	document.addEventListener('pointerleave', () => made.point());

	addEventListener(
		'wheel',
		(e) => {
			if (scroll.on && !e.ctrlKey) return;
			const text = e.target.closest?.('.text');
			if (!e.ctrlKey && text && text.scrollHeight > text.clientHeight + 1) return;
			e.preventDefault();
			const lines = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
			const amount = clamp(e.deltaY * lines, -160, 160);
			zoom(Math.exp(amount * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX, e.clientY);
		},
		{ passive: false },
	);
	const tools = document.querySelector('[data-tools]');
	tools.addEventListener('click', () => tools.setAttribute('aria-expanded', root.classList.toggle('tools-open')));
	for (const b of document.querySelectorAll('[data-turn]')) b.addEventListener('click', () => made.turn(Number(b.dataset.turn), 0));
	for (const b of document.querySelectorAll('[data-zoom]')) {
		b.addEventListener('click', () => (Number(b.dataset.zoom) ? zoom(Number(b.dataset.zoom)) : made.go(at)));
	}
}

navigation();
if (hasWebGL()) {
	start().catch((error) => {
		console.error(error);
		stage.querySelector('canvas')?.remove();
		useStills();
	});
} else {
	useStills();
}
