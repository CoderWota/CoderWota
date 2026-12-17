export class Pix {
  constructor(w, h) {
    if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) throw new RangeError('Raster dimensions must be positive integers');
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(null);
  }

  set(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
    return this;
  }

  rect(x, y, w, h, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
    return this;
  }

  line(x0, y0, x1, y1, c) {
    if (![x0, y0, x1, y1].every(Number.isInteger)) throw new RangeError('Line endpoints must be integers');
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) return this;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  /**
   * ASCII art: each character is a palette key, '.' is transparent.
   * @param {number} x
   * @param {number} y
   * @param {string[]} rows
   * @param {Record<string, string>} pal
   */
  sprite(x, y, rows, pal) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      if (!pal[ch]) throw new Error(`No palette colour for "${ch}"`);
      this.set(x + i, y + j, pal[ch]);
    }));
    return this;
  }

  svg() {
    const byColour = new Map();
    let open = new Map();
    for (let y = 0; y < this.h; y++) {
      const next = new Map();
      for (let x = 0; x < this.w;) {
        const c = this.px[y * this.w + x];
        if (!c) { x++; continue; }
        let e = x + 1;
        while (e < this.w && this.px[y * this.w + e] === c) e++;
        const key = `${x},${e},${c}`;
        let r = open.get(key);
        if (r) r[3]++;
        else {
          r = [x, y, e - x, 1];
          if (!byColour.has(c)) byColour.set(c, []);
          byColour.get(c).push(r);
        }
        next.set(key, r);
        x = e;
      }
      open = next;
    }
    return [...byColour].map(([c, rs]) => `<path fill="${c}" d="${rs.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join('')}"/>`).join('');
  }
}

