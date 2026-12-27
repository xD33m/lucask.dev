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
| `src/main.js` | addresses of the sections, keys, mouse and fingers, and the choice between 3D and still pictures |
| `src/scroll.js` | upright phones: where the scrolling page rests, and how far it is between two sections |
| `src/scene/index.js` | light, camera views per section, touch, preloading, quality steps |
| `src/scene/camera.js` | the camera: flights, turning, moving and zooming |
| `src/scene/board.js` | the board: processor, traces, sockets, header pins, small parts |
| `src/scene/stations.js` | one model per project |
| `src/scene/parts.js`, `kit.js`, `traces.js` | electronic parts, materials and shapes, glowing traces |
| `Dockerfile`, `deploy/nginx.conf`, `compose.yaml` | hosting |
| `privacy.html`, `tos.html`, `delete-account.html`, `impressum.html` | legal pages of Watchtime Tracker, linked from the stores: keep their addresses |

The page opens on the whole board. Drag turns it, the wheel or a pinch zooms, the right button or two fingers move it. A click on a project flies in, Esc or Back returns, and the arrow keys or a swipe lead to the next one. Every section has its own address, such as `/#job-search`.

On upright phones the page scrolls through the sections instead, and the camera follows the finger. Swiping sideways turns the board, a tap on a project flies in. The buttons stand in one row below the text, those for turning and zooming behind **3D**.

Everything also works without dragging and without a mouse: Tab reaches every label, also those outside the window, Shift and an arrow key turn the board, and the buttons turn, zoom and stop all movement. With "reduce motion" set, the models stand still until the visitor starts them. Browsers without a graphics card get still pictures, and so do Lighthouse and PageSpeed Insights: their score is that of the page around the 3D scene.

The names of the homelab containers and of the header pins come from the lists in `index.html`.

## Hosting

The site runs in my [homelab](https://github.com/xD33m/homelab), behind a Cloudflare Tunnel and Traefik. Every push to `master` builds, tests and publishes `ghcr.io/xd33m/lucask.dev` for amd64 and arm64.

On the server, `compose.yaml` lies in `raspberry-docker-files/lucask-website/docker-compose.yml`. Update:

```sh
docker compose pull && docker compose up -d
```

What the domain needs, already set up:

- `lucask.dev` is a public hostname of the tunnel, with the same settings as `*.lucask.dev`. The wildcard does not cover the bare domain.
- The DNS record of `lucask.dev` is a proxied CNAME to the tunnel, set by hand. **Do not use a `Host()` rule for it in `compose.yaml`:** cloudflare-companion would then rewrite every record of that name, including MX and SPF, and mail would stop arriving.

To go back to Firebase Hosting, turn that CNAME into an A record to `199.36.158.100`, not proxied. The cloud functions in `functions/` stay on Firebase.

## Still pictures

Visitors without WebGL see still pictures, and one is shown while the 3D scene loads. It lies exactly where the scene appears: `src/views.js` holds the cameras and places the pictures, one per section and window shape. Returning visitors keep them for a day, so raise `?v=` in `index.html` when they change. After a visible change, render them again (needs Chromium: `npx playwright install chromium`):

```sh
npm run build && npm run posters && npm run build
```

`?stills` shows the page without 3D, `?force3d` turns 3D on with a software renderer, `?stats` shows the quality step, the frame time and the resolution.
