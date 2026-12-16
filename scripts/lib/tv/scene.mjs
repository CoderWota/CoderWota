import { Pix } from '../pix.mjs';
import { C } from './palette.mjs';
import { SW, SH, HORIZON, POSTS, BENCHES, TRAIN_L, TRAIN_H, DOOR_X, STACK_X } from './layout.mjs';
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

// An unbranded coastal diesel railcar in cream and sky-cyan livery, cab on the left.
export function railcar() {
  const L = TRAIN_L, H = TRAIN_H, p = new Pix(L, H);
  const rearDoorX = L - 20;
  const doors = [DOOR_X, rearDoorX];
  // Window 1 sits ahead of a clean blank cream panel (no logo), followed by the main bank.
  const passengerWindows = [24, 45, 58, 71, 84, 97, 110];

  // Roof: compact exhaust stack, low vents, central rooftop AC unit, and rounded dome.
  p.rect(STACK_X, 0, 2, 3, C.stack).rect(STACK_X, 0, 2, 1, C.dark);
  for (const x of [36, 110, 126]) p.rect(x, 2, 4, 1, C.roofTS).rect(x + 1, 1, 2, 1, C.roofM);
  p.rect(66, 0, 32, 1, C.roofT).rect(65, 1, 34, 1, C.roofM).rect(64, 2, 36, 1, C.acDark);
  p.rect(68, 1, 6, 1, C.acDark).rect(88, 1, 6, 1, C.acDark);
  p.rect(3, 3, L - 6, 1, C.roofT).rect(1, 4, L - 2, 1, C.roofM).set(1, 4, C.roofTS).set(L - 2, 4, C.roofTS);
  p.rect(0, 5, L, 1, C.roofTS);

  // Body livery: top cyan pinstripe, warm ivory window band, thin cyan waist stripe,
  // crisp cream gap, and broad vivid cyan lower skirt (no operator marks or text).
  p.rect(0, 6, L, 1, C.ivory).rect(0, 7, L, 1, C.stripe).rect(0, 8, L, 1, C.ivoryH).rect(0, 9, L, 14, C.ivory);
  p.rect(0, 23, L, 1, C.stripe).rect(0, 24, L, 1, C.ivory);
  p.rect(0, 25, L, 1, C.blueH).rect(0, 26, L, 4, C.blue).rect(0, 30, L, 1, C.blueS);
  for (const x of [0, L - 1]) {
    p.set(x, 6, C.ivoryS).set(x, 7, C.blueS).rect(x, 8, 1, 15, C.ivoryS);
    p.set(x, 23, C.blueS).set(x, 24, C.ivoryS).rect(x, 25, 1, 6, C.blueS);
  }
  // Subtle maintenance cap on the lower cyan skirt.
  p.set(78, 27, C.blueS).set(79, 27, C.acDark).set(78, 28, C.sash);

  // Underframe, end jumper hoses, diesel boxes, and bogies.
  p.rect(1, 31, L - 2, 1, C.under2);
  p.rect(0, 29, 1, 5, C.dark).set(1, 32, C.dark).set(1, 33, C.underL);
  p.rect(L - 1, 29, 1, 5, C.dark).set(L - 2, 32, C.dark).set(L - 2, 33, C.underL);
  for (const [x, w] of [[38, 30], [74, 24], [102, 11]]) p.rect(x, 32, w, 2, C.under2).rect(x + 1, 33, w - 2, 1, C.underL);
  for (const x of [13, 117]) p.rect(x, 32, 18, 3, C.dark).rect(x + 2, 33, 4, 1, C.underL).rect(x + 12, 33, 4, 1, C.underL);

  // Wide two-stage passenger windows showing sky, horizon, ocean, and gathered curtains.
  const passengerWin = (wx) => {
    const gx = wx + 1;
    p.rect(wx, 9, 11, 11, C.frame);
    p.rect(gx, 10, 9, 1, C.glassSky0).rect(gx, 11, 9, 2, C.glassSky1).rect(gx, 13, 9, 1, C.glassSky2);
    // Gathered curtains tucked along the upper left and right edges.
    p.rect(gx, 10, 2, 2, C.curtain).rect(gx, 12, 1, 2, C.curtain).set(gx + 1, 10, C.curtainS).set(gx, 13, C.curtainS);
    p.rect(gx + 7, 10, 2, 2, C.curtain).rect(gx + 8, 12, 1, 2, C.curtain).set(gx + 7, 10, C.curtainS).set(gx + 8, 13, C.curtainS);
    // Horizontal aluminum sash bar and coastal sea horizon below.
    p.rect(gx, 14, 9, 1, C.sash);
    p.rect(gx, 15, 9, 1, C.glassSky2).rect(gx, 16, 9, 1, C.glassSea0).rect(gx, 17, 9, 1, C.glassSea1).rect(gx, 18, 9, 1, C.glassSea2);
  };
  for (const wx of passengerWindows) passengerWin(wx);

  // Cab side windows and small rear frosted window.
  const cabWin = (wx) => {
    const gx = wx + 1;
    p.rect(wx, 9, 7, 10, C.frame);
    p.rect(gx, 10, 5, 2, C.glassSky0).rect(gx, 12, 5, 2, C.glassSky1).rect(gx, 14, 5, 1, C.sash);
    p.rect(gx, 15, 5, 1, C.glassSky2).rect(gx, 16, 5, 1, C.glassSea0).rect(gx, 17, 5, 1, C.glassSea1);
  };
  cabWin(2);
  cabWin(L - 9);
  p.rect(122, 9, 5, 7, C.frame).rect(123, 10, 3, 5, C.frost).rect(123, 10, 3, 1, C.ivoryH);

  // Recessed twin-pane passenger doors with tall narrow windows and center seal.
  const door = (dx) => {
    p.rect(dx, 8, 9, 23, C.frame).rect(dx + 1, 9, 7, 21, C.doorM).rect(dx + 1, 25, 7, 5, C.doorD).rect(dx + 1, 30, 7, 1, C.dark);
    p.rect(dx + 4, 9, 1, 21, C.dark);
    for (const px of [dx + 2, dx + 5]) {
      p.rect(px, 10, 2, 2, C.glassSky0).rect(px, 12, 2, 2, C.glassSky1).rect(px, 14, 2, 1, C.sash);
      p.rect(px, 15, 2, 1, C.glassSky2).rect(px, 16, 2, 3, C.glassSea0).rect(px, 19, 2, 5, C.glass);
    }
  };
  for (const dx of doors) door(dx);

  // Headlight at the front, tail light at the rear.
  p.rect(0, 10, 2, 1, C.head).set(0, 27, C.tailOff);
  p.set(L - 1, 10, C.ivoryS).rect(L - 2, 27, 2, 1, C.tail);

  // Symmetrically parting door openings centered on x = 15 and x = 132.
  const opening = (full) => {
    const layer = new Pix(L, H);
    for (const dx of doors) {
      if (full) {
        layer.rect(dx + 1, 9, 7, 21, C.dark).rect(dx + 1, 9, 7, 1, C.lit).rect(dx + 1, 29, 7, 2, C.step);
      } else {
        layer.rect(dx + 3, 9, 3, 21, C.dark).rect(dx + 3, 9, 3, 1, C.lit).rect(dx + 3, 29, 3, 2, C.step);
        layer.rect(dx + 2, 9, 1, 21, C.doorM).rect(dx + 6, 9, 1, 21, C.doorM);
      }
    }
    return layer;
  };

  // Nighttime interior illumination and exterior marker lamps.
  const lights = new Pix(L, H);
  for (const wx of passengerWindows) {
    const gx = wx + 1;
    lights.rect(gx, 10, 9, 4, '#f0dc98').rect(gx, 14, 9, 1, '#7e7256').rect(gx, 15, 9, 4, '#cbb87a');
    lights.rect(gx, 10, 2, 2, '#9c8552').rect(gx, 12, 1, 2, '#9c8552');
    lights.rect(gx + 7, 10, 2, 2, '#9c8552').rect(gx + 8, 12, 1, 2, '#9c8552');
  }
  for (const wx of [2, L - 9]) lights.rect(wx + 1, 10, 5, 4, '#dfd094').rect(wx + 1, 15, 5, 3, '#baa974');
  lights.rect(123, 10, 3, 5, '#ece5c8');
  for (const dx of doors) {
    for (const px of [dx + 2, dx + 5]) lights.rect(px, 10, 2, 13, '#e2cd8b');
  }
  lights.rect(0, 10, 2, 1, '#fff6c4').rect(L - 2, 27, 2, 1, '#ff594d');
  return { body: p, half: opening(false), full: opening(true), lights };
}

