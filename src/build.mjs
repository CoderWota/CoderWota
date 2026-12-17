/** Deterministic, zero-dependency SVG build. Nothing executes in the README. */
import { createHash } from 'node:crypto';
import { hero, CONTENT, THEMES } from './hero/hero.mjs';
import { station } from './tv/station.mjs';
import { tv, TV_LABEL } from './tv/casing.mjs';
import { DEFAULT_SEED, BUDGETS } from './config.mjs';

export { DEFAULT_SEED };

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

export function updateReadme(readme, outputs) {
  const hash = createHash('sha256');
  for (const svg of Object.values(outputs)) hash.update(svg);
  const stamp = hash.digest('hex').slice(0, 8);
  const heroLabel = `${CONTENT.name}. ${CONTENT.skills.join(', ')}. Languages: ${CONTENT.languages.map(([name]) => name).join(', ')}. Tools: ${CONTENT.tools.join(', ')}.`;
  return readme.replace(/\.svg\?v=[\w-]+/g, `.svg?v=${stamp}`)
    .replace(/alt="CoderWota\.[^"]*"/, `alt="${heroLabel}"`)
    .replace(/alt="Retro TV playing[^"]*"/, `alt="${TV_LABEL}"`);
}
