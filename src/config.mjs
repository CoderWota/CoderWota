/**
 * Single source for build-wide constants. Keeping these here, instead of
 * repeating literals in `build.mjs` and the test suite, is what makes the
 * budget and seed checks in CI and in `test/render.test.mjs` agree by
 * construction instead of by coincidence.
 */

/** Seed used for the committed `assets/*.svg` and the root README. */
export const DEFAULT_SEED = 40;

/** Maximum encoded byte size for each generated card, enforced by `render()`. */
export const BUDGETS = {
  hero: 120 * 1024,
  tv: 450 * 1024,
};
