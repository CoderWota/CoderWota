import { rng } from '../core/rng.mjs';
import { ROLES, ROLE_TRAITS } from './characters.mjs';
import { LIVERY_NAMES } from './palette.mjs';
import { STORY_PERIOD, SEATS, PASSAGES, WALK_Y, DOOR_FEET_Y, TRAIN_L, SW } from './layout.mjs';

/** @typedef {{role:string, hair:string, hairstyle:string, skin:string, top:string, bottoms:string, accessory:string, sailor:boolean}} Look */
/** @typedef {{time:number, x:number, feet:number, pose:string, walk?:boolean}} Key */
/** @typedef {{id:number, look:Look, habit:string, keys:Key[]}} Person */
/** @typedef {{id:number, livery:string, direction:number, width:number, stopX:number, passage:number, arrival:number, stop:number, open:number, close:number, depart:number, end:number}} Episode */
// Walking speed in pixels per second: a whole number of pixels per 1/8 s walk frame.
const SPEED = 32;
/** Walk frames per second, shared with the renderer's sampling rate. */
export const WALK_FPS = 8;
// Front-facing cycle: feet together, left foot lifted, feet together, right foot lifted.
const WALK_CYCLE = ['walkC', 'walkA', 'walkC', 'walkB'];
const HABITS = ['doze', 'read', 'phone', 'legs', 'look'];
const distance = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
const duration = (route) => route.slice(1).reduce((sum, p, i) => sum + distance(route[i], p) / SPEED, 0);

function look(random, role) {
  const traits = ROLE_TRAITS[role];
  return {
    role,
    hair: random.pick(traits.hairColors),
    skin: random.pick(['#f2c9a2', '#d6a37c', '#bd8664', '#efd4b9']),
    top: random.pick(['#ce5143', '#548d74', '#6d85b0', '#d4ac60', '#91759d']),
    bottoms: random.pick(['#34495f', '#43434e', '#646e5c']),
    hairstyle: random.pick(traits.hairstyles),
    accessory: random.pick(['backpack', 'tote', 'none']),
    sailor: role === 'schoolgirl',
  };
}

/** Plain data only: renderers sample this schedule without making random choices. */
export function createStory(seed = 40) {
  const random = rng(seed), people = [], episodes = [], journeys = [], seatEvents = [], reservations = [];
  const seats = Array(SEATS.length).fill(null);
  let roleBag = random.shuffle(ROLES.filter(role => role !== 'schoolgirl'));
  const person = (seat = null, sailor = false, forcedRole = null) => {
    const id = people.length;
    if (!roleBag.length) roleBag = random.shuffle(ROLES);
    const role = forcedRole ?? (sailor ? 'schoolgirl' : roleBag.pop());
    people.push({ id, look: look(random, role), habit: role === 'elder' ? 'doze' : random.pick(HABITS), keys: [
      { time: 0, x: seat === null ? -20 : SEATS[seat], feet: 97, pose: seat === null ? 'hidden' : 'sit' },
    ] });
    return id;
  };
  const initialCount = random.int(2, 4);
  const selected = [0, ...random.shuffle([1, 2, 3, 4, 5, 6]).slice(0, initialCount - 1)];
  selected.forEach((s, i) => { seats[s] = person(s, i === 0); });
  const initialSeats = [...seats];

  /**
   * @param {number} id
   * @param {number} start
   * @param {Array<[number, number]>} route
   * @param {{ kind?: string, episode?: number|null, fromSeat?: number|null, toSeat?: number|null }} [options]
   */
  const move = (id, start, route, { kind, episode = null, fromSeat = null, toSeat = null } = {}) => {
    const keys = people[id].keys;
    let at = start;
    route.forEach(([x, feet], i) => {
      if (i) at += distance(route[i - 1], route[i]) / SPEED;
      keys.push({ time: at, x, feet, pose: 'walk', walk: i < route.length - 1 });
    });
    keys.at(-1).pose = toSeat === null ? 'hidden' : 'sit';
    journeys.push({ id, start, end: at, route, kind, episode, fromSeat, toSeat });
    if (fromSeat !== null) {
      seats[fromSeat] = null;
      seatEvents.push({ time: start, seat: fromSeat, id: null });
    }
    if (toSeat !== null) {
      seats[toSeat] = id;
      seatEvents.push({ time: at, seat: toSeat, id });
    }
    return at;
  };

  let cursor = 0;
  for (let i = 0; i < 8; i++) {
    const quiet = random.int(2, 4), arriving = random.int(6, 7), dwell = random.int(8, 9), departing = random.int(6, 7);
    const occupied = seats.map((id, seat) => ({ id, seat })).filter(p => p.id !== null);
    const boarder = occupied.length && random.chance(0.8) ? random.pick(occupied) : null;
    const passage = boarder ? (SEATS[boarder.seat] < 90 ? PASSAGES[0] : PASSAGES[1]) : random.pick(PASSAGES);
    // A single railcar: it leaves exactly as it arrived and is fully on screen while stopped.
    const width = TRAIN_L, direction = random.chance(0.5) ? -1 : 1;
    const doors = [15, TRAIN_L - 16];
    const aligned = doors.map(x => direction === -1 ? x : width - 1 - x).sort((a, b) => Math.abs(passage - a - 24) - Math.abs(passage - b - 24))[0];
    const arrival = cursor + quiet, stop = arrival + arriving, depart = stop + dwell;
    // Each visit brings a different colour scheme from the one before it.
    const livery = random.pick(LIVERY_NAMES.filter(name => name !== episodes.at(-1)?.livery));
    const episode = { id: i, livery, direction, width, passage, stopX: passage - aligned, arrival, stop, open: stop + 0.4, close: depart - 0.4, depart, end: depart + departing };
    episodes.push(episode);
    let slot = episode.open + 0.15;
    const reserve = (id, route, action) => {
      const end = slot + duration(route);
      if (end > episode.close - 0.15) return false;
      reservations.push({ episode: i, passage, start: slot, end, id });
      move(id, slot, route, { ...action, episode: i });
      slot = end + 0.35;
      return true;
    };
    if (boarder) {
      const x = SEATS[boarder.seat];
      reserve(boarder.id, [[x, 97], [x, WALK_Y], [passage, WALK_Y], [passage, DOOR_FEET_Y]], { kind: 'board', fromSeat: boarder.seat });
    }
    const alighting = random.int(0, 2);
    for (let j = 0; j < alighting; j++) {
      if (seats.filter(id => id !== null).length >= 5) break;
      const free = seats.map((id, seat) => id === null ? seat : null).filter(s => s !== null).sort((a, b) => Math.abs(SEATS[a] - passage) - Math.abs(SEATS[b] - passage));
      if (!free.length) break;
      const seat = free[0], x = SEATS[seat], route = [[passage, DOOR_FEET_Y], [passage, WALK_Y], [x, WALK_Y], [x, 97]];
      if (slot + duration(route) > episode.close - 0.15) break;
      const id = person(null, random.chance(0.18));
      reserve(id, route, { kind: 'alight', toSeat: seat });
    }
    cursor = episode.end;
    // A quiet crossing remains on the foreground lane, clear of the benches.
    if (i % 3 === 1) {
      const id = person();
      move(id, cursor - 5, [[SW + 8, WALK_Y + 2], [-12, WALK_Y + 2]], { kind: 'cross' });
    }
  }

  // Every role gets a cameo in the empty-track interval, even if it was not
  // selected to ride a train. Further seeds still vary looks and visit order.
  const missing = random.shuffle(ROLES.filter(role => !people.some(p => p.look.role === role)));
  for (const role of missing) {
    const id = person(null, false, role);
    cursor = move(id, cursor + 0.3, [[SW + 8, WALK_Y + 2], [-12, WALK_Y + 2]], { kind: 'cross' });
  }

  // Reconcile identities while the track is empty; no reset cuts are needed.
  cursor += 1;
  for (let seat = 0; seat < seats.length; seat++) {
    const id = seats[seat];
    if (id !== null && id !== initialSeats[seat]) {
      const x = SEATS[seat], exit = x < SW / 2 ? -12 : SW + 8;
      cursor = move(id, cursor, [[x, 97], [x, WALK_Y], [exit, WALK_Y]], { kind: 'leave', fromSeat: seat }) + 0.25;
    }
  }
  for (let seat = 0; seat < seats.length; seat++) {
    const id = initialSeats[seat];
    if (id !== null && seats[seat] !== id) {
      const x = SEATS[seat], entry = x < SW / 2 ? -12 : SW + 8;
      cursor = move(id, cursor, [[entry, WALK_Y], [x, WALK_Y], [x, 97]], { kind: 'enter', toSeat: seat }) + 0.25;
    }
  }
  if (cursor > STORY_PERIOD - 1) throw new Error(`Story exceeds period: ${cursor}`);
  seatEvents.sort((a, b) => a.time - b.time);
  return { seed, period: STORY_PERIOD, people, episodes, journeys, reservations, initialSeats, finalSeats: [...seats], seatEvents, settledAt: cursor };
}

export function personAt(person, time) {
  const keys = person.keys;
  let lo = 0, hi = keys.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].time <= time) lo = mid; else hi = mid;
  }
  const key = keys[lo], next = keys[lo + 1];
  if (key.pose === 'hidden') return null;
  let x = key.x, feet = key.feet;
  if (key.walk && next) {
    const u = Math.min(1, (time - key.time) / (next.time - key.time));
    x = Math.round(x + (next.x - x) * u);
    feet = Math.round(feet + (next.feet - feet) * u);
  }
  return { x, feet, pose: key.pose === 'walk' ? WALK_CYCLE[Math.round(time * WALK_FPS) % WALK_CYCLE.length] : key.pose };
}

export function trainAt(e, time) {
  if (time < e.arrival || time >= e.end) return null;
  const before = e.direction === -1 ? SW + 4 : -e.width - 4;
  const after = e.direction === -1 ? -e.width - 4 : SW + 4;
  let x = e.stopX;
  if (time < e.stop) x += (before - x) * (1 - (time - e.arrival) / (e.stop - e.arrival)) ** 2;
  else if (time >= e.depart) x += (after - x) * ((time - e.depart) / (e.end - e.depart)) ** 2;
  return Math.round(x);
}
