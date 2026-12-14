// A tiny pixel-art raster: a grid where every cell remembers which part it
// belongs to (skin, hair, shirt...) and that part's color ramp. A final pass
// cel-shades each part from the top-left light and draws colored 1-pixel
// outlines, the way a pixel artist would: light top-left edges, shade the
// right and bottom edges, and outline with a darker shade of the part's own
// color instead of flat black.

const INK = [43, 29, 22];

/** '#rrggbb' -> [r, g, b] (0-255). */
export function hexRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbHsl([r, g, b]) {
  r /= 255;
  g /= 255;
  b /= 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h;
  if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslRgb([h, s, l]) {
  h = (((h % 360) + 360) % 360) / 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  if (!s) return [l * 255, l * 255, l * 255].map(Math.round);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255));
}
/** Moves hue h toward target t by up to `by` degrees. */
function toward(h, t, by) {
  let d = ((t - h + 540) % 360) - 180;
  if (Math.abs(d) > by) d = Math.sign(d) * by;
  return h + d;
}
const rampCache = new Map();
/**
 * A hue-shifted color ramp for a base color: hl (highlight, warmer/lighter),
 * b (base), sh (shadow, cooler and a little more saturated), dk (deep shadow)
 * and ol (outline: dk pulled toward ink so it reads on any background).
 */
export function ramp(hex) {
  let r = rampCache.get(hex);
  if (r) return r;
  const base = hexRgb(hex);
  const [h, s, l] = rgbHsl(base);
  const grayish = s < 0.12;
  const sh = hslRgb([grayish ? h : toward(h, 250, 14), Math.min(1, s * 1.08 + 0.04), l - 0.12 - l * 0.06]);
  const dk = hslRgb([grayish ? h : toward(h, 255, 24), Math.min(1, s * 1.1 + 0.06), l - 0.26 - l * 0.08]);
  const hl = hslRgb([grayish ? h : toward(h, 50, 10), s * 0.95, l + 0.1 + (1 - l) * 0.06]);
  const ol = dk.map((v, i) => Math.round(v * 0.45 + INK[i] * 0.55));
  r = { hl, b: base, sh, dk, ol };
  rampCache.set(hex, r);
  return r;
}

export class Raster {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.part = new Array(w * h).fill(null); // { id, ramp } per cell
    this.fixed = new Array(w * h).fill(null); // exact colors for details (eyes, logos...)
  }
  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  /** Paints a cell with a part (id + ramp). */
  set(x, y, id, rp) {
    if (!this.inside(x, y)) return;
    const i = y * this.w + x;
    this.part[i] = { id, rp };
    this.fixed[i] = null;
  }
  /** Paints an exact color that the shading pass leaves alone (still part of `id` for outlining). */
  dot(x, y, rgb, id = 'detail') {
    if (!this.inside(x, y)) return;
    const i = y * this.w + x;
    if (!this.part[i]) this.part[i] = { id, rp: null };
    this.fixed[i] = typeof rgb === 'string' ? hexRgb(rgb) : rgb;
  }
  rect(x, y, w, h, id, rp) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, id, rp);
  }
  rectDot(x, y, w, h, rgb, id) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, rgb, id);
  }
  clear(x, y) {
    if (!this.inside(x, y)) return;
    this.part[y * this.w + x] = null;
    this.fixed[y * this.w + x] = null;
  }
  get(x, y) {
    return this.inside(x, y) ? this.part[y * this.w + x] : null;
  }
  is(x, y, id) {
    const p = this.get(x, y);
    return !!p && p.id === id;
  }
  /** Mirrors the left half onto the right half (columns w/2.. from w/2-1..). */
  mirrorX() {
    const h2 = this.w / 2;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < h2; x++) {
        const a = y * this.w + x;
        const b = y * this.w + (this.w - 1 - x);
        this.part[b] = this.part[a];
        this.fixed[b] = this.fixed[a];
      }
  }

  /**
   * Shades and outlines into an ImageData-ready canvas. `noShade` is a set of
   * part ids drawn flat (just base color).
   */
  toCanvas(opts = {}) {
    const { w, h } = this;
    const out = new Uint8ClampedArray(w * h * 4);
    const same = (x, y, id) => {
      const p = this.get(x, y);
      return !!p && p.id === id;
    };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const p = this.part[i];
        if (!p) continue;
        let c = this.fixed[i];
        if (!c) {
          const r = p.rp;
          const id = p.id;
          const right = !same(x + 1, y, id);
          const below = !same(x, y + 1, id);
          const left = !same(x - 1, y, id);
          const above = !same(x, y - 1, id);
          if (opts.flat && opts.flat.has(id)) c = r.b;
          else if (below && right) c = r.dk;
          else if (right || below) c = r.sh;
          else if (above && left) c = r.hl;
          else if (above && x < w / 2 + 1) c = r.hl;
          else c = r.b;
        }
        out[i * 4] = c[0];
        out[i * 4 + 1] = c[1];
        out[i * 4 + 2] = c[2];
        out[i * 4 + 3] = 255;
      }
    // colored outline: transparent cells touching the sprite take the darkest
    // shade of the part they touch (feet on the ground get plain ink)
    const ol = new Uint8ClampedArray(out);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (this.part[i]) continue;
        let best = null;
        for (const [dx, dy] of [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
        ]) {
          const p = this.get(x + dx, y + dy);
          if (!p) continue;
          const col = p.rp ? p.rp.ol : INK;
          if (!best || col[0] + col[1] + col[2] < best[0] + best[1] + best[2]) best = col;
        }
        if (!best) continue;
        ol[i * 4] = best[0];
        ol[i * 4 + 1] = best[1];
        ol[i * 4 + 2] = best[2];
        ol[i * 4 + 3] = 255;
      }
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    cv.getContext('2d').putImageData(new ImageData(ol, w, h), 0, 0);
    return cv;
  }
}
