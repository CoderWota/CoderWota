import { TV, SW, SH, TICK_RATE } from './layout.mjs';
import { Clock, esc } from '../core/clock.mjs';

/** Shared with `build.mjs`, so the README's TV `alt` text never drifts from the card's own label. */
export const TV_LABEL = 'Retro TV playing a pixel-art seaside station. Unbranded diesel trains, a varied cast of waiting passengers, a ferry, a cat, and changing daylight play on independent seamless loops.';

export function tv(t, scene) {
  const { W, H, SX, SY, S } = TV;
  const sw = SW * S, sh = SH * S;
  // CRT glass: inset 4 px so the bulging edges stay over the scene.
  const x0 = SX + 4, y0 = SY + 4, x1 = SX + sw - 4, y1 = SY + sh - 4;
  const R = 34, B = 8, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const glass = `M${x0 + R},${y0}Q${cx},${y0 - B} ${x1 - R},${y0}Q${x1},${y0} ${x1},${y0 + R}Q${x1 + B},${cy} ${x1},${y1 - R}Q${x1},${y1} ${x1 - R},${y1}Q${cx},${y1 + B} ${x0 + R},${y1}Q${x0},${y1} ${x0},${y1 - R}Q${x0 - B},${cy} ${x0},${y0 + R}Q${x0},${y0} ${x0 + R},${y0}Z`;
  const glare = `M${x0},${y0}H${x0 + sw * 0.55}Q${x0 + sw * 0.28},${y0 + sh * 0.22} ${x0},${y0 + sh * 0.5}Z`;
  const screen = `x="${SX}" y="${SY}" width="${sw}" height="${sh}"`;

  // Rolling band and LED breathe on discrete ticks instead of a continuously
  // running SMIL animation, so the browser can stay idle between ticks
  // instead of servicing these two every frame regardless of what else, if
  // anything, is changing in the scene.
  const bandClock = new Clock(7);
  const bandTicks = Math.ceil(bandClock.period * TICK_RATE);
  const BAND = bandTicks * 10; // rolling-band repeat; taller than the screen so one band shows at a time
  // A wrap, not a bounded loop: the last tick is one full repeat past the first.
  const bandFrames = Array.from({ length: bandTicks + 1 }, (_, n) => [bandClock.period * n / bandTicks, `0 ${n * 10}`]);
  const roll = bandClock.discrete('patternTransform', bandFrames, { type: 'translate', wrap: [0, BAND] });

  const ledClock = new Clock(4);
  const led = ledClock.discrete('opacity', ledClock.sample((s) => 0.775 + 0.225 * Math.cos((2 * Math.PI * s) / 4), TICK_RATE));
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
<pattern id="roll" width="${sw}" height="${BAND}" patternUnits="userSpaceOnUse" x="${SX}" y="${SY}"><rect width="${sw}" height="80" fill="url(#band)"/>${roll}</pattern>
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
<circle cx="790" cy="529" r="12" fill="url(#led)">${led}</circle>
<circle cx="790" cy="529" r="3.5" fill="#4ade80"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(TV_LABEL)}">
<title>${esc(TV_LABEL)}</title>
${body}
</svg>
`;
}

