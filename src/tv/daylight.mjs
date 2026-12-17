import { Clock } from '../core/clock.mjs';
import { Pix } from '../core/pix.mjs';
import { SW, SH } from './layout.mjs';
import { C } from './palette.mjs';
import { spr } from './sprites.mjs';

export const DAYLIGHT_PERIOD = 127;
const clock = new Clock(DAYLIGHT_PERIOD);

/** Stepped 0..1 night intensity, also used by railcar window/head lights. */
export function nightOpacity(seconds) {
  const t = ((seconds % DAYLIGHT_PERIOD) + DAYLIGHT_PERIOD) % DAYLIGHT_PERIOD;
  if (t < 24 || t >= 111) return 0;
  if (t < 48) return Math.floor((t - 24) / 3) / 8;
  if (t < 87) return 1;
  return 1 - Math.floor((t - 87) / 3) / 8;
}

/** Inclusive, equal-endpoint frames for a Clock(DAYLIGHT_PERIOD). */
export function nightFrames() {
  return clock.sample(nightOpacity, 1);
}

function stars(random) {
  const p = new Pix(SW, SH), occupied = new Set();
  for (let i = 0; i < 16; i++) {
    // Clear bands above the wires, below the wires but above the roof,
    // and beyond the right eave. No stars are painted over the shelter.
    const band = random.pick([[20, 160, 2, 3], [22, 160, 20, 22], [166, 174, 21, 47]]);
    const x = random.int(band[0], band[1]), y = random.int(band[2], band[3]);
    if (occupied.has(`${x},${y}`)) continue;
    occupied.add(`${x},${y}`);
    p.set(x, y, random.chance(0.3) ? C.head : C.cloudS);
  }
  return `<g data-light="stars">${p.svg()}</g>`;
}

function moon() {
  const body = spr(['..mmm..', '.mmm...', 'mmm....', 'mmm....', 'mmm....', '.mmm...', '..mmm..'], { m: C.head }).svg();
  return `<g data-light="moon" transform="translate(166 3)">${body}</g>`;
}

function shelter() {
  const p = new Pix(SW, SH);
  for (const x of [52, 116]) p.rect(x, 32, 10, 1, C.head).set(x - 1, 32, C.ivoryS).set(x + 10, 32, C.ivoryS);
  const spill = new Pix(SW, SH);
  for (const x of [52, 116]) {
    spill.rect(x - 2, 34, 14, 2, C.head).rect(x - 4, 36, 18, 2, C.head);
    spill.rect(x - 3, 100, 16, 2, C.head);
  }
  return `<g data-light="shelter">${p.svg()}<g opacity="0.08">${spill.svg()}</g></g>`;
}

function seaGlints(random) {
  const p = new Pix(SW, SH);
  // A narrow, sparse moon reflection beyond the right shelter post.
  for (let y = 63; y <= 81; y += 3) p.rect(random.int(162, 171), y, random.int(1, 3), 1, C.cloudS);
  return `<g data-light="sea-glints" opacity="0.35">${p.svg()}</g>`;
}

/** Composite tint after foreground/people, then lights above tint. */
export function daylight(random) {
  const night = nightFrames();
  const warm = [[0, 0], [24, 0.04], [30, 0.1], [36, 0.18], [42, 0.1], [48, 0],
    [87, 0], [93, 0.1], [99, 0.18], [105, 0.1], [111, 0], [127, 0]];
  const tint = `<g data-daylight="tint" style="mix-blend-mode:multiply"><g opacity="0">${clock.discrete('opacity', warm)}<rect width="${SW}" height="${SH}" fill="${C.head}"/></g><g data-daylight="night-tint" opacity="0">${clock.discrete('opacity', night.map(([t, value]) => [t, Number((value * 0.68).toFixed(3))]))}<rect width="${SW}" height="${SH}" fill="${C.glass}"/></g></g>`;
  const lights = `<g data-daylight="lights" opacity="0">${clock.discrete('opacity', night)}${stars(random)}${moon()}${seaGlints(random)}${shelter()}</g>`;
  return { tint, lights };
}
