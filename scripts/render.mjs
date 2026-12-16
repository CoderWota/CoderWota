#!/usr/bin/env node
/**
 * Renders the animated SVG cards for the CoderWota profile README.
 *
 *   node scripts/render.mjs
 *
 * Zero dependencies (Node 22+). Every random choice comes from a seeded PRNG,
 * so the output only changes when this file changes. GitHub shows README
 * images through <img>, so no JavaScript runs: all motion is SMIL or CSS
 * inside the SVG. The script also refreshes the ?v= cache stamps in README.md.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'assets');

// ------------------------------------------------------------------ content

const CONTENT = {
  name: 'CoderWota',
  role: 'Data Scientist',
  // [name, GitHub linguist colour]
  languages: [
    ['Python', '#3572A5'],
    ['SQL', '#e38c00'],
    ['TypeScript', '#3178c6'],
  ],
  tools: ['PyTorch', 'LightGBM', 'Spark', 'Snowflake', 'Databricks', 'AWS', 'Docker'],
};

const THEMES = {
  dark: { bg: '#0d1117', border: '#30363d', text: '#e6edf3', muted: '#8b949e', faint: '#1c2129', a: '#2dd4bf', b: '#fbbf24' },
  light: { bg: '#ffffff', border: '#d0d7de', text: '#1f2328', muted: '#656d76', faint: '#eef1f4', a: '#0f766e', b: '#b45309' },
};

const SANS = `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif`;
const MONO = `ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace`;

// ------------------------------------------------------------------ helpers

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const r4 = (n) => Math.round(n * 10000) / 10000;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function card(W, H, t, label, css, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<style>.s{font-family:${SANS}}.m{font-family:${MONO}}${css}</style>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="${t.bg}" stroke="${t.border}"/>
${body}
</svg>
`;
}

// --------------------------------------------------------------------- hero
// Scattered data points fly in and settle into a dot-matrix name, then a
// highlight ripple sweeps across them every few seconds.

const GLYPHS = {
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
  r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  t: ['.#...', '.#...', '####.', '.#...', '.#...', '.#..#', '..##.'],
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
};

function hero(t) {
  const W = 880, H = 260;
  const rnd = mulberry32(20261216);
  const P = 11, R = 3.5, ADV = 6 * P;
  const chars = [...CONTENT.name];
  const span = (chars.length - 1) * ADV + 4 * P;
  const X0 = (W - span) / 2, Y0 = 46;

  const targets = [];
  chars.forEach((ch, i) => {
    const glyph = GLYPHS[ch];
    if (!glyph) throw new Error(`No glyph for "${ch}"`);
    glyph.forEach((row, ry) => [...row].forEach((c, cx) => {
      if (c === '#') targets.push({ x: X0 + i * ADV + cx * P, y: Y0 + ry * P });
    }));
  });

  const name = targets.map(({ x, y }) => {
    const u = (x - X0) / span;
    const sx = rnd() * W - x, sy = rnd() * H - y;
    const delay = 0.15 + 0.6 * u + rnd() * 0.35;
    const wave = 3.6 + 1.3 * u;
    return `<g class="d" style="--sx:${r1(sx)}px;--sy:${r1(sy)}px;--d:${r2(delay)}s"><circle class="n" cx="${r1(x)}" cy="${r1(y)}" r="${R}" style="--w:${r2(wave)}s"/></g>`;
  }).join('\n');

  const noise = Array.from({ length: 70 }, () => {
    const x = 36 + rnd() * (W - 60), y = 18 + rnd() * (H - 50);
    const r = 0.8 + rnd() * 1.3, o = 0.18 + rnd() * 0.3;
    const dx = (rnd() - 0.5) * 18, dy = (rnd() - 0.5) * 18;
    const dur = 5 + rnd() * 6, delay = -rnd() * dur;
    const fill = rnd() < 0.18 ? t.a : t.muted;
    return `<circle class="z" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}" opacity="${r2(o)}" style="--dx:${r1(dx)}px;--dy:${r1(dy)}px;--t:${r1(dur)}s;--d:${r1(delay)}s"/>`;
  }).join('\n');

  // Faint scatter-plot axes so the dots read as data.
  const AX = 26, AY = H - 24;
  let ticks = '';
  for (let x = AX + 44; x < W - 20; x += 44) ticks += `M${x},${AY}v4`;
  for (let y = AY - 44; y > 20; y -= 44) ticks += `M${AX},${y}h-4`;
  const axes = `<path d="M${AX},18V${AY}H${W - 18}${ticks}" fill="none" stroke="${t.border}" stroke-opacity=".8"/>`;

  const langs = CONTENT.languages
    .map(([n, c]) => `<tspan fill="${c}">●</tspan> ${esc(n)}`)
    .join('    ');

  const css = `.n{fill:${t.a}}
@media (prefers-reduced-motion:no-preference){
.d{animation:cv 2s cubic-bezier(.16,.84,.24,1) var(--d) both}
.n{transform-box:fill-box;transform-origin:center;animation:rp 8s ease-in-out var(--w) infinite}
.z{animation:dr var(--t) ease-in-out var(--d) infinite alternate}
.f{animation:up .8s ease-out var(--d) both}
.l1{animation:l1 3.2s linear both}
.l2{animation:up .5s ease-out 3.2s both}
@keyframes cv{0%{transform:translate(var(--sx),var(--sy));opacity:0}25%{opacity:.9}100%{transform:none;opacity:1}}
@keyframes rp{0%,14%,100%{fill:${t.a};transform:none}6%{fill:${t.b};transform:scale(1.6)}}
@keyframes dr{to{transform:translate(var(--dx),var(--dy))}}
@keyframes up{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes l1{0%,88%{opacity:1}100%{opacity:0}}
}`;

  const body = `${axes}
<text class="m l1" x="${AX + 14}" y="32" font-size="11" fill="${t.muted}" opacity="0">fitting ${targets.length} points…</text>
<text class="m l2" x="${AX + 14}" y="32" font-size="11" fill="${t.muted}">converged <tspan fill="${t.a}">✓</tspan></text>
${noise}
${name}
<text class="s f" x="${W / 2}" y="164" text-anchor="middle" font-size="22" font-weight="600" letter-spacing=".3" fill="${t.text}" style="--d:2.3s">${esc(CONTENT.role)}</text>
<text class="m f" x="${W / 2}" y="194" text-anchor="middle" font-size="13" fill="${t.text}" xml:space="preserve" style="--d:2.55s">${langs}</text>
<text class="m f" x="${W / 2}" y="218" text-anchor="middle" font-size="12.5" fill="${t.muted}" style="--d:2.8s">${esc(CONTENT.tools.join(' · '))}</text>`;

  const label = `${CONTENT.name}, ${CONTENT.role}. Languages: ${CONTENT.languages.map(([n]) => n).join(', ')}. Tools: ${CONTENT.tools.join(', ')}. Animated: scattered data points converge into the name.`;
  return card(W, H, t, label, css, body);
}

// ------------------------------------------------------------- A/B testing
// A simulated Bayesian A/B test. Traffic splits into two lanes, the Beta
// posteriors of both conversion rates narrow as users arrive, and P(B > A)
// climbs until B is declared the winner.

const PA = 0.10, PB = 0.13;
const NS = [20, 40, 80, 150, 250, 400, 600, 900, 1300, 1900, 2600, 3200];
const WIN = 0.95;

function lgamma(z) {
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
  z -= 1;
  let x = c[0];
  for (let i = 1; i < 9; i++) x += c[i] / (z + i);
  const tt = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(tt) - tt + Math.log(x);
}

// Beta(1 + c, 1 + n - c) posterior density under a uniform prior.
function posterior(c, n) {
  const a = 1 + c, b = 1 + n - c;
  const lb = lgamma(a) + lgamma(b) - lgamma(a + b);
  return (x) => (x <= 0 || x >= 1 ? 0 : Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log1p(-x) - lb));
}

function analyse({ n, ca, cb }) {
  const fa = posterior(ca, n), fb = posterior(cb, n);
  const G = 20000, dx = 0.5 / G;
  let cdfA = 0, cdfB = 0, p = 0;
  const qa = [], qb = [];
  for (let i = 0; i < G; i++) {
    const x = (i + 0.5) * dx;
    const da = fa(x) * dx, db = fb(x) * dx;
    p += db * (cdfA + da / 2); // P(B > A) = ∫ f_B(x) F_A(x) dx
    cdfA += da;
    cdfB += db;
    if (qa.length === 0 && cdfA >= 0.025) qa.push(x);
    if (qa.length === 1 && cdfA >= 0.975) qa.push(x);
    if (qb.length === 0 && cdfB >= 0.025) qb.push(x);
    if (qb.length === 1 && cdfB >= 0.975) qb.push(x);
  }
  return { n, ca, cb, fa, fb, p, qa, qb };
}

function simulate(seed) {
  const rnd = mulberry32(seed);
  let ca = 0, cb = 0, i = 0;
  return NS.map((n) => {
    for (; i < n; i++) {
      if (rnd() < PA) ca++;
      if (rnd() < PB) cb++;
    }
    return { n, ca, cb };
  });
}

// First seed that tells a good story: A looks better early on, B crosses
// the 95% line in the second half and never drops back.
function story() {
  for (let seed = 1; seed < 10000; seed++) {
    const raw = simulate(seed);
    const early = analyse(raw[1]);
    if (early.p > 0.35) continue;
    const frames = raw.map(analyse);
    const win = frames.findIndex((f) => f.p >= WIN);
    if (win < 6 || win > 9) continue;
    if (frames.slice(win).some((f) => f.p < WIN)) continue;
    if (frames.at(-1).p < 0.995) continue;
    return { seed, frames, win };
  }
  throw new Error('No seed found');
}

const STORY = story();

function abtest(t) {
  const W = 880, H = 384, DUR = 14;
  const { frames, win } = STORY;
  const F = frames.length;
  const T = frames.map((_, i) => 0.6 + i * (9.4 / (F - 1)));
  const KT = [0, ...T, DUR].map((s) => r4(s / DUR)).join(';');
  const SPL = Array(F + 1).fill('.45 0 .25 1').join(';');
  const anim = (attr, vals) => {
    const v = [vals[0], ...vals, vals.at(-1)].join(';');
    return `<animate attributeName="${attr}" dur="${DUR}s" repeatCount="indefinite" calcMode="spline" keyTimes="${KT}" keySplines="${SPL}" values="${v}"/>`;
  };
  const step = (start, end, last) => {
    // Discrete visibility window [start, end) in seconds.
    const vals = start === 0 ? '1;0' : '0;1;0';
    const kt = start === 0 ? `0;${r4(end / DUR)}` : `0;${r4(start / DUR)};${r4(end / DUR)}`;
    return { base: last ? 1 : 0, anim: `<animate attributeName="opacity" dur="${DUR}s" repeatCount="indefinite" calcMode="discrete" keyTimes="${kt}" values="${vals}"/>` };
  };

  // ---- plot geometry
  const XMAX = 0.25, K = 180;
  const PX0 = 70, PX1 = 830, TOP = 162, BASE = 288;
  const sx = (x) => PX0 + (x / XMAX) * (PX1 - PX0);

  const shapes = frames.map((f) => {
    const ya = [], yb = [];
    for (let i = 0; i <= K; i++) {
      const x = (i / K) * XMAX;
      ya.push(f.fa(x));
      yb.push(f.fb(x));
    }
    const peakA = Math.max(...ya), peakB = Math.max(...yb);
    const scale = (BASE - TOP) / Math.max(peakA, peakB);
    const path = (ys) => `M${PX0},${BASE}L${ys.map((y, i) => `${r1(PX0 + (i / K) * (PX1 - PX0))},${r1(BASE - y * scale)}`).join(' ')}L${PX1},${BASE}`;
    // Peak labels, pushed apart when the two peaks overlap.
    let xa = sx(f.ca / f.n), xb = sx(f.cb / f.n);
    const gap = 26;
    if (Math.abs(xb - xa) < gap) {
      const mid = (xa + xb) / 2, dir = xb >= xa ? 1 : -1;
      xa = mid - (dir * gap) / 2;
      xb = mid + (dir * gap) / 2;
    }
    return {
      a: path(ya), b: path(yb),
      la: [r1(xa), r1(BASE - peakA * scale - 9)],
      lb: [r1(xb), r1(BASE - peakB * scale - 9)],
    };
  });

  const arm = (key, color, q, lbl) => {
    const ds = shapes.map((s) => s[key]);
    const lo = frames.map((f) => r1(sx(Math.min(f[q][0], XMAX))));
    const wd = frames.map((f) => r1(sx(Math.min(f[q][1], XMAX)) - sx(Math.min(f[q][0], XMAX))));
    const lx = shapes.map((s) => s[lbl][0]), ly = shapes.map((s) => s[lbl][1]);
    const id = `ci${key}`;
    return `<clipPath id="${id}"><rect x="${lo.at(-1)}" y="${TOP - 10}" width="${wd.at(-1)}" height="${BASE - TOP + 10}">${anim('x', lo)}${anim('width', wd)}</rect></clipPath>
<path d="${ds.at(-1)}" fill="${color}" fill-opacity=".09" stroke="${color}" stroke-width="2" stroke-linejoin="round">${anim('d', ds)}</path>
<path d="${ds.at(-1)}" fill="${color}" fill-opacity=".26" clip-path="url(#${id})">${anim('d', ds)}</path>
<text class="m" x="${lx.at(-1)}" y="${ly.at(-1)}" text-anchor="middle" font-size="13" font-weight="700" fill="${color}">${key.toUpperCase()}${anim('x', lx)}${anim('y', ly)}</text>`;
  };

  // ---- axes
  let grid = '', tickLabels = '';
  for (let v = 0; v <= 25; v += 5) {
    const x = r1(sx(v / 100));
    grid += `M${x},${TOP - 8}V${BASE}`;
    tickLabels += `<text x="${x}" y="${BASE + 17}" text-anchor="middle">${v}%</text>`;
  }

  // ---- traffic lanes
  const LANES = {
    a: 'M110,84 C170,84 180,62 240,62 L800,62',
    b: 'M110,84 C170,84 180,106 240,106 L800,106',
  };
  const particles = (lane, color, every, offset) => {
    const N = 14, D = 3.6;
    let s = '';
    for (let k = 0; k < N; k++) {
      const begin = -r2((k / N) * D + offset);
      const converted = k % every === 1;
      const dot = converted
        ? `<circle r="7.5" fill="${color}" opacity=".22"/><circle r="3.4" fill="${color}"/>`
        : `<circle r="2.2" fill="${color}" opacity=".55"/>`;
      s += `<g opacity="0">${dot}<animateMotion dur="${D}s" begin="${begin}s" repeatCount="indefinite" path="${lane}"/><animate attributeName="opacity" dur="${D}s" begin="${begin}s" repeatCount="indefinite" values="0;1;1;0" keyTimes="0;.06;.92;1"/></g>\n`;
    }
    return s;
  };

  // ---- readouts, one group per frame
  const pct = (x) => `${(x * 100).toFixed(1)}%`;
  const pFmt = (p) => (p > 0.999 ? '>99.9%' : p < 0.001 ? '<0.1%' : pct(p));
  const status = (p) => {
    if (p >= WIN) return ['B wins · ship it ✓', t.b, 700];
    if (p <= 1 - WIN) return ['A wins', t.a, 700];
    if (p >= 0.7) return ['B ahead · keep testing', t.text, 400];
    if (p <= 0.3) return ['A ahead · keep testing', t.text, 400];
    return ['too early to call', t.muted, 400];
  };
  const readouts = frames.map((f, i) => {
    const vis = step(i === 0 ? 0 : T[i], i === F - 1 ? 13.7 : T[i + 1], i === F - 1);
    const n = f.n.toLocaleString('en-US');
    const row = (y, key, color, c) => `<text class="m" x="70" y="${y}" font-size="13" fill="${t.text}" xml:space="preserve"><tspan fill="${color}" font-weight="700">${key}</tspan><tspan x="96" fill="${t.muted}">users</tspan> ${n}<tspan x="232" fill="${t.muted}">rate</tspan> ${pct(c / f.n)}</text>`;
    const [msg, color, weight] = status(f.p);
    return `<g opacity="${vis.base}">${vis.anim}
${row(336, 'A', t.a, f.ca)}
${row(360, 'B', t.b, f.cb)}
<text class="m" x="830" y="337" text-anchor="end" font-size="13" font-weight="700" fill="${t.text}">${esc(pFmt(f.p))}</text>
<text class="m" x="470" y="360" font-size="13" font-weight="${weight}" fill="${color}">${esc(msg)}</text>
</g>`;
  }).join('\n');

  const BAR_X = 560, BAR_W = 200;
  const barW = frames.map((f) => r1(f.p * BAR_W));
  const fade = `<animate attributeName="opacity" dur="${DUR}s" repeatCount="indefinite" values="0;1;1;0;0" keyTimes="0;${r4(0.5 / DUR)};${r4(13 / DUR)};${r4(13.7 / DUR)};1"/>`;

  const body = `<defs><linearGradient id="edge"><stop offset="0" stop-color="${t.bg}" stop-opacity="0"/><stop offset="1" stop-color="${t.bg}"/></linearGradient></defs>
<circle cx="34" cy="28" r="4" fill="${t.b}"><animate attributeName="opacity" values="1;.2;1" dur="1.6s" repeatCount="indefinite"/></circle>
<text class="m" x="46" y="32" font-size="13" font-weight="600" fill="${t.text}">bayesian a/b test</text>
<rect x="744.5" y="17.5" width="108" height="20" rx="10" fill="none" stroke="${t.border}"/>
<text class="m" x="798.5" y="31.5" text-anchor="middle" font-size="11" fill="${t.muted}">simulated data</text>

<text class="m" x="100" y="88" text-anchor="end" font-size="11" fill="${t.muted}">traffic</text>
<text class="m" x="262" y="88" font-size="11" fill="${t.muted}">50 / 50 split</text>
<path d="${LANES.a}" fill="none" stroke="${t.a}" stroke-opacity=".25" stroke-dasharray="2 5"/>
<path d="${LANES.b}" fill="none" stroke="${t.b}" stroke-opacity=".25" stroke-dasharray="2 5"/>
<circle cx="110" cy="84" r="3" fill="${t.text}"/>
<text class="m" x="814" y="67" font-size="14" font-weight="700" fill="${t.a}">A</text>
<text class="m" x="814" y="111" font-size="14" font-weight="700" fill="${t.b}">B</text>
${particles(LANES.a, t.a, 7, 0)}${particles(LANES.b, t.b, 5, 0.13)}
<text class="m" x="70" y="146" font-size="11" fill="${t.muted}">posterior of the conversion rate</text>
<text class="m" x="830" y="146" text-anchor="end" font-size="11" fill="${t.muted}">shaded: 95% credible interval</text>
<path d="${grid}" stroke="${t.faint}"/>
<path d="M${PX0},${BASE}H${PX1}" stroke="${t.border}"/>
<g class="m" font-size="11" fill="${t.muted}">${tickLabels}</g>
<g>${fade}
${arm('a', t.a, 'qa', 'la')}
${arm('b', t.b, 'qb', 'lb')}
<rect x="${PX1 - 28}" y="${TOP - 10}" width="29" height="${BASE - TOP + 9}" fill="url(#edge)"/>
${readouts}
<rect x="${BAR_X}" y="327" width="${barW.at(-1)}" height="10" rx="5" fill="${t.b}">${anim('width', barW)}<animate attributeName="fill" dur="${DUR}s" repeatCount="indefinite" calcMode="discrete" keyTimes="0;${r4(T[win] / DUR)}" values="${t.a};${t.b}"/></rect>
</g>
<text class="m" x="470" y="337" font-size="13" fill="${t.muted}">P(B &gt; A)</text>
<rect x="${BAR_X}" y="327" width="${BAR_W}" height="10" rx="5" fill="none" stroke="${t.border}"/>
<path d="M${BAR_X + BAR_W * WIN},322v20" stroke="${t.muted}" stroke-dasharray="2 2"/>`;

  const label = 'Animated simulation of a Bayesian A/B test: traffic splits into variants A and B, the posterior distributions of both conversion rates narrow as users arrive, and the probability that B beats A rises past 95%, so B is shipped.';
  return card(W, H, t, label, '', body);
}

// --------------------------------------------------------------------- main

mkdirSync(ASSETS, { recursive: true });
const outputs = {};
for (const [mode, theme] of Object.entries(THEMES)) {
  outputs[`hero-${mode}.svg`] = hero(theme);
  outputs[`abtest-${mode}.svg`] = abtest(theme);
}
const hash = createHash('sha1');
for (const [file, svg] of Object.entries(outputs)) {
  writeFileSync(join(ASSETS, file), svg);
  hash.update(svg);
  console.log(`${file.padEnd(18)} ${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB`);
}

const readme = join(ROOT, 'README.md');
if (existsSync(readme)) {
  const stamp = hash.digest('hex').slice(0, 8);
  writeFileSync(readme, readFileSync(readme, 'utf8').replace(/\.svg\?v=[\w-]+/g, `.svg?v=${stamp}`));
  console.log(`README.md cache stamp -> ${stamp}`);
}

const { seed, frames, win } = STORY;
console.log(`A/B story: seed ${seed}, B wins at n=${frames[win].n}`);
for (const f of frames) console.log(`  n=${String(f.n).padStart(4)}  A ${f.ca}  B ${f.cb}  P(B>A)=${f.p.toFixed(4)}`);
