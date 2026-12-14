// Pixel-art plants: round trees, pines, bushes and flower beds. Canopies are
// built the way pixel artists do foliage: a big form made of leaf clusters,
// each cluster lit from the top-left with a hue-shifted ramp, so the tree
// reads as a volume and the clumps read as leaves. Colored outlines, no noise.
import { mulberry32 } from '../../game/rng.js';
import { ART_PPM, Pix, mixRgb, ramp } from './pix.js';

const PY = 0.92;
export const LEAF = ['#4f9d3a', '#5fae45', '#3f8a46', '#7bb84a', '#d98e32', '#c0503a'];
const BARK = '#7a4a2b';
const BLOOMS = ['#ff6b9a', '#ffd166', '#f78c6b', '#c77dff', '#fbf6ea', '#ff4d6d'];

const cache = new Map();
function cached(key, make) {
  let c = cache.get(key);
  if (!c) {
    c = make();
    cache.set(key, c);
  }
  return c;
}

/**
 * Fills a canopy made of leaf clusters. blobs: [cx, cy, r] in pixels give the big
 * form; clusters are scattered inside it and shaded each on their own.
 */
function canopy(P, blobs, color, rng, clusterR, opts = {}) {
  const rp = ramp(color);
  const shades = [rp.dk, rp.sh, rp.b, rp.hl, mixRgb(rp.hl, '#fff3b0', 0.35)];
  // the overall form, for the big light direction
  let fx0 = Infinity;
  let fx1 = -Infinity;
  let fy0 = Infinity;
  let fy1 = -Infinity;
  for (const [x, y, r] of blobs) {
    fx0 = Math.min(fx0, x - r);
    fx1 = Math.max(fx1, x + r);
    fy0 = Math.min(fy0, y - r);
    fy1 = Math.max(fy1, y + r);
  }
  const fcx = (fx0 + fx1) / 2;
  const fcy = (fy0 + fy1) / 2;
  const frx = (fx1 - fx0) / 2;
  const fry = (fy1 - fy0) / 2;
  // clusters: a ring along the edge (bumpy silhouette) and some inside
  const clusters = [];
  for (const [x, y, r] of blobs) {
    const n = Math.max(4, Math.round((r * 2 * Math.PI) / (clusterR * 2.3)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng() * 0.4;
      const d = r - clusterR * (0.55 + rng() * 0.3);
      clusters.push([x + Math.cos(a) * d, y + Math.sin(a) * d, clusterR * (0.85 + rng() * 0.3)]);
    }
    clusters.push([x, y, r - clusterR * 0.6]);
  }
  // draw back to front: upper clusters first so lower ones overlap them
  clusters.sort((a, b) => a[1] - b[1]);
  const owner = new Int32Array(P.w * P.h).fill(-1);
  clusters.forEach(([cx, cy, r], k) => {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (!P.inside(x, y)) continue;
        const dx = (x + 0.5 - cx) / r;
        const dy = (y + 0.5 - cy) / r;
        if (dx * dx + dy * dy <= 1) owner[y * P.w + x] = k;
      }
  });
  for (let y = 0; y < P.h; y++)
    for (let x = 0; x < P.w; x++) {
      const k = owner[y * P.w + x];
      if (k < 0) continue;
      const [cx, cy, r] = clusters[k];
      const lx = (x + 0.5 - cx) / r;
      const ly = (y + 0.5 - cy) / r;
      // each clump's tone comes from where it sits in the big form (lit top-left,
      // shadowed bottom-right); inside the clump a crisp lit crescent at the
      // top-left and a shaded rim at the bottom-right
      const [ccx, ccy] = clusters[k];
      const g = -(((ccx - fcx) / frx) * 0.5 + ((ccy - fcy) / fry) * 0.85);
      let si = g > 0.35 ? 3 : g > -0.05 ? 2 : g > -0.45 ? 1 : 0;
      const rim = lx * 0.5 + ly * 0.85;
      if (rim < -0.5 && lx * lx + ly * ly > 0.3) si += 1;
      else if (rim > 0.55) si -= 1;
      // the line where a clump overlaps the one above it
      const up = y > 0 ? owner[(y - 1) * P.w + x] : -1;
      if (up >= 0 && up !== k && ly < -0.6) si -= 1;
      si = Math.max(0, Math.min(opts.sparkle ? 4 : 3, si));
      P.px(x, y, shades[si]);
    }
}

/** A round leafy tree. kind picks the leaf color (see LEAF); s scales it. */
export function treeArt(kind = 0, s = 1, seed = 0) {
  return cached(`tree|${kind}|${s.toFixed(2)}|${seed % 6}`, () => {
    const rng = mulberry32(seed * 977 + kind * 31 + 7);
    const R = 1.35 * s * ART_PPM;
    const H = 3.2 * s * PY * ART_PPM;
    const W = Math.ceil(R * 3) + 4;
    const Ht = Math.ceil(H + R * 1.45) + 2;
    const P = new Pix(W, Ht);
    const bx = Math.floor(W / 2);
    const base = P.h - 1;
    // trunk: tapered, lit on the left, with two branches into the canopy
    const bark = ramp(BARK);
    const tTop = base - Math.round(H * 0.95);
    for (let y = tTop; y <= base; y++) {
      const t = (y - tTop) / (base - tTop);
      const hw = Math.round((0.13 + 0.06 * t + (t > 0.9 ? 0.05 : 0)) * s * ART_PPM);
      for (let x = bx - hw; x < bx + hw; x++) {
        let c = x === bx - hw ? bark.hl : x >= bx + hw - Math.max(1, Math.round(hw * 0.6)) ? bark.sh : bark.b;
        // bark: short vertical grain marks
        if (x > bx - hw && (x * 5 + Math.floor(y / 4) * 3) % 7 === 0 && y % 4 !== 0) c = bark.sh;
        P.px(x, y, c);
      }
    }
    // roots flare
    P.px(bx - Math.round(0.2 * s * ART_PPM), base, bark.sh);
    P.px(bx + Math.round(0.2 * s * ART_PPM) - 1, base, bark.dk);
    for (const sd of [-1, 1])
      for (let i = 0; i < Math.round(R * 0.45); i++)
        P.rect(
          bx + sd * (2 + i) - (sd < 0 ? 1 : 0),
          tTop + Math.round(H * 0.25) - i,
          2,
          1,
          i % 4 === 0 ? bark.sh : bark.b,
        );
    const cy = base - H;
    const blobs = [
      [0, 0, R],
      [-R * 0.62, R * 0.45, R * 0.72],
      [R * 0.62, R * 0.45, R * 0.72],
      [-R * 0.3, -R * 0.35, R * 0.7],
      [R * 0.35, -R * 0.25, R * 0.62],
    ].map(([dx, dy, r]) => [
      bx + dx + (rng() - 0.5) * 0.25 * s * ART_PPM,
      cy + dy + (rng() - 0.5) * 0.2 * s * ART_PPM,
      r * (0.9 + rng() * 0.15),
    ]);
    canopy(P, blobs, LEAF[kind % LEAF.length], rng, Math.max(4, R * 0.44), { sparkle: true });
    // a few fruit or blossom dots on green trees
    if (kind % LEAF.length < 4 && rng() < 0.4) {
      const fc = rng() < 0.5 ? '#e8504a' : '#fbe3ef';
      for (let i = 0; i < 6; i++) {
        const [x, y, r] = blobs[Math.floor(rng() * blobs.length)];
        const a = rng() * Math.PI * 2;
        const d = rng() * r * 0.75;
        const fx = Math.round(x + Math.cos(a) * d);
        const fy = Math.round(y + Math.sin(a) * d);
        if (P.alpha(fx, fy) && P.alpha(fx + 1, fy + 1)) {
          P.px(fx, fy, fc);
          P.px(fx + 1, fy, mixRgb(fc, '#3a1a2a', 0.25));
          P.px(fx, fy + 1, mixRgb(fc, '#3a1a2a', 0.25));
          P.px(fx + 1, fy + 1, mixRgb(fc, '#3a1a2a', 0.5));
        }
      }
    }
    P.outline();
    return { img: P.canvas(), ax: bx, ay: P.h };
  });
}

/** A pine: stacked tiers with saw-tooth edges, the lower tier shadowed by the one above. */
export function pineArt(s = 1, seed = 0) {
  return cached(`pine|${s.toFixed(2)}|${seed % 4}`, () => {
    const rng = mulberry32(seed * 131 + 3);
    const R = 1.2 * s * ART_PPM;
    const H = 4.0 * s * PY * ART_PPM;
    const W = Math.ceil(R * 2) + 6;
    const Ht = Math.ceil(H + 0.6 * ART_PPM * s) + 2;
    const P = new Pix(W, Ht);
    const bx = Math.floor(W / 2);
    const base = P.h - 1;
    const bark = ramp(BARK);
    const trunkH = Math.round(0.55 * s * ART_PPM);
    const tw = Math.max(2, Math.round(0.12 * s * ART_PPM));
    for (let y = base - trunkH - 4; y <= base; y++)
      for (let x = bx - tw; x < bx + tw; x++)
        P.px(x, y, x === bx - tw ? bark.hl : x >= bx + tw - 1 ? bark.sh : bark.b);
    const g = ramp('#3f7a4a');
    const top = 2;
    const bottom = base - trunkH;
    const tiers = 4;
    const span = bottom - top;
    for (let t = 0; t < tiers; t++) {
      const y0 = Math.round(top + (span * t) / (tiers + 0.6));
      const y1 = Math.round(top + (span * (t + 1.6)) / (tiers + 0.6));
      const halfMax = R * (0.45 + (0.55 * (t + 1)) / tiers);
      for (let y = y0; y <= y1; y++) {
        const k = (y - y0) / (y1 - y0);
        let half = Math.round(halfMax * k);
        // saw-tooth on the bottom rows
        if (y >= y1 - 1) half -= (y - (y1 - 1)) * 2;
        for (let x = bx - half; x < bx + half; x++) {
          const rel = (x - bx) / Math.max(1, half);
          let c = rel < -0.45 ? g.hl : rel < 0.2 ? g.b : rel < 0.7 ? g.sh : g.dk;
          if (y >= y1 - 1 && (x - bx + 64) % 4 >= 2) continue;
          if (t > 0 && y - y0 < 3) c = rel < -0.2 ? g.sh : g.dk; // shadow under the tier above
          P.px(x, y, c);
        }
      }
      void rng;
    }
    P.px(bx - 1, top - 1, g.hl);
    P.outline();
    return { img: P.canvas(), ax: bx, ay: P.h };
  });
}

/** A round bush, sometimes with flowers. */
export function bushArt(color = '#4f9a3a', s = 1, seed = 0) {
  return cached(`bush|${color}|${s.toFixed(2)}|${seed % 5}`, () => {
    const rng = mulberry32(seed * 53 + 11);
    const R = 0.42 * s * ART_PPM;
    const W = Math.ceil(R * 4) + 4;
    const Ht = Math.ceil(R * 2.2) + 3;
    const P = new Pix(W, Ht);
    const bx = W / 2;
    const base = P.h - 1;
    const blobs = [
      [bx - R * 0.75, base - R * 0.8, R * 0.85],
      [bx + R * 0.75, base - R * 0.8, R * 0.85],
      [bx, base - R * 1.15, R],
    ].map(([x, y, r]) => [x + (rng() - 0.5) * 2, y, r * (0.92 + rng() * 0.12)]);
    canopy(P, blobs, color, rng, Math.max(3, R * 0.55));
    // flat bottom where it sits on the ground
    for (let x = 0; x < P.w; x++) if (P.alpha(x, base - 1)) P.px(x, base, ramp(color).dk);
    if (rng() < 0.45) {
      const fc = BLOOMS[Math.floor(rng() * BLOOMS.length)];
      for (let i = 0; i < 5; i++) {
        const x = Math.round(bx + (rng() - 0.5) * R * 2.4);
        const y = Math.round(base - R * (0.6 + rng() * 1.1));
        if (P.alpha(x, y) && P.alpha(x + 1, y + 1)) {
          P.px(x, y, fc);
          P.px(x + 1, y, mixRgb(fc, '#5a2040', 0.25));
          P.px(x, y + 1, mixRgb(fc, '#5a2040', 0.25));
          P.px(x + 1, y + 1, mixRgb(fc, '#5a2040', 0.45));
        }
      }
    }
    P.outline();
    return { img: P.canvas(), ax: Math.floor(bx), ay: P.h };
  });
}

/** A flower bed w x d meters: a soil box with rows of little blooms. */
export function flowerBedArt(w = 1, d = 1, seed = 0) {
  return cached(`bed|${w.toFixed(2)}|${d.toFixed(2)}|${seed % 4}`, () => {
    const rng = mulberry32(seed * 17 + 5);
    const W = Math.round(w * ART_PPM);
    const D = Math.round(d * 0.8 * ART_PPM);
    const top = 8;
    const P = new Pix(W + 2, D + top + 2);
    const soil = ramp('#6b4428');
    const wood = ramp('#a0764a');
    // the bed: a wooden rim and soil
    P.rect(1, top, W, D, soil.b);
    for (let x = 1; x <= W; x++) {
      P.px(x, top, wood.hl);
      P.px(x, top + D - 1, wood.sh);
      P.px(x, top + D, wood.dk);
    }
    for (let y = top; y < top + D; y++) {
      P.px(1, y, wood.b);
      P.px(W, y, wood.sh);
    }
    for (let y = top + 2; y < top + D - 1; y += 3)
      for (let x = 3 + (y % 2) * 2; x < W - 1; x += 5) P.px(x, y, soil.sh);
    // blooms in staggered rows, back rows first
    const leaf = ramp('#4f9a3a');
    const rows = Math.max(1, Math.round(D / 6));
    for (let r = 0; r < rows; r++) {
      const fy = top + 3 + Math.round(((D - 5) * (r + 0.5)) / rows);
      for (let x = 3 + (r % 2) * 3; x < W - 2; x += 6) {
        const fx = x + Math.round((rng() - 0.5) * 2);
        const c = BLOOMS[Math.floor(rng() * BLOOMS.length)];
        const cr = ramp(c);
        P.rect(fx, fy - 4, 1, 4, leaf.sh);
        P.px(fx - 1, fy - 2, leaf.b);
        P.px(fx + 1, fy - 1, leaf.hl);
        // a plus-shaped bloom with a yellow eye
        P.px(fx, fy - 7, cr.hl);
        P.px(fx - 1, fy - 6, cr.b);
        P.px(fx + 1, fy - 6, cr.sh);
        P.px(fx, fy - 5, cr.sh);
        P.px(fx, fy - 6, '#ffd166');
      }
    }
    P.outline();
    return { img: P.canvas(), ax: Math.round(W / 2) + 1, ay: top + Math.round(D / 2) };
  });
}
