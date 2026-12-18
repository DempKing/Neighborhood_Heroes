// The character creator's backdrop: a freshly mowed backyard lawn drawn as a
// seamless pixel-art tile (mowing stripes, grass tufts, a few clovers and
// daisies), and the chalk center circle and halfway line the kid stands on.
// Drawn at ART_PPM art pixels per meter, like every other piece of scenery.
import { mixRgb } from './pix.js';
import { hexRgb } from './raster.js';

const STRIPE = 16; // art px per mowing stripe (2/3 of a meter)
const TW = 128;
const TH = STRIPE * 4;

// one hue-shifted ramp per stripe: light stripes lean yellow, dark ones lean blue-green
const LIGHT = { b: '#86c65a', tuft: '#6fae4b', tip: '#a6d86e', deep: '#5f9e45' };
const DARK = { b: '#73b34f', tuft: '#5e9d46', tip: '#90c962', deep: '#4f8a40' };

/** Seeded random numbers, so the lawn is the same every time. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The seamless lawn tile (TW x TH art px). */
export function lawnTile() {
  const d = new Uint8ClampedArray(TW * TH * 4);
  const set = (x, y, c) => {
    x = ((x % TW) + TW) % TW;
    y = ((y % TH) + TH) % TH;
    const v = typeof c === 'string' ? hexRgb(c) : c;
    d.set([v[0], v[1], v[2], 255], (y * TW + x) * 4);
  };
  const stripeOf = (y) => (Math.floor((((y % TH) + TH) % TH) / STRIPE) % 2 ? DARK : LIGHT);
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) set(x, y, stripeOf(y).b);
  // where stripes meet, the mower leaves a soft 1 px step of the in-between shade
  const seam = mixRgb(LIGHT.b, DARK.b, 0.5);
  for (let y = 0; y < TH; y += STRIPE) for (let x = 0; x < TW; x += 2) set(x, y, seam);
  const r = rng(7);
  // grass tufts: little V and Y shapes of blades, dark with a light tip
  for (let i = 0; i < 150; i++) {
    const x = Math.floor(r() * TW);
    const y = Math.floor(r() * TH);
    const P = stripeOf(y);
    const kind = Math.floor(r() * 3);
    if (kind === 0) {
      // V
      set(x, y, P.tuft);
      set(x - 1, y - 1, P.tuft);
      set(x + 1, y - 1, P.tuft);
      set(x - 1, y - 2, P.tip);
      set(x + 1, y - 2, P.tip);
    } else if (kind === 1) {
      // three blades
      set(x, y, P.tuft);
      set(x, y - 1, P.tuft);
      set(x, y - 2, P.tip);
      set(x - 1, y, P.tuft);
      set(x - 2, y - 1, P.tip);
      set(x + 1, y, P.tuft);
      set(x + 2, y - 1, P.tip);
    } else {
      // a single tall blade
      set(x, y, P.deep);
      set(x, y - 1, P.tuft);
      set(x + 1, y - 2, P.tip);
    }
  }
  // clover patches: three round leaves, a shade darker, with a lit top-left pixel
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(r() * TW);
    const y = Math.floor(r() * TH);
    const P = stripeOf(y);
    for (const [lx, ly] of [
      [0, 0],
      [3, 0],
      [1, 2],
    ]) {
      set(x + lx, y + ly, P.deep);
      set(x + lx + 1, y + ly, P.deep);
      set(x + lx, y + ly + 1, P.deep);
      set(x + lx + 1, y + ly + 1, P.tuft);
      set(x + lx, y + ly, P.tip);
    }
  }
  // a few daisies and dandelions
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(r() * TW);
    const y = Math.floor(r() * TH);
    const P = stripeOf(y);
    set(x, y + 2, P.deep);
    if (i % 3 === 2) {
      set(x, y, '#ffd84a');
      set(x + 1, y, '#f2b632');
      set(x, y + 1, '#e9a92a');
    } else {
      set(x, y - 1, '#ffffff');
      set(x - 1, y, '#ffffff');
      set(x + 1, y, '#e6ecf2');
      set(x, y + 1, '#dfe6ee');
      set(x, y, '#ffcf3f');
    }
  }
  const cv = document.createElement('canvas');
  cv.width = TW;
  cv.height = TH;
  cv.getContext('2d').putImageData(new ImageData(d, TW, TH), 0, 0);
  return cv;
}

/**
 * A chalk center circle (seen at the ground's squash `pz`) with the halfway
 * line through it, as one art canvas centered on its middle. `half` is how far
 * the line runs out to each side, in art px.
 */
export function chalkCircle(radius, pz, half) {
  const rx = radius;
  const ry = Math.round(radius * pz);
  const W = half * 2 + 1;
  const H = ry * 2 + 6;
  const cx = half;
  const cy = Math.floor(H / 2);
  const d = new Uint8ClampedArray(W * H * 4);
  const chalk = [246, 250, 236];
  const worn = [214, 232, 190];
  const set = (x, y, c, a = 255) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    d.set([c[0], c[1], c[2], a], (y * W + x) * 4);
  };
  // a 2 px ring: inside the outer ellipse, outside the inner one
  const inE = (x, y, a, b) => ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (inE(x, y, rx, ry) && !inE(x, y, rx - 2, ry - 2))
        set(x, y, (x * 7 + y * 3) % 11 ? chalk : worn, 220);
  // the halfway line, 2 px tall, a little worn here and there
  for (let x = 0; x < W; x++) {
    const c = (x * 5) % 13 ? chalk : worn;
    set(x, cy, c, 220);
    set(x, cy + 1, c, 200);
  }
  // the center spot under the kid's feet
  for (const [dx, dy] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
    [-1, 0],
    [2, 0],
    [-1, 1],
    [2, 1],
  ])
    set(cx + dx, cy + dy, chalk);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  cv.getContext('2d').putImageData(new ImageData(d, W, H), 0, 0);
  return { canvas: cv, ax: cx, ay: cy };
}
