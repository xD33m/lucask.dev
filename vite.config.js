import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const page = (name) => resolve(import.meta.dirname, `${name}.html`);

/** Serves /privacy as privacy.html, the way Firebase Hosting does with `cleanUrls`. */
const cleanUrls = () => {
	const rewrite = (req, _res, next) => {
		const [path, query] = req.url.split('?');
		if (['/privacy', '/tos', '/delete-account', '/impressum'].includes(path)) {
			req.url = `${path}.html${query ? `?${query}` : ''}`;
		}
		next();
	};
	return {
		name: 'clean-urls',
		configureServer: (server) => void server.middlewares.use(rewrite),
		configurePreviewServer: (server) => void server.middlewares.use(rewrite),
	};
};

export default defineConfig({
	appType: 'mpa', // no fallback to index.html, so that a missing file is a 404
	plugins: [cleanUrls()],
	build: {
		outDir: 'build', // firebase.json deploys this folder
		target: 'es2022',
		chunkSizeWarningLimit: 800, // three.js, loaded after the first paint
		rollupOptions: {
			input: ['index', 'privacy', 'tos', 'delete-account', 'impressum'].map(page),
		},
	},
});
