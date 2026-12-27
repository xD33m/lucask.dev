/** The camera of every section. The 3D scene and the still pictures share it, so that both show the same. */

/**
 * Where the camera stands for every section: `from` is the camera, `to` its target, in board units.
 * `size` is the width and height that must stay visible around the target.
 * `side` moves the subject to the right on wide screens, `lift` moves it up on tall ones, to leave room for the text.
 * `tall` replaces the view on tall screens.
 */
export const VIEWS = {
	home: {
		from: [54, 172, 164], to: [-2, 0, 2], size: [240, 176], side: 0.075, free: 0.83, lift: 0.035,
		tall: { from: [150, 215, 95], to: [8, 0, -4], size: [190, 0], side: 0, lift: 0.13 },
	},
	watchtime: { from: [54, 62, -4], to: [40, 4, -40], size: [48, 34], side: 0.2 },
	jobs: { from: [26, 56, 34], to: [38, 3, -7], size: [70, 30], side: 0.2 },
	homelab: { from: [50, 42, 106], to: [54, 6, 38], size: [62, 44], side: 0.2 },
	imax: { from: [-22, 36, 94], to: [-1, 8, 42], size: [48, 34], side: 0.2 },
	smarthome: { from: [-40, 60, 93], to: [-52, 3, 43], size: [48, 36], side: 0.2 },
	finance: { from: [-103, 44, 52], to: [-83, 7, -1], size: [47, 36], side: 0.2 },
	stack: { from: [3, 40, -14], to: [-39, 1, -52], size: [52, 36], side: 0.16 },
	more: { from: [-58, 92, -10], to: [-60, 0, -34], size: [70, 50], side: 0 },
	contact: { from: [-19, 47, 38], to: [-28, 3, -4], size: [42, 40], side: 0.17 },
};

export const LENS = 30;
const SPREAD = Math.tan((LENS / 2) * (Math.PI / 180)) * 2;

/**
 * How a section fits into a window. Its picture is `width / aspect` or `height` board units high, whichever is more.
 * `right` and `lift` move the target out of the middle, as a share of the window.
 */
export function fit(name, aspect) {
	const tall = aspect < 1;
	const view = (tall && VIEWS[name].tall) || VIEWS[name];
	const { from, to, size, side } = view;
	const free = [view.free ?? (tall || !side ? 0.94 : 0.58), tall && side ? 0.5 : 0.84];
	const nearest = 0.62 * Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2]) * SPREAD;
	const [width, height] = [size[0] / free[0], Math.max(size[1] / free[1], nearest)];
	return {
		from, to, width, height,
		distance: Math.max(width / aspect, height) / SPREAD,
		right: tall ? 0 : side,
		lift: view.lift ?? (tall && side ? 0.22 : 0),
	};
}

/**
 * The still pictures. Each one serves windows from `least` to `most` (width by height) and is drawn for `aspect`,
 * where it matches the 3D scene exactly. `pixels` is the height of such a window in the picture.
 */
export const SHAPES = {
	tall: { least: 0.42, most: 0.65, aspect: 0.47, pixels: 1700 },
	tablet: { least: 0.65, most: 1, aspect: 0.75, pixels: 1200 },
	mid: { least: 1, most: 1.4, aspect: 1.3, pixels: 1100 },
	wide: { least: 1.4, most: 2.8, aspect: 1.85, pixels: 1200 },
};

/** The part of the board that a still picture has to show for all of its windows: board units around the target. */
export function crop(name, shape) {
	const { least, most, aspect } = SHAPES[shape];
	const edge = { left: 0, right: 0, top: 0, bottom: 0 };
	for (let i = 0; i <= 40; i++) {
		const a = Math.min(least + ((most - least) * i) / 40, shape === 'tablet' || shape === 'tall' ? 0.999 : 9);
		const { width, height, right, lift } = fit(name, a);
		const h = Math.max(width / a, height);
		edge.left = Math.max(edge.left, h * a * (0.5 + right));
		edge.right = Math.max(edge.right, h * a * (0.5 - right));
		edge.top = Math.max(edge.top, h * (0.5 - lift));
		edge.bottom = Math.max(edge.bottom, h * (0.5 + lift));
	}
	const { width, height } = fit(name, aspect);
	return { ...edge, scale: SHAPES[shape].pixels / Math.max(width / aspect, height) };
}

const round = (v) => Number(v.toFixed(4));

/** The darkened corners of the 3D scene, which depend on the window and therefore cannot be part of a picture. */
function corners(name, aspect) {
	const share = fit(name, aspect).distance / fit('home', aspect).distance;
	const smooth = (a, b, v) => {
		const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
		return t * t * (3 - 2 * t);
	};
	const darkness = 0.55 - 0.4 * smooth(0.55, 0.85, share);
	const stops = [0.3, 0.4, 0.5, 0.6, 0.7071].map((d) => {
		const light = smooth(0.8, 0.28 * 0.799, d * (darkness + 0.28));
		return `rgb(0 0 0/${round(1 - light ** (1 / 2.2))}) ${round(d * 200)}%`;
	});
	return `radial-gradient(closest-side,#0000 40%,${stops})`;
}

/** The styles that place every still picture in the window. vite.config.js writes them into the page. */
export function stillStyles() {
	const rule = (name, shape) => {
		const { aspect } = SHAPES[shape];
		const { width, height, right, lift } = fit(name, aspect);
		const { left, right: r, top, bottom } = crop(name, shape);
		const values = { a: width, b: height, right, lift, w: left + r, r: (left + r) / (top + bottom), x: left / (left + r), y: top / (top + bottom) };
		const list = Object.entries(values).map(([key, value]) => `--${key}:${round(value)}`);
		return `${name === 'home' ? ':root' : `[data-at=${name}]`}{${list.join(';')};--corners:${corners(name, aspect)}}`;
	};
	return Object.keys(SHAPES)
		.map((shape) => {
			const rules = Object.keys(VIEWS).map((name) => rule(name, shape)).join('');
			const { least, most } = SHAPES[shape];
			const media = [shape !== 'tall' && `(min-aspect-ratio:${least})`, shape !== 'wide' && `(max-aspect-ratio:${most})`].filter(Boolean);
			return `@media ${media.join(' and ')}{${rules}}`;
		})
		.join('');
}
