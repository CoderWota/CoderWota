# SVG card tooling

The profile cards are generated with Node.js 22 or newer and built-in Node modules only. No dependency installation is needed. Run these commands from the repository root:

```sh
npm run render
npm run render -- --seed 12345
npm test
npm run check
npm run preview
```

`npm run render [-- --seed N]` writes the light and dark hero and TV SVGs to `assets/` and refreshes the generated image cache stamps in the root `README.md`. Omit `--seed` for the default reproducible output. Use an unsigned 32-bit integer for `N`; keep the default seed when checking whether committed generated files are current.

`npm test` runs the Node test suite. `npm run check` runs the combined repository checks defined in `package.json`. CI runs `npm test`, then `npm run render`, then `git diff --exit-code -- assets README.md` so stale generated cards fail validation. CI uses Node 22, read-only repository permissions, and official GitHub Actions pinned to verified release commit hashes. It does not publish anything.

`npm run preview` runs `node scripts/preview.mjs`. The server binds only to `127.0.0.1`, defaults to port 4400, and prints its local URL. Override the port with `npm run preview -- 4401` or the `PORT` environment variable. Port 0 requests an available ephemeral port. The preview follows the system light/dark preference and loads the cards as images, matching the README embedding model. Regenerate the cards and refresh the page after editing the generator.

Only `/` and `/assets/hero-light.svg`, `/assets/hero-dark.svg`, `/assets/tv-light.svg`, and `/assets/tv-dark.svg` are served. The server supports GET and HEAD, disables caching, rejects malformed paths, and resolves assets relative to its own module rather than the shell's working directory. Importing `createPreviewServer()` returns an unbound HTTP server without starting the CLI. Preview tests open real ephemeral loopback listeners in the test process and close them afterward; no subprocess servers are needed.

## Module map

| Module | Responsibility |
| --- | --- |
| `render.mjs` | CLI entry point, seed selection, output files, and README cache stamps. |
| `lib/rng.mjs` | Seeded random source and deterministic selections used while generating the SVG. |
| `lib/clock.mjs` | Independent animation clocks, sampled tracks, and loop seam validation. Pixel movement uses discrete integer translations. |
| `lib/pix.mjs` | Pixel canvas, palette sprites, drawing primitives, and compact SVG path output. |
| `lib/hero.mjs` | Profile text, card themes, and the animated hero card. |
| `lib/tv/tv.mjs` | TV casing, CRT overlays, and the outer SVG card. |
| `lib/tv/layout.mjs` | Shared scene dimensions, train geometry, and platform locations. |
| `lib/tv/palette.mjs`, `lib/tv/sprites.mjs`, `lib/tv/scene.mjs` | Colors, sprite artwork, and the station's background and foreground layers. |
| `lib/tv/characters.mjs` | Shared silhouettes for the furry traveler, sailor-uniform student, doctor, office worker, elder, Jesus, plaid-shirt programmer, office lady, and panda traveler. |
| `lib/tv/story.mjs` | Pure schedules, seat occupancy, passage reservations, and train/passenger state sampling. |
| `lib/tv/station.mjs` | Layer composition, train consists, doors, smoke, passenger poses, and lights. |
| `lib/tv/ambient.mjs` | Independent ferry, cat, gull, and cloud activity. |
| `lib/tv/daylight.mjs` | Daylight changes on a clock independent of the train story. |
| `preview.mjs` | Local preview page, strict asset routes, exported HTTP server factory, and guarded CLI. |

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

Characters use 10-pixel chibi silhouettes across nine roles, with per-role hairstyle and hair-color rules defined in `lib/tv/characters.mjs` (for example, `long` or `ponytail` for the sailor-uniform student, fixed `long` hair and beard for Jesus, silver-white `receding` or `short` hair for the elder, wolf ears with a forelock tuft for the furry traveler, and pure black-and-white round ears for the panda). No character wears a hat. Every story includes all nine roles, with quiet-interval cameos for roles not selected as riders.

Each layer closes its own loop. The different periods create deterministic variety without forcing all activity onto one short repeating timeline. The animation remains precomputed even when combinations of story, daylight, and ambient activity look different on later loops.
