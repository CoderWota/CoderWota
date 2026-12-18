import test from 'node:test';
import assert from 'node:assert/strict';
import { render, updateReadme, dailySeed, DEFAULT_SEED } from '../src/build.mjs';
import { parseArgs } from '../scripts/render.mjs';
import { railcar } from '../src/tv/scene.mjs';
import { LIVERIES, LIVERY_NAMES } from '../src/tv/palette.mjs';
import { TV_LABEL } from '../src/tv/casing.mjs';

const attribute = (tag, name) => tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];

test('render is deterministic, embeds no executable content, and respects budgets', () => {
  const { outputs } = render();
  assert.deepEqual(outputs, render().outputs);
  assert.notEqual(outputs['tv-light.svg'], render(41).outputs['tv-light.svg']);
  for (const [name, svg] of Object.entries(outputs)) {
    assert.doesNotMatch(svg, /<script\b|<foreignObject\b|\son\w+=|(?:href|src)="(?:https?:|data:|javascript:)/i);
    assert.doesNotMatch(svg, /\bjr\b/i);
    assert.ok(Buffer.byteLength(svg) <= (name.startsWith('hero') ? 120 : 450) * 1024);
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
    assert.equal(new Set(ids).size, ids.length, `${name}: duplicate definitions`);
    const targets = [...svg.matchAll(/(?:href="#|url\(#)([\w-]+)/g)].map(([, id]) => id);
    for (const id of targets) assert.ok(ids.includes(id), `${name}: missing ${id}`);
  }
});

test('every generated SMIL animation has independently verified seam and pixel motion', () => {
  for (const [name, svg] of Object.entries(render().outputs)) {
    if (name.startsWith('hero')) continue;
    let count = 0;
    for (const [tag] of svg.matchAll(/<(?:animate|animateTransform)\b[^>]*\/>/g)) {
      count++;
      const values = attribute(tag, 'values').split(';');
      const wrap = attribute(tag, 'data-wrap');
      if (wrap) {
        const first = values[0].split(' ').map(Number), last = values.at(-1).split(' ').map(Number);
        assert.deepEqual(last.map((v, i) => v - first[i]), wrap.split(' ').map(Number));
      } else assert.equal(values[0], values.at(-1), tag.slice(0, 150));
      if (attribute(tag, 'type') === 'translate' && attribute(tag, 'attributeName') !== 'patternTransform') {
        assert.equal(attribute(tag, 'calcMode'), 'discrete');
        values.forEach(value => assert.match(value, /^-?\d+ -?\d+$/));
      }
      const times = attribute(tag, 'keyTimes')?.split(';').map(Number);
      if (times) {
        assert.equal(times.length, values.length);
        assert.equal(times[0], 0);
        assert.equal(times.at(-1), 1);
        assert.ok(times.every((t, i) => i === 0 || t > times[i - 1]));
      }
    }
    assert.ok(count > 80);
  }
});

test('every railcar livery recolours the same silhouette and the render uses them', () => {
  const shape = car => car.body.px.map(Boolean).join();
  const reference = railcar(LIVERIES.seaside);
  const bodies = new Set();
  for (const [name, livery] of Object.entries(LIVERIES)) {
    const car = railcar(livery);
    assert.equal(shape(car), shape(reference), `${name} changes the railcar shape`);
    bodies.add(car.body.svg());
    assert.ok(car.body.px.includes(livery.upper) && car.body.px.includes(livery.lower), `${name} is not painted`);
  }
  assert.equal(bodies.size, LIVERY_NAMES.length);
  const svg = render().outputs['tv-light.svg'];
  for (const name of LIVERY_NAMES) assert.ok(svg.includes(`id="railcar-body-${name}"`), `${name} is not defined`);
});

test('README label refresh is idempotent and leaves image URLs alone', () => {
  const url = 'https://raw.githubusercontent.com/CoderWota/CoderWota/art/hero-light.svg';
  const source = `<img alt="CoderWota. Old label." src="${url}">\n`
    + '<img alt="Retro TV playing a stale, out of date label." src="https://example.test/tv-light.svg">';
  const result = updateReadme(source);
  assert.match(result, /ML Modeling/);
  assert.ok(result.includes(`src="${url}"`), 'image URL was rewritten');
  assert.ok(result.includes('src="https://example.test/tv-light.svg"'), 'image URL was rewritten');
  assert.ok(result.includes(`alt="${TV_LABEL}"`), 'TV alt text was not refreshed');
  assert.equal(updateReadme(result), result);
});

test('dailySeed is the UTC calendar date and changes at the UTC day boundary', () => {
  assert.equal(dailySeed(new Date('2026-12-18T00:00:00Z')), 20261218);
  assert.equal(dailySeed(new Date('2026-12-18T23:59:59Z')), 20261218);
  assert.equal(dailySeed(new Date('2026-12-19T00:00:00Z')), 20261219);
  assert.equal(dailySeed(new Date('2027-01-01T00:00:00Z')), 20270101);
  assert.ok(Number.isInteger(dailySeed()) && dailySeed() <= 0xffffffff);
  const [today, tomorrow] = [20261218, 20261219].map(seed => render(seed).outputs);
  for (const name of Object.keys(today)) assert.notEqual(today[name], tomorrow[name], `${name} did not change`);
});

test('render CLI arguments: defaults, --today, --out, and invalid combinations', () => {
  const now = new Date('2026-12-18T12:00:00Z');
  assert.deepEqual(parseArgs([], now), { seed: DEFAULT_SEED, check: false, out: undefined });
  assert.deepEqual(parseArgs(['--seed', '12345'], now), { seed: 12345, check: false, out: undefined });
  assert.deepEqual(parseArgs(['--today', '--out', 'art'], now), { seed: 20261218, check: false, out: 'art' });
  assert.equal(parseArgs(['--check'], now).check, true);
  for (const bad of [['--today', '--seed', '7'], ['--check', '--out', 'x'], ['--out'], ['--out', '--check'],
    ['--seed'], ['--seed', 'abc'], ['--bogus']]) {
    assert.throws(() => parseArgs(bad, now), /Usage:/, bad.join(' '));
  }
  assert.throws(() => parseArgs(['--seed', '4294967296'], now), /unsigned 32-bit/);
});

test('the dozing elder shows a complete pixel Z above the head, not just two bars', () => {
  const svg = render().outputs['tv-light.svg'];
  const [, shadow, letter] = svg.match(/data-role="elder"[^>]*><use href="#elder-sit"\/><g opacity="0">(?:(?!<\/g>).)*?<path fill="#2f3d57" transform="translate\(1 1\)" d="([^"]+)"\/><path fill="#fff" d="([^"]+)"\/>/s) ?? [];
  assert.ok(letter, 'elder has no sleep Z');
  assert.equal(shadow, letter, 'the shadow must be the same glyph');
  // Rasterise the glyph's rectangles to pixels. A path whose staircase edges
  // coincide has zero area and silently drops the diagonal, so check the pixels.
  const pixels = new Set();
  for (const [, x, y, w, h] of letter.matchAll(/M(-?\d+) (-?\d+)h(\d+)v(\d+)H-?\d+z/g)) {
    for (let dy = 0; dy < +h; dy++) for (let dx = 0; dx < +w; dx++) pixels.add(`${+x + dx},${+y + dy}`);
  }
  const rows = new Map();
  for (const key of pixels) {
    const [x, y] = key.split(',').map(Number);
    rows.set(y, [...(rows.get(y) ?? []), x].sort((a, b) => a - b));
  }
  const ys = [...rows.keys()].sort((a, b) => a - b);
  assert.equal(ys.length, 5, 'a 3×5 Z has five rows');
  const x0 = Math.min(...[...pixels].map(key => Number(key.split(',')[0])));
  const shape = ys.map(y => rows.get(y).map(x => x - x0).join(''));
  assert.deepEqual(shape, ['012', '2', '1', '0', '012']);
  // Entirely above the head (which starts at y 0), including the 1 px shadow.
  assert.ok(ys.at(-1) + 1 <= 0, 'Z (with shadow) must stay above the head');
});
