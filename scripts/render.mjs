#!/usr/bin/env node
/**
 * Renders the animated SVG cards for the CoderWota profile README.
 *
 *   node scripts/render.mjs
 *
 * Zero dependencies (Node 22+). Every random choice comes from a seeded PRNG,
 * so the output only changes when this file changes. GitHub shows README
 * images through <img>, so no JavaScript runs: all motion is SMIL or CSS
 * inside the SVG.
 *
 * Every animation loops seamlessly: it ends on the frame it started from, and
 * its period divides its card's cycle, so the parts never drift apart. The
 * SMIL helpers check both and fail the build otherwise.
 *
 * The script also refreshes the ?v= cache stamps in README.md.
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
  skills: ['Modeling', 'Causal Inference', 'MLOps', 'Frontend'],
  // [name, GitHub linguist colour]
  languages: [
    ['Python', '#3572A5'],
    ['SQL', '#e38c00'],
    ['TypeScript', '#3178c6'],
  ],
  tools: ['PyTorch', 'LightGBM', 'Spark', 'Snowflake', 'Databricks', 'AWS', 'Docker'],
};

const THEMES = {
  dark: { bg: '#0d1117', border: '#30363d', text: '#e6edf3', muted: '#8b949e', a: '#2dd4bf', b: '#fbbf24', tvEdge: '#58616c', tvShadow: 0.6 },
  light: { bg: '#ffffff', border: '#d0d7de', text: '#1f2328', muted: '#656d76', a: '#0f766e', b: '#b45309', tvEdge: '#1f2328', tvShadow: 0.3 },
};

const MONO = `ui-monospace, SFMono-Regular, 'SF Mono', Menlo, 'Cascadia Mono', Consolas, 'Liberation Mono', monospace`;

// ------------------------------------------------------------------ helpers

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const num = (n) => String(Math.round(n * 1e5) / 1e5);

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

// ------------------------------------------------------- seamless-loop guard

function assertPeriod(what, period, cycle) {
  const k = cycle / period;
  if (Math.abs(k - Math.round(k)) > 1e-9) throw new Error(`${what}: period ${period}s does not divide the ${cycle}s cycle`);
}

// `tile` allows a pattern to end exactly one tile away from where it started.
function assertSeam(what, first, last, tile) {
  if (first === last) return;
  if (tile) {
    const a = first.split(/[\s,]+/).map(Number), b = last.split(/[\s,]+/).map(Number);
    if (a.every((v, i) => b[i] - v === 0 || b[i] - v === tile[i])) return;
  }
  throw new Error(`${what}: ends on "${last}" but starts on "${first}", so the loop would jump`);
}

const animOpen = (tag, attr, type, period) =>
  `<${tag} attributeName="${attr}"${type ? ` type="${type}"` : ''} dur="${period}s" repeatCount="indefinite"`;

/**
 * Discrete animation from frames [[seconds, value], ...] running from 0 to the
 * period inclusive. The frame at the period belongs to the next loop, so it
 * must equal the first frame.
 */
function steps(attr, frames, { period, cycle, tag = 'animate', type }) {
  assertPeriod(attr, period, cycle);
  const out = [];
  for (const [t, v] of frames.slice(0, -1)) {
    const s = String(v);
    if (!out.length || out.at(-1)[1] !== s) out.push([t, s]);
  }
  assertSeam(attr, out[0][1], String(frames.at(-1)[1]));
  if (out.length === 1) return '';
  return `${animOpen(tag, attr, type, period)} calcMode="discrete" keyTimes="${out.map(([t]) => num(t / period)).join(';')}" values="${out.map(([, v]) => v).join(';')}"/>`;
}

/** Interpolated animation over the whole period; the first and last values must match. */
function tween(attr, values, { period, cycle, tag = 'animate', type, keyTimes, tile }) {
  assertPeriod(attr, period, cycle);
  assertSeam(attr, String(values[0]), String(values.at(-1)), tile);
  return `${animOpen(tag, attr, type, period)}${keyTimes ? ` keyTimes="${keyTimes.map((k) => num(k)).join(';')}"` : ''} values="${values.join(';')}"/>`;
}

function card(W, H, t, label, css, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<style>.m{font-family:${MONO}}${css}</style>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="${t.bg}" stroke="${t.border}"/>
${body}
</svg>
`;
}

// --------------------------------------------------------------------- hero
// Scattered data points fly in and settle into the name, drawn in the IBM VGA
// 8×16 console font. A highlight ripple sweeps across it twice, then the
// points fly back out to where they started, and the 12 s loop repeats.

// VGA 8×16 glyph rows 2–11, one byte per row, most significant bit on the left.
const VGA = {
  C: [0x3c, 0x66, 0xc2, 0xc0, 0xc0, 0xc0, 0xc0, 0xc2, 0x66, 0x3c],
  o: [0x00, 0x00, 0x00, 0x7c, 0xc6, 0xc6, 0xc6, 0xc6, 0xc6, 0x7c],
  d: [0x1c, 0x0c, 0x0c, 0x3c, 0x6c, 0xcc, 0xcc, 0xcc, 0xcc, 0x76],
  e: [0x00, 0x00, 0x00, 0x7c, 0xc6, 0xfe, 0xc0, 0xc0, 0xc6, 0x7c],
  r: [0x00, 0x00, 0x00, 0xdc, 0x76, 0x66, 0x60, 0x60, 0x60, 0xf0],
  W: [0xc6, 0xc6, 0xc6, 0xc6, 0xd6, 0xd6, 0xd6, 0xfe, 0xee, 0x6c],
  t: [0x10, 0x30, 0x30, 0xfc, 0x30, 0x30, 0x30, 0x30, 0x36, 0x1c],
  a: [0x00, 0x00, 0x00, 0x78, 0x0c, 0x7c, 0xcc, 0xcc, 0xcc, 0x76],
};

function hero(t) {
  const W = 880, H = 260, CYCLE = 12;
  const rnd = mulberry32(20261216);
  const P = 7, D = 5.4;
  const chars = [...CONTENT.name];
  const span = ((chars.length - 1) * 8 + 6) * P;
  const X0 = (W - span) / 2, Y0 = 40;

  const targets = [];
  chars.forEach((ch, i) => {
    const glyph = VGA[ch];
    if (!glyph) throw new Error(`No glyph for "${ch}"`);
    glyph.forEach((bits, row) => {
      for (let col = 0; col < 8; col++) {
        if ((bits >> (7 - col)) & 1) targets.push({ x: X0 + (i * 8 + col) * P, y: Y0 + row * P });
      }
    });
  });

  const name = targets.map(({ x, y }) => {
    const u = (x - X0) / span;
    const sx = rnd() * W - x, sy = rnd() * H - y;
    const delay = 0.1 + 0.9 * u + rnd() * 0.3;
    return `<g class="d" style="--sx:${r1(sx)}px;--sy:${r1(sy)}px;--d:${r2(delay)}s"><rect class="n" x="${r1(x - D / 2)}" y="${r1(y - D / 2)}" width="${D}" height="${D}" rx="1.2" style="--w:${r2(0.9 * u)}s"/></g>`;
  }).join('\n');

  // Background points drift back and forth; 3 s or 6 s each way, so every
  // full swing divides the 12 s cycle.
  const noise = Array.from({ length: 70 }, () => {
    const x = 36 + rnd() * (W - 60), y = 18 + rnd() * (H - 50);
    const r = 0.8 + rnd() * 1.3, o = 0.18 + rnd() * 0.3;
    const dx = (rnd() - 0.5) * 18, dy = (rnd() - 0.5) * 18;
    const dur = rnd() < 0.5 ? 3 : 6, delay = -rnd() * dur;
    const fill = rnd() < 0.18 ? t.a : t.muted;
    return `<circle class="nz" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}" opacity="${r2(o)}" style="--dx:${r1(dx)}px;--dy:${r1(dy)}px;--t:${dur}s;--o:${r1(delay)}s"/>`;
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

  // cv: converge 0–16%, hold, disperse 84–100% back to the 0% frame.
  // rp: the ripple, twice per cycle, ending on its starting frame.
  const css = `.n{fill:${t.a}}
@media (prefers-reduced-motion:no-preference){
.d{animation:cv ${CYCLE}s linear var(--d) infinite both}
.n{transform-box:fill-box;transform-origin:center;animation:rp ${CYCLE}s ease-in-out var(--w) infinite both}
.nz{animation:dr var(--t) ease-in-out var(--o) infinite alternate}
@keyframes cv{0%{transform:translate(var(--sx),var(--sy));opacity:0;animation-timing-function:cubic-bezier(.16,.84,.24,1)}16%{transform:translate(0,0);opacity:1}84%{transform:translate(0,0);opacity:1;animation-timing-function:cubic-bezier(.6,0,.8,.4)}100%{transform:translate(var(--sx),var(--sy));opacity:0}}
@keyframes rp{0%,35%,45%,60%,70%,100%{fill:${t.a};transform:scale(1)}40%,65%{fill:${t.b};transform:scale(1.5)}}
@keyframes dr{to{transform:translate(var(--dx),var(--dy))}}
}`;

  const body = `${axes}
${noise}
${name}
<text class="m" x="${W / 2}" y="150" text-anchor="middle" font-size="19" font-weight="700" fill="${t.text}">${esc(CONTENT.skills.join(' · '))}</text>
<text class="m" x="${W / 2}" y="182" text-anchor="middle" font-size="13" fill="${t.text}" xml:space="preserve">${langs}</text>
<text class="m" x="${W / 2}" y="207" text-anchor="middle" font-size="12.5" fill="${t.muted}">${esc(CONTENT.tools.join(' · '))}</text>`;

  const label = `${CONTENT.name}. ${CONTENT.skills.join(', ')}. Languages: ${CONTENT.languages.map(([n]) => n).join(', ')}. Tools: ${CONTENT.tools.join(', ')}. Animated: scattered data points converge into the name in a console font, then scatter again, in a loop.`;
  return card(W, H, t, label, css, body);
}

// -------------------------------------------------------------- pixel grid
// A tiny raster. svg() merges runs of one colour into rectangles, stacks
// identical runs on consecutive rows, and emits one <path> per colour.

class Pix {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(null);
  }

  set(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
    return this;
  }

  rect(x, y, w, h, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
    return this;
  }

  line(x0, y0, x1, y1, c) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) return this;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  // ASCII art: each character is a palette key, '.' is transparent.
  sprite(x, y, rows, pal = PAL) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      if (!pal[ch]) throw new Error(`No palette colour for "${ch}"`);
      this.set(x + i, y + j, pal[ch]);
    }));
    return this;
  }

  svg() {
    const byColour = new Map();
    let open = new Map();
    for (let y = 0; y < this.h; y++) {
      const next = new Map();
      for (let x = 0; x < this.w;) {
        const c = this.px[y * this.w + x];
        if (!c) { x++; continue; }
        let e = x + 1;
        while (e < this.w && this.px[y * this.w + e] === c) e++;
        const key = `${x},${e},${c}`;
        let r = open.get(key);
        if (r) r[3]++;
        else {
          r = [x, y, e - x, 1];
          if (!byColour.has(c)) byColour.set(c, []);
          byColour.get(c).push(r);
        }
        next.set(key, r);
        x = e;
      }
      open = next;
    }
    return [...byColour].map(([c, rs]) => `<path fill="${c}" d="${rs.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join('')}"/>`).join('');
  }
}

const spr = (rows) => new Pix(Math.max(...rows.map((r) => r.length)), rows.length).sprite(0, 0, rows);

// ------------------------------------------------------------ station scene
// The pixel art for the TV: a small station on a sea wall, after a photo of
// one on the Seto Inland Sea. Deliberately unbranded: no lettering, logos,
// operator marks, car numbers or station names anywhere.

const C = {
  sky0: '#1f6dd0', sky1: '#3586de', sky2: '#56a0e8', sky3: '#82bdf0', haze: '#b4d9f6',
  cloud: '#f7fbff', cloudS: '#d2e4f4', island: '#7c9cc0', islandD: '#6888ae',
  sea0: '#1a4f96', sea1: '#2262b2', sea2: '#2b74c6', sea3: '#3684d2', seaL: '#5aa0e0', foam: '#a8d4f6', glint: '#ffffff',
  wall: '#c2bcae', ballast: '#5d5850', ballastL: '#7a746a', rail: '#a5abb2', ballastD: '#3f3c37',
  platL: '#e7e2d6', platS: '#9e978a', plat: '#cbc4b4', platD: '#bab3a3', gravel: '#a49e93', gravelD: '#8a847a', gravelL: '#c3bdb2',
  roofL: '#a08d78', roof: '#6e5d4c', roofD: '#5a4b3d', eave: '#3a3129', under: '#4b4138', rafter: '#2f2924', beam: '#dcd1b5',
  post: '#eee5cb', postS: '#cabe9f', base: '#dbd6cc', baseS: '#b0aa9d',
  benchL: '#66aef0', bench: '#2b83d8', benchD: '#1d64aa', leg: '#80868d',
  pole: '#6d685f', poleS: '#4f4b45', wire: '#2b3646', insul: '#ece8de',
  roofT: '#a7acb2', roofTS: '#7f858c', ivory: '#f2ebd9', ivoryS: '#d6cdb6', stripe: '#176da8', blue: '#3ab4e6', blueS: '#2592c6',
  glass: '#355f88', glassL: '#86bbe2', frost: '#cdd8df', under2: '#3a3d42', underL: '#50555b', dark: '#1b1e22', lit: '#454b52', step: '#5c6168',
  head: '#fff3b8', tail: '#e5483d', tailOff: '#7a2f2a', stack: '#2c2e33',
};

// Sprite palette (one character per colour).
const PAL = {
  h: '#2a221e', H: '#5a3a26', y: '#cfcfca', s: '#f2c9a2', S: '#d6a37c', e: '#2a221e',
  j: '#d4493a', J: '#a3342a', b: '#eb9a33', B: '#b96d1d', p: '#34495f', k: '#1c1c1f',
  t: '#dcc48e', T: '#b39a63', g: '#808c97', G: '#626d77', q: '#4b4b4f',
  v: '#4f8b5b', w: '#f5f2e9', W: '#cfcabd', c: '#bf3a2d',
  z: '#ffffff', Z: '#2f3d57', m: '#62656b', M: '#8f9297', u: '#fafaf5', U: '#6b7078',
  o: C.cloud, O: C.cloudS,
};

const SPRITES = {
  // The backpacker, seated, facing us.
  sit: [
    '..hhh..', '.hhhhh.', '.hsssh.', '.seses.', '..sSs..',
    'bjJjJjb', 'bjJjJjb', 'bjjjjjb', '.jjjjj.', '.sjjjs.',
    '.ppppp.', '.ppppp.', '.pp.pp.', '.pp.pp.', '.pp.pp.', '.kk.kk.',
  ],
  // Standing and walking, facing left, backpack on.
  stand: [
    '..hhhh..', '.hhhhhh.', '.ssshhh.', 'sseshhh.', '.sssshh.', '..ss....',
    '..jjjbb.', '.jjjjbbB', '.jjjjbbB', '.jJjjbbB', '.sjjjbbB', '..jjjbb.',
    '..ppp...', '..ppp...', '..ppp...', '..pp....', '..pp....', '..pp....', '..pp....', '.kkk....',
  ],
  walkA: [
    '..hhhh..', '.hhhhhh.', '.ssshhh.', 'sseshhh.', '.sssshh.', '..ss....',
    '..jjjbb.', '.jjjjbbB', '.jjjjbbB', '.jJjjbbB', '.sjjjbbB', '..jjjbb.',
    '..ppp...', '..ppp...', '..ppp...', '..p.p...', '.p...p..', '.p...p..', '.p...p..', 'kk...kk.',
  ],
  // An older man in a hat who keeps nodding off.
  elder: [
    '..ttt..', '.tTTTt.', 'TTTTTTT', '.yesey.', '..sSs..',
    '.ggGgg.', 'gggGggg', 'gggGggg', '.ggGgg.', '.sgggs.',
    '.qqqqq.', '.qqqqq.', '.qq.qq.', '.qq.qq.', '.qq.qq.', '.kk.kk.',
  ],
  // Someone reading.
  reader: [
    '..HHH..', '.HHHHH.', '.HHHHH.', '.HsssH.', '..sSs..',
    '.vvvvv.', 'vvvvvvv', 'swwWwws', 'swwWwws', '.ccccc.',
    '.ppppp.', '.ppppp.', '.pp.pp.', '.pp.pp.', '.pp.pp.', '.kk.kk.',
  ],
  // A 4×4 "z" with a one-pixel drop shadow, readable on sea and on the railcar.
  zz: ['zzzz.', '.ZzZZ', '.z.Z.', 'zzzz.', '.ZZZZ'],
  puffS: ['mm', 'mm'],
  puffM: ['.M.', 'mMm', '.m.'],
  puffL: ['.mMm.', 'mmMmm', 'mmmmm', '.mmm.'],
  gullA: ['u...u', '.uUu.'],
  gullB: ['.....', 'uuUuu'],
  cloud1: ['.....oooo.......', '..oooooooooo....', '.oooooooooooooo.', 'oooooooooooooooo', '.OOOOOOOOOOOOOO.'],
  cloud2: ['...ooo....', '.oooooooo.', 'oooooooooo', '.OOOOOOOO.'],
  cloud3: ['....oooooooo........', '.ooooooooooooooooo..', '..OOOOOOOOOOOOOOOOOO'],
};
SPRITES.walkB = SPRITES.stand;
// Dozing: the head drops a pixel and the eyes close.
SPRITES.doze = ['.......', ...SPRITES.elder.slice(0, 5).map((r) => r.replace(/e/g, 'S')), ...SPRITES.elder.slice(6)];
// Turning a page.
SPRITES.readerTurn = SPRITES.reader.map((r, i) => (i === 6 ? 'vvvwwvv' : i === 7 ? 'swwWwWs' : r));

const TV = { W: 880, H: 586, SX: 88, SY: 40, S: 4, CYCLE: 28, RATE: 60 };
const SW = 176, SH = 110, HORIZON = 58;
const POSTS = [24, 86, 148];
const BENCHES = [[45, 80], [94, 140]];
const TRAIN_L = 148, TRAIN_Y = 57, DOOR_X = 12, TRAIN_FPS = 15;
const X_IN = 180, X_STOP = 24, X_OUT = -152;

function background(rnd) {
  const p = new Pix(SW, SH);
  // Colour bands with a 2×2 Bayer dither ramp (25%, 50%, 75%) across each seam.
  const BAYER = [[0, 2], [3, 1]];
  const bands = (y0, y1, list) => {
    for (let y = y0; y < y1; y++) {
      let k = 0;
      while (k + 1 < list.length && y >= list[k + 1][0]) k++;
      p.rect(0, y, SW, 1, list[k][1]);
    }
    for (let k = 1; k < list.length; k++) {
      const [b, next] = list[k], prev = list[k - 1][1];
      for (const [dy, level] of [[-2, 1], [-1, 2], [0, 3]]) {
        const y = b + dy;
        for (let x = 0; x < SW; x++) p.set(x, y, BAYER[y & 1][x & 1] < level ? next : prev);
      }
    }
  };
  bands(0, HORIZON, [[0, C.sky0], [14, C.sky1], [28, C.sky2], [42, C.sky3], [52, C.haze]]);
  bands(HORIZON, 83, [[HORIZON, C.sea0], [61, C.sea1], [68, C.sea2], [76, C.sea3]]);

  // Islands on the horizon.
  for (let x = 0; x <= 40; x++) {
    const h = Math.round(5.5 * Math.sin((Math.PI * x) / 40) ** 0.7);
    for (let j = 1; j <= h; j++) p.set(x, HORIZON - j, j === h ? C.island : C.islandD);
  }
  for (let x = 128; x <= 146; x++) {
    const h = Math.round(2.4 * Math.sin((Math.PI * (x - 128)) / 18));
    for (let j = 1; j <= h; j++) p.set(x, HORIZON - j, C.island);
  }

  // Ripples, longer and denser towards the shore.
  for (let i = 0; i < 70; i++) {
    const y = 61 + Math.floor(rnd() ** 0.8 * 22);
    const len = 1 + Math.floor(rnd() * (1 + (y - 60) / 6));
    p.rect(Math.floor(rnd() * SW), y, len, 1, rnd() < 0.35 ? C.foam : C.seaL);
  }

  // Sea wall, ballast and the near rail, visible when the track is empty.
  p.rect(0, 83, SW, 1, C.wall);
  for (let y = 84; y <= 85; y++) for (let x = 0; x < SW; x++) p.set(x, y, rnd() < 0.25 ? C.ballastL : C.ballast);
  p.rect(0, 86, SW, 1, C.rail);
  p.rect(0, 87, SW, 1, C.ballastD);
  return p;
}

function foreground(rnd) {
  const p = new Pix(SW, SH);

  // Platform: far edge, concrete, then gravel nearest to us.
  p.rect(0, 88, SW, 1, C.platL);
  p.rect(0, 89, SW, 1, C.platS);
  for (let y = 90; y <= 101; y++) for (let x = 0; x < SW; x++) p.set(x, y, rnd() < 0.06 ? C.platD : C.plat);
  p.rect(0, 102, SW, 1, C.gravelD);
  for (let y = 103; y < SH; y++) {
    for (let x = 0; x < SW; x++) {
      const r = rnd();
      p.set(x, y, r < 0.18 ? C.gravelD : r < 0.3 ? C.gravelL : C.gravel);
    }
  }

  // Shelter: corrugated roof on cream posts with Y braces and concrete bases.
  const RL = 14, RR = 163;
  p.rect(RL + 2, 24, RR - RL - 3, 1, C.roofL);
  for (let y = 25; y <= 29; y++) for (let x = RL; x <= RR; x++) p.set(x, y, (x >> 1) % 2 ? C.roof : C.roofD);
  p.rect(RL - 1, 30, RR - RL + 3, 1, C.eave);
  p.rect(RL, 31, RR - RL + 1, 2, C.under);
  for (let x = RL + 4; x < RR; x += 9) p.rect(x, 31, 1, 2, C.rafter);
  p.rect(RL + 1, 33, RR - RL - 1, 1, C.beam);
  for (const x of POSTS) {
    p.line(x - 1, 40, x - 6, 35, C.postS).line(x + 3, 40, x + 8, 35, C.postS);
    p.line(x - 1, 39, x - 6, 34, C.post).line(x + 3, 39, x + 8, 34, C.post);
    p.rect(x, 34, 2, 55, C.post).rect(x + 2, 34, 1, 55, C.postS);
    p.rect(x - 2, 89, 7, 10, C.base).rect(x + 3, 89, 2, 10, C.baseS).rect(x - 2, 89, 7, 1, C.platL);
    p.rect(x - 2, 99, 8, 1, C.platS);
  }

  // Benches.
  for (const [a, b] of BENCHES) {
    const w = b - a + 1;
    p.rect(a, 92, w, 1, C.benchL).rect(a, 93, w, 1, C.bench).rect(a, 94, w, 1, C.benchD);
    for (const lx of [a + 1, Math.round((a + b) / 2), b - 2]) p.rect(lx, 95, 2, 4, C.leg);
    p.rect(a, 99, w, 1, C.platS);
  }

  // Overhead wires and the utility pole at the left.
  const wire = (x0, y0, sag) => {
    for (let x = x0; x < SW; x++) {
      const u = (x - x0) / (SW + 40 - x0);
      p.set(x, y0 + Math.round(sag * 4 * u * (1 - u)), C.wire);
    }
  };
  wire(13, 5, 10);
  wire(1, 5, 13);
  wire(11, 11, 8);
  p.rect(0, 5, 1, 1, C.wire);
  p.rect(6, 1, 2, 101, C.pole).rect(7, 1, 1, 101, C.poleS);
  p.rect(0, 6, 15, 1, C.poleS).rect(2, 12, 11, 1, C.poleS);
  for (const [x, y] of [[1, 5], [13, 5], [3, 11], [11, 11]]) p.set(x, y, C.insul);
  return p;
}

// A KiHa 40-style diesel railcar seen from the side, front (cab) on the left.
function railcar() {
  const L = TRAIN_L, p = new Pix(L, 31);
  // Roof: exhaust stack and a row of ventilators.
  p.rect(44, 0, 2, 3, C.stack).rect(44, 0, 2, 1, C.dark);
  for (const x of [16, 30, 58, 72, 86, 100, 114, 128]) p.rect(x, 2, 3, 1, C.roofTS).set(x + 1, 1, C.roofTS);
  p.rect(3, 3, L - 6, 1, C.roofT).rect(1, 4, L - 2, 1, C.roofT).rect(0, 5, L, 1, C.roofTS);
  // Body: ivory over light blue with a thin darker stripe.
  p.rect(0, 6, L, 14, C.ivory).rect(0, 20, L, 1, C.stripe).rect(0, 21, L, 5, C.blue).rect(0, 26, L, 1, C.blueS);
  for (const x of [0, L - 1]) p.rect(x, 6, 1, 14, C.ivoryS).rect(x, 21, 1, 6, C.blueS);
  // Underframe and bogies, mostly behind the platform edge.
  p.rect(2, 27, L - 4, 1, C.under2);
  for (const [x, w] of [[36, 34], [76, 22], [102, 10]]) p.rect(x, 28, w, 2, C.underL);
  for (const x of [12, 118]) p.rect(x, 28, 18, 3, C.dark).rect(x + 2, 29, 4, 1, C.underL).rect(x + 12, 29, 4, 1, C.underL);
  // Windows: two-stage passenger windows, small cab windows, a frosted toilet window.
  const win = (x, w, h, frosted = false) => {
    p.rect(x - 1, 8, w + 2, h + 2, C.ivoryS).rect(x, 9, w, h, frosted ? C.frost : C.glass);
    if (!frosted) p.rect(x, 9, w, 1, C.glassL).set(x, 10, C.glassL).rect(x, 12, w, 1, C.ivoryS);
  };
  win(4, 5, 6);
  win(L - 9, 5, 6);
  for (let i = 0; i < 10; i++) win(22 + 10 * i, 7, 8);
  win(122, 4, 4, true);
  // Doors near each end.
  const door = (x) => {
    for (let y = 7; y <= 26; y++) {
      const s = y >= 20 ? C.blueS : C.ivoryS;
      p.set(x, y, s).set(x + 6, y, s);
    }
    p.rect(x, 7, 7, 1, C.ivoryS).rect(x + 2, 9, 3, 8, C.glass).rect(x + 2, 9, 3, 1, C.glassL);
  };
  door(DOOR_X);
  door(L - 19);
  // Headlight at the front, tail light at the rear.
  p.rect(0, 8, 2, 1, C.head).set(0, 23, C.tailOff);
  p.set(L - 1, 8, C.ivoryS).rect(L - 2, 23, 2, 1, C.tail);

  const opening = (w) => new Pix(L, 31).rect(DOOR_X + 1, 8, w, 18, C.dark).rect(DOOR_X + 1, 8, w, 1, C.lit).rect(DOOR_X + 1, 25, w, 1, C.step);
  return { body: p, half: opening(2), full: opening(5) };
}

// ---------------------------------------------------------------- timeline

function trainX(t) {
  if (t < 3) return X_IN;
  if (t < 10) return X_STOP + (X_IN - X_STOP) * (1 - (t - 3) / 7) ** 2; // brakes to a stop
  if (t < 16) return X_STOP;
  if (t < 23) return X_STOP + (X_OUT - X_STOP) * ((t - 16) / 7) ** 2; // pulls away
  return X_IN; // off screen on both sides of the jump
}

function doorState(t) {
  if (t >= 10.6 && t < 14.5) return 'full';
  if ((t >= 10.5 && t < 10.6) || (t >= 14.5 && t < 14.6)) return 'half';
  return 'shut';
}

const SEAT = [46, 82];
const upright = (x, feet) => [x, feet - 19];
const stride = (k) => (k % 2 ? 'walkB' : 'walkA');
const ARRIVE = 21 + 68 / 12;

// The backpacker boards; later a new traveler walks in and takes the seat.
function traveler(t) {
  if (t < 11) return ['sit', SEAT];
  if (t < 11.4) return ['stand', upright(45, 99)];
  if (t < 12.2) { const k = Math.floor((t - 11.4) / 0.2); return [stride(k), upright(43 - 2 * k, 99)]; }
  if (t < 13) { const k = Math.floor((t - 12.2) / 0.2); return [stride(k), upright(37, 97 - 2 * k)]; }
  if (t < 13.25) return ['stand', upright(37, 90)];
  if (t < 21) return null; // on the train
  if (t < ARRIVE) { const k = Math.floor((t - 21) * 12); return [stride(k >> 1), upright(179 - 2 * k, 103)]; }
  if (t < ARRIVE + 0.4) { const k = Math.floor((t - ARRIVE) / 0.2); return [stride(k), upright(45, 101 - 2 * k)]; }
  if (t < 27.4) return ['stand', upright(45, 99)];
  return ['sit', SEAT];
}

// Frames from 0 to the period inclusive (the last one is the next loop's first).
function sample(fn, period = TV.CYCLE) {
  const n = Math.round(period * TV.RATE);
  return Array.from({ length: n + 1 }, (_, i) => [i / TV.RATE, fn(i === n ? period : i / TV.RATE + 1e-6)]);
}

// A sprite that shows while state(t) returns [x, y] or [x, y, opacity] and
// hides on null. While hidden it waits where it next appears.
function track(pix, state, period = TV.CYCLE) {
  const frames = sample(state, period);
  const n = frames.length - 1;
  const key = (s) => (s ? s.join(' ') : 'hidden');
  assertSeam('sprite', key(frames[0][1]), key(frames[n][1]));
  const pos = new Array(n + 1);
  let next = null;
  for (let k = 2 * n - 1; k >= 0; k--) {
    const s = frames[k % n][1];
    if (s) next = `${s[0]} ${s[1]}`;
    if (k < n) pos[k] = next;
  }
  if (!next) return '';
  pos[n] = pos[0];
  const o = { period, cycle: TV.CYCLE };
  const vis = frames.map(([t, s]) => [t, s ? (s[2] ?? 1) : 0]);
  const at = frames.map(([t], k) => [t, pos[k]]);
  return `<g transform="translate(${pos[0]})"${vis[0][1] === 1 ? '' : ` opacity="${vis[0][1]}"`}>${steps('opacity', vis, o)}${steps('transform', at, { ...o, tag: 'animateTransform', type: 'translate' })}${pix.svg()}</g>`;
}

function station() {
  const rnd = mulberry32(40);
  const o = { cycle: TV.CYCLE };
  const parts = [background(rnd).svg()];

  // Clouds sway a few pixels and back.
  for (const [name, bx, by, amp, phase] of [['cloud1', 98, 7, 3, 0], ['cloud2', 26, 15, 2, 2], ['cloud3', 104, 43, 3, 4]]) {
    parts.push(track(spr(SPRITES[name]), (t) => [bx + Math.round(amp * Math.sin((2 * Math.PI * t) / TV.CYCLE + phase)), by]));
  }

  // A gull circles over the sea, flapping and gliding.
  const gullAt = (t) => [Math.round(120 + 22 * Math.cos((2 * Math.PI * t) / 14)), Math.round(15 + 4 * Math.sin((2 * Math.PI * t) / 14))];
  const flap = (t) => (t % 7 >= 3.5 && t % 7 < 6 ? 'gullB' : Math.floor(t / 0.25) % 2 ? 'gullB' : 'gullA');
  for (const f of ['gullA', 'gullB']) parts.push(track(spr(SPRITES[f]), (t) => (flap(t) === f ? gullAt(t) : null), 14));

  // Glints on the water.
  for (let i = 0; i < 28; i++) {
    const x = 2 + Math.floor(rnd() * (SW - 4)), y = 60 + Math.floor(rnd() * 22);
    const period = [2, 4, 7][Math.floor(rnd() * 3)];
    const on = Math.round((0.1 + rnd() * (period - 0.5)) * 60) / 60;
    const d = rnd() < 0.3 ? `M${x} ${y - 1}h1v3h-1zM${x - 1} ${y}h3v1h-3z` : `M${x} ${y}h1v1h-1z`;
    parts.push(`<path fill="${C.glint}" d="${d}" opacity="0">${steps('opacity', [[0, 0], [on, 1], [on + 0.25, 0], [period, 0]], { ...o, period })}</path>`);
  }
  // Foam that shifts a pixel and back.
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(rnd() * (SW - 4)), y = 64 + Math.floor(rnd() * 18);
    const ph = Math.round((0.2 + rnd() * 1.6) * 60) / 60;
    parts.push(`<rect x="${x}" y="${y}" width="${2 + Math.floor(rnd() * 3)}" height="1" fill="${C.foam}">${steps('transform', [[0, '0 0'], [ph, '1 0'], [ph + 2, '0 0'], [4, '0 0']], { ...o, period: 4, tag: 'animateTransform', type: 'translate' })}</rect>`);
  }

  // The railcar: whole-pixel steps at TRAIN_FPS for a retro feel.
  const car = railcar();
  const moves = sample((t) => `${Math.round(trainX(Math.floor(t * TRAIN_FPS + 1e-9) / TRAIN_FPS))} ${TRAIN_Y}`);
  const doorLayer = (pix, s) => `<g opacity="0">${steps('opacity', sample((t) => (doorState(t) === s ? 1 : 0)), { ...o, period: TV.CYCLE })}${pix.svg()}</g>`;
  parts.push(`<g transform="translate(${moves[0][1]})">${steps('transform', moves, { ...o, period: TV.CYCLE, tag: 'animateTransform', type: 'translate' })}${car.body.svg()}${doorLayer(car.half, 'half')}${doorLayer(car.full, 'full')}</g>`);

  // Diesel smoke as it pulls away: three puffs that rise, grow and fade.
  const STACK = [X_STOP + 44, TRAIN_Y];
  const PUFF = [[0, 'puffS', 0, -2, 0.9], [0.3, 'puffM', -1, -5, 0.8], [0.6, 'puffM', -1, -7, 0.65], [0.9, 'puffL', -2, -10, 0.5], [1.2, 'puffL', -3, -12, 0.35], [1.5, 'puffL', -4, -14, 0.2]];
  for (const t0 of [15, 15.6, 16.2]) {
    for (const kind of ['puffS', 'puffM', 'puffL']) {
      parts.push(track(spr(SPRITES[kind]), (t) => {
        const a = t - t0;
        if (a < 0 || a >= 1.8) return null;
        const [, k, dx, dy, op] = PUFF.findLast(([s]) => a >= s);
        return k === kind ? [STACK[0] + dx, STACK[1] + dy, op] : null;
      }));
    }
  }

  parts.push(foreground(rnd).svg());

  // People on the benches. Each loop period divides 28 s.
  const ELDER = [100, 82], READER = [123, 82];
  const dozing = (t) => t >= 1.6 && t < 4.8;
  parts.push(track(spr(SPRITES.elder), (t) => (dozing(t) ? null : ELDER), 7));
  parts.push(track(spr(SPRITES.doze), (t) => (dozing(t) ? ELDER : null), 7));
  const turning = (t) => t >= 8 && t < 8.4;
  parts.push(track(spr(SPRITES.reader), (t) => (turning(t) ? null : READER), 14));
  parts.push(track(spr(SPRITES.readerTurn), (t) => (turning(t) ? READER : null), 14));
  for (const kind of ['sit', 'stand', 'walkA', 'walkB']) {
    parts.push(track(spr(SPRITES[kind]), (t) => {
      const s = traveler(t);
      return s && s[0] === kind ? s[1] : null;
    }));
  }
  // z's drift up from the dozing man.
  const zz = spr(SPRITES.zz);
  parts.push(track(zz, (t) => (t >= 2 && t < 4.6 ? [105 + Math.floor((t - 2) / 1.3), 79 - Math.floor((t - 2) / 0.65)] : null), 7));
  parts.push(track(zz, (t) => (t >= 3 && t < 4.6 ? [109, 76 - Math.floor((t - 3) / 0.55), 0.7] : null), 7));

  return `<g transform="translate(${TV.SX} ${TV.SY}) scale(${TV.S})" shape-rendering="crispEdges">\n${parts.join('\n')}\n</g>`;
}

// ----------------------------------------------------------------------- tv
// A vector CRT playing the station scene. One seamless 28 s loop:
//    0–3 s    quiet platform, a backpacker waits on the bench
//    3–10 s   the railcar rolls in from the right and brakes to a stop
//   10.5 s    the door opens; the backpacker walks over and steps in
//   14.5 s    the door closes; from 15 s the engine puffs smoke
//   16–23 s   the railcar pulls away to the left
//   21–27 s   a new traveler walks in and sits where the last one sat,
//             so the final frame matches the first

function tv(t, scene) {
  const { W, H, SX, SY, S, CYCLE } = TV;
  const sw = SW * S, sh = SH * S;
  // CRT glass: inset 4 px so the bulging edges stay over the scene.
  const x0 = SX + 4, y0 = SY + 4, x1 = SX + sw - 4, y1 = SY + sh - 4;
  const R = 34, B = 8, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const glass = `M${x0 + R},${y0}Q${cx},${y0 - B} ${x1 - R},${y0}Q${x1},${y0} ${x1},${y0 + R}Q${x1 + B},${cy} ${x1},${y1 - R}Q${x1},${y1} ${x1 - R},${y1}Q${cx},${y1 + B} ${x0 + R},${y1}Q${x0},${y1} ${x0},${y1 - R}Q${x0 - B},${cy} ${x0},${y0 + R}Q${x0},${y0} ${x0 + R},${y0}Z`;
  const glare = `M${x0},${y0}H${x0 + sw * 0.55}Q${x0 + sw * 0.28},${y0 + sh * 0.22} ${x0},${y0 + sh * 0.5}Z`;
  const BAND = 640; // rolling-band repeat; taller than the screen so one band shows at a time
  const screen = `x="${SX}" y="${SY}" width="${sw}" height="${sh}"`;
  const grill = Array.from({ length: 6 }, (_, i) => `<rect x="${96 + i * 10}" y="518" width="4" height="22" rx="2" fill="#15181c"/>`).join('');

  const body = `<defs>
<linearGradient id="case" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#474c54"/><stop offset="1" stop-color="#24282d"/></linearGradient>
<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".05"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="recess" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050607"/><stop offset="1" stop-color="#181b1f"/></linearGradient>
<radialGradient id="shadow"><stop offset="0" stop-color="#000" stop-opacity="${t.tvShadow}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx=".5" cy=".5" r=".72"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
<linearGradient id="glare" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="led"><stop offset="0" stop-color="#4ade80" stop-opacity=".75"/><stop offset="1" stop-color="#4ade80" stop-opacity="0"/></radialGradient>
<clipPath id="crt"><path d="${glass}"/></clipPath>
<pattern id="scan" width="8" height="${S}" patternUnits="userSpaceOnUse" y="${SY}"><rect y="${S - 1}" width="8" height="1" fill="#000" fill-opacity=".25"/></pattern>
<pattern id="roll" width="${sw}" height="${BAND}" patternUnits="userSpaceOnUse" x="${SX}" y="${SY}"><rect width="${sw}" height="80" fill="url(#band)"/>${tween('patternTransform', ['0 0', `0 ${BAND}`], { period: 7, cycle: CYCLE, tag: 'animateTransform', type: 'translate', tile: [0, BAND] })}</pattern>
</defs>
<ellipse cx="${W / 2}" cy="574" rx="400" ry="10" fill="url(#shadow)"/>
<rect x="130" y="550" width="80" height="20" rx="6" fill="#1b1e22"/>
<rect x="670" y="550" width="80" height="20" rx="6" fill="#1b1e22"/>
<rect x="40.5" y="8.5" width="799" height="551" rx="44" fill="url(#case)" stroke="${t.tvEdge}"/>
<rect x="40.5" y="8.5" width="799" height="551" rx="44" fill="url(#sheen)"/>
<path d="M86,10.5H794" stroke="#fff" stroke-opacity=".18"/>
<rect x="70" y="22" width="740" height="476" rx="48" fill="url(#recess)"/>
<path d="M118,498.5H762" stroke="#fff" stroke-opacity=".1"/>
<g clip-path="url(#crt)">
<rect ${screen} fill="#000"/>
${scene}
<rect ${screen} fill="url(#scan)"/>
<rect ${screen} fill="url(#roll)"/>
<rect ${screen} fill="url(#vig)"/>
<path d="${glare}" fill="url(#glare)"/>
</g>
<path d="${glass}" fill="none" stroke="#000" stroke-opacity=".7" stroke-width="3"/>
${grill}
<circle cx="790" cy="529" r="12" fill="url(#led)">${tween('opacity', [1, 0.55, 1], { period: 4, cycle: CYCLE, keyTimes: [0, 0.5, 1] })}</circle>
<circle cx="790" cy="529" r="3.5" fill="#4ade80"/>`;

  const label = 'Retro TV playing a pixel-art seaside station: a vintage diesel railcar arrives, a passenger boards, and it leaves. Loops seamlessly.';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
${body}
</svg>
`;
}

// --------------------------------------------------------------------- main

mkdirSync(ASSETS, { recursive: true });
const scene = station();
const outputs = {};
for (const [mode, theme] of Object.entries(THEMES)) {
  outputs[`hero-${mode}.svg`] = hero(theme);
  outputs[`tv-${mode}.svg`] = tv(theme, scene);
}
const hash = createHash('sha1');
for (const [file, svg] of Object.entries(outputs)) {
  writeFileSync(join(ASSETS, file), svg);
  hash.update(svg);
  console.log(`${file.padEnd(16)} ${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB`);
}

const readme = join(ROOT, 'README.md');
if (existsSync(readme)) {
  const stamp = hash.digest('hex').slice(0, 8);
  writeFileSync(readme, readFileSync(readme, 'utf8').replace(/\.svg\?v=[\w-]+/g, `.svg?v=${stamp}`));
  console.log(`README.md cache stamp -> ${stamp}`);
}
