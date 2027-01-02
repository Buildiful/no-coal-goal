# Buildiful® World integration — No-Coal Goal

- Game ID: `no-coal-goal`
- Game version: 1.0.1
- SDK: 1.0.0, shared schema 1
- Integration standards: 1.0
- Dashboard: https://buildiful.github.io/world/
- Canonical SDK SHA-256: `6a12deb94a4da703cdf1c7660e4162a8619acaab3e1476a53529aa72a41d52a6`

## Checkpoints

| Checkpoint | Progress |
| --- | --- |
| Real start / restart | Record play without inventing scores or achievements. |
| Correct sort that improves the current World best | Record actual score as `best-score` (higher is better) and earned single-round sorting milestones. |
| Game over at zero HP | Record actual final score, sorting milestones and `first-round`. |
| Initial legacy migration | Import a valid positive safe-integer best from `buildiful.no-coal-goal.best` once. Record only milestones proved by that score; do not infer a completed round or backdate gameplay. |

Achievement IDs: `first-round`, `sorts-10`, `sorts-25`, `sorts-50`, `sorts-100`. Milestones are reached within a single round, including an unfinished round. Prior achievements and better scores are retained by the SDK. Earlier versions remain separate. The adapter does not save transient rounds, HP or accumulated lifetime totals.

The migration marker is `buildiful.no-coal-goal.world-migrated-v1`; it is recorded only after a successful legacy save or confirmation that no valid legacy score exists. Local standalone Best is not removed. A compatible imported World record may improve it, but a replaced World is not repopulated from the standalone Best after migration. Actual new gameplay is recorded in the currently active World.

Writes are queued, with Web Locks where available. A same-tab link below the sorting controls waits for the queued save before leaving. Standalone gameplay continues if the SDK or storage is unavailable. Only existing game-start/game-over analytics events are sent by the gameplay controller, without scores or World data.

## Automated tests

```sh
node tests/engine.test.cjs
node tests/ui.test.cjs
node --test tests/world-progress.test.cjs tests/world-lifecycle.test.cjs
```

The lifecycle harness loads the actual controller and SDK in a simulated browser with the game's original engine.

## Browser smoke test

For integration testing, place the contents of this package and the dashboard package in sibling directories named `no-coal-goal/` and `world/`. Serve their parent using a single local HTTP server:

```sh
python3 -m http.server 8765
```

Optional automated smoke test, from the game directory with Playwright and Chromium installed:

```sh
node tests/world-browser.cjs
```

Set `WORLD_TEST_ORIGIN` to change the default server URL; set `CHROMIUM_PATH` if using a separately installed Chromium binary.

Manual release checklist:

1. Open the dashboard in a clean browser profile at `http://localhost:8765/world/`.
2. Open the game in another tab at `http://localhost:8765/no-coal-goal/`. Verify a fresh visit does not add a game record.
3. Play and correctly sort an item; confirm the saved status and live best in the dashboard. Restart before game over; completion should not yet be awarded.
4. Finish a round by reaching zero HP. Confirm the first-round achievement, version and best in World. Export a certificate and JSON backup.
5. Play a worse round and confirm the best remains. Merge and replace backups; verify other games and earlier versions survive merges, and a replacement does not restore old standalone scores.
6. Check the same-tab Your World link (the canonical production URL), mobile sizing, theme, sound, keyboard controls, and storage failure behavior. The original game runs independently of World.

Deploy the package to the existing `no-coal-goal` repository. No dashboard or directory update is needed for this already listed game when the deployed SDK and catalog are unchanged.
