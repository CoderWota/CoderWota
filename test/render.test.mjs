import test from 'node:test';
import assert from 'node:assert/strict';
import { render, updateReadme } from '../scripts/render.mjs';
import { railcar } from '../scripts/lib/tv/scene.mjs';
import { C } from '../scripts/lib/tv/palette.mjs';
import { TRAIN_L, TRAIN_H } from '../scripts/lib/tv/layout.mjs';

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

test('railcar matches cream-and-cyan coastal livery with AC, twin-pane doors, and no logo', () => {
  const car = railcar();
  const at = (layer, x, y) => layer.px[y * TRAIN_L + x];
  assert.equal(car.body.w, TRAIN_L);
  assert.equal(car.body.h, TRAIN_H);
  // Central rooftop AC housing.
  assert.equal(at(car.body, 80, 0), C.roofT);
  assert.equal(at(car.body, 70, 1), C.acDark);
  // Top thin cyan stripe, cream upper body, thin cyan waist stripe, cream gap, broad cyan skirt.
  assert.equal(at(car.body, 40, 7), C.stripe);
  assert.equal(at(car.body, 40, 14), C.ivory);
  assert.equal(at(car.body, 40, 23), C.stripe);
  assert.equal(at(car.body, 40, 24), C.ivory);
  assert.equal(at(car.body, 40, 27), C.blue);
  // Blank cream panel between window 1 and main bank stays completely free of marks or text.
  for (let y = 9; y <= 22; y++) {
    for (let x = 35; x <= 44; x++) assert.equal(at(car.body, x, y), C.ivory, `mark at (${x},${y})`);
  }
  // Two-stage passenger window has gathered curtains, sash bar, and sky/sea glass.
  assert.equal(at(car.body, 46, 10), C.curtain);
  assert.equal(at(car.body, 50, 11), C.glassSky1);
  assert.equal(at(car.body, 50, 14), C.sash);
  assert.equal(at(car.body, 50, 16), C.glassSea0);
  // Twin-pane doors center on x = 15 and x = 132 to match story boarding alignment.
  for (const center of [15, 132]) {
    assert.equal(at(car.body, center, 15), C.dark);
    assert.equal(at(car.body, center - 1, 12), C.glassSky1);
    assert.equal(at(car.body, center + 1, 12), C.glassSky1);
    assert.equal(at(car.full, center, 15), C.dark);
  }
  // Night interior glow covers passenger windows and marker lamps.
  assert.ok(at(car.lights, 50, 11));
  assert.ok(at(car.lights, 0, 10));
});

test('README metadata refresh is idempotent and changes with art', () => {
  const source = '<img alt="CoderWota. Old label." src="./assets/hero-light.svg?v=old">';
  const { outputs } = render();
  const result = updateReadme(source, outputs);
  assert.match(result, /ML Modeling/);
  assert.match(result, /\.svg\?v=[a-f0-9]{8}/);
  assert.equal(updateReadme(result, outputs), result);
  assert.notEqual(updateReadme(source, { ...outputs, extra: 'changed' }), result);
});
