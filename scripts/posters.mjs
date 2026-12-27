/**
 * Renders the still pictures: the first frame of the page, the version for visitors without WebGL and the link preview.
 * Run `npm run build` first, then `npm run posters`, then build again.
 * `npm run posters -- imax finance` renders only these sections.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const only = process.argv.slice(2);
const VIEWS = ['home', 'watchtime', 'jobs', 'homelab', 'imax', 'smarthome', 'finance', 'stack', 'more', 'contact'].filter((v) => !only.length || only.includes(v));
const SIZES = { wide: { width: 1600, height: 1000 }, tall: { width: 800, height: 1500 } };

const server = await preview({ preview: { port: 4180 } });
const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM_PATH,
	args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
await mkdir('public/posters', { recursive: true });

async function open(viewport) {
	const page = await browser.newPage({ viewport });
	await page.goto('http://localhost:4180/?capture&force3d');
	await page.waitForFunction(() => window.draw, null, { timeout: 90_000 });
	return async (view, options, file) => {
		const url = await page.evaluate(([v, o]) => window.draw(v, o), [view, options]);
		await writeFile(file, Buffer.from(url.split(',')[1], 'base64'));
	};
}

const sets = Object.entries(SIZES).map(async ([name, viewport]) => {
	const save = await open(viewport);
	for (const view of VIEWS) await save(view, {}, `public/posters/${view}-${name}.webp`);
});
const link = VIEWS.includes('contact') && open({ width: 1200, height: 630 }).then((save) => save('contact', { type: 'image/jpeg', centered: true }, 'public/preview.jpg'));
await Promise.all([...sets, link]);

await browser.close();
await server.close();
