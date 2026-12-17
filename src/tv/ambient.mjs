import { Clock, track } from '../core/clock.mjs';
import { Pix } from '../core/pix.mjs';
import { SW, SH, TICK_RATE } from './layout.mjs';
import { C } from './palette.mjs';
import { SPRITES, spr } from './sprites.mjs';

const mirror = rows => rows.map(row => [...row].reverse().join(''));

// Pose clocks share the movement clock, including its forced t=0 endpoint.
function poses(clock, bodies, pose, rate = TICK_RATE) {
  return Object.entries(bodies).map(([name, body]) => {
    const frames = clock.sample(t => Number(pose(t) === name), rate);
    return `<g data-pose="${name}" opacity="${frames[0][1]}">${clock.discrete('opacity', frames)}${body}</g>`;
  }).join('');
}

function clouds(random) {
  return [59, 67, 73].map((period, i) => {
    const clock = new Clock(period), x = random.int(0, SW - 1) - SW;
    const y = random.int(2, 19), body = spr(SPRITES[`cloud${i + 1}`]).svg();
    // The final tile is exactly the next copy of the first. Do not sample():
    // its forced equal endpoint is appropriate for bounded tracks, not wraps.
    const frames = Array.from({ length: SW + 1 }, (_, n) => [period * n / SW, `${x + n} ${y}`]);
    const tiles = [-SW, 0, SW].map(dx => `<g transform="translate(${dx} 0)">${body}</g>`).join('');
    return `<g data-track="cloud-${period}" transform="translate(${x} ${y})">${clock.discrete('transform', frames, { type: 'translate', wrap: [SW, 0] })}${tiles}</g>`;
  }).join('');
}

function gull(random) {
  const clock = new Clock(41), start = random.int(2, 5), duration = random.int(26, 32);
  const reverse = random.chance(0.5), y = random.pick([7, 16, 38, 43]);
  const cadence = random.int(5, 8), phase = random.int(0, cadence - 1);
  const palette = { w: '#fafaf5', W: '#d5dde6', g: '#8d99a8', k: '#2b323c', y: '#e8a838' };
  const flap = spr(reverse ? mirror(SPRITES.gullA) : SPRITES.gullA, palette).svg();
  const glide = spr(reverse ? mirror(SPRITES.gullB) : SPRITES.gullB, palette).svg();
  const state = t => {
    if (t < start || t >= start + duration) return null;
    const u = (t - start) / duration;
    const x = Math.round(-12 + (SW + 24) * u);
    return [reverse ? SW - 10 - x : x, y + Math.round(2 * Math.sin(u * Math.PI * 2)), 1];
  };
  const pose = t => {
    const beat = (t - start + phase + cadence) % cadence;
    return beat < 1.5 && Math.floor(beat * 4) % 2 === 0 ? 'flap' : 'glide';
  };
  return track(clock, poses(clock, { flap, glide }, pose), state, { id: 'gull', rate: TICK_RATE });
}

function ferry(random) {
  const clock = new Clock(151), start = random.int(5, 14), duration = random.int(115, 125);
  const reverse = random.chance(0.5);
  const rows = [
    '............rr..................',
    '............ww.....m............',
    '...........rrrr...mmm...........',
    '........wwwwwwwwwwwwww..........',
    '.......wwggwggwgggggwww.........',
    '.....wwwwwwwwwwwwwwwwwwww.......',
    '....wwgwgwgwgwgwgwgwgwgwww......',
    '...wwwwwwwwwwwwwwwwwwwwwwwwwww..',
    '...rrrrrrrrrrrrrrrrrrrrrrrrrr...',
    '....bbbbbbbbbbbbbbbbbbbbbbbb....',
    'l.ll.ff.fff..............fffff..',
  ];
  const palette = {
    w: '#f7f4ec', r: '#d6453d', b: '#214b7a', g: '#2c5882',
    m: '#8f97a3', f: '#e6f4ff', l: C.seaL,
  };
  const boat = spr(reverse ? mirror(rows) : rows, palette).svg();
  return track(clock, boat, t => {
    if (t < start || t >= start + duration) return null;
    const x = Math.round(-36 + (SW + 72) * (t - start) / duration);
    return [reverse ? SW - 32 - x : x, 52, 1];
  }, { id: 'ferry', rate: TICK_RATE });
}

function glints(random) {
  const clock = new Clock(23);
  return Array.from({ length: 10 }, () => {
    const x = random.int(10, SW - 4), y = random.int(66, 81), start = random.int(1, 18);
    const frames = [[0, 0], [start, 0.55], [start + 1, 0.2], [start + 2, 0], [23, 0]];
    return `<g opacity="0">${clock.discrete('opacity', frames)}${new Pix(SW, SH).rect(x, y, random.int(1, 3), 1, C.glint).svg()}</g>`;
  }).join('');
}

function cat(random) {
  const clock = new Clock(97), reverse = random.chance(0.5), rest = random.int(30, 34);
  const art = {
    walkA: [
      '..oo..........',
      '.o..o....o..o.',
      '.o.......op.po',
      '..o.....oooooo',
      '...ooOoOoewweo',
      '...oooooowwpwo',
      '...oOooOowwww.',
      '....owwwwwwo..',
      '...oo....oo...',
      '...ww....ww...',
    ],
    walkB: [
      '...oo.........',
      '..o......o..o.',
      '..o......op.po',
      '...o....oooooo',
      '...ooOoOoewweo',
      '...oooooowwpwo',
      '...oOooOowwww.',
      '....owwwwwwo..',
      '.....oo.oo....',
      '.....ww.ww....',
    ],
    sit: [
      '..............',
      '.......o..o...',
      '.......op.po..',
      '......oooooo..',
      '......oewweo..',
      '......owwpwo..',
      '.....oOwwww...',
      '..o..ooOwww...',
      '.o...ooooow...',
      '..ooooooooww..',
    ],
    groomA: [
      '..............',
      '.......o..o...',
      '.......op.po..',
      '......oooooo..',
      '......oOwwOo..',
      '......owwpwo..',
      '.....oOwwww...',
      '..o..ooOwww...',
      '.o...oooooww..',
      '..oooooooo.w..',
    ],
    groomB: [
      '..............',
      '.......o..o...',
      '.......op.po..',
      '......oooooo..',
      '......oOwwOo..',
      '......owwpww..',
      '.....oOwww.w..',
      '..o..ooOwww...',
      '.o...ooooow...',
      '..oooooooo.w..',
    ],
  };
  const palette = { o: '#e08a42', O: '#b86328', w: '#f7f0e2', p: '#eb9c9c', e: '#231d21' };
  const bodies = Object.fromEntries(Object.entries(art).map(([name, rows]) => [name,
    spr(reverse ? mirror(rows) : rows, palette).svg(),
  ]));
  const pose = t => {
    if (t >= 21 && t < 48) {
      if (t >= 30 && t < 41) return Math.floor(t * 2) % 2 ? 'groomA' : 'groomB';
      return 'sit';
    }
    return Math.floor(t * 2) % 2 ? 'walkA' : 'walkB';
  };
  const state = t => {
    if (t < 3 || t >= 92) return null;
    const x = t < 21 ? -16 + (rest + 16) * (t - 3) / 18
      : t < 48 ? rest : rest + (SW + 16 - rest) * (t - 48) / 44;
    return [reverse ? SW - 14 - Math.round(x) : Math.round(x), 94, 1];
  };
  return track(clock, poses(clock, bodies, pose), state, { id: 'cat', rate: TICK_RATE });
}

/** Scene-local layers: sky before foreground; front after foreground/people. */
export function ambient(random) {
  return {
    sky: `<defs><clipPath id="ambient-sky-clip"><rect width="${SW}" height="83"/></clipPath></defs><g clip-path="url(#ambient-sky-clip)">${clouds(random)}${gull(random)}${ferry(random)}${glints(random)}</g>`,
    front: `<defs><clipPath id="ambient-front-clip"><rect y="90" width="${SW}" height="${SH - 90}"/></clipPath></defs><g clip-path="url(#ambient-front-clip)">${cat(random)}</g>`,
  };
}
