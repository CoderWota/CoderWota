/**
 * Single source for build-wide constants. Keeping these here, instead of
 * repeating literals in `build.mjs` and the test suite, is what makes the
 * budget and seed checks in CI and in `test/render.test.mjs` agree by
 * construction instead of by coincidence.
 */

/** Seed used for the committed `assets/*.svg` and the root README. */
export const DEFAULT_SEED = 40;

/**
 * Seed for the daily refresh: the UTC calendar date as an integer, so
 * 2026-12-18 becomes 20261218. It always fits an unsigned 32-bit integer, and
 * every UTC day maps to its own seed, so the animation story changes daily.
 * @param {Date} [date]
 */
export function dailySeed(date = new Date()) {
  return date.getUTCFullYear() * 10000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
}

/** Maximum encoded byte size for each generated card, enforced by `render()`. */
export const BUDGETS = {
  hero: 120 * 1024,
  tv: 450 * 1024,
};
