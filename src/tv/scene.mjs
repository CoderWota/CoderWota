import { Pix } from '../core/pix.mjs';
import { C, LIVERIES } from './palette.mjs';
import { SW, SH, HORIZON, POSTS, BENCHES, TRAIN_L, DOOR_X } from './layout.mjs';
export function background(rnd) {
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

export function foreground(rnd) {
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
// The livery only recolours the body; doors, lights and the roof are shared.
export function railcar(livery = LIVERIES.seaside) {
  const L = TRAIN_L, p = new Pix(L, 31);
  const { upper, upperS, stripe, lower, lowerS } = livery;
  // Roof: exhaust stack and a row of ventilators.
  p.rect(44, 0, 2, 3, C.stack).rect(44, 0, 2, 1, C.dark);
  for (const x of [16, 30, 58, 72, 86, 100, 114, 128]) p.rect(x, 2, 3, 1, C.roofTS).set(x + 1, 1, C.roofTS);
  p.rect(3, 3, L - 6, 1, C.roofT).rect(1, 4, L - 2, 1, C.roofT).rect(0, 5, L, 1, C.roofTS);
  // Body: window band over skirt with a thin darker stripe.
  p.rect(0, 6, L, 14, upper).rect(0, 20, L, 1, stripe).rect(0, 21, L, 5, lower).rect(0, 26, L, 1, lowerS);
  for (const x of [0, L - 1]) p.rect(x, 6, 1, 14, upperS).rect(x, 21, 1, 6, lowerS);
  // Underframe and bogies, mostly behind the platform edge.
  p.rect(2, 27, L - 4, 1, C.under2);
  for (const [x, w] of [[36, 34], [76, 22], [102, 10]]) p.rect(x, 28, w, 2, C.underL);
  for (const x of [12, 118]) p.rect(x, 28, 18, 3, C.dark).rect(x + 2, 29, 4, 1, C.underL).rect(x + 12, 29, 4, 1, C.underL);
  // Windows: two-stage passenger windows, small cab windows, a frosted toilet window.
  const win = (x, w, h, frosted = false) => {
    p.rect(x - 1, 8, w + 2, h + 2, upperS).rect(x, 9, w, h, frosted ? C.frost : C.glass);
    if (!frosted) p.rect(x, 9, w, 1, C.glassL).set(x, 10, C.glassL).rect(x, 12, w, 1, upperS);
  };
  win(4, 5, 6);
  win(L - 9, 5, 6);
  for (let i = 0; i < 10; i++) win(22 + 10 * i, 7, 8);
  win(122, 4, 4, true);
  // Doors near each end.
  const door = (x) => {
    for (let y = 7; y <= 26; y++) {
      const s = y >= 20 ? lowerS : upperS;
      p.set(x, y, s).set(x + 6, y, s);
    }
    p.rect(x, 7, 7, 1, upperS).rect(x + 2, 9, 3, 8, C.glass).rect(x + 2, 9, 3, 1, C.glassL);
  };
  door(DOOR_X);
  door(L - 19);
  // Headlight at the front, tail light at the rear.
  p.rect(0, 8, 2, 1, C.head).set(0, 23, C.tailOff);
  p.set(L - 1, 8, upperS).rect(L - 2, 23, 2, 1, C.tail);

  const opening = (w) => {
    const layer = new Pix(L, 31);
    for (const x of [DOOR_X, L - 19]) layer.rect(x + 1, 8, w, 18, C.dark).rect(x + 1, 8, w, 1, C.lit).rect(x + 1, 25, w, 1, C.step);
    return layer;
  };
  const lights = new Pix(L, 31);
  for (let i = 0; i < 10; i++) lights.rect(22 + 10 * i, 9, 7, 3, '#e7d69a').rect(22 + 10 * i, 13, 7, 4, '#b5b28a');
  lights.rect(0, 8, 2, 1, '#fff4bd');
  return { body: p, half: opening(2), full: opening(5), lights };
}

