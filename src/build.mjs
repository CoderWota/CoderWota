/** Deterministic, zero-dependency SVG build. Nothing executes in the README. */
import { hero, CONTENT, THEMES } from './hero/hero.mjs';
import { station } from './tv/station.mjs';
import { tv, TV_LABEL } from './tv/casing.mjs';
import { DEFAULT_SEED, BUDGETS, dailySeed } from './config.mjs';

export { DEFAULT_SEED, dailySeed };

/** Pure build; filesystem writes belong to the CLI only. */
export function render(seed = DEFAULT_SEED) {
  const { svg, story } = station(seed);
  const outputs = {};
  for (const [mode, theme] of Object.entries(THEMES)) {
    outputs[`hero-${mode}.svg`] = hero(theme, seed);
    outputs[`tv-${mode}.svg`] = tv(theme, svg);
  }
  for (const [file, content] of Object.entries(outputs)) {
    const limit = file.startsWith('hero') ? BUDGETS.hero : BUDGETS.tv;
    if (Buffer.byteLength(content) > limit) throw new Error(`${file} exceeds ${limit} byte budget`);
  }
  return { outputs, story };
}

/**
 * Refresh the README's accessible labels. The images themselves are served from
 * the daily `art` branch at fixed URLs, so no cache stamp needs updating here.
 */
export function updateReadme(readme) {
  const heroLabel = `${CONTENT.name}. ${CONTENT.skills.join(', ')}. Languages: ${CONTENT.languages.map(([name]) => name).join(', ')}. Tools: ${CONTENT.tools.join(', ')}.`;
  return readme
    .replace(/alt="CoderWota\.[^"]*"/, `alt="${heroLabel}"`)
    .replace(/alt="Retro TV playing[^"]*"/, `alt="${TV_LABEL}"`);
}
