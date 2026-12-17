import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { hero, CONTENT, THEMES } from '../src/hero/hero.mjs';

const hash = (s) => createHash('sha256').update(s).digest('hex');
const cssOf = (svg) => svg.match(/<style>([\s\S]*?)<\/style>/)[1];
const ROUNDS = 5;

// Match the complete per-dot structure: one group, one animated rect, with
// all five per-round fly-in directions as named custom properties. This
// fails if the hierarchy regains nested rotation groups or loses a round.
function dotsOf(svg) {
  const varsPattern = Array.from({ length: ROUNDS }, (_, r) => `--x${r}:([-\\d.]+)px;--y${r}:([-\\d.]+)px`).join(';');
  const re = new RegExp(`<g transform="translate\\(([-\\d.]+) ([-\\d.]+)\\)"><rect class="n d" ([^>]+) style="${varsPattern};--d:([\\d.]+)s"/></g>`, 'g');
  return [...svg.matchAll(re)].map((match) => {
    const [, x, y, rect, ...rest] = match;
    const delay = Number(rest.pop());
    const dirs = [];
    for (let i = 0; i < rest.length; i += 2) dirs.push([Number(rest[i]), Number(rest[i + 1])]);
    return { x: Number(x), y: Number(y), rect, dirs, delay };
  });
}

for (const [mode, theme] of Object.entries(THEMES)) {
  test(`${mode}: accessible label, console text, and SVG budget`, () => {
    const svg = hero(theme);
    const label = 'CoderWota. AI Engineering, ML Modeling, MLOps, Full Stack. Languages: Python, SQL, TypeScript. Tools: PyTorch, LightGBM, Spark, Snowflake, Databricks, AWS, Docker. Animated: scattered data points converge into the name in a console font, then scatter again, in a loop.';
    assert.ok(svg.includes(`role="img" aria-label="${label}"`));
    assert.ok(svg.includes(`<title>${label}</title>`));
    assert.ok(svg.includes('AI Engineering · ML Modeling · MLOps · Full Stack</text>'));
    assert.equal(CONTENT.skills[0], 'AI Engineering');
    assert.match(svg, /width="880" height="260" viewBox="0 0 880 260"/);
    const texts = [...svg.matchAll(/<text\b([^>]*)>/g)];
    assert.equal(texts.length, 3);
    for (const [, attrs] of texts) assert.match(attrs, /class="m"/);
    assert.match(cssOf(svg), /\.m\{font-family:ui-monospace,[^}]*Consolas[^}]*monospace\}/);
    assert.doesNotMatch(svg, /<script\b|<animate\b|<animateTransform\b|\bon\w+=|@import|@font-face|(?:href|src)=/i);
    assert.ok(Buffer.byteLength(svg) <= 120 * 1024, `${mode} SVG exceeds 120 KiB`);
  });

  test(`${mode}: original bitmap geometry and seeded visual details remain stable`, () => {
    const svg = hero(theme);
    const dots = dotsOf(svg);
    assert.equal(dots.length, 281);
    assert.equal([...svg.matchAll(/class="n d"/g)].length, dots.length);
    // Fingerprints of the round-4 hero, normalizing rect centres to target
    // positions. These fixtures do not depend on the renderer at runtime.
    assert.equal(hash(JSON.stringify(dots.map(({ x, y }) => [x, y]))),
      '5ff0fd13c3efc6df859946abe20d8df2a372a34dcaf5df412abdb326a1d1885c');
    for (const { rect } of dots) {
      assert.match(rect, /^x="-2\.7" y="-2\.7" width="5\.4" height="5\.4" rx="1\.2"/);
    }
    const scatter = dots.map(({ dirs, delay }) => `${JSON.stringify(dirs)}|${delay}`).join('\n');
    assert.equal(hash(scatter), '2833774c2a374fd805eabc737cdc15e9f60c97cca16a6b217ec8b59ac204f598');
    const noise = [...svg.matchAll(/<circle class="nz"[^>]+\/>/g)].map(([s]) => s);
    assert.equal(noise.length, 70);
    assert.equal(hash(noise.join('\n')), mode === 'dark'
      ? '52f8d4275359f0a900790bb1cce60619d590a907bbb6986a5dc68c9320cac0ba'
      : 'd29377afc5a8bbd0033f468f90c897f80928e4374e7f452a16ee6b91812bc885');
  });
}

test('seed controls scatter without changing glyphs or fly-in round count', () => {
  const original = hero(THEMES.dark);
  assert.equal(original, hero(THEMES.dark, 20261216));
  assert.equal(original, hero(THEMES.dark));
  const different = hero(THEMES.dark, 42);
  assert.notEqual(original, different);
  assert.equal(different, hero(THEMES.dark, 42));
  const targets = (svg) => dotsOf(svg).map(({ x, y }) => [x, y]);
  assert.deepEqual(targets(original), targets(different));
  assert.notDeepEqual(dotsOf(original).map(({ dirs }) => dirs), dotsOf(different).map(({ dirs }) => dirs));
});

test('every dot flies in along a different direction each of the five rounds', () => {
  const svg = hero(THEMES.dark);
  const dots = dotsOf(svg);
  for (const { dirs } of dots) {
    assert.equal(dirs.length, ROUNDS);
    // Directions are seeded per round; duplicates across rounds would mean
    // the round loop failed to draw fresh randomness for every iteration.
    assert.equal(new Set(dirs.map((d) => d.join(','))).size, ROUNDS);
  }
  // Across the whole name, the fifth round is not merely the first shifted:
  // the full per-dot sequences must differ, confirming five independent draws.
  assert.notDeepEqual(dots.map((d) => d.dirs[0]), dots.map((d) => d.dirs[ROUNDS - 1]));
});

test('one shared animation drives every dot: no per-dot rotation or pulse', () => {
  const svg = hero(THEMES.dark);
  const css = cssOf(svg);
  assert.doesNotMatch(svg, /style="--p:/);
  assert.doesNotMatch(svg, /class="o"|class="u"/);
  assert.equal([...svg.matchAll(/class="g-name"/g)].length, 1);
  assert.match(css, /\.g-name\{animation:glow 12s ease-in-out infinite\}/);
  assert.match(css, /\.n\{fill:currentColor\}/);
  assert.match(css, /\.d\{animation:fly 60s linear var\(--d\) infinite both\}/);
});

test('the five-round fly-in envelope is seamless and each round keeps its own direction', () => {
  const css = cssOf(hero(THEMES.dark));
  const fly = css.match(/@keyframes fly\{([\s\S]*?)\}\n/)[1];
  const frames = [...fly.matchAll(/([\d.]+)%\{([^}]*)\}/g)].map(([, pct, decl]) => [Number(pct), decl]);
  assert.equal(frames.length, ROUNDS * 4);
  // First and last frames both park the dot offscreen at round 0's and round
  // 4's own direction respectively, and both are invisible, so the 60 s loop
  // closes without a visible seam.
  assert.equal(frames[0][0], 0);
  assert.match(frames[0][1], /transform:translate\(var\(--x0\),var\(--y0\)\);opacity:0/);
  assert.match(frames.at(-1)[1], /transform:translate\(var\(--x4\),var\(--y4\)\);opacity:0/);
  assert.ok(frames.at(-1)[0] > 99.9 && frames.at(-1)[0] <= 100);
  // Every round converges to the exact same point (0,0) while visible, and
  // each round's opening/closing frame reads only its own round's variables.
  for (let round = 0; round < ROUNDS; round++) {
    const [open, enter, hold, close] = frames.slice(round * 4, round * 4 + 4);
    assert.match(open[1], new RegExp(`translate\\(var\\(--x${round}\\),var\\(--y${round}\\)\\);opacity:0`));
    assert.match(enter[1], /translate\(0,0\);opacity:1/);
    assert.match(hold[1], /translate\(0,0\);opacity:1/);
    assert.match(close[1], new RegExp(`translate\\(var\\(--x${round}\\),var\\(--y${round}\\)\\);opacity:0`));
    assert.ok(open[0] < enter[0] && enter[0] < hold[0] && hold[0] < close[0]);
  }
});

test('reduced motion leaves every dot visible at its complete-name target', () => {
  const svg = hero(THEMES.dark);
  const css = cssOf(svg);
  const media = '@media (prefers-reduced-motion:no-preference){';
  const start = css.indexOf(media);
  assert.ok(start > 0);
  // All animation rules must be inside this media block. Reduced motion
  // therefore has only the static font/fill/colour rules and target translations.
  let depth = 1, end = start + media.length;
  for (; depth && end < css.length; end++) {
    if (css[end] === '{') depth++;
    if (css[end] === '}') depth--;
  }
  assert.equal(depth, 0);
  const staticCss = css.slice(0, start) + css.slice(end);
  assert.doesNotMatch(staticCss, /animation|transform|opacity|display|visibility/);
  assert.doesNotMatch(svg.replace(/<style>[\s\S]*?<\/style>/, ''),
    /opacity="0"|display="none"|visibility="hidden"/);
  assert.equal(dotsOf(svg).length, 281);
});
