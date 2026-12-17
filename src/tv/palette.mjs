export const C = {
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

/**
 * Plain colour schemes for the diesel railcar; none carries lettering or an
 * operator mark. `upper`/`lower` are the window band and skirt, `stripe` the
 * thin line between them, and the `S` variants their shaded edges and frames.
 */
export const LIVERIES = {
  seaside: { upper: C.ivory, upperS: C.ivoryS, stripe: C.stripe, lower: C.blue, lowerS: C.blueS },
  vermilion: { upper: '#d8532c', upperS: '#a93b1c', stripe: '#8f2f17', lower: '#d8532c', lowerS: '#a93b1c' },
  express: { upper: '#efe3c4', upperS: '#cdbf9c', stripe: '#a93b1c', lower: '#d8532c', lowerS: '#a93b1c' },
  emerald: { upper: '#efe9d4', upperS: '#cbc5ac', stripe: '#1d6b4a', lower: '#3fa26f', lowerS: '#2c7f55' },
  canary: { upper: '#f4d35a', upperS: '#c19a2c', stripe: '#8a6a1c', lower: '#f4d35a', lowerS: '#c19a2c' },
};
export const LIVERY_NAMES = Object.keys(LIVERIES);

// Sprite palette (one character per colour).
export const PAL = {
  h: '#2a221e', H: '#5a3a26', y: '#cfcfca', s: '#f2c9a2', S: '#d6a37c', e: '#2a221e',
  j: '#d4493a', J: '#a3342a', b: '#eb9a33', B: '#b96d1d', p: '#34495f', k: '#1c1c1f',
  t: '#dcc48e', T: '#b39a63', g: '#808c97', G: '#626d77', q: '#4b4b4f',
  v: '#4f8b5b', w: '#f5f2e9', W: '#cfcabd', c: '#bf3a2d',
  z: '#ffffff', Z: '#2f3d57', m: '#62656b', M: '#8f9297', u: '#fafaf5', U: '#6b7078',
  o: C.cloud, O: C.cloudS,
};

