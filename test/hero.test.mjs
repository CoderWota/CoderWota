import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { hero, CONTENT, THEMES } from '../scripts/lib/hero.mjs';

const hash = (s) => createHash('sha256').update(s).digest('hex');
const cssOf = (svg) => svg.match(/<style>([\s\S]*?)<\/style>/)[1];

// Match the complete transform hierarchy, so swapping the translation and
// counterrotation (which changes the trajectory) cannot silently pass.
function dotsOf(svg) {
  return [...svg.matchAll(/<g transform="translate\(([-\d.]+) ([-\d.]+)\)" style="--p:(\d+)s"><g class="o"><g class="d" style="--sx:([-\d.]+)px;--sy:([-\d.]+)px;--d:([\d.]+)s"><g class="u"><rect class="n" ([^>]+)\/><\/g><\/g><\/g><\/g>/g)]
    .map(([, x, y, period, sx, sy, delay, rect]) => ({
      x: Number(x), y: Number(y), period: Number(period),
      sx: Number(sx), sy: Number(sy), delay: Number(delay), rect,
    }));
}

for (const [mode, theme] of Object.entries(THEMES)) {
  test(`${mode}: accessible label, console text, and SVG budget`, () => {
    const svg = hero(theme);
    const label = 'CoderWota. ML Modeling, Causal Inference, MLOps, Frontend. Languages: Python, SQL, TypeScript. Tools: PyTorch, LightGBM, Spark, Snowflake, Databricks, AWS, Docker. Animated: scattered data points converge into the name in a console font, then scatter again, in a loop.';
    assert.ok(svg.includes(`role="img" aria-label="${label}"`));
    assert.ok(svg.includes(`<title>${label}</title>`));
    assert.ok(svg.includes('ML Modeling · Causal Inference · MLOps · Frontend</text>'));
    assert.equal(CONTENT.skills[0], 'ML Modeling');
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
    assert.equal([...svg.matchAll(/class="n"/g)].length, dots.length);
    // Fingerprints of the committed round2 hero, normalizing rect centres to
    // target positions. These fixtures do not depend on the renderer at runtime.
    assert.equal(hash(JSON.stringify(dots.map(({ x, y }) => [x, y]))),
      '5ff0fd13c3efc6df859946abe20d8df2a372a34dcaf5df412abdb326a1d1885c');
    for (const { rect } of dots) {
      assert.match(rect, /^x="-2\.7" y="-2\.7" width="5\.4" height="5\.4" rx="1\.2"/);
    }
    const scatter = [...svg.matchAll(/<g class="d" style="([^"]+)"/g)].map(([, s]) => s).join('\n');
    assert.equal(hash(scatter), '954be6657c7b70f28fb6134289051eb248d8e150566afa087f5b52698d2c8770');
    const noise = [...svg.matchAll(/<circle class="nz"[^>]+\/>/g)].map(([s]) => s);
    assert.equal(noise.length, 70);
    assert.equal(hash(noise.join('\n')), mode === 'dark'
      ? 'f0341c72722a36630f455ebfdc10eee6b1cf8e164b0b95f6ff7afd6cf1ad9b4a'
      : '437cb1dc1f244cf849b710e2ee4edabbf008263a47d454672623e7fd13ebf627');
  });
}

test('seed controls scatter without changing glyphs or rotation periods', () => {
  const original = hero(THEMES.dark);
  assert.equal(original, hero(THEMES.dark, 20261216));
  assert.equal(original, hero(THEMES.dark));
  const different = hero(THEMES.dark, 42);
  assert.notEqual(original, different);
  assert.equal(different, hero(THEMES.dark, 42));
  const targets = (svg) => dotsOf(svg).map(({ x, y, period }) => [x, y, period]);
  assert.deepEqual(targets(original), targets(different));
  assert.notDeepEqual(dotsOf(original).map(({ sx, sy }) => [sx, sy]),
    dotsOf(different).map(({ sx, sy }) => [sx, sy]));
});

test('prime rotations and inverse rotations stay upright and close exactly', () => {
  const svg = hero(THEMES.dark);
  const css = cssOf(svg);
  const dots = dotsOf(svg);
  assert.deepEqual([...new Set(dots.map(({ period }) => period))].sort((a, b) => a - b),
    [13, 17, 19, 23, 29, 31]);
  // The pair shares one inherited period, linear timing, and start time. Only
  // direction differs: there is no delay or convergence-triggered reset.
  assert.match(css, /\.o,\.u\{transform-box:view-box;transform-origin:0 0;animation:rot var\(--p\) linear infinite\}/);
  assert.match(css, /\.u\{animation-direction:reverse\}/);
  assert.match(css, /@keyframes rot\{from\{transform:rotate\(0deg\)\}to\{transform:rotate\(360deg\)\}\}/);
  const rotate = ([x, y], angle) => [
    x * Math.cos(angle) - y * Math.sin(angle),
    x * Math.sin(angle) + y * Math.cos(angle),
  ];
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  for (const { period, sx, sy } of dots) {
    assert.notEqual(12 % period, 0);
    for (const time of [0, 0.7, 6, 12, 33.25, 100]) {
      const angle = time / period * 2 * Math.PI;
      const centre = rotate([sx, sy], angle);
      const next = rotate([sx, sy], angle + 2 * Math.PI);
      near(centre[0], next[0]);
      near(centre[1], next[1]);
      // Apply R · T · R⁻¹ to an off-centre corner of the square. Its
      // displacement from the centre must keep the same orientation.
      const corner = rotate([2.7, -2.7], -angle);
      const actual = rotate([sx + corner[0], sy + corner[1]], angle);
      near(actual[0] - centre[0], 2.7);
      near(actual[1] - centre[1], -2.7);
    }
  }
  // The same convergence phase in consecutive 12 s cycles now follows a
  // different direction, since rotation continues independently.
  const dot = dots.find(({ sx, sy }) => Math.hypot(sx, sy) > 10);
  assert.ok(Math.hypot(...rotate([dot.sx, dot.sy], 12 / dot.period * 2 * Math.PI)
    .map((value, i) => value - [dot.sx, dot.sy][i])) > 1);
});

test('convergence keeps its seamless 12-second envelope', () => {
  const css = cssOf(hero(THEMES.dark));
  assert.match(css, /\.d\{animation:cv 12s linear var\(--d\) infinite both\}/);
  const cv = css.match(/@keyframes cv\{([\s\S]*?)\}\n/)[1];
  const start = cv.match(/^0%\{([^}]*)\}/)[1].split(';animation-timing-function:')[0];
  const end = cv.match(/100%\{([^}]*)\}$/)[1];
  assert.equal(start, end);
  assert.equal(start, 'transform:translate(var(--sx),var(--sy));opacity:0');
  assert.match(cv, /16%\{transform:translate\(0,0\);opacity:1\}/);
  assert.match(cv, /84%\{transform:translate\(0,0\);opacity:1;/);
  assert.match(css, /\.n\{[^}]*animation:rp 12s ease-in-out var\(--w\) infinite both\}/);
});

test('reduced motion leaves every dot visible at its complete-name target', () => {
  const svg = hero(THEMES.dark);
  const css = cssOf(svg);
  const media = '@media (prefers-reduced-motion:no-preference){';
  const start = css.indexOf(media);
  assert.ok(start > 0);
  // All animation rules must be inside this media block. Reduced motion
  // therefore has only the static font/fill rules and target translations.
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
