#!/usr/bin/env node
/** CLI entry point: resolve arguments, then write the build's pure output to disk. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { render, updateReadme, DEFAULT_SEED } from '../src/build.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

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
  catch (error) { console.error(/** @type {Error} */ (error).message); process.exitCode = 1; }
}
