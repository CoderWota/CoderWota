#!/usr/bin/env node
/** CLI entry point: resolve arguments, then write the build's pure output to disk. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { render, updateReadme, DEFAULT_SEED, dailySeed } from '../src/build.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = 'Usage: node scripts/render.mjs [--seed N | --today] [--out DIR | --check]';

/**
 * Parse CLI arguments. `--today` seeds from the current UTC date (see
 * `dailySeed`) and `--out DIR` writes only the four SVGs into DIR, leaving
 * `assets/` and the README alone. Both are used by the daily-art workflow.
 * @param {string[]} args
 * @param {Date} [now]
 * @returns {{ seed: number, check: boolean, out: string | undefined }}
 */
export function parseArgs(args, now = new Date()) {
  let seed = DEFAULT_SEED, check = false, today = false, explicitSeed = false, out;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--check') check = true;
    else if (args[i] === '--today') today = true;
    else if (args[i] === '--seed' && /^\d+$/.test(args[i + 1] ?? '')) { seed = Number(args[++i]); explicitSeed = true; }
    else if (args[i] === '--out' && args[i + 1] && !args[i + 1].startsWith('--')) out = args[++i];
    else throw new Error(USAGE);
  }
  if ((today && explicitSeed) || (check && out !== undefined)) throw new Error(USAGE);
  if (today) seed = dailySeed(now);
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('Seed must be an unsigned 32-bit integer');
  return { seed, check, out };
}

function main(args) {
  const { seed, check, out } = parseArgs(args);
  const { outputs } = render(seed);
  const outDir = out === undefined ? join(ROOT, 'assets') : resolve(out);
  const files = Object.entries(outputs).map(([name, svg]) => [join(outDir, name), svg]);
  if (out === undefined) {
    const readmePath = join(ROOT, 'README.md');
    files.push([readmePath, updateReadme(readFileSync(readmePath, 'utf8'))]);
  }
  if (!check) mkdirSync(outDir, { recursive: true });
  for (const [file, content] of files) {
    if (check) {
      let actual;
      try { actual = readFileSync(file, 'utf8'); } catch { actual = ''; }
      if (actual !== content) throw new Error(`${file} is stale; run npm run render`);
    } else writeFileSync(file, content);
    const shown = file.startsWith(ROOT) ? file.slice(ROOT.length + 1) : file;
    console.log(`${shown}: ${(Buffer.byteLength(content) / 1024).toFixed(1)} KiB${check ? ' (current)' : ''}`);
  }
  if (out !== undefined) console.log(`seed ${seed}`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(/** @type {Error} */ (error).message); process.exitCode = 1; }
}
