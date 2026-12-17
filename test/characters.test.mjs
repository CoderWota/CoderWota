import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAR_W, CHAR_CORE_H, CHAR_SIT_H, CHAR_WALK_H,
  ROLES, ROLE_TRAITS, characterDefinitions, characterStyle,
} from '../scripts/lib/tv/characters.mjs';
import { SPRITES } from '../scripts/lib/tv/sprites.mjs';

const POSES = ['sit', 'walkC', 'walkA', 'walkB'];
const LOOK = { hair: '#583a2e', skin: '#bd8664', top: '#ce5143', bottoms: '#34495f', accessory: 'none', sailor: false };
const defs = characterDefinitions();
const groups = new Map([...defs.matchAll(/<g id="([^"]+)">([\s\S]*?)<\/g>/g)].map(([, id, body]) => [id, body]));
const styleOf = (look) => Object.fromEntries(characterStyle(look).split(';').map(pair => pair.split(':')));

// Reconstruct exactly what a <use> instance paints, including recursive shared
// definitions, inherited palette slots, translation and transparent overlays.
function reconstruct(role, pose, overrides = {}) {
  const height = pose === 'sit' ? CHAR_SIT_H : CHAR_WALK_H;
  const pixels = Array.from({ length: height }, () => Array(CHAR_W).fill(null));
  const colors = styleOf({ ...LOOK, ...overrides, role });
  function paint(id, dy = 0, ancestors = []) {
    assert.ok(groups.has(id), `Missing shared definition ${id}`);
    assert.ok(!ancestors.includes(id), `Recursive use ${id}`);
    for (const match of groups.get(id).matchAll(/<path fill="([^"]+)" d="([^"]+)"\/>|<use href="#([^"]+)"(?: y="(\d+)")?(?: opacity="var\(([^)]+)\)")?\/>/g)) {
      const [, fill, path, use, yOffset, opacitySlot] = match;
      if (use) {
        if (opacitySlot && colors[opacitySlot] === '0') continue;
        paint(use, dy + Number(yOffset ?? 0), [...ancestors, id]);
        continue;
      }
      const color = fill.startsWith('var(') ? colors[fill.slice(4, -1)] : fill;
      assert.ok(color, `Unresolved colour ${fill}`);
      assert.match(color, /^(?:#[\da-f]{6}|transparent)$/i);
      const rectangles = [...path.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z/g)];
      assert.equal(rectangles.map(([part]) => part).join(''), path, 'Unsupported or fractional path');
      for (const [, a, b, c, d, e] of rectangles) {
        const [x, y, w, h] = [a, b, c, d].map(Number);
        assert.equal(w, Number(e));
        assert.ok(w > 0 && h > 0);
        assert.ok(x >= 0 && x + w <= CHAR_W && y + dy >= 0 && y + dy + h <= height,
          `${id} paints outside ${CHAR_W}×${height}`);
        if (color === 'transparent') continue;
        for (let yy = y + dy; yy < y + dy + h; yy++) {
          for (let xx = x; xx < x + w; xx++) pixels[yy][xx] = color;
        }
      }
    }
  }
  paint(`${role}-${pose}`);
  return pixels;
}

test('only the nine approved roles exist and legacy character sprites are removed', () => {
  assert.deepEqual(ROLES, ['furry', 'schoolgirl', 'doctor', 'office', 'elder', 'jesus', 'programmer', 'ol', 'panda']);
  for (const legacy of ['sit', 'stand', 'walkA', 'walkB', 'elder', 'doze', 'reader', 'readerTurn']) {
    assert.equal(Object.hasOwn(SPRITES, legacy), false, `Legacy character sprite ${legacy} still present`);
  }
  assert.ok(defs.startsWith('<defs>') && defs.endsWith('</defs>'));
  const ids = [...defs.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(groups.size, ids.length);
  for (const role of ROLES) for (const pose of POSES) {
    const body = groups.get(`${role}-${pose}`);
    assert.ok(body, `${role}-${pose} is missing`);
    assert.doesNotMatch(body, /<path|<rect/, 'Public poses should reuse shared artwork');
    assert.equal([...body.matchAll(/<use /g)].length, 4);
    assert.ok(body.includes(`href="#char-core-${role}"`));
  }
  for (const [, reference] of defs.matchAll(/href="#([^"]+)"/g)) assert.ok(groups.has(reference));
  assert.ok(Buffer.byteLength(defs) < 20 * 1024, `${Buffer.byteLength(defs)} bytes exceeds definition budget`);
  assert.doesNotMatch(defs, /<text|<script|<image|onload|https?:|orc-/i);
  assert.equal(defs, characterDefinitions());
});

test('all poses reconstruct on their 10px chibi integer grid and keep feet anchored', () => {
  for (const role of ROLES) for (const pose of POSES) {
    const pixels = reconstruct(role, pose);
    assert.equal(pixels.length, pose === 'sit' ? CHAR_SIT_H : CHAR_WALK_H);
    assert.ok(pixels.flat().filter(Boolean).length > 85, `${role}-${pose} is too sparse`);
    assert.ok(pixels[0].some(Boolean), `${role}-${pose} loses its head`);
    assert.ok(pixels.at(-1).some(color => color === '#1c1c1f'), `${role}-${pose} loses its feet`);
    assert.ok(pixels.every(row => row.length === CHAR_W));
  }
});

test('identity and costume are consistent across poses, with a natural lifted-foot stride', () => {
  const silhouettes = new Set();
  const dark = '#1c1c1f';
  for (const role of ROLES) {
    const [sit, walkC, walkA, walkB] = POSES.map(pose => reconstruct(role, pose));
    assert.deepEqual(sit.slice(0, CHAR_CORE_H), walkA.slice(0, CHAR_CORE_H), `${role}: seated identity changes`);
    for (const frame of [walkC, walkB]) {
      assert.deepEqual(walkA.slice(0, CHAR_CORE_H), frame.slice(0, CHAR_CORE_H), `${role}: walking identity changes`);
    }
    const legs = frame => frame.slice(CHAR_CORE_H);
    assert.notDeepEqual(legs(walkA), legs(walkC), `${role}: left-lift frame equals the neutral frame`);
    assert.notDeepEqual(legs(walkB), legs(walkC), `${role}: right-lift frame equals the neutral frame`);
    assert.notDeepEqual(legs(walkA), legs(walkB), `${role}: walking stride is static`);
    // Legs stay under the hips: the feet row never splays outside columns 2..7.
    for (const frame of [walkC, walkA, walkB]) {
      const feet = frame.at(-1);
      assert.ok([0, 1, 8, 9].every(x => !feet[x]), `${role}: feet splay outside the hips`);
    }
    // Exactly one foot touches the ground per lifted frame: left lifts in A, right in B.
    const grounded = (frame, columns) => columns.some(x => frame.at(-1)[x] === dark);
    assert.ok(grounded(walkC, [2, 3]) && grounded(walkC, [6, 7]), `${role}: neutral feet are not both down`);
    assert.ok(!grounded(walkA, [2, 3]) && grounded(walkA, [6, 7]), `${role}: walkA must lift the left foot`);
    assert.ok(grounded(walkB, [2, 3]) && !grounded(walkB, [6, 7]), `${role}: walkB must lift the right foot`);
    silhouettes.add(JSON.stringify(sit));
  }
  assert.equal(silhouettes.size, ROLES.length);
});

test('every character exhibits its defining cute visual traits', () => {
  for (const pose of POSES) {
    const furry = reconstruct('furry', pose);
    assert.equal(furry[0][1], '#8b7566'); // Pointed wolf ears.
    assert.equal(furry[0][8], '#8b7566');
    assert.equal(furry[1][2], '#f2e2ce'); // Inner ear.
    assert.equal(furry[1][4], '#8b7566'); // Forelock tuft.
    assert.equal(furry[5][2], '#f0e2cc'); // Cream muzzle.
    assert.equal(furry[5][4], '#362a2a'); // Wolf button nose.
    assert.equal(furry[11][0], '#8b7566'); // Fluffy wolf tail.
    assert.equal(furry[11][1], '#f2e2ce'); // Cream tail tip.

    const schoolgirl = reconstruct('schoolgirl', pose);
    assert.equal(schoolgirl[6][2], '#283e63'); // Navy sailor collar.
    assert.equal(schoolgirl[8][2], '#f7f4ec'); // White blouse.
    assert.equal(schoolgirl[7][4], '#d6453d'); // Red sailor ribbon.
    assert.equal(schoolgirl[12][2], '#283e63'); // Pleated navy skirt.
    assert.equal(schoolgirl[pose === 'sit' ? 14 : 15][2], '#283e63'); // Navy socks.

    const doctor = reconstruct('doctor', pose);
    assert.equal(doctor[7][1], '#f7f4ec'); // White lab coat.
    assert.equal(doctor[7][3], '#34394a'); // Stethoscope tubing.
    assert.equal(doctor[8][4], '#b8d7e8'); // Silver chestpiece.
    assert.ok(!doctor.flat().includes('#d6453d'), 'Doctor coat has no red cross');

    const office = reconstruct('office', pose);
    assert.equal(office[7][4], '#d6453d'); // Red tie.
    assert.equal(office[10][8], '#875d3a'); // Briefcase handle.
    assert.equal(office[12][9], '#875d3a'); // Briefcase body.
    assert.equal(office[12][8], '#dfba6e'); // Briefcase clasp.

    const elder = reconstruct('elder', pose);
    assert.equal(elder[0][3], LOOK.skin); // Gentle receding dome.
    assert.equal(elder[1][1], '#e6e8ec'); // Bright silver-white hair.
    assert.equal(elder[5][4], '#e6e8ec'); // Silver-white mustache.

    const jesus = reconstruct('jesus', pose);
    assert.equal(jesus[0][2], LOOK.hair); // Long hair.
    assert.equal(jesus[6][4], LOOK.hair); // Beard.
    assert.equal(jesus[7][4], '#d6453d'); // Diagonal red shawl.
    assert.equal(jesus[12][2], '#f7f4ec'); // Light robe.

    const programmer = reconstruct('programmer', pose);
    assert.equal(programmer[4][2], '#58677a'); // Pixel glasses frame.
    assert.equal(programmer[3][3], '#231d21'); // Eyes visible behind glasses.
    assert.equal(programmer[7][3], '#3f4556'); // Vertical plaid.
    assert.equal(programmer[8][2], '#3f4556'); // Horizontal plaid.
    assert.equal(programmer[7][2], LOOK.top);

    const ol = reconstruct('ol', pose);
    assert.equal(ol[7][3], '#f7f4ec'); // White blouse.
    assert.equal(ol[12][4], LOOK.bottoms); // Pencil skirt.
    assert.equal(ol[12][0], LOOK.top); // Tote bag.

    const panda = reconstruct('panda', pose);
    assert.equal(panda[0][1], '#1c1c1f'); // Round black ears.
    assert.equal(panda[0][8], '#1c1c1f');
    assert.equal(panda[0][4], null); // No forehead tuft above panda head.
    assert.equal(panda[2][2], '#f7f4ec'); // Chubby white face.
    assert.equal(panda[3][2], '#1c1c1f'); // Black eye patches.
    assert.equal(panda[3][7], '#1c1c1f');
    assert.equal(panda[4][2], '#f0a4a0'); // Cute rosy cheeks.
    assert.equal(panda[12][4], '#1c1c1f'); // Black panda legs.
  }
});

test('palette traits change visible pixels and enforce role hair-color rules', () => {
  for (const role of ROLES) {
    for (const pose of POSES) {
      const original = reconstruct(role, pose);
      // The sailor uniform and Jesus's robe keep fixed traditional colors across looks.
      if (!['schoolgirl', 'jesus'].includes(role)) assert.notDeepEqual(original, reconstruct(role, pose, { top: '#548d74' }), `${role}: top trait is invisible`);
      if (!['elder', 'panda'].includes(role)) {
        assert.notDeepEqual(original, reconstruct(role, pose, { hair: '#292529' }), `${role}: hair trait is invisible`);
      }
      if (!['furry', 'panda'].includes(role)) {
        assert.notDeepEqual(original, reconstruct(role, pose, { skin: '#efd4b9' }), `${role}: skin trait is invisible`);
      }
      if (!['schoolgirl', 'jesus', 'panda'].includes(role)) {
        assert.notDeepEqual(original, reconstruct(role, pose, { bottoms: '#646e5c' }), `${role}: bottoms trait is invisible`);
      }
    }
  }
  assert.equal(styleOf({ role: 'furry', hair: '#292529' })['--hair'], '#7c8992');
  assert.equal(styleOf({ role: 'furry', hair: '#583a2e' })['--hair'], '#8b7566');
  assert.equal(styleOf({ role: 'elder', hair: '#292529' })['--hair'], '#e6e8ec');
  assert.equal(styleOf({ role: 'elder', hair: '#d7dce2' })['--hair'], '#d7dce2');
  assert.equal(styleOf({ role: 'schoolgirl', bottoms: '#ff00ff' })['--bottoms'], '#283e63');
  assert.equal(styleOf({ role: 'panda', bottoms: '#ff00ff' })['--bottoms'], '#1c1c1f');
  assert.throws(() => characterStyle({ role: 'orc' }), /Unknown character role/);
  assert.ok(!characterStyle().includes('undefined'));
});

test('backpack and tote options paint visible accessories without headwear', () => {
  for (const pose of POSES) {
    const plain = reconstruct('programmer', pose);
    for (const accessory of ['backpack', 'tote']) {
      const dressed = reconstruct('programmer', pose, { accessory });
      assert.notDeepEqual(dressed, plain);
      assert.deepEqual(dressed.slice(0, 6), plain.slice(0, 6));
    }
  }
  assert.notEqual(styleOf({ role: 'ol', accessory: 'none' })['--tote'], 'transparent');
  assert.notEqual(styleOf({ role: 'office', accessory: 'none' })['--case'], 'transparent');
  assert.doesNotMatch(defs, /--hat/);
  assert.doesNotMatch(characterStyle({ role: 'office', accessory: 'hat' }), /--hat/);
});

test('per-role hairstyles visibly differ, preserve eyes, and reject disallowed styles', () => {
  for (const role of ROLES) {
    const allowed = ROLE_TRAITS[role].hairstyles;
    const silhouettes = new Set();
    for (const hairstyle of allowed) {
      const sit = reconstruct(role, 'sit', { hairstyle });
      silhouettes.add(JSON.stringify(sit.slice(0, 10)));
      for (const pose of POSES) {
        const pixels = reconstruct(role, pose, { hairstyle });
        assert.deepEqual(pixels.slice(0, CHAR_CORE_H), sit.slice(0, CHAR_CORE_H));
        if (!['panda'].includes(role)) {
          assert.equal(pixels[3][3], '#231d21', `${role} (${hairstyle}) left eye covered`);
          assert.equal(pixels[3][6], '#231d21', `${role} (${hairstyle}) right eye covered`);
        }
      }
    }
    assert.equal(silhouettes.size, allowed.length, `${role} hairstyles should visibly differ`);
  }
  assert.throws(() => characterStyle({ role: 'schoolgirl', hairstyle: 'curly' }), /Unsupported hairstyle/);
  assert.throws(() => characterStyle({ role: 'jesus', hairstyle: 'short' }), /Unsupported hairstyle/);
  assert.throws(() => characterStyle({ role: 'elder', hairstyle: 'long' }), /Unsupported hairstyle/);
  assert.throws(() => characterStyle({ role: 'panda', hairstyle: 'tuft' }), /Unsupported hairstyle/);
  assert.throws(() => characterStyle({ role: 'office', hairstyle: 'ponytail' }), /Unsupported hairstyle/);
  assert.throws(() => characterStyle({ role: 'doctor', hairstyle: 'missing' }), /Unsupported hairstyle/);
});
