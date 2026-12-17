/** Shared SVG text and number formatting, used by both `clock.mjs` and `hero.mjs`. */
export const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** Round to 7 significant decimals and trim float noise from computed keyTimes. */
export const formatNumber = (n) => String(Math.round(n * 1e7) / 1e7);
