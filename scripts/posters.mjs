/**
 * Renders the still pictures: the first frame of the page, the version for visitors without WebGL and the link preview.
 * Run `npm run build` first, then `npm run posters`, then build again.
 * `npm run posters -- imax finance` renders only these sections.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { SHAPES, VIEWS as ALL } from '../src/views.js';

const only = process.argv.slice(2);
const VIEWS = Object.keys(ALL).filter((v) => !only.length || only.includes(v));
/** Small windows get textures for phones. */
const WINDOWS = { tall: { width: 390, height: 800 } };

const server = await preview({ preview: { port: 4180 } });
const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM_PATH,
	args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
await mkdir('public/posters', { recursive: true });

async function open(viewport) {
	await browser.contexts()[0]?.close();
	const page = await browser.newPage({ viewport });
	await page.goto('http://localhost:4180/?capture&force3d');
	await page.waitForFunction(() => window.draw, null, { timeout: 90_000 });
	return async (view, options, file) => {
		const url = await page.evaluate(([v, o]) => window.draw(v, o), [view, options]);
		await writeFile(file, Buffer.from(url.split(',')[1], 'base64'));
	};
}

// One page at a time: a software renderer keeps all processor cores busy.
for (const shape of Object.keys(SHAPES)) {
	const save = await open(WINDOWS[shape] ?? { width: 1000, height: 600 });
	for (const view of VIEWS) await save(view, { shape }, `public/posters/${view}-${shape}.webp`);
}
if (VIEWS.includes('contact')) {
	const save = await open({ width: 1200, height: 630 });
	await save('contact', { type: 'image/jpeg', centered: true }, 'public/preview.jpg');
}

await browser.close();
await server.close();
