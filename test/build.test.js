import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { placeAt, stopsOf } from '../src/scroll.js';
import { SHAPES, VIEWS, stillStyles } from '../src/views.js';

const read = (path) => readFileSync(new URL(`../build/${path}`, import.meta.url), 'utf8');
const home = read('index.html');

test('the pages linked from the stores and from Google Play exist', () => {
	assert.match(read('privacy.html'), /<h1>Privacy Policy<\/h1>/);
	assert.match(read('privacy.html'), /<section id="android">/);
	assert.match(read('privacy.html'), /<section id="browsers">/);
	assert.match(read('tos.html'), /<h1>Terms of Service<\/h1>/);
	assert.match(read('delete-account.html'), /Delete my Watchtime Tracker account/);
	assert.match(read('impressum.html'), /§ 5 DDG/);
	assert.match(read('impressum.html'), /name="robots" content="noindex/);
});

test('every link inside a page has a target', () => {
	for (const page of [home, read('privacy.html')]) {
		for (const [, id] of page.matchAll(/href="#([^"]+)"/g)) assert.match(page, new RegExp(`id="${id}"`), id);
	}
});

test('every section has a camera view and still pictures', () => {
	const views = [...home.matchAll(/data-view="([^"]+)"/g)].map((m) => m[1]);
	assert.equal(views.length, 10);
	for (const [, view] of home.matchAll(/data-pin="([^"]+)"/g)) assert.ok(views.includes(view), view);
	assert.equal([...home.matchAll(/data-pin=/g)].length, 6);
	for (const view of views) {
		assert.ok(VIEWS[view], view);
		for (const size of Object.keys(SHAPES)) {
			assert.ok(existsSync(new URL(`../build/posters/${view}-${size}.webp`, import.meta.url)), `${view}-${size}`);
		}
	}
});

test('the main button of a project leads to the project, and playing with the model comes second', () => {
	const projects = [...home.matchAll(/data-pin="([^"]+)"/g)].map((m) => m[1]);
	for (const view of projects) {
		const section = home.match(new RegExp(`data-view="${view}"[\\s\\S]*?</section>`))[0];
		const [, first] = section.match(/<p class="links">\s*(<[^>]+>)/);
		assert.doesNotMatch(section, /<button[^>]*class="button"/, view);
		if (section.includes('Private code')) assert.doesNotMatch(section, /<a /, view);
		else assert.match(first, /^<a class="button" href="https:/, view);
		assert.match(section, new RegExp(`class="demo" data-try="${view}"`));
	}
});

test('the font that is loaded early is the one the styles use', () => {
	const [, font] = home.match(/rel="preload" href="\/(assets\/[^"]+\.woff2)"/);
	assert.ok(existsSync(new URL(`../build/${font}`, import.meta.url)));
	const styles = home.match(/assets\/[^"]+\.css/g).map(read).join('');
	assert.ok(styles.includes(font));
});

test('buttons without text have a name', () => {
	for (const [button] of home.matchAll(/<button[^>]*><\/button>/g)) assert.match(button, /aria-label="[^"]+"/, button);
});

test('the page places the still pictures before any script runs', () => {
	assert.ok(home.includes(stillStyles()));
	assert.doesNotMatch(stillStyles(), /NaN|undefined|Infinity/);
	for (const [shape, { most }] of Object.entries(SHAPES)) {
		assert.ok(home.includes(`/posters/home-${shape}.webp`), shape);
		if (shape !== 'wide') assert.ok(home.includes(`(max-aspect-ratio: ${most})" srcset="/posters/home-${shape}.webp`), shape);
	}
});

test('on phones every section has a place to rest, and the way between two leads from one to the other', () => {
	const boxes = [{ top: 0, height: 700 }, { top: 700, height: 400 }, { top: 1100, height: 900 }, { top: 2000, height: 400 }];
	const stops = stopsOf(boxes, 700);
	assert.deepEqual(stops, [{ from: 0, to: 0 }, { from: 400, to: 400 }, { from: 1100, to: 1300 }, { from: 1700, to: 1700 }]);
	stops.forEach(({ from, to }, i) => {
		for (const y of [from, to]) assert.deepEqual(placeAt(y, stops), { a: i, b: i, t: 0 });
	});
	assert.deepEqual(placeAt(200, stops), { a: 0, b: 1, t: 0.5 });
	assert.deepEqual(placeAt(-80, stops), { a: 0, b: 0, t: 0 });
	assert.deepEqual(placeAt(9000, stops), { a: 3, b: 3, t: 0 });
});
