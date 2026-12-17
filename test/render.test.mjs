import test from 'node:test';
import assert from 'node:assert/strict';
import { render, updateReadme } from '../src/build.mjs';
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

test('README metadata refresh is idempotent and changes with art', () => {
  const source = '<img alt="CoderWota. Old label." src="./assets/hero-light.svg?v=old">\n'
    + '<img alt="Retro TV playing a stale, out of date label." src="./assets/tv-light.svg?v=old">';
  const { outputs } = render();
  const result = updateReadme(source, outputs);
  assert.match(result, /ML Modeling/);
  assert.match(result, /\.svg\?v=[a-f0-9]{8}/);
  assert.ok(result.includes(`alt="${TV_LABEL}"`), 'TV alt text was not refreshed');
  assert.equal(updateReadme(result, outputs), result);
  assert.notEqual(updateReadme(source, { ...outputs, extra: 'changed' }), result);
});
