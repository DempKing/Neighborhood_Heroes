// The "Neighborhood Heroes" title logo, drawn as pixel art. NEIGHBORHOOD arches
// over a little street of houses and trees under a pixel sun; HEROES is a big
// chunky red word with a 3D drop over a gold burst, with a soccer ball and a
// basketball at its sides. Everything sits on one cream sticker edge with an ink
// outline. It's drawn once at a tiny size and scaled up by a whole number with
// hard pixel edges, like the rest of the game's art.
import { hexRgb, ramp } from '../world2d/pixel/raster.js';

const INK = '#2b1d16';
const CREAM = '#fff4dc';

// Letter shapes on a coarse grid. Each cell becomes a block of pixels (rows and
// columns can have different sizes, so the gaps inside an E stay open under the
// 3D drop), and then the outer corners are nibbled round.
const SMALL = {
  N: ['1001', '1101', '1011', '1001', '1001'],
  E: ['1111', '1000', '1110', '1000', '1111'],
  I: ['111', '010', '010', '010', '111'],
  G: ['0111', '1000', '1011', '1001', '0111'],
  H: ['1001', '1001', '1111', '1001', '1001'],
  B: ['1110', '1001', '1110', '1001', '1110'],
  O: ['0110', '1001', '1001', '1001', '0110'],
  R: ['1110', '1001', '1110', '1010', '1001'],
  D: ['1110', '1001', '1001', '1001', '1110'],
};
const SMALL_ROWS = [3, 4, 3, 4, 3];
const SMALL_COLS = [3, 3, 3, 3];
const BIG = {
  H: ['10001', '10001', '11111', '10001', '10001'],
  E: ['11111', '10000', '11110', '10000', '11111'],
  R: ['11110', '10001', '11110', '10010', '10001'],
  O: ['01110', '10001', '10001', '10001', '01110'],
  S: ['01111', '10000', '01110', '00001', '11110'],
};
const BIG_ROWS = [7, 6, 7, 6, 7];
const BIG_COLS = [7, 4, 4, 4, 7];

/** An RGBA pixel buffer with the few drawing calls the logo needs. */
class Canvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Uint8ClampedArray(w * h * 4);
  }
  in(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  px(x, y, c, a = 255) {
    if (!this.in(x, y)) return;
    const v = typeof c === 'string' ? hexRgb(c) : c;
    const i = (y * this.w + x) * 4;
    if (a >= 255 || !this.d[i + 3]) {
      this.d.set([v[0], v[1], v[2], a], i);
      return;
    }
    const t = a / 255;
    for (let k = 0; k < 3; k++) this.d[i + k] = this.d[i + k] * (1 - t) + v[k] * t;
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
  }
  opaque(x, y) {
    return this.in(x, y) && this.d[(y * this.w + x) * 4 + 3] > 0;
  }
  /** Paints a mask (Set-like test function over a box) in one color. */
  fill(mask, color) {
    for (const [x, y] of mask.pts) this.px(x, y, color);
  }
  toCanvas() {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    cv.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    return cv;
  }
}

/** A set of pixels. */
class Mask {
  constructor() {
    this.s = new Set();
  }
  static key(x, y) {
    return (y + 512) * 2048 + (x + 512);
  }
  add(x, y) {
    this.s.add(Mask.key(x, y));
  }
  del(x, y) {
    this.s.delete(Mask.key(x, y));
  }
  has(x, y) {
    return this.s.has(Mask.key(x, y));
  }
  get pts() {
    return [...this.s].map((k) => [(k % 2048) - 512, Math.floor(k / 2048) - 512]);
  }
  union(o) {
    for (const k of o.s) this.s.add(k);
    return this;
  }
  /** A copy moved by (dx, dy). */
  shift(dx, dy) {
    const m = new Mask();
    for (const [x, y] of this.pts) m.add(x + dx, y + dy);
    return m;
  }
  /** Grows by r pixels (square-ish, corners cut so the rim reads round). */
  grow(r = 1) {
    let m = this;
    for (let k = 0; k < r; k++) {
      const n = new Mask().union(m);
      for (const [x, y] of m.pts)
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          n.add(x + dx, y + dy);
      // every other ring also takes the diagonals, so the edge is an octagon, not a diamond
      if (k % 2 === 1)
        for (const [x, y] of m.pts) for (const d of [-1, 1]) n.add(x + d, y + d), n.add(x + d, y - d);
      m = n;
    }
    return m;
  }
  minus(o) {
    const m = new Mask();
    for (const k of this.s) if (!o.s.has(k)) m.s.add(k);
    return m;
  }
}

/**
 * One letter as a mask: coarse cells sized by rowH / colW. Where a letter steps
 * diagonally (the corners of O, the leg of R, the curves of S), the empty cell
 * in the step gets a 45-degree half, so strokes join as real diagonals. Then the
 * remaining outer corners are nibbled round by a pixel.
 */
function glyphMask(rows, colW, rowH, ox, oy) {
  const on = (i, j) => j >= 0 && j < rows.length && rows[j][i] === '1';
  const m = new Mask();
  let y0 = oy;
  rows.forEach((row, j) => {
    let x0 = ox;
    [...row].forEach((v, i) => {
      const cw = colW[Math.min(i, colW.length - 1)];
      const ch = rowH[j];
      // which corner of an empty cell to fill: [dx, dy] toward the two filled neighbors
      const corners = [];
      if (v !== '1')
        for (const [dx, dy] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ])
          if (on(i + dx, j) && on(i, j + dy) && !on(i + dx, j + dy)) corners.push([dx, dy]);
      for (let y = 0; y < ch; y++)
        for (let x = 0; x < cw; x++) {
          const u = (x + 0.5) / cw;
          const w = (y + 0.5) / ch;
          const fill =
            v === '1' || corners.some(([dx, dy]) => (dx > 0 ? u : 1 - u) + (dy > 0 ? w : 1 - w) > 1.05);
          if (fill) m.add(x0 + x, y0 + y);
        }
      x0 += cw;
    });
    y0 += rowH[j];
  });
  // round the outer corners: drop pixels with two open sides that meet at a corner
  const drop = [];
  for (const [x, y] of m.pts) {
    const u = m.has(x, y - 1);
    const d = m.has(x, y + 1);
    const l = m.has(x - 1, y);
    const r = m.has(x + 1, y);
    if ((!u && !l) || (!u && !r) || (!d && !l) || (!d && !r)) drop.push([x, y]);
  }
  for (const [x, y] of drop) m.del(x, y);
  return m;
}

/**
 * Draws a word with a chunky 3D drop: a bevelled face (light top edges, dark
 * bottom and right edges), a solid extrusion below, and a 1 px colored outline
 * around all of it.
 */
function drawWord(cv, letters, pal, depth) {
  const face = new Mask();
  for (const L of letters) face.union(L.m);
  // The full drop shows only below each letter's outer edge. Inside its gaps and
  // holes (between a letter's top and bottom in a column) it's 1 px deep, so the
  // counters of R, O and E stay open and the word reads.
  const hull = new Mask();
  for (const L of letters) {
    const cols = new Map();
    for (const [x, y] of L.m.pts) {
      const c = cols.get(x) || [y, y];
      cols.set(x, [Math.min(c[0], y), Math.max(c[1], y)]);
    }
    for (const [x, [y0, y1]] of cols) for (let y = y0; y <= y1; y++) hull.add(x, y);
  }
  const ext = new Mask();
  for (let k = 1; k <= depth; k++)
    for (const [x, y] of face.pts) if (k === 1 || !hull.has(x, y + k)) ext.add(x, y + k);
  const body = new Mask().union(face).union(ext);
  const line = body.grow(1).minus(body);
  cv.fill(line, pal.line);
  // extrusion: the deepest row darkest, with a lighter lip right under the face
  for (const [x, y] of ext.minus(face).pts) {
    const lip = face.has(x, y - 1);
    const bottom = !body.has(x, y + 1);
    cv.px(x, y, lip ? pal.lip : bottom ? pal.extDk : pal.ext);
  }
  // face: a bevel on every stroke (light top edge, dark bottom and right edges)
  for (const [x, y] of face.pts) {
    const up1 = face.has(x, y - 1);
    const up2 = face.has(x, y - 2);
    const dn = face.has(x, y + 1);
    const rt = face.has(x + 1, y);
    const lf = face.has(x - 1, y);
    let c = pal.mid;
    if (!up1) c = pal.shine;
    else if (!up2) c = pal.hi;
    else if (!dn) c = pal.lo;
    else if (!rt) c = pal.edge;
    else if (!lf) c = pal.hi;
    cv.px(x, y, c);
  }
}

/** Rasterizes a filled polygon (pixel centers inside). */
function polyMask(pts) {
  const m = new Mask();
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
      const cx = x + 0.5;
      const cy = y + 0.5;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > cy !== yj > cy && cx < ((xj - xi) * (cy - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) m.add(x, y);
    }
  return m;
}
/** A filled circle (pixel centers inside). */
function discMask(cx, cy, r) {
  const m = new Mask();
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) m.add(x, y);
  return m;
}

/** The comic burst behind HEROES: gold spikes with a pale core, outlined. */
function drawBurst(cv, cx, cy, rx, ry) {
  const star = (ro, ri, n) => {
    const pts = [];
    for (let k = 0; k < n * 2; k++) {
      const a = (k / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      const r = k % 2 ? ri : ro * (1 + (((k * 37) % 7) / 7 - 0.5) * 0.2);
      pts.push([cx + Math.cos(a) * r * rx, cy + Math.sin(a) * r * ry]);
    }
    return pts;
  };
  const outer = polyMask(star(1, 0.72, 16));
  const core = polyMask(star(0.8, 0.6, 16));
  cv.fill(outer.grow(1).minus(outer), '#8a4a12');
  cv.fill(outer, '#ffb52e');
  // shade the lower half of the spikes, light the core
  for (const [x, y] of outer.pts) if (y > cy + ry * 0.35) cv.px(x, y, '#f08f1f');
  cv.fill(core, '#ffd34d');
  for (const [x, y] of core.pts) if (y < cy - ry * 0.25) cv.px(x, y, '#ffe98a');
}

/** A pixel sun with blocky rays. */
function drawSun(cv, cx, cy, r) {
  const rays = new Mask();
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const w = 2.2;
    rays.union(
      polyMask([
        [cx + ca * (r + 1) - sa * w, cy + sa * (r + 1) + ca * w],
        [cx + ca * (r + 7), cy + sa * (r + 7)],
        [cx + ca * (r + 1) + sa * w, cy + sa * (r + 1) - ca * w],
      ]),
    );
  }
  const disc = discMask(cx, cy, r);
  const all = new Mask().union(rays).union(disc);
  cv.fill(all.grow(1).minus(all), '#b5651d');
  cv.fill(rays, '#ffc93d');
  cv.fill(disc, '#ffd95a');
  for (const [x, y] of disc.pts) {
    const t = (x - cx + (y - cy)) / r;
    if (t < -0.7) cv.px(x, y, '#fff3b8');
    else if (t > 0.75) cv.px(x, y, '#f7b733');
  }
}

/** A small house: walls, a pitched roof, lit windows and a door. (x = left, y = ground). */
function drawHouse(cv, x, y, w, h, wall, roof, kind) {
  const W = ramp(wall);
  const R = ramp(roof);
  const top = y - h;
  const rh = kind === 'flat' ? 3 : Math.ceil(w / 2) - 1;
  const shape = new Mask();
  for (let j = top; j < y; j++) for (let i = x; i < x + w; i++) shape.add(i, j);
  if (kind === 'flat')
    for (let j = top - 3; j < top; j++) for (let i = x - 1; i < x + w + 1; i++) shape.add(i, j);
  else for (let r = 0; r < rh; r++) for (let i = x - 1 + r; i < x + w + 1 - r; i++) shape.add(i, top - 1 - r);
  if (kind === 'chimney')
    for (let j = top - rh + 1; j < top - 1; j++) for (let i = x + w - 5; i < x + w - 3; i++) shape.add(i, j);
  cv.fill(shape.grow(1).minus(shape), INK);
  // walls with a shaded right edge
  cv.rect(x, top, w, h, W.b);
  cv.rect(x + w - 2, top, 2, h, W.sh);
  cv.rect(x, top, w, 1, W.hl);
  // roof: base color, lit left slope, dark eave line
  for (const [i, j] of shape.pts) {
    if (j >= top) continue;
    if (kind === 'chimney' && i >= x + w - 5 && i < x + w - 3 && j < top - 1) {
      cv.px(i, j, '#b5523b');
      continue;
    }
    cv.px(i, j, i < x + w / 2 ? R.hl : R.b);
  }
  if (kind !== 'flat') cv.rect(x - 1, top - 1, w + 2, 1, R.sh);
  else cv.rect(x - 1, top - 1, w + 2, 1, R.sh);
  // windows and a door
  const win = (wx, wy) => {
    cv.rect(wx, wy, 3, 3, '#ffe48a');
    cv.px(wx + 2, wy + 2, '#f2b84b');
    cv.px(wx, wy, '#fff8d0');
  };
  win(x + 2, top + 2);
  if (w >= 11) win(x + w - 5, top + 2);
  const dx = x + Math.floor(w / 2) - 1;
  cv.rect(dx, y - 4, 3, 4, '#7a4a2a');
  cv.px(dx + 2, y - 2, '#ffd34d');
}

/** A round pixel tree. (x = center, y = ground). */
function drawTree(cv, x, y, r) {
  const crown = discMask(x, y - r - 3, r);
  const trunk = new Mask();
  for (let j = y - 4; j < y; j++) for (let i = x - 1; i <= x; i++) trunk.add(i, j);
  const all = new Mask().union(crown).union(trunk);
  cv.fill(all.grow(1).minus(all), '#1f3d1c');
  cv.fill(trunk, '#7a4a2a');
  cv.fill(crown, '#4f9d3a');
  const cy = y - r - 3;
  for (const [i, j] of crown.pts) {
    const t = (i - x + (j - cy)) / r;
    if (t < -0.55) cv.px(i, j, '#8fd06a');
    else if (t > 0.6) cv.px(i, j, '#3f7f3a');
  }
}

/** A soccer ball (pentagon patches) or a basketball (seams), r ~ 7. */
function drawBall(cv, cx, cy, r, kind) {
  const disc = discMask(cx, cy, r);
  cv.fill(disc.grow(1).minus(disc), INK);
  if (kind === 'soccer') {
    cv.fill(disc, '#ffffff');
    for (const [x, y] of disc.pts) if (x - cx + (y - cy) > r * 0.7) cv.px(x, y, '#d5dae6');
    // a center pentagon, seams out to five half patches on the rim
    const P = '#2b2b3a';
    const S = '#9aa3b5';
    const X = Math.round(cx - 0.5);
    const Y = Math.round(cy - 0.5);
    for (const [dx, dy] of [
      [0, -2],
      [-1, -1],
      [0, -1],
      [1, -1],
      [-2, 0],
      [-1, 0],
      [0, 0],
      [1, 0],
      [2, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
      [-1, 2],
      [1, 2],
      [0, 2],
    ])
      cv.px(X + dx, Y + dy, P);
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
      for (let d = 3; d < r - 1.5; d++)
        cv.px(Math.round(X + Math.cos(a) * d), Math.round(Y + Math.sin(a) * d), S);
      const ex = X + Math.cos(a) * (r - 0.5);
      const ey = Y + Math.sin(a) * (r - 0.5);
      for (const [x, y] of discMask(ex + 0.5, ey + 0.5, 2.4).pts) if (disc.has(x, y)) cv.px(x, y, P);
    }
    cv.px(X - 4, Y - 4, '#ffffff');
  } else {
    cv.fill(disc, '#ef7d2d');
    for (const [x, y] of disc.pts) {
      const t = (x - cx + (y - cy)) / r;
      if (t < -0.6) cv.px(x, y, '#ffa65a');
      else if (t > 0.65) cv.px(x, y, '#c85a22');
    }
    for (const [x, y] of disc.pts) {
      const dx = x - Math.round(cx);
      const dy = y - Math.round(cy);
      const curve = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)) * 0.55);
      if (dx === 0 || dy === 0 || Math.abs(dx) === curve) cv.px(x, y, '#5a2a14');
    }
  }
}

/** A four-point pixel sparkle, as its own tiny canvas (it twinkles in CSS). */
function sparkleCanvas() {
  const c = new Canvas(9, 9);
  const pts = [
    [4, 0],
    [4, 1],
    [4, 2],
    [4, 3],
    [4, 4],
    [4, 5],
    [4, 6],
    [4, 7],
    [4, 8],
    [0, 4],
    [1, 4],
    [2, 4],
    [3, 4],
    [5, 4],
    [6, 4],
    [7, 4],
    [8, 4],
    [3, 3],
    [5, 3],
    [3, 5],
    [5, 5],
  ];
  for (const [x, y] of pts) c.px(x, y, '#ffffff');
  for (const [x, y] of [
    [4, 3],
    [3, 4],
    [5, 4],
    [4, 5],
    [4, 4],
  ])
    c.px(x, y, '#fff3a0');
  return c.toCanvas();
}

/** Draws the whole logo into a small pixel canvas. Returns { canvas, w, h }. */
export function drawLogoPixels() {
  const W = 224;
  const H = 132;
  const cv = new Canvas(W, H);

  // Line 1: NEIGHBORHOOD on a stepped arch
  const word1 = 'NEIGHBORHOOD';
  const gap1 = 2;
  const sum = (a) => a.reduce((p, q) => p + q, 0);
  const widths1 = [...word1].map((ch) => sum(SMALL_COLS.slice(0, SMALL[ch][0].length)));
  const total1 = sum(widths1) + gap1 * (word1.length - 1);
  const base1 = 44; // top of the middle letters
  let x = Math.round((W - total1) / 2);
  const line1 = [...word1].map((ch, i) => {
    const t = (x + widths1[i] / 2 - W / 2) / (total1 / 2);
    const top = base1 + Math.round(t * t * 9);
    const L = { m: glyphMask(SMALL[ch], SMALL_COLS, SMALL_ROWS, x, top), x };
    x += widths1[i] + gap1;
    return L;
  });

  // Line 2: HEROES, big and flat
  const word2 = 'HEROES';
  const gap2 = 4;
  const w2 = sum(BIG_COLS);
  const total2 = w2 * word2.length + gap2 * (word2.length - 1);
  const top2 = 72;
  x = Math.round((W - total2) / 2);
  const line2 = [...word2].map((ch) => {
    const L = { m: glyphMask(BIG[ch], BIG_COLS, BIG_ROWS, x, top2) };
    x += w2 + gap2;
    return L;
  });

  // behind everything: the sun, then the little street peeking over the arch
  drawSun(cv, W / 2, 21, 9);
  const street = [
    [0.04, 'tree', 5],
    [0.12, 'house', 13, 11, '#bde0fe', '#2f6fb3', 'chimney'],
    [0.22, 'tree', 6],
    [0.3, 'house', 15, 12, '#ffc8b4', '#c2453b'],
    [0.4, 'house', 12, 12, '#fff1c1', '#6a4c93', 'flat'],
    [0.5, 'tree', 6],
    [0.6, 'house', 12, 12, '#cfeccf', '#2d8a52', 'flat'],
    [0.7, 'house', 15, 12, '#ffd6a5', '#d9480f', 'chimney'],
    [0.78, 'tree', 6],
    [0.88, 'house', 13, 11, '#e0c3fc', '#5a3ea8'],
    [0.96, 'tree', 5],
  ];
  const left = line1[0].x;
  for (const [t, kind, a, b, c, d, e] of street) {
    const sx = left + t * total1;
    const u = (sx - W / 2) / (total1 / 2);
    const ground = base1 + Math.round(u * u * 9) + 2;
    if (kind === 'tree') drawTree(cv, Math.round(sx), ground, a);
    else drawHouse(cv, Math.round(sx - a / 2), ground, a, b, c, d, e);
  }
  drawBurst(cv, W / 2, top2 + 18, total2 * 0.56, 29);
  drawWord(
    cv,
    line1,
    {
      hi: '#ffffff',
      mid: '#eaf5ff',
      lo: '#c4e0f7',
      shine: '#ffffff',
      edge: '#a9cdee',
      lip: '#3d6fb8',
      ext: '#2a5298',
      extDk: '#1d3a72',
      line: '#14254a',
    },
    2,
  );
  drawWord(
    cv,
    line2,
    {
      hi: '#ff7d5c',
      mid: '#ee4339',
      lo: '#cf2c3c',
      shine: '#ffc9a0',
      edge: '#a82040',
      lip: '#8e1f45',
      ext: '#6e1a40',
      extDk: '#4e1236',
      line: '#2e0f22',
    },
    4,
  );
  // a soccer ball and a basketball bounced up against the ends of HEROES
  drawBall(cv, Math.round(W / 2 - total2 / 2 - 8), top2 + 25, 8, 'soccer');
  drawBall(cv, Math.round(W / 2 + total2 / 2 + 8), top2 + 25, 8, 'basketball');

  // one sticker edge around it all: 2 px of cream, 1 px of ink, and a hard shadow
  const art = new Mask();
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) if (cv.opaque(xx, y)) art.add(xx, y);
  const rim = art.grow(2);
  const ink = rim.grow(1);
  const shadow = ink.shift(0, 3).minus(ink);
  cv.fill(shadow, '#1b2a4a');
  cv.fill(ink.minus(rim), INK);
  cv.fill(rim.minus(art), CREAM);
  // shade the bottom of the cream rim so it reads as a raised edge
  for (const [px, py] of rim.minus(art).pts) if (!rim.has(px, py + 1)) cv.px(px, py, '#e8d3ac');
  return { canvas: cv.toCanvas(), w: W, h: H };
}

/** Builds the game logo: a pixel canvas scaled up by a whole number. */
export function buildLogo() {
  const wrap = document.createElement('div');
  wrap.className = 'logo-art';
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', 'Neighborhood Heroes');
  const { canvas, w, h } = drawLogoPixels();
  canvas.className = 'logo-pixels';
  wrap.appendChild(canvas);
  // twinkling sparkles around the edge (in logo pixels)
  const sparks = [
    [26, 34, 0],
    [200, 30, 0.8],
    [214, 70, 1.6],
    [10, 72, 1.2],
  ].map(([sx, sy, delay]) => {
    const s = sparkleCanvas();
    s.className = 'logo-spark';
    s.style.animationDelay = `${delay}s`;
    wrap.appendChild(s);
    return [s, sx, sy];
  });
  const fit = () => {
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    // a whole number of device pixels per logo pixel, so it stays crisp on phones too
    const dpr = window.devicePixelRatio || 1;
    const fitW = Math.min(vw * 0.94, 1080, ((vh * 0.68) / h) * w);
    const k = Math.max(1, Math.min(7 * dpr, Math.floor((fitW * dpr) / w))) / dpr;
    canvas.style.width = `${w * k}px`;
    canvas.style.height = `${h * k}px`;
    wrap.style.width = `${w * k}px`;
    for (const [s, sx, sy] of sparks) {
      s.style.width = `${9 * k}px`;
      s.style.height = `${9 * k}px`;
      s.style.left = `${(sx - 4) * k}px`;
      s.style.top = `${(sy - 4) * k}px`;
    }
  };
  fit();
  const onResize = () => {
    if (!wrap.isConnected) window.removeEventListener('resize', onResize);
    else fit();
  };
  window.addEventListener('resize', onResize);
  return wrap;
}
