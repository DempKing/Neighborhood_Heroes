// A plain pixel buffer for scenery art (trees, facades, props) plus the blit
// that puts any pixel-art canvas into the world on the art-pixel grid.
// Scenery is drawn at ART_PPM art pixels per screen meter, the same scale as
// the characters, so at the world's normal zoom one art pixel is one screen
// pixel of the low-res canvas.
import { hexRgb, ramp } from './raster.js';

export const ART_PPM = 24;

/** 3x5 pixel digits (jersey and house numbers). */
export const DIGITS = {
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
};
const INK = [43, 29, 22];

/** Accepts '#hex' or [r, g, b]. */
export const rgb = (c) => (typeof c === 'string' ? hexRgb(c) : c);
/** Mixes two colors (t = 0 -> a, 1 -> b). */
export function mixRgb(a, b, t) {
  a = rgb(a);
  b = rgb(b);
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}

export class Pix {
  constructor(w, h) {
    this.w = Math.max(1, Math.round(w));
    this.h = Math.max(1, Math.round(h));
    this.d = new Uint8ClampedArray(this.w * this.h * 4);
  }
  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  /** Sets one pixel (alpha 0-255). */
  px(x, y, c, a = 255) {
    x = Math.round(x);
    y = Math.round(y);
    if (!this.inside(x, y) || !c) return;
    const v = rgb(c);
    const i = (y * this.w + x) * 4;
    if (a >= 255) {
      this.d[i] = v[0];
      this.d[i + 1] = v[1];
      this.d[i + 2] = v[2];
      this.d[i + 3] = 255;
    } else {
      // blend over what is there (for glass glints, shadows)
      const t = a / 255;
      const ea = this.d[i + 3] / 255;
      for (let k = 0; k < 3; k++) this.d[i + k] = ea ? this.d[i + k] * (1 - t) + v[k] * t : v[k];
      this.d[i + 3] = Math.max(this.d[i + 3], a);
    }
  }
  rect(x, y, w, h, c, a = 255) {
    x = Math.round(x);
    y = Math.round(y);
    for (let j = 0; j < Math.round(h); j++)
      for (let i = 0; i < Math.round(w); i++) this.px(x + i, y + j, c, a);
  }
  hline(x, y, w, c) {
    this.rect(x, y, w, 1, c);
  }
  vline(x, y, h, c) {
    this.rect(x, y, 1, h, c);
  }
  /** Darkens (f < 1) or lightens what is already drawn in a rectangle. */
  tint(x, y, w, h, c, a) {
    this.rect(x, y, w, h, c, a);
  }
  alpha(x, y) {
    return this.inside(x, y) ? this.d[(y * this.w + x) * 4 + 3] : 0;
  }
  color(x, y) {
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2]];
  }
  /**
   * Draws a colored 1px outline around everything opaque: each outline pixel
   * is a darker shade of what it touches (pulled toward ink). `skipBottom`
   * leaves the bottom edge open where things meet the ground.
   */
  outline(skipBottom = false) {
    const { w, h, d } = this;
    const src = new Uint8ClampedArray(d);
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 200;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (op(x, y)) continue;
        const nb = [
          [x, y + 1],
          [x - 1, y],
          [x + 1, y],
        ];
        if (!skipBottom) nb.push([x, y - 1]);
        let best = null;
        for (const [nx, ny] of nb) {
          if (!op(nx, ny)) continue;
          const i = (ny * w + nx) * 4;
          const c = [src[i], src[i + 1], src[i + 2]];
          if (!best || c[0] + c[1] + c[2] < best[0] + best[1] + best[2]) best = c;
        }
        if (!best) continue;
        const o = darkOf(best);
        const i = (y * w + x) * 4;
        d[i] = o[0];
        d[i + 1] = o[1];
        d[i + 2] = o[2];
        d[i + 3] = 255;
      }
    return this;
  }
  canvas() {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    cv.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    return cv;
  }
}

/** The outline shade for a color: deep, a little cooler, pulled toward ink. */
export function darkOf(c) {
  const hex = `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  const r = ramp(hex);
  return r.dk.map((v, i) => Math.round(v * 0.4 + INK[i] * 0.6));
}

/**
 * Draws a pixel-art canvas into the world with its anchor (ax, ay in art
 * pixels) at screen-meter (X, Y), snapped to the art-pixel grid. At the
 * normal zoom it is 1:1; closer views scale by whole numbers; far views shrink.
 */
export function blit(ctx, img, X, Y, ax, ay, mirror = false) {
  const T = ctx.getTransform();
  const r = T.a / ART_PPM;
  const s = r >= 1.5 ? Math.round(r) : r >= 0.75 ? 1 : r;
  const dx = Math.round(X * T.a + T.e - ax * s);
  const dy = Math.round(Y * T.d + T.f - ay * s);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = s < 1;
  if (mirror) {
    ctx.translate(dx * 2 + img.width * s, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, dx, dy, img.width * s, img.height * s);
  ctx.restore();
}

/** A hard-edged pixel ellipse shadow on the ground, centered at screen-meter (X, Y). */
export function groundShadow(ctx, X, Y, rx, ry, a = 0.2) {
  const T = ctx.getTransform();
  const r = T.a / ART_PPM;
  const s = r >= 1.5 ? Math.round(r) : 1;
  const cx = Math.round(X * T.a + T.e);
  const cy = Math.round(Y * T.d + T.f);
  const RX = Math.max(1, Math.round(rx * ART_PPM));
  const RY = Math.max(1, Math.round(ry * ART_PPM));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = `rgba(34,44,30,${a})`;
  for (let y = -RY; y < RY; y++) {
    const t = (y + 0.5) / RY;
    const half = Math.round(RX * Math.sqrt(Math.max(0, 1 - t * t)));
    if (half > 0) ctx.fillRect(cx - half * s, cy + y * s, half * 2 * s, s);
  }
  ctx.restore();
}

export { ramp };
