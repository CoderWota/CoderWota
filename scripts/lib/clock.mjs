export const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const number = (n) => String(Math.round(n * 1e7) / 1e7);

/** Independent animation clock. Pixel translations are always discrete. */
export class Clock {
  constructor(period) {
    if (!Number.isFinite(period) || period <= 0) throw new RangeError('Clock period must be positive');
    this.period = period;
  }

  sample(fn, rate = 8) {
    const n = Math.ceil(this.period * rate);
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = this.period * i / n;
      return [t, fn(i === n ? 0 : t)];
    });
  }

  discrete(attr, frames, { type, wrap } = {}) {
    if (frames.length < 2 || frames[0][0] !== 0 || frames.at(-1)[0] !== this.period) throw new Error('Frames must span the clock');
    const values = frames.map(([, v]) => String(v));
    const first = values[0], last = values.at(-1);
    if (wrap) {
      const a = first.split(/\s+/).map(Number), b = last.split(/\s+/).map(Number);
      if (wrap.length !== a.length || a.length !== b.length || a.some((v, i) => b[i] - v !== wrap[i])) throw new Error('Invalid wrap offset');
    } else if (first !== last) throw new Error(`Animation seam: ${first} != ${last}`);
    frames.forEach(([t], i) => {
      if (!Number.isFinite(t) || t < 0 || t > this.period || (i && t <= frames[i - 1][0])) throw new Error('Frame times must increase');
      if (type === 'translate' && !/^-?\d+ -?\d+$/.test(values[i])) throw new Error('Pixel translations must contain two integers');
    });
    const kept = frames.filter(([, v], i) => i === 0 || i === frames.length - 1 || String(v) !== values[i - 1]);
    if (new Set(values).size === 1) return '';
    const tag = type ? 'animateTransform' : 'animate';
    return `<${tag} attributeName="${attr}"${type ? ` type="${type}"` : ''} dur="${this.period}s" repeatCount="indefinite" calcMode="discrete" keyTimes="${kept.map(([t]) => number(t / this.period)).join(';')}" values="${kept.map(([, v]) => esc(v)).join(';')}"${wrap ? ` data-wrap="${wrap.join(' ')}"` : ''}/>`;
  }
}

/** Continuous animation is reserved for vector casing effects. */
export function tween(attr, values, { period, tag = 'animate', type, keyTimes, tile }) {
  if (values[0] !== values.at(-1) && !tile) throw new Error('Vector animation seam');
  if (tile) {
    const a = values[0].split(' ').map(Number), b = values.at(-1).split(' ').map(Number);
    if (a.some((v, i) => b[i] - v !== tile[i])) throw new Error('Vector wrap seam');
  }
  return `<${tag} attributeName="${attr}"${type ? ` type="${type}"` : ''} dur="${period}s" repeatCount="indefinite"${keyTimes ? ` keyTimes="${keyTimes.join(';')}"` : ''} values="${values.join(';')}"${tile ? ` data-wrap="${tile.join(' ')}"` : ''}/>`;
}

/** Render a bounded sprite track. Hidden relocation occurs outside the glass. */
export function track(clock, body, state, { rate = 8, id } = {}) {
  const frames = clock.sample(state, rate);
  const initial = frames[0][1] ?? [-400, -400, 0];
  const positions = frames.map(([t, v]) => [t, `${v?.[0] ?? -400} ${v?.[1] ?? -400}`]);
  const visibility = frames.map(([t, v]) => [t, v ? (v[2] ?? 1) : 0]);
  return `<g${id ? ` data-track="${esc(id)}"` : ''} transform="translate(${initial[0]} ${initial[1]})" opacity="${initial[2] ?? 1}">${clock.discrete('transform', positions, { type: 'translate' })}${clock.discrete('opacity', visibility)}${body}</g>`;
}
