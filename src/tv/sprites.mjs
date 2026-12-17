import { Pix } from '../core/pix.mjs';
import { PAL } from './palette.mjs';

// Non-character scene sprites (smoke puffs, seabirds, clouds).
export const SPRITES = {
  puffL: ['.mMm.', 'mmMmm', 'mmmmm', '.mmm.'],
  gullA: [
    '..kk......',
    '...gg.....',
    '....gg.wk.',
    '.w.wwwwwwy',
    '..WwwWW...',
    '..........',
  ],
  gullB: [
    '..........',
    '..........',
    '...gg..wk.',
    '.w.wwwwwwy',
    '..kggWW...',
    '.k........',
  ],
  cloud1: ['.....oooo.......', '..oooooooooo....', '.oooooooooooooo.', 'oooooooooooooooo', '.OOOOOOOOOOOOOO.'],
  cloud2: ['...ooo....', '.oooooooo.', 'oooooooooo', '.OOOOOOOO.'],
  cloud3: ['....oooooooo........', '.ooooooooooooooooo..', '..OOOOOOOOOOOOOOOOOO'],
};

/** @param {string[]} rows @param {Record<string, string>} [pal] */
export const spr = (rows, pal = PAL) => new Pix(Math.max(...rows.map(r => r.length)), rows.length).sprite(0, 0, rows, pal);

