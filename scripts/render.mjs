#!/usr/bin/env node
/** Deterministic, zero-dependency SVG build. Nothing executes in the README. */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hero, CONTENT, THEMES } from './lib/hero.mjs';
import { station } from './lib/tv/station.mjs';
import { tv } from './lib/tv/tv.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_SEED = 40;

/** Pure build; filesystem writes belong to the CLI only. */
export function render(seed = DEFAULT_SEED) {
  const { svg, story } = station(seed);
  const outputs = {};
  for (const [mode, theme] of Object.entries(THEMES)) {
    outputs[`hero-${mode}.svg`] = hero(theme, seed);
    outputs[`tv-${mode}.svg`] = tv(theme, svg);
  }
  for (const [file, content] of Object.entries(outputs)) {
    const limit = (file.startsWith('hero') ? 120 : 450) * 1024;
    if (Buffer.byteLength(content) > limit) throw new Error(`${file} exceeds ${limit} byte budget`);
  }
  return { outputs, story };
}

export function updateReadme(readme, outputs) {
  const hash = createHash('sha256');
  for (const svg of Object.values(outputs)) hash.update(svg);
  const stamp = hash.digest('hex').slice(0, 8);
  const label = `${CONTENT.name}. ${CONTENT.skills.join(', ')}. Languages: ${CONTENT.languages.map(([name]) => name).join(', ')}. Tools: ${CONTENT.tools.join(', ')}.`;
  return readme.replace(/\.svg\?v=[\w-]+/g, `.svg?v=${stamp}`)
    .replace(/alt="CoderWota\.[^"]*"/, `alt="${label}"`);
}

function main(args) {
  let seed = DEFAULT_SEED, check = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--check') check = true;
    else if (args[i] === '--seed' && /^\d+$/.test(args[i + 1] ?? '')) seed = Number(args[++i]);
    else throw new Error('Usage: node scripts/render.mjs [--seed N] [--check]');
  }
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('Seed must be an unsigned 32-bit integer');
  const { outputs } = render(seed);
  const readmePath = join(ROOT, 'README.md');
  const files = Object.entries(outputs).map(([name, svg]) => [join(ROOT, 'assets', name), svg]);
  files.push([readmePath, updateReadme(readFileSync(readmePath, 'utf8'), outputs)]);
  if (!check) mkdirSync(join(ROOT, 'assets'), { recursive: true });
  for (const [file, content] of files) {
    if (check) {
      let actual;
      try { actual = readFileSync(file, 'utf8'); } catch { actual = ''; }
      if (actual !== content) throw new Error(`${file} is stale; run npm run render`);
    } else writeFileSync(file, content);
    console.log(`${file.slice(ROOT.length + 1)}: ${(Buffer.byteLength(content) / 1024).toFixed(1)} KiB${check ? ' (current)' : ''}`);
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
