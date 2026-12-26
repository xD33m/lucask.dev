# lucask.dev

My website: one giant circuit board in 3D. The processor carries my name, and its traces lead to my projects. Plain HTML, CSS and JavaScript with [Three.js](https://threejs.org), built with Vite.

```sh
npm install
npm start        # development server
npm run build    # production build in build/
npm test         # checks the build
```

| File | What it does |
|---|---|
| `index.html` | all texts and links, readable without JavaScript |
| `src/main.js` | scroll position, buttons, and the choice between 3D and still pictures |
| `src/scene/index.js` | light, camera views per section, quality steps |
| `src/scene/board.js` | the board: processor, traces, sockets, header pins, small parts |
| `src/scene/stations.js` | one model per project |
| `src/scene/parts.js`, `kit.js`, `traces.js` | electronic parts, materials and shapes, glowing traces |
| `Dockerfile`, `deploy/nginx.conf`, `compose.yaml` | hosting |
| `privacy.html`, `tos.html`, `delete-account.html` | legal pages of Watchtime Tracker, linked from the stores: keep their addresses |

The names of the homelab containers and of the header pins come from the lists in `index.html`.

## Hosting

The site runs in my [homelab](https://github.com/xD33m/homelab), behind a Cloudflare Tunnel and Traefik. Every push to `master` builds, tests and publishes `ghcr.io/xd33m/lucask.dev` for amd64 and arm64.

First start:

1. Make the package public in its settings on GitHub, or run `docker login ghcr.io` on the server.
2. Copy `compose.yaml` to the server and try the site under another name: `SITE_HOST=preview.lucask.dev docker compose up -d`.
3. Add `lucask.dev` as a public hostname of the tunnel, with the same settings as `*.lucask.dev`. The wildcard does not cover the bare domain.
4. Run `docker compose up -d`. This moves the live domain: cloudflare-companion points the DNS record of `lucask.dev` at the tunnel instead of Firebase. Check `/privacy`, `/tos` and `/delete-account`, which the stores link to.

Update: `docker compose pull && docker compose up -d`.

To go back, stop the container and restore the old DNS record of `lucask.dev`, so note it before step 4. The cloud functions in `functions/` stay on Firebase.

## Still pictures

Visitors without WebGL see still pictures, and the first one is shown while the 3D scene loads. After a visible change, render them again (needs Chromium: `npx playwright install chromium`):

```sh
npm run build && npm run posters && npm run build
```

`?stills` shows the page without 3D, `?force3d` turns 3D on with a software renderer.
