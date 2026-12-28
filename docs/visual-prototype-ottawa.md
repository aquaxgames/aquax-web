# AquaX Ottawa — Visual Prototype Report

**Branch:** `visual-prototype-ottawa` (separate branch only — **not merged, not published**)
**Playable file:** `public/prototype-ottawa.html` (31.3 KB, 480 lines)
**Date:** 2026-12-27 (America/Toronto)

## Guardrails honoured

- Separate branch only; `main` untouched. The deploy workflow triggers on `main` only, so nothing here publishes.
- No paid assets bought, no asset with an unclear licence used (see table below).
- No large restructure: the existing race (`src/main.js`, `index.html`, lobby, HUD, opponents) is **not modified at all**. The prototype is one additive file in `public/`, which Vite copies to `dist/` as-is.
- Well under the 10-hour stop condition; no stop condition was triggered.

## What was built — one Ottawa segment

An 800 m playable Ottawa River segment, start to finish banner:

- **Parliament** — procedural Centre Block on the cliff: sandstone facade (canvas texture with arched windows), green copper roofs, Peace Tower with a working-style clock face, spire and Canadian flag, Library of Parliament silhouette.
- **One bridge** — Alexandra-style steel truss: arched top chords, diagonal truss members, three stone piers, deck, railings and lamps. You race under it at ~470 m.
- **Red AquaX jet ski + rider** — glossy clearcoat red hull, black seat/cowl, windscreen, `AQUAX` side decals, rider with red helmet, dark visor, life vest, arms to the handlebars, bent legs/boots, lean-into-turn and bob animation.
- **One rival** — teal jet ski with its own rider, sine-lane AI with mild rubber-banding, position HUD (POS 1/2 or 2/2), win/lose message at the finish.
- **Natural water** — custom shader: vertex waves (craft ride the same wave function), procedural normal detail, fresnel sky reflection, sun glitter/specular, warm Parliament reflection smear on the left bank, green bridge tint, crest foam and shoreline foam.
- **Foam & spray** — two particle systems (1,100 spray + 900 foam) emitted from both craft: side rooster-tail spray with gravity, flat fading foam wake.
- **Cinematic camera** — lagged low chase camera, speed-based pull-back, FOV kick (62° → ~78° on nitro), nitro shake, speed-lines overlay, vignette; `C` cycles chase / low / side cameras; slow orbit on the start screen.
- **Speed & nitro controls** — auto-throttle with brake (`S`/`↓`), steering `A`/`D` or `←`/`→` with hull/rider lean, nitro `Shift`/`Space` with drain + regen and HUD bar, `R` restart, touch buttons (steer + N₂O) on coarse pointers. HUD: km/h, nitro %, position, distance, FPS + load time.
- Setting: gradient sky shader with sun disc, soft clouds, tree-lined banks (260 instanced trees), Gatineau hills, distant city blocks, course buoys, ACES tone mapping, soft shadows, fog.

## Maverick — explanation before any replacement

**Maverick was not replaced.** In `src/main.js`, Maverick is a shared procedural rig (`makeMaverickRig()`) used by the lobby hero, the player and the opponents, with a `maverickFallback` group if anything fails. Replacing that shared rig would touch lobby + race + opponents at once and risks breaking race functions — exactly what this prototype must preserve.

So the prototype uses its own new procedural rider (above) as a **stand-in inside the prototype scene only**. If a future step wants to replace Maverick in the real game, that should be explained and approved first, because: (1) one rig serves three contexts, (2) pose/lean hooks (`userData`) are wired to race code, and (3) any external character model would need a documented licence before use. None of that was needed here.

## Asset sources & licences

| Asset | Source | Licence | Cost |
|---|---|---|---|
| Parliament, bridge, jet skis, riders, trees, banks, buoys | Procedural Three.js geometry authored in `prototype-ottawa.html` | Original work in this repo | $0 |
| Facade, clock, AQUAX decal, foam sprite, finish banner | Canvas textures generated at runtime in the same file | Original work in this repo | $0 |
| Water, sky | Custom GLSL shaders in the same file | Original work in this repo | $0 |
| Three.js 0.188.0 (pinned) | jsDelivr CDN (`cdn.jsdelivr.net/npm/three@0.188.0`) | MIT | $0 |
| Fonts | System font stack only | — | $0 |

**Deliberately not reused:** existing `public/models/` and `public/env/ivy-beach.hdr` — their source/licence is not documented in the repo, so the prototype does not depend on them. No models, photos, HDRIs or paid assets were added.

> Note: the pinned CDN Three.js is for the standalone prototype only. If this direction is approved, fold it into the Vite bundle (the app already depends on `three`) and drop the CDN import.

## How to preview (branch only, nothing published)

```bash
 git checkout visual-prototype-ottawa
 npm install
 npm run dev
 # open http://localhost:5173/aquax-web/prototype-ottawa.html
```

(The `/aquax-web/` prefix is the existing Vite `base`.) Click **RACE THE PROTOTYPE**, steer with `A`/`D`, nitro with `Shift`/`Space`, camera with `C`, restart with `R`.

## Performance test

Tested 2026-12-27 in the browser (mobile-size viewport, 540×1170):

| Metric | Before (live `main`) | After (prototype) |
|---|---|---|
| FPS | ~95–113 in menu/race HUD | **60 (display-capped) during race**, incl. spray + shadows |
| Scene build / load | — | **29 ms** scene construction (HUD-reported, after library load) |
| Added load size | — | **31.3 KB** HTML file; zero asset files; Three.js from CDN |
| Dev server ready | — | Vite ready in **843 ms / 879 ms** (two branch preview boots) |
| Speed reached in test | 0 km/h at race start capture | 32 km/h shortly after GO, **94 km/h** approaching the bridge |

Adaptive quality is built in: pixel ratio capped at 1.75, and it steps down automatically if FPS stays under 42. Instancing (trees), two pooled particle systems and one 2048px shadow map keep draw calls low.

Honest limits: a full `npm run build` size report could not be captured — the hosted preview environment reset mid-build (its embedded preview is also blocked by third-party-cookie rules in this browser), so build output sizes are unverified. The prototype itself was verified running and playable by loading the exact committed file in a test page. Re-run `npm run build` locally to confirm `dist/prototype-ottawa.html` (expected: copied unchanged at 31.3 KB).

## Preview comparison — before / after

| Aspect | Before (`main`) | After (prototype) |
|---|---|---|
| Water | Flat pale surface, minimal detail | Animated waves, fresnel reflections, sun glitter, foam, landmark reflection smears |
| Hero craft | Blocky low-poly rider/ski | Shaped glossy red hull, decals, detailed rider with helmet/visor/vest, lean + bob |
| Ottawa identity | Generic banks, distant blocks | Recognizable Parliament + Peace Tower clock, one steel-truss bridge, flag, Gatineau hills |
| Motion feel | Static chase view | Cinematic lag camera, FOV kick, nitro shake, speed lines, spray + foam wake |
| Opponents | 6-racer field (POS 1/6) | 1 rival with AI lane changes + rubber-banding (prototype scope) |
| HUD | Speed, nitro, position, FPS | Same family: km/h, nitro bar, POS, distance, FPS + load ms |
| Race functions | Full game | Preserved untouched on `main`; prototype is additive only |

Known prototype rough edges (next polish pass, still branch-only): banks/cliff read dark on the shadow side, Parliament roofs are simplified prisms, rival has no collision, and there is no countdown/lap system — by design for a one-segment visual test.

## Decision needed before any next step

1. Approve the visual direction (water, Parliament, bridge, red hero craft) or request changes?
2. If approved: integrate into `src/` behind a flag (bundled Three.js, no CDN), still on this branch — merge/publish only on explicit instruction.
3. Any Maverick replacement in the real game gets its own explanation + approval first (see above).
