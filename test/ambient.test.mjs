import test from 'node:test';
import assert from 'node:assert/strict';
import { ambient } from '../scripts/lib/tv/ambient.mjs';
import { daylight, DAYLIGHT_PERIOD, nightFrames, nightOpacity } from '../scripts/lib/tv/daylight.mjs';
import { rng } from '../scripts/lib/rng.mjs';
import { foreground } from '../scripts/lib/tv/scene.mjs';
import { SW, SH } from '../scripts/lib/tv/layout.mjs';

const seeds = [0, 1, 42, 921, 0xffffffff];
const attrs = text => Object.fromEntries([...text.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]));
const animations = svg => [...svg.matchAll(/<(?:animate|animateTransform)\b([^>]+)\/>/g)].map(([, text]) => attrs(text));
const values = animation => animation.values.split(';');
function at(animation, seconds) {
  const times = animation.keyTimes.split(';').map(Number), vs = values(animation);
  let index = 0;
  while (index + 1 < times.length && times[index + 1] <= seconds / parseFloat(animation.dur) + 1e-7) index++;
  return vs[index];
}
function trackHead(svg, id) {
  const match = svg.match(new RegExp(`<g data-track="${id}"[^>]*>((?:<(?:animate|animateTransform)\\b[^>]+/>)*)(?=<g|<path)`));
  assert.ok(match, `Missing track ${id}`);
  return animations(match[1]);
}
function pixels(svg, dx = 0, dy = 0) {
  const result = new Set();
  for (const [, d] of svg.matchAll(/<path fill="[^"]+" d="([^"]+)"\/>/g)) {
    for (const [, xs, ys, ws, hs] of d.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)h-\d+z/g)) {
      const [x, y, w, h] = [xs, ys, ws, hs].map(Number);
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) result.add(`${xx + dx},${yy + dy}`);
    }
  }
  return result;
}

test('ambient and daylight expose deterministic scene-local layers within 60 KiB', () => {
  for (const seed of seeds) {
    const generate = () => {
      const random = rng(seed);
      return { ...ambient(random), ...daylight(random) };
    };
    const layers = generate();
    assert.deepEqual(layers, generate());
    assert.deepEqual(Object.keys(layers), ['sky', 'front', 'tint', 'lights']);
    assert.ok(Object.values(layers).every(s => typeof s === 'string' && s.length > 0));
    assert.ok(Buffer.byteLength(Object.values(layers).join('')) < 60 * 1024);
    assert.match(layers.sky, /width="176" height="83"/);
    assert.match(layers.front, /y="90" width="176" height="20"/);
    assert.match(layers.front, /data-track="cat"/);
    assert.doesNotMatch(layers.sky, /data-track="cat"/);
    assert.doesNotMatch(Object.values(layers).join(''), /<script|<svg|<image|<foreignObject/);
  }
});

test('every animation is discrete, spans its period, and has an equal or exact wrap seam', () => {
  for (const seed of seeds) {
    const random = rng(seed), all = { ...ambient(random), ...daylight(random) };
    for (const animation of animations(Object.values(all).join(''))) {
      const vs = values(animation), times = animation.keyTimes.split(';').map(Number);
      assert.equal(animation.calcMode, 'discrete');
      assert.equal(animation.repeatCount, 'indefinite');
      assert.equal(times.length, vs.length);
      assert.equal(times[0], 0);
      assert.equal(times.at(-1), 1);
      times.slice(1).forEach((t, i) => assert.ok(t > times[i]));
      if (animation.type === 'translate') vs.forEach(v => assert.match(v, /^-?\d+ -?\d+$/));
      if (animation['data-wrap']) {
        const first = vs[0].split(' ').map(Number), last = vs.at(-1).split(' ').map(Number);
        assert.deepEqual(last.map((v, i) => v - first[i]), animation['data-wrap'].split(' ').map(Number));
      } else assert.equal(vs[0], vs.at(-1));
    }
  }
});

test('59/67/73 second clouds move one pixel at a time and render identical clipped wrap endpoints', () => {
  for (const seed of seeds) {
    const { sky } = ambient(rng(seed));
    for (const period of [59, 67, 73]) {
      const [animation] = trackHead(sky, `cloud-${period}`);
      assert.equal(animation.dur, `${period}s`);
      assert.equal(animation['data-wrap'], `${SW} 0`);
      const positions = values(animation).map(v => v.split(' ').map(Number));
      positions.slice(1).forEach(([x, y], i) => assert.deepEqual([x - positions[i][0], y - positions[i][1]], [1, 0]));
      const start = sky.indexOf(`<g data-track="cloud-${period}"`);
      const end = sky.indexOf('<g data-track=', start + 1);
      const body = sky.slice(start, end);
      const tiles = [...body.matchAll(/<g transform="translate\((-?\d+) 0\)">((?:<path[^>]+\/>)+)<\/g>/g)];
      assert.deepEqual(tiles.map(([, x]) => Number(x)), [-SW, 0, SW]);
      assert.equal(tiles[0][2], tiles[1][2]);
      assert.equal(tiles[1][2], tiles[2][2]);
      const visible = ([x, y]) => {
        const set = new Set();
        for (const [, offset, tile] of tiles) for (const point of pixels(tile, x + Number(offset), y)) {
          const [xx, yy] = point.split(',').map(Number);
          if (xx >= 0 && xx < SW && yy >= 0 && yy < 83) set.add(point);
        }
        return set;
      };
      assert.deepEqual(visible(positions[0]), visible(positions.at(-1)));
      assert.ok(visible(positions[0]).size > 0);
    }
  }
});

test('gull, ferry and cat hide their offscreen respawns and retain independent periods', () => {
  for (const seed of seeds) {
    const { sky, front } = ambient(rng(seed));
    for (const [id, svg, period, width] of [['gull', sky, 41, 10], ['ferry', sky, 151, 32], ['cat', front, 97, 14]]) {
      const head = trackHead(svg, id), motion = head.find(a => a.type === 'translate');
      const visibility = head.find(a => a.attributeName === 'opacity');
      assert.equal(motion.dur, `${period}s`);
      assert.equal(visibility.dur, `${period}s`);
      assert.equal(at(visibility, 0), '0');
      assert.equal(at(visibility, period), '0');
      const positions = values(motion).map(v => v.split(' ').map(Number));
      const times = motion.keyTimes.split(';').map(t => Number(t) * period);
      let visibleCount = 0;
      positions.forEach(([x, y], i) => {
        if (at(visibility, times[i]) === '1' && x + width > 0 && x < SW) {
          visibleCount++;
          assert.ok(y >= 0 && y < SH);
        }
        if (i && Math.abs(x - positions[i - 1][0]) > 8) {
          const outside = xx => xx + width <= 0 || xx >= SW;
          assert.ok(outside(x) && outside(positions[i - 1][0]), `${id} teleported in view`);
        }
      });
      assert.ok(visibleCount > 40, `${id} never crosses the scene`);
      const active = positions.filter((_, i) => at(visibility, times[i]) === '1');
      assert.ok(active[0][0] + width <= 0 || active[0][0] >= SW);
      assert.ok(active.at(-1)[0] + width <= 0 || active.at(-1)[0] >= SW);
    }
  }
});

test('cat rests to sit and groom; gull alternates flapping with longer glides', () => {
  const { sky, front } = ambient(rng(42));
  const motion = trackHead(front, 'cat').find(a => a.type === 'translate');
  assert.equal(at(motion, 22), at(motion, 47));
  assert.notEqual(at(motion, 15), at(motion, 22));
  assert.notEqual(at(motion, 55), at(motion, 47));
  for (const pose of ['sit', 'groomA', 'groomB', 'walkA', 'walkB']) assert.match(front, new RegExp(`data-pose="${pose}"`));
  const poseAnimation = (svg, name) => animations(svg.match(new RegExp(`<g data-pose="${name}"[^>]*>(<animate[^>]+/>)`))[1])[0];
  assert.equal(at(poseAnimation(front, 'sit'), 25), '1');
  assert.equal(at(poseAnimation(front, 'groomA'), 32.5), '1');
  assert.equal(at(poseAnimation(front, 'groomB'), 32), '1');
  const flap = poseAnimation(sky, 'flap');
  let flapTicks = 0, glideTicks = 0;
  for (let t = 5; t < 30; t += 0.125) at(flap, t) === '1' ? flapTicks++ : glideTicks++;
  assert.ok(flapTicks > 0 && glideTicks > flapTicks * 2);
});

test('127 second daylight starts and ends in day and shares stepped night frames with train lights', () => {
  assert.equal(DAYLIGHT_PERIOD, 127);
  const frames = nightFrames();
  assert.deepEqual(frames[0], [0, 0]);
  assert.deepEqual(frames.at(-1), [127, 0]);
  for (const t of [0, 23, 24, 111, 126, 127, 254]) assert.equal(nightOpacity(t), 0);
  for (const t of [48, 60, 86, 87]) assert.equal(nightOpacity(t), 1);
  assert.equal(nightOpacity(36), 0.5);
  assert.equal(nightOpacity(99), 0.5);
  for (let t = 0; t <= 127; t += 0.25) {
    assert.ok(nightOpacity(t) >= 0 && nightOpacity(t) <= 1);
    assert.ok(Number.isInteger(nightOpacity(t) * 8));
    assert.equal(nightOpacity(t), nightOpacity(t + 127));
  }
  const { lights } = daylight(rng(1)), [animation] = animations(lights);
  assert.equal(animation.dur, '127s');
  for (const [t, opacity] of frames) assert.equal(Number(at(animation, t)), opacity);
});

test('tint uses a restrained multiply overlay and lights remain above it in their own layer', () => {
  const { tint, lights } = daylight(rng(7));
  assert.match(tint, /mix-blend-mode:multiply/);
  assert.match(tint, /width="176" height="110"/);
  const [warm, night] = animations(tint);
  assert.equal(Math.max(...values(warm).map(Number)), 0.18);
  assert.equal(Math.max(...values(night).map(Number)), 0.68);
  for (const animation of [warm, night, ...animations(lights)]) {
    assert.equal(at(animation, 0), '0');
    assert.equal(at(animation, 127), '0');
  }
  for (const name of ['stars', 'moon', 'sea-glints', 'shelter']) assert.match(lights, new RegExp(`data-light="${name}"`));
});

test('stars and moon occupy clear sky without covering roof, posts, pole or wires', () => {
  const blockers = foreground(rng(0));
  for (const seed of seeds) {
    const { lights } = daylight(rng(seed));
    const stars = lights.match(/<g data-light="stars">(.*?)<\/g>/)[1];
    const moon = lights.match(/<g data-light="moon" transform="translate\((\d+) (\d+)\)">(.*?)<\/g>/);
    const points = new Set([...pixels(stars), ...pixels(moon[3], Number(moon[1]), Number(moon[2]))]);
    assert.ok(points.size >= 25);
    for (const point of points) {
      const [x, y] = point.split(',').map(Number);
      assert.ok(x >= 0 && x < SW && y >= 0 && y < 58);
      assert.ok(y < 24 || y > 34 || x > 164 || x < 13);
      assert.equal(blockers.px[y * SW + x], null, `Occluded sky pixel ${point}`);
    }
  }
});
