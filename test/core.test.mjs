import test from 'node:test';
import assert from 'node:assert/strict';
import { Clock, track } from '../src/core/clock.mjs';
import { Pix } from '../src/core/pix.mjs';
import { rng } from '../src/core/rng.mjs';

test('clock rejects seam errors, fractional pixels and invalid wraps', () => {
  const clock = new Clock(7);
  assert.throws(() => clock.discrete('opacity', [[0, 0], [7, 1]]), /seam/);
  assert.throws(() => clock.discrete('transform', [[0, '0.5 0'], [7, '0.5 0']], { type: 'translate' }), /integers/);
  assert.throws(() => clock.discrete('transform', [[0, '0 0'], [7, '10 0']], { type: 'translate', wrap: [11, 0] }), /wrap/);
  assert.throws(() => clock.discrete('opacity', [[0, 0], [4, 1], [3, 0], [7, 0]]), /increase/);
  assert.throws(() => new Clock(0), /positive/);
  assert.match(clock.discrete('opacity', [[0, 0], [3, 1], [7, 0]]), /keyTimes="0;0.4285714;1"/);
});

test('track() relies on off-screen parking for binary visibility, keeping opacity animation only for real fades', () => {
  const clock = new Clock(4);
  // Binary visibility (on, off, on): no opacity animate is needed, since the
  // position track already parks the sprite outside the scene while hidden.
  const binary = track(clock, '<rect/>', (t) => (t >= 1 && t < 3 ? [5, 6] : null));
  assert.doesNotMatch(binary, /attributeName="opacity"/);
  assert.match(binary, /opacity="1"/);
  assert.match(binary, /transform="translate\(-400 -400\)"/);
  // A genuine fade (a non-0/1 alpha appears at some point) keeps its opacity animation.
  const fading = track(clock, '<rect/>', (t) => (t >= 1 && t < 3 ? [5, 6, Math.max(0, 1 - (t - 1) / 2)] : null));
  assert.match(fading, /attributeName="opacity"/);
});

test('pixel path rectangles reconstruct a clipped raster without overlap', () => {
  for (const seed of [0, 1, 921, 0xffffffff]) {
    const random = rng(seed), p = new Pix(19, 11);
    for (let i = 0; i < 80; i++) p.rect(random.int(-3, 20), random.int(-2, 12), random.int(1, 5), random.int(1, 4), random.pick(['#123456', '#abcdef']));
    p.line(0, 10, 18, 0, '#111111');
    const reconstructed = Array(p.px.length).fill(null);
    for (const [, color, d] of p.svg().matchAll(/<path fill="([^"]+)" d="([^"]+)"\/>/g)) {
      for (const [, a, b, c, e, f] of d.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z/g)) {
        const [x, y, w, h] = [a, b, c, e].map(Number);
        assert.equal(Number(f), w);
        for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
          const idx = yy * p.w + xx;
          assert.equal(reconstructed[idx], null);
          reconstructed[idx] = color;
        }
      }
    }
    assert.deepEqual(reconstructed, p.px);
  }
});

test('random source repeats exactly and shuffle retains all entries', () => {
  assert.deepEqual(Array.from({ length: 20 }, rng(92)), Array.from({ length: 20 }, rng(92)));
  assert.deepEqual(rng(3).shuffle([1, 2, 3, 4]).sort(), [1, 2, 3, 4]);
});
