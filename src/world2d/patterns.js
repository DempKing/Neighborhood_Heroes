// Surface patterns painted over flat-shaded faces so materials read at a
// glance: roof tiles, bricks, siding, planks, floor tiles, carpet, asphalt,
// paving, slabs, water. They are pixel art: each is a small tile drawn at the
// view's art scale (k art pixels per meter) with 1-pixel lines, so it lands
// exactly on the pixel grid of the world it is laid over.
const cache = new Map();

/** A seeded random generator for speckles (the same every time). */
function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A pattern tile `wm` x `hm` meters at k pixels per meter, drawn by `draw`. */
function make(wm, hm, k, draw) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(wm * k));
  cv.height = Math.max(2, Math.round(hm * k));
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  draw(c, cv.width, cv.height, k);
  return cv;
}
const ink = (a) => `rgba(40,22,12,${a})`;
const lit = (a) => `rgba(255,246,222,${a})`;
const hline = (c, y, x0, x1, col) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x0), Math.round(y), Math.max(1, Math.round(x1 - x0)), 1);
};
const vline = (c, x, y0, y1, col) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y0), 1, Math.max(1, Math.round(y1 - y0)));
};
/** Single-pixel speckles. */
function speckle(c, w, h, n, seed, cols) {
  const r = rand(seed);
  for (let i = 0; i < n; i++) {
    c.fillStyle = cols[i % cols.length];
    c.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1);
  }
}

/** Pattern definitions: (k) -> canvas. */
const DEFS = {
  // roof tiles: rows with a dark lower lip and staggered joints
  shingle: (k) =>
    make(1.1, 0.64, k, (c, w, h) => {
      const row = h / 2;
      for (let r = 0; r < 2; r++) {
        const y = r * row;
        hline(c, y + row - 1, 0, w, ink(0.34));
        hline(c, y, 0, w, lit(0.14));
        const off = r ? w / 4 : (3 * w) / 4;
        vline(c, off, y + 1, y + row - 1, ink(0.22));
        vline(c, (off + w / 2) % w, y + 1, y + row - 1, ink(0.22));
      }
    }),
  brick: (k) =>
    make(0.84, 0.32, k, (c, w, h) => {
      const row = h / 2;
      hline(c, 0, 0, w, lit(0.4));
      hline(c, row, 0, w, lit(0.4));
      vline(c, 0, 0, row, lit(0.4));
      vline(c, w / 2, 0, row, lit(0.4));
      vline(c, w / 4, row, h, lit(0.4));
      vline(c, (3 * w) / 4, row, h, lit(0.4));
      c.fillStyle = ink(0.1);
      c.fillRect(1, 1, Math.round(w / 2) - 1, Math.round(row) - 1);
      c.fillStyle = ink(0.16);
      c.fillRect(1, Math.round(row) - 1, Math.round(w / 2) - 1, 1);
      c.fillRect(Math.round(w / 2) + 1, Math.round(row) - 1, Math.round(w / 2) - 1, 1);
    }),
  siding: (k) =>
    make(1, 0.24, k, (c, w, h) => {
      hline(c, h - 1, 0, w, ink(0.24));
      hline(c, 0, 0, w, lit(0.16));
    }),
  // floor boards: long planks with staggered butt joints and a little grain
  wood: (k) =>
    make(2.4, 0.56, k, (c, w, h) => {
      const row = h / 2;
      hline(c, row - 1, 0, w, ink(0.32));
      hline(c, h - 1, 0, w, ink(0.32));
      hline(c, 0, 0, w, lit(0.1));
      hline(c, row, 0, w, lit(0.1));
      vline(c, w * 0.3, 0, row - 1, ink(0.3));
      vline(c, w * 0.8, row, h - 1, ink(0.3));
      const r = rand(11);
      for (let i = 0; i < 10; i++) {
        const y = Math.floor(r() * (h - 2)) + 1;
        if (y === Math.round(row) - 1 || y === Math.round(row)) continue;
        hline(c, y, r() * w, r() * w * 0.15 + 2, ink(0.1));
      }
    }),
  tile: (k) =>
    make(0.5, 0.5, k, (c, w, h) => {
      hline(c, 0, 0, w, lit(0.4));
      vline(c, 0, 0, h, lit(0.4));
      hline(c, h - 1, 1, w, ink(0.1));
      vline(c, w - 1, 1, h, ink(0.1));
      c.fillStyle = lit(0.12);
      c.fillRect(2, 2, 2, 1);
    }),
  checker: (k) =>
    make(1, 1, k, (c, w, h) => {
      c.fillStyle = ink(0.16);
      c.fillRect(0, 0, Math.round(w / 2), Math.round(h / 2));
      c.fillRect(Math.round(w / 2), Math.round(h / 2), w, h);
    }),
  carpet: (k) =>
    make(0.5, 0.5, k, (c, w, h) => {
      for (let y = 0; y < h; y += 2)
        for (let x = (y / 2) % 2 ? 1 : 0; x < w; x += 3) {
          c.fillStyle = (x + y) % 4 ? ink(0.06) : lit(0.07);
          c.fillRect(x, y, 1, 1);
        }
    }),
  asphalt: (k) =>
    make(1, 1, k, (c, w, h) => {
      speckle(c, w, h, Math.round(w * h * 0.06), 3, [ink(0.22), lit(0.12), ink(0.14)]);
    }),
  concrete: (k) =>
    make(1.5, 1.5, k, (c, w, h) => {
      hline(c, 0, 0, w, ink(0.16));
      vline(c, 0, 0, h, ink(0.16));
      hline(c, 1, 1, w, lit(0.16));
      speckle(c, w, h, Math.round(w * h * 0.012), 5, [ink(0.08), lit(0.1)]);
    }),
  // warm stone paving for sidewalks and plazas
  paving: (k) =>
    make(1, 0.5, k, (c, w, h) => {
      const row = h / 2;
      hline(c, 0, 0, w, ink(0.2));
      hline(c, row, 0, w, ink(0.2));
      hline(c, 1, 0, w, lit(0.16));
      hline(c, row + 1, 0, w, lit(0.16));
      vline(c, 0, 0, row, ink(0.2));
      vline(c, w / 2, 0, row, ink(0.2));
      vline(c, w / 4, row, h, ink(0.2));
      vline(c, (3 * w) / 4, row, h, ink(0.2));
      speckle(c, w, h, Math.round(w * h * 0.02), 9, [ink(0.08), lit(0.1)]);
    }),
  dirt: (k) =>
    make(1, 1, k, (c, w, h) => {
      const r = rand(7);
      for (let i = 0; i < Math.round(w * h * 0.025); i++) {
        const x = Math.floor(r() * w);
        const y = Math.floor(r() * h);
        c.fillStyle = ink(0.2);
        c.fillRect(x, y + 1, 2, 1);
        c.fillStyle = lit(0.18);
        c.fillRect(x, y, 2, 1);
      }
    }),
  lockers: (k) =>
    make(0.4, 1, k, (c, w, h) => {
      vline(c, 0, 0, h, ink(0.36));
      vline(c, 1, 0, h, lit(0.12));
      for (let y = Math.round(h * 0.12); y < h * 0.34; y += 2) hline(c, y, 3, w - 3, ink(0.28));
      c.fillStyle = ink(0.4);
      c.fillRect(w - 4, Math.round(h * 0.5), 1, 3);
    }),
  stucco: (k) =>
    make(0.5, 0.5, k, (c, w, h) => {
      speckle(c, w, h, Math.round(w * h * 0.05), 13, [ink(0.06), lit(0.09)]);
    }),
  // little white ripples
  water: (k) =>
    make(1.6, 0.8, k, (c, w, h) => {
      hline(c, h * 0.25, w * 0.1, w * 0.3, lit(0.45));
      hline(c, h * 0.25 + 1, w * 0.14, w * 0.22, ink(0.08));
      hline(c, h * 0.75, w * 0.6, w * 0.82, lit(0.35));
    }),
};

/** A pattern for a material (or null), laid in world meters at the context's current scale. */
export function patternFor(ctx, mat) {
  const def = DEFS[mat];
  if (!def) return null;
  const k = Math.max(4, Math.min(96, Math.round(Math.abs(ctx.getTransform().a)) || 24));
  const key = `${mat}@${k}`;
  let img = cache.get(key);
  if (!img) {
    img = def(k);
    cache.set(key, img);
  }
  const p = ctx.createPattern(img, 'repeat');
  if (p && p.setTransform) p.setTransform(new DOMMatrix().scaleSelf(1 / k, 1 / k));
  return p;
}

export const PATTERNED = new Set(Object.keys(DEFS));
