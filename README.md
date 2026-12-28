# AQUAX Web

Browser boat-racing game (Three.js + Vite), visual target: Ottawa / Rideau Canal.
No server, accounts, or multiplayer in this phase; the game is preserved as-is.

## Run / test / build

Requires Node >= 20. Dependencies are exact-pinned (`three` 0.188.0,
`vite` 6.4.6) and locked in `package-lock.json` — always use `npm ci`.

```sh
npm ci
npm run dev     # local dev server
npm test        # node:test smoke tests (pins, lockfile, entry scripts)
npm run build   # production build to dist/
npm run preview
```

Deployment is GitHub Pages via `.github/workflows/deploy.yml` on push to
`main` (uses `npm ci`). `.github/workflows/ci.yml` runs tests + build on
pull requests and non-main branches; it does not publish.

## Entry points (load order in index.html)

1. `src/main.js` — game, scene, HUD (`#aquax-hud`); imports
   `src/targetFixes.js` and `src/foundation.js` exactly once.
2. Inline module in `index.html` — menu/quality polish (legacy).
3. `src/hud.js` — overlay HUD (`#aqHud`, minimap, speed, lap, position).
4. `src/raceWorld.js` — race world additions.

Phase 1 removed the two duplicate `<script>` tags for `targetFixes.js`
(it was loaded three times) and the premature `</body></html>` closers
that placed scripts outside the document body. No game code was deleted
or redesigned.

## HUD duplication — inspection and safe unification plan

Current owners overlap in purpose, not element IDs:

| Owner | Elements | Role |
| --- | --- | --- |
| `src/main.js` | `#aquax-hud` | in-game HUD created by the game loop |
| `src/hud.js` | `#aqHud` + minimap/speed/lap/position | overlay HUD, polls `window.__aquax` |
| `index.html` inline | menu/quality UI, hides HUD on menu | menu state |
| `src/foundation.js` | clean-HUD pass, Ottawa landmarks, finish card | visual layer |
| `src/ultra.js` | `#qualitySel`, `#balancedBtn`, `#jumpBtn` | quality controls |

Do **not** merge these in one step. Safe sequence for a later phase:

1. Add a single read-only state snapshot (`window.__aquax` already exists)
   and log which HUD elements are visible per game state (menu/race/finish).
2. Pick one owner per element (suggested: `hud.js` for race overlay,
   `main.js` keeps only game state, inline script keeps only menu).
3. Move one element at a time behind the existing IDs, screenshot-diff
   menu/race/finish on desktop + mobile after each move.
4. Only then delete the emptied code path; keep IDs stable for tests.

## Later phases (not in Phase 1)

Multiplayer alpha (needs a server design + auth decision), asset
compression, and a shared wave/buoyancy module are intentionally out of
scope here and need their own reviewed branches.
