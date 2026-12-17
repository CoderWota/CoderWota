import { Pix } from '../core/pix.mjs';
import { PAL } from './palette.mjs';

export const CHAR_W = 10;
export const CHAR_CORE_H = 12;
export const CHAR_SIT_H = 16;
export const CHAR_WALK_H = 18;

export const ROLES = ['furry', 'schoolgirl', 'doctor', 'office', 'elder', 'jesus', 'programmer', 'ol', 'panda'];

const HUMAN_HAIR = ['#292529', '#3c2d25', '#583a2e', '#383d4a'];
const SILVER_HAIR = ['#e6e8ec', '#d7dce2'];
const WOLF_COATS = ['#7c8992', '#8b7566', '#9a8774'];

/** Per-role hairstyle and hair-color rules (single source of truth). */
export const ROLE_TRAITS = {
  furry: { hairstyles: ['tuft'], hairColors: WOLF_COATS },
  schoolgirl: { hairstyles: ['long', 'ponytail'], hairColors: HUMAN_HAIR },
  doctor: { hairstyles: ['short', 'swept', 'bob', 'ponytail'], hairColors: HUMAN_HAIR },
  office: { hairstyles: ['short', 'swept'], hairColors: HUMAN_HAIR },
  elder: { hairstyles: ['receding', 'short'], hairColors: SILVER_HAIR },
  jesus: { hairstyles: ['long'], hairColors: ['#583a2e', '#473127', '#292529'] },
  programmer: { hairstyles: ['short', 'swept', 'curly'], hairColors: HUMAN_HAIR },
  ol: { hairstyles: ['bob', 'long', 'ponytail'], hairColors: HUMAN_HAIR },
  panda: { hairstyles: ['none'], hairColors: ['#1c1c1f'] },
};

export const HAIRSTYLES = ['short', 'swept', 'curly', 'bob', 'long', 'ponytail', 'receding', 'tuft', 'none'];

const HAIR_SHADES = {
  '#292529': '#181519',
  '#3c2d25': '#281d17',
  '#583a2e': '#3f281f',
  '#473127': '#312019',
  '#383d4a': '#262a34',
  '#e6e8ec': '#bfc5cf',
  '#d7dce2': '#adb4bf',
  '#7c8992': '#5b6770',
  '#8b7566': '#685548',
  '#9a8774': '#756453',
  '#1c1c1f': '#121214',
};

const WARM_CHEEKS = {
  '#f2c9a2': '#e5ab90',
  '#d6a37c': '#c78d6c',
  '#bd8664': '#ae7456',
  '#efd4b9': '#e6b79f',
};

const HUMAN_FACE = [
  '..........',
  '..ssssss..',
  '..ssssss..',
  '..sesses..',
  '..SesseS..',
  '...ssss...',
];

// Ten-column chibi cores (6-row head + 6-row torso). Lower bodies supply seated
// and walking legs while keeping each character's identity unchanged across poses.
const CORES = {
  furry: [
    '.h......h.',
    '.hm....mh.',
    '.hhHhhHhh.',
    '.hsehhesh.',
    'hhSesseShh',
    '..ssddss..',
    '...ssss...',
    '..jjmmjj..',
    '.jjjmmjjj.',
    '.HjjjjjjH.',
    'hHjjjjjjHh',
    'hmjjjjjj..',
  ],
  schoolgirl: [
    ...HUMAN_FACE,
    '..nnnnnn..',
    '.wnnrrnnw.',
    '.wwnrrnww.',
    '.wwWwwWww.',
    '.swwwwwws.',
    '..nnnnnn..',
  ],
  doctor: [
    ...HUMAN_FACE,
    '..wvjjvw..',
    '.wwvjjvww.',
    '.wwvGvvww.',
    '.wwWjjWww.',
    '.swWjjWws.',
    '..wwjjww..',
  ],
  office: [
    ...HUMAN_FACE,
    '..jjwwjj..',
    '.jjjrrjjj.',
    '.jjjrrjjj.',
    '.jjwrrwjj.',
    '.sjjjjjjs.',
    '..jjjjjj..',
  ],
  elder: [
    '...ssss...',
    '..ssssss..',
    '..shsshs..',
    '..sesses..',
    '..SssssS..',
    '...hhhh...',
    '..jjwwjj..',
    '.jjjwwjjj.',
    '.jjjwwjjj.',
    '.jjjwwjjj.',
    '.sjjjjjjs.',
    '..jjjjjj..',
  ],
  jesus: [
    '..hhhhhh..',
    '.hhhhhhhh.',
    '.hhsssshh.',
    '.hsessesh.',
    '.hSssssSh.',
    '.hhhsshhh.',
    'hhHhhhhHhh',
    'hhwrrrwwhh',
    '.HwrrrwwH.',
    '.wwwrrrww.',
    '.swwwrrws.',
    '..wwwrrw..',
  ],
  programmer: [
    '..........',
    '..ssssss..',
    '..ssssss..',
    '..sesses..',
    '..geggeg..',
    '...ssss...',
    '..jqjjqj..',
    '.jjqjjqjj.',
    '.qqqqqqqq.',
    '.jjqjjqjj.',
    '.sqqqqqqs.',
    '..jjqjjq..',
  ],
  ol: [
    ...HUMAN_FACE,
    '..jjwwjj..',
    '.jjwwwwjj.',
    '.jjwwwwjj.',
    '.jjWwwWjj.',
    '.sjjwwjjs.',
    '..pppppp..',
  ],
  panda: [
    '.kk....kk.',
    '.kkwwwwkk.',
    '.wwwwwwww.',
    '.wkkwwkkw.',
    '.wSkwwkSw.',
    '..wwkkww..',
    '..jjjjjj..',
    '.kkjwwjkk.',
    '.kkwwwwkk.',
    '.kkwwwwkk.',
    '.kkWwwWkk.',
    '..kkkkkk..',
  ],
};

// Walking lower bodies (6 rows) keep the legs under the hips. The stride is shown
// by lifting one foot a pixel (walkA: left, walkB: right) between neutral frames
// (walkC), instead of splaying the legs apart.
const LOWER = {
  pants: {
    sit: ['..pppppp..', '..pp..pp..', '..pp..pp..', '..kk..kk..'],
    walkC: ['..pppppp..', '..pppppp..', '..pp..pp..', '..pp..pp..', '..pp..pp..', '..kk..kk..'],
    walkA: ['..pppppp..', '..pppppp..', '..pp..pp..', '..pp..pp..', '..kk..pp..', '......kk..'],
    walkB: ['..pppppp..', '..pppppp..', '..pp..pp..', '..pp..pp..', '..pp..kk..', '..kk......'],
  },
  sailor: {
    sit: ['.nnNnnNnn.', '..ss..ss..', '..nn..nn..', '..kk..kk..'],
    walkC: ['.nnNnnNnn.', '.nNnnnnNn.', '..ss..ss..', '..nn..nn..', '..nn..nn..', '..kk..kk..'],
    walkA: ['.nnNnnNnn.', '.nNnnnnNn.', '..ss..ss..', '..nn..nn..', '..kk..nn..', '......kk..'],
    walkB: ['.nnNnnNnn.', '.nNnnnnNn.', '..ss..ss..', '..nn..nn..', '..nn..kk..', '..kk......'],
  },
  skirt: {
    sit: ['..pppppp..', '..ss..ss..', '..ss..ss..', '..kk..kk..'],
    walkC: ['..pppppp..', '..pppppp..', '..ss..ss..', '..ss..ss..', '..ss..ss..', '..kk..kk..'],
    walkA: ['..pppppp..', '..pppppp..', '..ss..ss..', '..ss..ss..', '..kk..ss..', '......kk..'],
    walkB: ['..pppppp..', '..pppppp..', '..ss..ss..', '..ss..ss..', '..ss..kk..', '..kk......'],
  },
  robe: {
    sit: ['..wwwrrw..', '..wWwwrw..', '.wwWwwWww.', '..kk..kk..'],
    walkC: ['..wwwrrw..', '..wWwwrw..', '..wWwwWw..', '.wwWwwWww.', '.wwWwwWww.', '..kk..kk..'],
    walkA: ['..wwwrrw..', '..wWwwrw..', '..wWwwWw..', '.wwWwwWww.', '.wwWwwWww.', '......kk..'],
    walkB: ['..wwwrrw..', '..wWwwrw..', '..wWwwWw..', '.wwWwwWww.', '.wwWwwWww.', '..kk......'],
  },
};

const HAIR = {
  short: ['..hhhhhh..', '.hhhhhhhh.', '.hhHhhHhh.', '.h......h.', '.H......H.'],
  swept: ['...hhhhh..', '..hhhhhhh.', '.hhhhh.hh.', '.hh.....h.', '.H......H.'],
  curly: ['.hh.hh.hh.', 'hhhhhhhhhh', 'hhHhhHhhHh', 'hH......Hh', '.H......H.'],
  bob: ['..hhhhhh..', '.hhhhhhhh.', '.hh.hh.hh.', '.h......h.', '.h......h.', '.hh....hh.', '.HH....HH.'],
  long: [
    '..hhhhhh..', '.hhhhhhhh.', '.hh.hh.hh.', '.h......h.', '.h......h.',
    '.hh....hh.', 'hh......hh', 'hH......Hh', 'H........H', 'H........H',
  ],
  ponytail: [
    '..hhhhh...', '.hhhhhhh..', '.hh.hh.hrh', '.h......hh',
    '.H......Hh', '........Hh', '.........h', '.........H',
  ],
  receding: ['..........', '.hh....hh.', '.h......h.', '.hh....hh.', '.H......H.'],
  tuft: ['..........', '....hh....', '...hHh....'],
};

const PALETTE = {
  h: 'var(--hair)',
  H: 'var(--hair-shade)',
  s: 'var(--skin)',
  S: 'var(--cheek)',
  j: 'var(--top)',
  p: 'var(--bottoms)',
  q: 'var(--plaid)',
  n: '#283e63',
  N: '#1c2d4a',
  r: '#d6453d',
  w: '#f7f4ec',
  W: '#dad5c9',
  v: '#34394a',
  g: '#58677a',
  G: '#b8d7e8',
  m: '#f2e2ce',
  d: '#362a2a',
  e: '#231d21',
  k: PAL.k,
};

const HAIR_PALETTE = { h: 'var(--hair)', H: 'var(--hair-shade)', r: '#d6453d' };
const ACCESSORIES = { b: 'var(--backpack)' };

/** @param {string[]} rows @param {Record<string, string>} [palette] */
function raster(rows, palette = PALETTE) {
  if (!rows.every(row => row.length === CHAR_W)) throw new Error(`Character rows must be ${CHAR_W} pixels wide`);
  return new Pix(CHAR_W, rows.length).sprite(0, 0, rows, palette).svg();
}

/** One shared SVG defs block; render people with <use href="#role-pose"/>. */
export function characterDefinitions() {
  const defs = [];
  for (const [role, rows] of Object.entries(CORES)) {
    defs.push(`<g id="char-core-${role}">${raster(rows)}</g>`);
  }
  for (const [kind, poses] of Object.entries(LOWER)) {
    for (const [pose, rows] of Object.entries(poses)) {
      defs.push(`<g id="char-${kind}-${pose}">${raster(rows)}</g>`);
    }
  }
  for (const [name, rows] of Object.entries(HAIR)) {
    defs.push(`<g id="hair-${name}">${raster(rows, HAIR_PALETTE)}</g>`);
  }
  defs.push(`<g id="char-hairstyle">${Object.keys(HAIR).map(name => `<use href="#hair-${name}" opacity="var(--hair-${name})"/>`).join('')}</g>`);
  // Bags sit at the outer columns, clear of ties, the stethoscope and sailor collar.
  defs.push(`<g id="char-accessories">${raster([
    '..........', '..........', '..........', '..........', '..........', '..........', '..........',
    'b........b', 'b........b', 'b........b', 'b........b',
  ], ACCESSORIES)}<path fill="var(--tote)" d="M1 10h1v2h-1zM0 11h3v3h-3z"/><path fill="var(--case)" d="M8 10h1v2h-1zM7 11h3v3h-3z"/><path fill="var(--clasp)" d="M8 12h1v1h-1z"/></g>`);
  for (const role of ROLES) {
    const kind = role === 'schoolgirl' ? 'sailor' : role === 'ol' ? 'skirt' : role === 'jesus' ? 'robe' : 'pants';
    for (const pose of ['sit', 'walkC', 'walkA', 'walkB']) {
      defs.push(`<g id="${role}-${pose}"><use href="#char-core-${role}"/><use href="#char-${kind}-${pose}" y="${CHAR_CORE_H}"/><use href="#char-accessories"/><use href="#char-hairstyle"/></g>`);
    }
  }
  return `<defs>${defs.join('')}</defs>`;
}

function resolveHairColor(role, requested) {
  const allowed = ROLE_TRAITS[role].hairColors;
  if (role === 'panda') return '#1c1c1f';
  if (role === 'elder') return allowed.includes(requested) ? requested : allowed[0];
  if (role === 'furry') {
    if (allowed.includes(requested)) return requested;
    return ['#583a2e', '#82776d', '#3c2d25'].includes(requested) ? '#8b7566' : '#7c8992';
  }
  return requested ?? allowed[0];
}

/** Inherited colour slots keep instances small and enforce per-role trait rules. */
export function characterStyle(look = {}) {
  const role = look.role ?? (look.sailor ? 'schoolgirl' : 'office');
  if (!ROLES.includes(role)) throw new Error(`Unknown character role: ${role}`);
  const traits = ROLE_TRAITS[role];
  const hairstyle = look.hairstyle ?? traits.hairstyles[0];
  if (!traits.hairstyles.includes(hairstyle)) {
    throw new Error(`Unsupported hairstyle "${hairstyle}" for role "${role}"`);
  }
  const hair = resolveHairColor(role, look.hair);
  const skin = role === 'furry' ? '#f0e2cc' : role === 'panda' ? '#f7f4ec' : look.skin ?? '#f2c9a2';
  const rosy = ['schoolgirl', 'ol', 'panda', 'furry'].includes(role);
  const cheek = rosy ? '#f0a4a0' : WARM_CHEEKS[skin] ?? '#dfaa8e';
  const top = look.top ?? '#548d74';
  const colors = {
    hair,
    'hair-shade': HAIR_SHADES[hair] ?? '#1f1b1d',
    skin,
    cheek,
    top,
    bottoms: role === 'schoolgirl' ? '#283e63' : role === 'panda' ? PAL.k : look.bottoms ?? '#34495f',
    plaid: '#3f4556',
    backpack: look.accessory === 'backpack' ? top : 'transparent',
    tote: look.accessory === 'tote' || role === 'ol' ? top : 'transparent',
    case: role === 'office' ? '#875d3a' : 'transparent',
    clasp: role === 'office' ? '#dfba6e' : 'transparent',
  };
  const overlay = role === 'jesus' || role === 'panda' ? null : hairstyle;
  for (const name of Object.keys(HAIR)) colors[`hair-${name}`] = overlay === name ? '1' : '0';
  return Object.entries(colors).map(([key, value]) => `--${key}:${value}`).join(';');
}
