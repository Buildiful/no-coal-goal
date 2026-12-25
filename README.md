# No-Coal Goal by Buildiful®

Keep the presents. Separate the coal.

A free, browser-based arcade game. Sort the falling objects before they reach the bottom of the fireplace.

## Play

- Press left (←) for coal and right (→) for presents. On a touch screen, use the two large buttons.
- Each press acts on the lowest unsorted object; each correct sort gives one point.
- You start with five Health Points (HP). Sending an object to the wrong side or letting it reach the bottom unsorted costs one HP. The run ends at zero HP.
- The falling speed and arrival frequency increase gradually to a playable maximum.
- Pause/resume with Space or the Pause button above the scoreboard. Switch tabs or hide the page to pause automatically.
- Restart begins a fresh run. Five hearts represent the Health Points remaining. Use the speaker and sun/moon icons in the header to change sound and theme. Personal best, theme and sound preference are retained locally when browser storage is available.

The two piles show the most recent twelve successful sorts of each kind; the displayed totals count all sorts for that run. Repeated keydown events and inputs between objects are ignored so there are no accidental duplicate sorts or penalties for an empty queue.

## Quick start

Extract the archive, open its contents in a terminal and run:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/. No build step, external runtime libraries, account, installation, or API keys are required.

## Deploy

Publish the contents of this directory at the repository root (including the hidden `.nojekyll` file). Enable GitHub Pages from the main branch / root. The intended public URL is https://buildiful.github.io/no-coal-goal/.

The game uses relative URLs for scripts, CSS, icons and sound assets, so it works under the repository subpath. The name in the shared header intentionally links to the public game URL.

## Structure and testing

- `js/game-engine.js` — independent arcade rules, spawn schedule, difficulty and one-event-per-object mistake accounting.
- `js/fireplace.js` — canvas renderer and vector illustrations, responsive viewport, gift/coal animations.
- `js/game.js` — controls, accessible UI, sound playback, local preferences and analytics integration.
- `game.css` — responsive game interface layered on the supplied Tool Shell v1.1.
- `js/theme.js` — unchanged per-tool light/dark theme controller.
- `js/buildiful-analytics.js` — unchanged Buildiful Analytics v2.1.0 module.
- `tests/engine.test.cjs` — game rules; run `node tests/engine.test.cjs`.
- `tests/ui.test.cjs` — simulated UI event wiring and lifecycle; run `node tests/ui.test.cjs`. Neither test requires installing dependencies.

The difficulty constants can be tuned in the engine without changing the renderer. The palette and illustration dimensions are independent of the game rules.

## Privacy

No registration, file uploads or gameplay-data service. Sound and graphics are local site assets. The game saves the personal best, sound preference and selected theme in browser storage where available. The standard privacy-aware analytics module may measure page views and game start/end actions **only** on the approved host, according to its regional consent policy and browser signals. It does not receive scores, inputs, health points or mistake counts. See [Privacy](privacy.html) and [Analytics](ANALYTICS.md).

## Licensing

Application source and original illustrated game UI are covered by the MIT License. The four original generated sound effects are included for use with this game; they contain no soundtrack. The official Buildiful® name, logo and favicon assets are excluded from the MIT License; see [TRADEMARKS.md](TRADEMARKS.md).
