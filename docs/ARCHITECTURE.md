# Architecture

The profile cards are generated with Node.js 22 or newer and built-in Node modules only. No dependency installation is needed. Run these commands from the repository root:

```sh
npm run render
npm run render -- --seed 12345
npm test
npm run typecheck
npm run coverage
npm run check
npm run preview
```

`npm run render [-- --seed N]` writes the light and dark hero and TV SVGs to `assets/` and refreshes the generated image cache stamps and `alt` text in the root `README.md`. Omit `--seed` for the default reproducible output. Use an unsigned 32-bit integer for `N`; keep the default seed when checking whether committed generated files are current.

`npm test` runs the Node test suite. `npm run typecheck` runs TypeScript (the sole devDependency) over the JSDoc in `src/` and `scripts/`, in `checkJs` mode without `strict`, so it catches real type mismatches without requiring an annotation on every internal helper; `types/node-shim.d.ts` hand-declares the small slice of Node builtins this project uses instead of depending on `@types/node`. `npm run coverage` runs the same tests with `--experimental-test-coverage --test-coverage-lines=90`. `npm run check` runs the combined repository checks defined in `package.json`. CI runs on a Node 22 and 24 matrix: `npm ci`, `npm run typecheck`, `npm run coverage`, then `npm run render`, then `git diff --exit-code -- assets README.md` so stale generated cards fail validation. CI uses read-only repository permissions, a concurrency group that cancels superseded runs, and official GitHub Actions pinned to verified release commit hashes. It does not publish anything.

`npm run preview` runs `node scripts/preview.mjs`. The server binds only to `127.0.0.1`, defaults to port 4400, and prints its local URL. Override the port with `npm run preview -- 4401` or the `PORT` environment variable. Port 0 requests an available ephemeral port. The preview follows the system light/dark preference and loads the cards as images, matching the README embedding model. Regenerate the cards and refresh the page after editing the generator.

Only `/` and `/assets/hero-light.svg`, `/assets/hero-dark.svg`, `/assets/tv-light.svg`, and `/assets/tv-dark.svg` are served. The server supports GET and HEAD, disables caching, rejects malformed paths, and resolves assets relative to its own module rather than the shell's working directory. Importing `createPreviewServer()` returns an unbound HTTP server without starting the CLI. Preview tests open real ephemeral loopback listeners in the test process and close them afterward; no subprocess servers are needed.

## Pipeline

```
scripts/render.mjs   CLI only: argument parsing, filesystem writes, --check staleness
  -> src/build.mjs    pure render(seed) -> { outputs, story }; updateReadme(readme, outputs)
       -> src/hero/hero.mjs     the hero card
       -> src/tv/station.mjs    the TV scene, composed from src/tv/*
            -> src/tv/casing.mjs  CRT bezel + composition into the final TV card
```

`src/build.mjs` and everything it imports is pure: given a seed, it always returns the same strings, and never touches the filesystem. Only `scripts/render.mjs` writes files, so the build is trivial to unit test and to call with a different seed (`--seed N`) without side effects.

## Module map

| Module | Responsibility |
| --- | --- |
| `scripts/render.mjs` | CLI entry point: argument parsing, writing `assets/` and `README.md`, `--check`. |
| `scripts/preview.mjs` | Local preview page, strict asset routes, exported HTTP server factory, and guarded CLI. |
| `src/config.mjs` | Single source for the default seed and the per-card byte budgets. |
| `src/build.mjs` | Pure `render(seed)` and `updateReadme()`; the only module that combines hero + TV into file output. |
| `src/core/rng.mjs` | Seeded random source and deterministic selections used while generating the SVG. |
| `src/core/clock.mjs` | Independent animation clocks, sampled tracks, and loop seam validation. Pixel movement uses discrete integer translations. |
| `src/core/pix.mjs` | Pixel canvas, palette sprites, drawing primitives, and compact SVG path output. |
| `src/core/svg.mjs` | Shared SVG text escaping and number formatting, used by both the clock and the hero card. |
| `src/hero/hero.mjs` | Profile text, card themes, and the animated hero card. |
| `src/tv/casing.mjs` | TV casing, CRT overlays, and the outer SVG card. |
| `src/tv/layout.mjs` | Shared scene dimensions, train geometry, and platform locations. |
| `src/tv/palette.mjs`, `src/tv/sprites.mjs`, `src/tv/scene.mjs` | Colors, liveries, sprite artwork, and the station's background and foreground layers. |
| `src/tv/characters.mjs` | Shared silhouettes for the furry traveler, sailor-uniform student, doctor, office worker, elder, Jesus, plaid-shirt programmer, office lady, and panda traveler. |
| `src/tv/story.mjs` | Pure schedules, seat occupancy, passage reservations, and train/passenger state sampling. |
| `src/tv/station.mjs` | Layer composition, train consists, doors, smoke, passenger poses, and lights. |
| `src/tv/ambient.mjs` | Independent ferry, cat, gull, and cloud activity. |
| `src/tv/daylight.mjs` | Daylight changes on a clock independent of the train story. |
| `types/node-shim.d.ts` | Hand-written ambient types for the Node builtins `npm run typecheck` needs, so TypeScript stays the only devDependency. |

## Deterministic variety

Random choices are precomputed by the seeded generator. The resulting SVG contains a fixed schedule played by SVG/CSS animation; it does not generate fresh random choices at runtime or execute JavaScript in the README. The same seed and source produce the same files.

The TV layers have independent periods, so their relative phases change over successive story loops:

| Layer | Period in seconds |
| --- | ---: |
| Train and passenger story | 263 |
| Daylight | 127 |
| Ferry | 151 |
| Cat | 97 |
| Gull | 41 |
| Cloud tracks | 59, 67, 73 |

Characters use 10-pixel chibi silhouettes across nine roles, with per-role hairstyle and hair-color rules defined in `src/tv/characters.mjs` (for example, `long` or `ponytail` for the sailor-uniform student, fixed `long` hair and beard for Jesus, silver-white `receding` or `short` hair for the elder, wolf ears with a forelock tuft for the furry traveler, and pure black-and-white round ears for the panda). No character wears a hat. Every story includes all nine roles, with quiet-interval cameos for roles not selected as riders. Each train visit also draws a different livery (colour scheme) from `src/tv/palette.mjs`, never repeating the previous visit's.

Each layer closes its own loop. The different periods create deterministic variety without forcing all activity onto one short repeating timeline. The animation remains precomputed even when combinations of story, daylight, and ambient activity look different on later loops.

## Adding a role, a livery, or an ambient layer

- **A new character role**: add its 10×12 core silhouette to `CORES` in `src/tv/characters.mjs`, add an entry to `ROLE_TRAITS` with its allowed hairstyles and hair colours, add the role name to `ROLES`, and pick a `LOWER` body kind (or add a new one) in the role-to-kind mapping inside `characterDefinitions()`. The story generator and tests pick up new roles automatically, since both iterate `ROLES`.
- **A new livery**: add an entry to `LIVERIES` in `src/tv/palette.mjs` (an `upper`/`upperS`/`stripe`/`lower`/`lowerS` colour set). `src/tv/story.mjs` and `src/tv/station.mjs` already iterate `LIVERY_NAMES`.
- **A new ambient layer**: add a function to `src/tv/ambient.mjs` that returns a `track(...)`-wrapped sprite on its own `Clock`, and include it in the `ambient()` composition. Pick a period that is coprime with the existing periods above so the combined picture does not resync for a very long time.

## Performance rules

The generated SVGs are plain `<img>` content with no runtime JavaScript, so "performance" means how much main-thread work the browser spends servicing the embedded SMIL/CSS animation on every frame, which matters most on low-end devices. `test/perf-budget.test.mjs` enforces these rules on the generated output:

- No continuously running animation (any `calcMode` other than `discrete`) is allowed inside the TV card. Every change is a discrete step, so the browser can go idle between ticks. `src/core/clock.mjs`'s `track()` also skips emitting an opacity animation for sprites whose visibility is purely binary, since off-screen position parking plus the CRT's `clip-path` already hides them; only a genuine fade (e.g. smoke) still animates opacity.
- Train motion and the independent ambient sprites (gull, ferry, cat), plus the TV casing's rolling scan band and power LED, sample on a shared discrete tick grid (`TICK_RATE`/`TRAIN_TICK_RATE` in `src/tv/layout.mjs`: 1/8 s, with train motion on the exact 1/16 s subdivision), so these layers tend to change on the same frame instead of each forcing its own repaint. Layers with their own fixed timings that don't need to coincide with anything else (door open/close, smoke puff aging, character blinks) keep independent schedules.
- The hero card animates each dot with a single element and a single shared `.g-name` colour-glow animation (dots read it through `currentColor`), not one animation per visual effect per dot.
- An animation-count ceiling and file-size guards catch regressions that would otherwise only show up as a slower probe reading.
