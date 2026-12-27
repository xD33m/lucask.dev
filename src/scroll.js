/** The page on phones: it scrolls the ordinary way, and the camera follows the finger from one section to the next. */

/**
 * The scroll positions at which each section rests. `boxes` are the tops and heights of the sections, `room` is the
 * height above the buttons at the lower edge. A section taller than that rests all the way from its start to its end.
 */
export function stopsOf(boxes, room) {
	return boxes.map(({ top, height }) => {
		const to = Math.max(0, top + height - room);
		return { from: Math.min(top, to), to };
	});
}

/** Where a scroll position lies: between the sections `a` and `b`, with `t` from 0 to 1. At rest both are the same. */
export function placeAt(y, stops) {
	const b = stops.findIndex((s) => y <= s.to + 1.5);
	if (b < 0) return { a: stops.length - 1, b: stops.length - 1, t: 0 };
	if (b === 0 || y >= stops[b].from - 1.5) return { a: b, b, t: 0 };
	const before = stops[b - 1].to;
	return { a: b - 1, b, t: (y - before) / (stops[b].from - before) };
}

/** Lets the page scroll. `move` hears about every new place. */
export function createScroll(sections, move) {
	const root = document.documentElement;
	let stops = [];
	let on = false;
	let last = '';
	let width = 0; // of the window that `stops` belongs to
	let resting = 0; // the section nearest to the last place

	function update() {
		// a phone that turns moves the page before the new layout is known
		if (!on || innerWidth !== width) return;
		const place = placeAt(scrollY, stops);
		const { a, b, t } = place;
		const key = `${a} ${b} ${t}`;
		if (key === last) return;
		last = key;
		resting = t < 0.5 ? a : b;
		// one text is gone before the next one appears
		sections.forEach((s, i) => s.style.setProperty('--seen', a === b ? Number(i === a) : i === a ? Math.max(0, 1 - t * 2.4) : i === b ? Math.max(0, t * 2.4 - 1.4) : 0));
		move(place);
	}

	function measure() {
		if (!on) return;
		width = innerWidth;
		const room = sections[0].offsetHeight;
		// a text that would reach the menu starts below it, and scrolls
		const menu = document.querySelector('.bar').offsetHeight;
		const free = room - menu;
		root.style.setProperty('--menu', `${menu}px`);
		for (const s of sections) s.classList.remove('long');
		for (const s of sections.filter((s) => s.offsetHeight > free && s !== sections[0])) s.classList.add('long');
		const boxes = sections.map((s) => ({ top: s.offsetTop, height: s.offsetHeight }));
		stops = stopsOf(boxes, room);
		sections.forEach((s, i) => {
			s.style.scrollMarginTop = `${Math.max(0, room - boxes[i].height)}px`;
			// where the dark ground of the text begins
			s.dataset.sheet = Math.max(0, room - s.querySelector('.text').offsetHeight);
		});
		last = '';
	}

	new ResizeObserver(() => {
		if (!on) return;
		const turned = innerWidth !== width;
		const { t } = placeAt(scrollY, stops);
		measure();
		if (turned || (!t && !sections[resting].classList.contains('long'))) jump(resting);
		else update();
	}).observe(document.querySelector('main'));
	addEventListener('scroll', update, { passive: true });

	/** Shows a section at once. */
	function jump(i) {
		scrollTo({ top: stops[i].from, behavior: 'instant' });
		update();
	}

	return {
		get on() {
			return on;
		},
		set on(value) {
			on = value;
			root.classList.toggle('scrolls', on);
			if (on) return measure();
			scrollTo(0, 0);
			for (const s of sections) s.style.removeProperty('--seen');
		},
		jump,
	};
}
