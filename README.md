# lucask.dev

My website: one giant circuit board in 3D. The processor carries my name, and its traces lead to my projects. Plain HTML, CSS and JavaScript with [Three.js](https://threejs.org), built with Vite.

```sh
npm install
npm start        # development server
npm run build    # production build in build/
npm test         # checks the build
firebase deploy --only hosting
```

| File | What it does |
|---|---|
| `index.html` | all texts and links, readable without JavaScript |
| `src/main.js` | scroll position, buttons, and the choice between 3D and still pictures |
| `src/scene/index.js` | light, camera views per section, quality steps |
| `src/scene/board.js` | the board: processor, traces, sockets, header pins, small parts |
| `src/scene/stations.js` | one model per project |
| `privacy.html`, `tos.html`, `delete-account.html` | legal pages of Watchtime Tracker, linked from the stores: keep their addresses |

The names of the homelab containers and of the header pins come from the lists in `index.html`.

## Still pictures

Visitors without WebGL see still pictures, and the first one is shown while the 3D scene loads. After a visible change, render them again (needs Chromium: `npx playwright install chromium`):

```sh
npm run build && npm run posters && npm run build
```

`?stills` shows the page without 3D, `?force3d` turns 3D on with a software renderer.
