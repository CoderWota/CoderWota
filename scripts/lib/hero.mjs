/** Standalone, deterministic SVG hero. Animation runs entirely in CSS. */
import { rng } from './rng.mjs';
export const CONTENT = {
  name: 'CoderWota',
  skills: ['ML Modeling', 'Causal Inference', 'MLOps', 'Frontend'],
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
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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

/** Return an 880×260 SVG for a theme object (e.g. THEMES.dark). No I/O. */
export function hero(t, seed = 20261216) {
  const W = 880, H = 260, CYCLE = 12;
  const rnd = rng(seed);
  const P = 7, D = 5.4;
  const periods = [13, 17, 19, 23, 29, 31];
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

  const name = targets.map(({ x, y }, i) => {
    const u = (x - X0) / span;
    const sx = rnd() * W - x, sy = rnd() * H - y;
    const delay = 0.1 + 0.9 * u + rnd() * 0.3;
    // Local origin is the glyph target. R · T · R⁻¹ rotates the displacement
    // while cancelling the square's rotation. No extra random draws: the
    // original scatter, convergence delays and background stay seed-stable.
    return `<g transform="translate(${x} ${y})" style="--p:${periods[i % periods.length]}s"><g class="o"><g class="d" style="--sx:${r1(sx)}px;--sy:${r1(sy)}px;--d:${r2(delay)}s"><g class="u"><rect class="n" x="${-D / 2}" y="${-D / 2}" width="${D}" height="${D}" rx="1.2" style="--w:${r2(0.9 * u)}s"/></g></g></g></g>`;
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

  // Each rotation is exactly one full turn with linear timing. Its own
  // endpoints match; prime periods intentionally run independently of cv.
  // Static defaults show the complete name, including under reduced motion.
  const css = `.n{fill:${t.a}}
@media (prefers-reduced-motion:no-preference){
.o,.u{transform-box:view-box;transform-origin:0 0;animation:rot var(--p) linear infinite}
.u{animation-direction:reverse}
.d{animation:cv ${CYCLE}s linear var(--d) infinite both}
.n{transform-box:fill-box;transform-origin:center;animation:rp ${CYCLE}s ease-in-out var(--w) infinite both}
.nz{animation:dr var(--t) ease-in-out var(--o) infinite alternate}
@keyframes rot{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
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
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<style>.m{font-family:${MONO}}${css}</style>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="${t.bg}" stroke="${t.border}"/>
${body}
</svg>
`;
}
