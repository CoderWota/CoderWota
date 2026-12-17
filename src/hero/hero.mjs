/** Standalone, deterministic SVG hero. Animation runs entirely in CSS. */
import { rng } from '../core/rng.mjs';
import { esc } from '../core/svg.mjs';
export const CONTENT = {
  name: 'CoderWota',
  skills: ['AI Engineering', 'ML Modeling', 'MLOps', 'Full Stack'],
  // [name, GitHub linguist colour]
  languages: [
    ['Python', '#3572A5'],
    ['SQL', '#e38c00'],
    ['TypeScript', '#3178c6'],
  ],
  tools: ['PyTorch', 'LightGBM', 'Spark', 'Snowflake', 'Databricks', 'AWS', 'Docker'],
};

export const THEMES = {
  dark: { bg: '#0d1117', border: '#30363d', text: '#e6edf3', muted: '#8b949e', a: '#2dd4bf', b: '#fbbf24', tvEdge: '#58616c', tvShadow: 0.6 },
  light: { bg: '#ffffff', border: '#d0d7de', text: '#1f2328', muted: '#656d76', a: '#0f766e', b: '#b45309', tvEdge: '#1f2328', tvShadow: 0.3 },
};

const MONO = `ui-monospace, SFMono-Regular, 'SF Mono', Menlo, 'Cascadia Mono', Consolas, 'Liberation Mono', monospace`;
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;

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

// Five rounds of 12 s each. Every dot gets its own fly-in direction per
// round instead of a continuously rotating one: one translate per dot
// instead of four nested, continuously-rotating groups. A tiny EPS keeps a
// round's closing frame distinct from the next round's opening frame so
// each round keeps its own direction; both frames are invisible (opacity 0)
// regardless, so the gap between them is never seen.
const ROUNDS = 5, ROUND = 12, PERIOD = ROUNDS * ROUND, EPS = 0.02;
const EASE_IN = 'cubic-bezier(.16,.84,.24,1)', EASE_OUT = 'cubic-bezier(.6,0,.8,.4)';

function flyKeyframes() {
  const pct = (seconds) => r2((100 * seconds) / PERIOD);
  const frames = [];
  for (let round = 0; round < ROUNDS; round++) {
    const t0 = round * ROUND + (round === 0 ? 0 : EPS);
    const tIn = round * ROUND + 0.16 * ROUND;
    const tOut = round * ROUND + 0.84 * ROUND;
    const t1 = (round + 1) * ROUND - (round === ROUNDS - 1 ? 0 : EPS);
    frames.push(`${pct(t0)}%{transform:translate(var(--x${round}),var(--y${round}));opacity:0;animation-timing-function:${EASE_IN}}`);
    frames.push(`${pct(tIn)}%{transform:translate(0,0);opacity:1}`);
    frames.push(`${pct(tOut)}%{transform:translate(0,0);opacity:1;animation-timing-function:${EASE_OUT}}`);
    frames.push(`${pct(t1)}%{transform:translate(var(--x${round}),var(--y${round}));opacity:0}`);
  }
  return `@keyframes fly{${frames.join('')}}`;
}

/** Return an 880×260 SVG for a theme object (e.g. THEMES.dark). No I/O. */
export function hero(t, seed = 20261216) {
  const W = 880, H = 260;
  const rnd = rng(seed);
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
    const dirs = Array.from({ length: ROUNDS }, () => [r1(rnd() * W - x), r1(rnd() * H - y)]);
    const delay = r2(0.1 + 0.9 * u + rnd() * 0.3);
    const vars = dirs.map(([sx, sy], round) => `--x${round}:${sx}px;--y${round}:${sy}px`).join(';');
    // A single element with a single translate animation: no per-dot
    // rotation group, and the colour comes from the shared .g-name glow.
    return `<g transform="translate(${x} ${y})"><rect class="n d" x="${-D / 2}" y="${-D / 2}" width="${D}" height="${D}" rx="1.2" style="${vars};--d:${delay}s"/></g>`;
  }).join('\n');

  const noise = Array.from({ length: 70 }, () => {
    const x = 36 + rnd() * (W - 60), y = 18 + rnd() * (H - 50);
    const r = 0.8 + rnd() * 1.3, o = 0.18 + rnd() * 0.3;
    const dx = (rnd() - 0.5) * 18, dy = (rnd() - 0.5) * 18;
    const dur = rnd() < 0.5 ? 3 : 6, delay = -rnd() * dur;
    const fill = rnd() < 0.18 ? t.a : t.muted;
    return `<circle class="nz" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}" opacity="${r2(o)}" style="--dx:${r1(dx)}px;--dy:${r1(dy)}px;--t:${dur}s;--o:${r1(delay)}s"/>`;
  }).join('\n');

  const AX = 26, AY = H - 24;
  let ticks = '';
  for (let x = AX + 44; x < W - 20; x += 44) ticks += `M${x},${AY}v4`;
  for (let y = AY - 44; y > 20; y -= 44) ticks += `M${AX},${y}h-4`;
  const axes = `<path d="M${AX},18V${AY}H${W - 18}${ticks}" fill="none" stroke="${t.border}" stroke-opacity=".8"/>`;
  const langs = CONTENT.languages
    .map(([n, c]) => `<tspan fill="${c}">●</tspan> ${esc(n)}`)
    .join('    ');

  // The whole name glows together on one shared animation (281 dots read it
  // through `currentColor`) instead of each dot running its own colour and
  // scale keyframes. Static defaults show the complete name in a solid
  // colour, including under reduced motion.
  const css = `.n{fill:currentColor}.g-name{color:${t.a}}
@media (prefers-reduced-motion:no-preference){
.d{animation:fly ${PERIOD}s linear var(--d) infinite both}
.g-name{animation:glow ${ROUND}s ease-in-out infinite}
.nz{animation:dr var(--t) ease-in-out var(--o) infinite alternate}
${flyKeyframes()}
@keyframes glow{0%,35%,45%,60%,70%,100%{color:${t.a}}40%,65%{color:${t.b}}}
@keyframes dr{to{transform:translate(var(--dx),var(--dy))}}
}`;
  const body = `${axes}
${noise}
<g class="g-name">${name}</g>
<text class="m" x="${W / 2}" y="150" text-anchor="middle" font-size="19" font-weight="700" fill="${t.text}">${esc(CONTENT.skills.join(' · '))}</text>
<text class="m" x="${W / 2}" y="182" text-anchor="middle" font-size="13" fill="${t.text}" xml:space="preserve">${langs}</text>
<text class="m" x="${W / 2}" y="207" text-anchor="middle" font-size="12.5" fill="${t.muted}">${esc(CONTENT.tools.join(' · '))}</text>`;
  const label = `${CONTENT.name}. ${CONTENT.skills.join(', ')}. Languages: ${CONTENT.languages.map(([n]) => n).join(', ')}. Tools: ${CONTENT.tools.join(', ')}. Animated: scattered data points converge into the name in a console font, then scatter again, in a loop.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<style>.m{font-family:${MONO}}${css}</style>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="${t.bg}" stroke="${t.border}"/>
${body}
</svg>
`;
}
