import test from 'node:test';
import assert from 'node:assert/strict';
import { render, dailySeed } from '../src/build.mjs';
import { TICK_RATE, TRAIN_TICK_RATE } from '../src/tv/layout.mjs';

const attrs = text => Object.fromEntries([...text.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]));
const animations = svg => [...svg.matchAll(/<(?:animate|animateTransform)\b([^>]+)\/>/g)].map(([, text]) => attrs(text));

function trackHead(svg, id) {
  const match = svg.match(new RegExp(`<g data-track="${id}"[^>]*>((?:<(?:animate|animateTransform)\\b[^>]+/>)*)(?=<g|<use|<path)`));
  return match ? animations(match[1]) : [];
}

/**
 * Every keyTime, scaled back to seconds, must land on a multiple of 1/rate.
 * keyTimes are stored as a fraction of the period rounded to 7 decimals
 * (`formatNumber`), so the tolerance has to absorb up to period*rate times
 * that rounding step, not just float noise.
 */
function onTickGrid(animation, rate) {
  const period = parseFloat(animation.dur);
  const tolerance = (period * rate) / 2e7 + 1e-7;
  return animation.keyTimes.split(';').map(Number).every((k) => {
    const ticks = k * period * rate;
    return Math.abs(ticks - Math.round(ticks)) < tolerance;
  });
}

test('the TV card runs no continuous animation: every SMIL element is a discrete step', () => {
  for (const [name, svg] of Object.entries(render().outputs)) {
    if (!name.startsWith('tv')) continue;
    const all = animations(svg);
    assert.ok(all.length > 0);
    for (const a of all) assert.equal(a.calcMode, 'discrete', `${name}: continuous animation on ${a.attributeName}`);
    // A browser idling between discrete ticks is the point of this budget: more
    // elements means more chances for two unrelated layers to change on
    // different frames instead of sharing one, so a ceiling guards the count
    // itself, not just the "no continuous" property.
    assert.ok(all.length <= 260, `${name}: ${all.length} animation elements, budget is 260`);
  }
});

test('train motion and the independent ambient sprites change only on the shared tick grid', () => {
  const svg = render().outputs['tv-light.svg'];
  for (let id = 0; id < 8; id++) {
    for (const trackId of [`train-${id}`, `train-light-${id}`]) {
      const head = trackHead(svg, trackId);
      assert.ok(head.length > 0, `missing ${trackId} track`);
      for (const a of head) assert.ok(onTickGrid(a, TRAIN_TICK_RATE), `${trackId}: ${a.attributeName} off the tick grid`);
    }
  }
  for (const spriteId of ['gull', 'ferry', 'cat']) {
    const head = trackHead(svg, spriteId);
    assert.ok(head.length > 0, `missing ${spriteId} track`);
    for (const a of head) assert.ok(onTickGrid(a, TRAIN_TICK_RATE), `${spriteId}: ${a.attributeName} off the tick grid`);
  }
  const [roll] = animations(svg.match(/<pattern id="roll"[^>]*>([\s\S]*?)<\/pattern>/)[1]);
  assert.ok(onTickGrid(roll, TICK_RATE), 'rolling scan band off the tick grid');
  const [led] = animations(svg.match(/<circle cx="790" cy="529" r="12"[^>]*>([\s\S]*?)<\/circle>/)[1]);
  assert.ok(onTickGrid(led, TICK_RATE), 'power LED off the tick grid');
});

test('the hero card animates every dot through one shared class, not per-dot declarations', () => {
  const { outputs } = render();
  for (const name of ['hero-dark.svg', 'hero-light.svg']) {
    const svg = outputs[name];
    assert.doesNotMatch(svg, /style="[^"]*\banimation:/, `${name}: a per-dot inline animation defeats the shared keyframes`);
    assert.equal((svg.match(/@keyframes /g) ?? []).length, 3, `${name}: expected exactly the fly/glow/dr keyframes`);
    assert.equal((svg.match(/\.g-name\{animation:glow/g) ?? []).length, 1, `${name}: glow must stay a single shared animation`);
    assert.equal((svg.match(/class="n d"/g) ?? []).length, 281);
  }
});

// The daily workflow publishes a different seed every day, so the guards must
// hold for any seed, not only the default one. Measured over 1500 consecutive
// daily seeds from 2026-12-18: at most 264 TV animation elements, 351.8 KiB
// per TV card and 82.2 KiB per hero card. These ceilings add roughly 8%
// headroom and remain below the hard 450 / 120 KiB budgets enforced by render().
test('daily seeds keep every card inside the performance budget', () => {
  const seeds = [0, 0xffffffff];
  for (let day = 0; day < 30; day++) seeds.push(dailySeed(new Date(Date.UTC(2026, 11, 18 + day))));
  for (const seed of seeds) {
    for (const [name, svg] of Object.entries(render(seed).outputs)) {
      const kib = Buffer.byteLength(svg) / 1024;
      if (name.startsWith('tv')) {
        assert.ok(kib <= 380, `seed ${seed} ${name}: ${kib.toFixed(1)} KiB, guard is 380`);
        const count = animations(svg).length;
        assert.ok(count <= 285, `seed ${seed} ${name}: ${count} animation elements, guard is 285`);
      } else assert.ok(kib <= 90, `seed ${seed} ${name}: ${kib.toFixed(1)} KiB, guard is 90`);
    }
  }
});

test('generated file sizes stay well inside the performance budget, not just under the hard cap', () => {
  const { outputs } = render();
  assert.ok(Buffer.byteLength(outputs['hero-dark.svg']) <= 90 * 1024, 'hero regressed past its 90 KiB guard');
  assert.ok(Buffer.byteLength(outputs['tv-dark.svg']) <= 340 * 1024, 'TV regressed past its 340 KiB guard');
});
