import test from 'node:test';
import assert from 'node:assert/strict';
import { createStory, personAt, trainAt } from '../scripts/lib/tv/story.mjs';
import { SEATS, POSTS, BENCHES, DOOR_FEET_Y, TRAIN_L, SW } from '../scripts/lib/tv/layout.mjs';
import { ROLES, ROLE_TRAITS } from '../scripts/lib/tv/characters.mjs';
import { LIVERY_NAMES } from '../scripts/lib/tv/palette.mjs';

for (const seed of [0, 1, 7, 40, 20261216, 0xffffffff]) test(`story invariants for seed ${seed}`, () => {
  const story = createStory(seed);
  assert.equal(story.period, 263);
  assert.equal(story.episodes.length, 8);
  assert.ok(story.settledAt < story.period);
  assert.deepEqual(story.finalSeats, story.initialSeats);
  assert.ok(story.people.some(p => p.look.sailor));
  assert.deepEqual([...new Set(story.people.map(p => p.look.role))].sort(), [...ROLES].sort());
  assert.ok(story.people.every(p => {
    const traits = ROLE_TRAITS[p.look.role];
    return p.look.accessory !== 'hat'
      && traits.hairstyles.includes(p.look.hairstyle)
      && traits.hairColors.includes(p.look.hair);
  }));
  const occupied = [...story.initialSeats];
  for (const change of story.seatEvents) {
    if (change.id === null) assert.notEqual(occupied[change.seat], null);
    else {
      assert.equal(occupied[change.seat], null);
      assert.ok(!occupied.includes(change.id));
    }
    occupied[change.seat] = change.id;
  }
  assert.deepEqual(occupied, story.initialSeats);
  for (const person of story.people) {
    assert.deepEqual(personAt(person, 0), personAt(person, story.period));
    assert.ok(person.keys.every((k, i) => i === 0 || k.time >= person.keys[i - 1].time));
    for (let t = 0; t <= story.period; t += 0.125) {
      const state = personAt(person, t);
      if (state) assert.ok(Number.isInteger(state.x) && Number.isInteger(state.feet));
    }
  }
  for (const e of story.episodes) {
    // One railcar, fully on screen at its stop, so it leaves exactly as it arrived.
    assert.ok(LIVERY_NAMES.includes(e.livery));
    if (e.id) assert.notEqual(e.livery, story.episodes[e.id - 1].livery);
    assert.equal(e.width, TRAIN_L);
    assert.ok(e.stopX >= 0 && e.stopX + e.width <= SW);
    const doors = [15, 132].map(x => e.stopX + (e.direction === -1 ? x : e.width - 1 - x));
    assert.ok(doors.includes(e.passage));
    // Ten-pixel chibi sprites (x - 5 .. x + 4) fit between posts and benches at the boarding lane.
    assert.ok(POSTS.every(x => e.passage + 4 < x - 2 || e.passage - 5 > x + 4));
    assert.ok(BENCHES.every(([a, b]) => e.passage + 4 < a || e.passage - 5 > b));
    for (let t = e.arrival; t < e.end; t += 0.1) assert.ok(Number.isInteger(trainAt(e, t)));
    const reserved = story.reservations.filter(r => r.episode === e.id).sort((a, b) => a.start - b.start);
    reserved.forEach((r, i) => {
      assert.ok(r.start >= e.open && r.end <= e.close);
      if (i) assert.ok(r.start >= reserved[i - 1].end);
    });
    for (const j of story.journeys.filter(j => j.episode === e.id)) {
      assert.ok(j.start >= e.open && j.end <= e.close);
      const atDoor = j.kind === 'board' ? j.route.at(-1) : j.route[0];
      assert.deepEqual(atDoor, [e.passage, DOOR_FEET_Y]);
      const seat = j.kind === 'board' ? j.fromSeat : j.toSeat;
      assert.ok(SEATS.includes(SEATS[seat]));
    }
  }
});

test('walkers step on a steady 8 fps four-frame cycle at four pixels per frame', () => {
  const story = createStory(40), cycle = ['walkC', 'walkA', 'walkC', 'walkB'];
  let frames = 0;
  for (const person of story.people) {
    let previous = null;
    for (let n = 0; n < story.period * 8; n++) {
      const state = personAt(person, n / 8);
      if (state?.pose.startsWith('walk')) {
        assert.equal(state.pose, cycle[n % 4]);
        const moved = previous && previous.pose.startsWith('walk') ? Math.hypot(state.x - previous.x, state.feet - previous.feet) : null;
        if (moved !== null && moved > 0) assert.ok(moved <= 4, `jump of ${moved}px`);
        frames++;
      }
      previous = state;
    }
  }
  assert.ok(frames > 300);
});

test('many generated stories fit their period and offer train variety', () => {
  const variants = new Set(), liveries = new Set();
  for (let seed = 0; seed < 200; seed++) {
    const story = createStory(seed);
    assert.ok(story.settledAt < 263);
    for (const e of story.episodes) variants.add(e.direction);
    for (const e of story.episodes) liveries.add(e.livery);
  }
  assert.equal(variants.size, 2);
  assert.deepEqual([...liveries].sort(), [...LIVERY_NAMES].sort());
  assert.deepEqual(createStory(40), createStory(40));
  assert.notDeepEqual(createStory(40), createStory(41));
});
