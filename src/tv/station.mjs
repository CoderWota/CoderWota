import { rng } from '../core/rng.mjs';
import { Clock, track } from '../core/clock.mjs';
import { Pix } from '../core/pix.mjs';
import { TV, TRAIN_L, TRAIN_Y, TRAIN_TICK_RATE } from './layout.mjs';
import { background, foreground, railcar } from './scene.mjs';
import { SPRITES, spr } from './sprites.mjs';
import { CHAR_W, CHAR_SIT_H, CHAR_WALK_H, characterDefinitions, characterStyle } from './characters.mjs';
import { createStory, personAt, trainAt, WALK_FPS } from './story.mjs';
import { ambient } from './ambient.mjs';
import { daylight, nightOpacity } from './daylight.mjs';
import { LIVERIES, LIVERY_NAMES } from './palette.mjs';

const HALF_W = CHAR_W >> 1;

// A pixel "Z" (3×5) floating above the head, with a navy 1 px drop shadow so the
// white stays readable against the pale sky and wall. It sits above every seated
// head, so neighbouring passengers (seats are 12 px apart) cannot cover it, and it
// does not overlap the elder's pale hair. Each stroke is its own rectangle: a
// single outline whose two diagonal staircases coincide has zero area.
const SLEEP_Z = 'M7 -6h3v1H7zM9 -5h1v1H9zM8 -4h1v1H8zM7 -3h1v1H7zM7 -2h3v1H7z';

function idle(person) {
  const clock = new Clock(7);
  const blink = (body, at, until) => `<g opacity="0">${clock.discrete('opacity', [[0, 0], [at, 1], [until, 0], [7, 0]])}${body}</g>`;
  switch (person.habit) {
    case 'doze': return blink(`<path fill="#2f3d57" transform="translate(1 1)" d="${SLEEP_Z}"/><path fill="#fff" d="${SLEEP_Z}"/>`, 2, 4.5);
    case 'read': return `<path fill="#ede8d6" d="M2 9h6v3H2z"/><path fill="#969b93" d="M4 9h2v3H4z"/>${blink('<path fill="#fff9e6" d="M5 8h2v4H5z"/>', 3, 3.4)}`;
    case 'phone': return '<path fill="#25303e" d="M6 8h2v4H6z"/><path fill="#9bd2d9" d="M6 9h1v2H6z"/>';
    case 'legs': return blink('<path fill="#1c1c1f" d="M1 14h2v1H1zM7 14h2v1H7z"/>', 2, 3.5);
    default: return blink('<path fill="var(--skin)" d="M3 3h1v1H3zM6 3h1v1H6z"/>', 4, 4.35);
  }
}

function peopleLayers(story, clock) {
  const bodies = [], phones = [];
  for (const person of story.people) {
    const role = person.look.role;
    const attributes = `style="${characterStyle(person.look)}" data-role="${role}" data-hairstyle="${person.look.hairstyle}"`;
    for (const pose of ['sit', 'walkC', 'walkA', 'walkB']) {
      const shape = `<g ${attributes}><use href="#${role}-${pose}"/>${pose === 'sit' ? idle(person) : ''}</g>`;
      bodies.push(track(clock, shape, (time) => {
        const state = personAt(person, time);
        if (!state || state.pose !== pose) return null;
        return [state.x - HALF_W, state.feet - (pose === 'sit' ? CHAR_SIT_H - 1 : CHAR_WALK_H - 1)];
      }, { rate: WALK_FPS, id: `person-${person.id}-${pose}` }));
    }
    if (person.habit === 'phone') phones.push(track(clock, '<path fill="#b9f5ea" d="M6 9h1v2H6z"/>', (time) => {
      const state = personAt(person, time);
      return state?.pose === 'sit' ? [state.x - HALF_W, state.feet - (CHAR_SIT_H - 1)] : null;
    }, { id: `phone-${person.id}` }));
  }
  const night = new Clock(127);
  return { bodies: bodies.join(''), phones: `<g opacity="0">${night.discrete('opacity', night.sample(nightOpacity, 1))}${phones.join('')}</g>` };
}

function trains(story, clock) {
  // Doors and lights are livery-independent; only the body is drawn once per colour scheme.
  const car = railcar();
  const bodies = LIVERY_NAMES.map(name => `<g id="railcar-body-${name}">${railcar(LIVERIES[name]).body.svg()}</g>`).join('');
  const defs = `<defs>${bodies}<g id="railcar-half">${car.half.svg()}</g><g id="railcar-full">${car.full.svg()}</g><g id="railcar-light">${car.lights.svg()}</g></defs>`;
  const body = [], lights = [], smoke = [];
  for (const e of story.episodes) {
    const mirrored = e.direction === 1 ? ` transform="translate(${e.width} 0) scale(-1 1)"` : '';
    const consist = (svg) => `<g${mirrored}>${svg}</g>`;
    const door = (kind) => {
      const full = kind === 'full';
      const active = time => full ? time >= e.open + 0.15 && time < e.close - 0.15 : time >= e.open && time < e.open + 0.15 || time >= e.close - 0.15 && time < e.close;
      const frames = [[0, 0], [e.open, full ? 0 : 1], [e.open + 0.15, full ? 1 : 0], [e.close - 0.15, full ? 0 : 1], [e.close, 0], [clock.period, 0]];
      return `<g opacity="${active(0) ? 1 : 0}">${clock.discrete('opacity', frames)}<use href="#railcar-${kind}"/></g>`;
    };
    const position = time => {
      const x = trainAt(e, time);
      return x === null ? null : [x, TRAIN_Y];
    };
    body.push(track(clock, consist(`<use href="#railcar-body-${e.livery}"/>${door('half')}${door('full')}`), position, { rate: TRAIN_TICK_RATE, id: `train-${e.id}` }));
    lights.push(track(clock, consist('<use href="#railcar-light"/>'), position, { rate: TRAIN_TICK_RATE, id: `train-light-${e.id}` }));
    for (const offset of [0, 0.6, 1.2]) {
      smoke.push(track(clock, spr(SPRITES.puffL).svg(), time => {
        const age = time - (e.depart - 0.6 + offset), x = trainAt(e, time);
        if (age < 0 || age >= 2 || x === null) return null;
        const stack = e.direction === -1 ? 44 : e.width - 46;
        return [x + stack - Math.floor(age * 3), TRAIN_Y - 3 - Math.floor(age * 6), Math.round((1 - age / 2) * 5) / 5];
      }, { id: `smoke-${e.id}-${offset}` }));
    }
  }
  const night = new Clock(127);
  return { defs, body: body.join('') + smoke.join(''), lights: `<g opacity="0">${night.discrete('opacity', night.sample(nightOpacity, 1))}${lights.join('')}</g>` };
}

/** Compose independent layers; only the story-clock tracks synchronize. */
export function station(seed = 40) {
  const story = createStory(seed), clock = new Clock(story.period), random = rng((seed ^ 0x434f4445) >>> 0);
  const scenery = background(random).svg(), shelter = foreground(random).svg();
  const environment = ambient(random), sun = daylight(random), train = trains(story, clock), people = peopleLayers(story, clock);
  // Mask lights with the same foreground so windows cannot shine through posts.
  const mask = new Pix(176, 110).rect(0, 0, 176, 110, '#fff');
  const maskId = '<defs><mask id="train-light-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="176" height="110">' + mask.svg() + `<g style="filter:brightness(0)">${shelter}${people.bodies}</g></mask></defs>`;
  const scene = `${characterDefinitions()}${train.defs}${maskId}${scenery}${environment.sky}${train.body}${shelter}${people.bodies}${environment.front}${sun.tint}<g mask="url(#train-light-mask)">${train.lights}</g>${sun.lights}${people.phones}`;
  return { story, svg: `<g id="station" transform="translate(${TV.SX} ${TV.SY}) scale(${TV.S})" shape-rendering="crispEdges">${scene}</g>` };
}
