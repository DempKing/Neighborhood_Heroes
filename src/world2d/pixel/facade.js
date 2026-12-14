// Pixel-art building fronts. Each facade is painted pixel by pixel in the
// order a pixel artist builds a building: wall material, trim, windows and
// doors (frames with a lit sill and a dark top, glass with a glint, panels
// and a knob), little extras (shutters, flower boxes, a porch light, an attic
// vent), then shadows under the eaves and sills, then colored outlines.
// Facades are drawn at ART_PPM pixels per screen meter, so at the normal zoom
// they sit 1:1 on the low-res canvas, like the characters.
import { mulberry32 } from '../../game/rng.js';
import { ART_PPM, Pix, mixRgb, ramp } from './pix.js';

const PY = 0.92;
const U = ART_PPM; // pixels per meter across
const V = ART_PPM * PY; // pixels per meter of height (walls are foreshortened)
const GLASS = ramp('#8fc3e0');
const GLASS_DARK = ramp('#4f7896');
const BLOOMS = ['#ff6b9a', '#ffd166', '#f78c6b', '#c77dff', '#fbf6ea'];

const cache = new Map();
function cached(key, make) {
  let c = cache.get(key);
  if (!c) {
    c = make();
    cache.set(key, c);
  }
  return c;
}

/** Fills a rectangle with a wall material, lit from the top-left. */
function wallFill(P, x0, y0, w, h, color, mat, inside = () => true) {
  const r = ramp(color);
  const soft = mixRgb(r.b, r.sh, 0.75);
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      if (!inside(x, y)) continue;
      let c = r.b;
      const ly = y - y0;
      if (mat === 'siding') {
        // lap siding: each 4px board has a lit top edge and a shadow line under its lip
        const k = ly % 4;
        c = k === 0 ? r.hl : k === 3 ? soft : r.b;
      } else if (mat === 'brick') {
        // 3px courses of 8px bricks, staggered, with light mortar seams
        const row = Math.floor(ly / 4);
        const k = ly % 4;
        const bx = (x - x0 + (row % 2) * 4) % 8;
        const mortar = mixRgb(r.hl, '#efe6d8', 0.55);
        if (k === 3 || bx === 7) c = mortar;
        else if (k === 0 && bx < 6) c = r.hl;
        else if (bx === 6) c = r.sh;
        // a few darker bricks so the wall doesn't look like a grid
        if (c === r.b && (row * 7 + Math.floor((x - x0 + (row % 2) * 4) / 8) * 13) % 11 === 0) c = r.sh;
      } else if (mat === 'stucco') {
        c = (x * 7 + y * 13) % 29 === 0 ? r.sh : (x * 11 + y * 5) % 37 === 0 ? r.hl : r.b;
      } else if (mat === 'panel') {
        const k = (x - x0) % 12;
        c = k === 0 ? r.hl : k === 11 ? r.sh : r.b;
      }
      P.px(x, y, c);
    }
}

/** A window: trim frame, mullions, glass with a glint, a lit sill; optional shutters and a flower box. */
export function windowArt(P, cx, top, w, h, trim, opts = {}) {
  const t = ramp(trim);
  const x0 = Math.round(cx - w / 2);
  const y0 = Math.round(top);
  // glass: darker at the top (the eave's shadow), a diagonal glint
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      const k = (y - y0) / h;
      let c = k < 0.18 ? GLASS_DARK.b : k < 0.5 ? GLASS.sh : GLASS.b;
      const d = x - x0 + (y - y0);
      if (d === Math.round(w * 0.55) || d === Math.round(w * 0.55) + 2) c = GLASS.hl;
      if (opts.lit) c = k < 0.18 ? [230, 170, 90] : [255, 214, 130];
      P.px(x, y, c);
    }
  // curtains peeking in the corners
  if (opts.curtain) {
    const cr = ramp(opts.curtain);
    for (let y = y0; y < y0 + h - 1; y++) {
      const span = Math.max(1, Math.round(2 + (y - y0) * 0.12));
      for (let i = 0; i < span; i++) {
        P.px(x0 + i, y, i === span - 1 ? cr.sh : cr.b);
        P.px(x0 + w - 1 - i, y, i === span - 1 ? cr.sh : cr.b);
      }
    }
  }
  // mullions
  const mx = x0 + Math.floor(w / 2);
  const my = y0 + Math.floor(h / 2);
  P.rect(mx, y0, 1, h, t.b);
  P.rect(x0, my, w, 1, t.b);
  // frame: lit top/left, shaded right/bottom
  for (let x = x0 - 2; x < x0 + w + 2; x++) {
    P.px(x, y0 - 2, t.hl);
    P.px(x, y0 - 1, t.b);
  }
  for (let y = y0 - 2; y < y0 + h; y++) {
    P.px(x0 - 2, y, t.hl);
    P.px(x0 - 1, y, t.b);
    P.px(x0 + w, y, t.b);
    P.px(x0 + w + 1, y, t.sh);
  }
  // the sill sticks out, lit on top, with a shadow under it
  P.rect(x0 - 3, y0 + h, w + 6, 1, t.hl);
  P.rect(x0 - 3, y0 + h + 1, w + 6, 1, t.sh);
  P.rect(x0 - 2, y0 + h + 2, w + 4, 1, [40, 30, 50], 70);
  if (opts.shutter) {
    const s = ramp(opts.shutter);
    const sw = Math.max(3, Math.round(w * 0.36));
    for (const sx of [x0 - 3 - sw, x0 + w + 3]) {
      for (let y = y0 - 2; y < y0 + h; y++)
        for (let x = sx; x < sx + sw; x++) {
          let c = (y - y0) % 3 === 0 ? s.sh : s.b;
          if (x === sx) c = s.hl;
          if (x === sx + sw - 1) c = s.sh;
          P.px(x, y, c);
        }
      P.rect(sx, y0 + h, sw, 1, [40, 30, 50], 60);
    }
  }
  if (opts.flowers) {
    const box = ramp(opts.flowers);
    const by = y0 + h + 2;
    P.rect(x0 - 2, by, w + 4, 3, box.b);
    P.rect(x0 - 2, by, w + 4, 1, box.hl);
    P.rect(x0 - 2, by + 2, w + 4, 1, box.sh);
    const rng = mulberry32(cx * 7 + top);
    const leaf = ramp('#4f9a3a');
    for (let x = x0 - 1; x < x0 + w + 1; x += 2) {
      P.px(x, by - 1, leaf.b);
      P.px(x + 1, by - 1, leaf.sh);
      if (rng() < 0.6) {
        const c = ramp(BLOOMS[Math.floor(rng() * BLOOMS.length)]);
        P.px(x, by - 2, c.hl);
        P.px(x + 1, by - 2, c.b);
      }
    }
  }
}

/** A front door with panels, a knob, a frame and a little window up top. */
export function doorArt(P, cx, bottom, w, h, color, trim, opts = {}) {
  const d = ramp(color);
  const t = ramp(trim);
  const x0 = Math.round(cx - w / 2);
  const y0 = Math.round(bottom - h);
  P.rect(x0, y0, w, h, d.b);
  // panels: recessed, so shaded top/left inside and lit bottom/right
  const pw = Math.floor((w - 5) / 2);
  const glass = opts.glass !== false;
  const rows = glass
    ? [
        [0.42, 0.25],
        [0.72, 0.22],
      ]
    : [
        [0.08, 0.38],
        [0.55, 0.38],
      ];
  if (glass) {
    // a small window in the top of the door
    const gy = y0 + 3;
    const gh = Math.round(h * 0.25);
    P.rect(x0 + 2, gy, w - 4, gh, GLASS.b);
    P.rect(x0 + 2, gy, w - 4, 2, GLASS_DARK.b);
    P.px(x0 + 4, gy + 3, GLASS.hl);
    P.px(x0 + 5, gy + 2, GLASS.hl);
    P.rect(x0 + 2, gy + gh, w - 4, 1, d.hl);
  }
  for (const [ry, rh] of rows)
    for (const px of [x0 + 2, x0 + 3 + pw]) {
      const py = y0 + Math.round(h * ry);
      const ph = Math.round(h * rh);
      P.rect(px, py, pw, ph, d.b);
      P.rect(px, py, pw, 1, d.dk);
      P.rect(px, py, 1, ph, d.sh);
      P.rect(px, py + ph - 1, pw, 1, d.hl);
      P.rect(px + pw - 1, py + 1, 1, ph - 1, d.hl);
    }
  // knob
  P.px(x0 + w - 3, y0 + Math.round(h * 0.55), '#f2c94c');
  P.px(x0 + w - 3, y0 + Math.round(h * 0.55) + 1, '#b0852a');
  // frame
  P.rect(x0 - 2, y0 - 3, w + 4, 2, t.hl);
  P.rect(x0 - 2, y0 - 1, w + 4, 1, t.sh);
  P.rect(x0 - 2, y0, 2, h, t.b);
  P.px(x0 - 2, y0, t.hl);
  P.rect(x0 + w, y0, 2, h, t.sh);
  // the door's left edge is lit, a shadow falls under the head trim
  P.rect(x0, y0, 1, h, d.hl);
  P.rect(x0, y0, w, 1, d.dk);
  if (opts.lamp) {
    // a porch light beside the door with a warm glow
    const lx = x0 + w + 4;
    const ly = y0 + Math.round(h * 0.2);
    P.rect(lx - 2, ly - 2, 7, 7, [255, 214, 130], 40);
    P.rect(lx, ly, 3, 4, '#ffe39a');
    P.rect(lx, ly - 1, 3, 1, '#3a2e2a');
    P.rect(lx, ly + 4, 3, 1, '#3a2e2a');
    P.px(lx, ly, '#fff6d0');
  }
  if (opts.number != null) {
    const nx = x0 - 8;
    const ny = y0 + 6;
    P.rect(nx, ny, 5, 4, '#2b1d16');
    P.rect(nx + 1, ny + 1, 3, 2, '#f4e6c8');
  }
}

/**
 * The front of a house: siding or brick, a gable with a vent, windows, door,
 * shutters, flower boxes and a porch light. Sizes in meters (like houseShape).
 * Returns { img, ax, ay } with the anchor at the bottom center (ground level).
 */
export function houseFacade(o) {
  const key = JSON.stringify(o);
  return cached(key, () => {
    const rng = mulberry32(Math.round(o.seed || 0) + 3);
    const over = 0.45; // the roof overhangs the walls
    const W = Math.round((o.w + over * 2) * U) + 4;
    const wallTop = Math.round((o.H + 0.3) * V);
    const gableH = Math.round(o.rh * V);
    const Ht = wallTop + gableH + 6;
    const P = new Pix(W, Ht);
    const G = Ht - 1; // ground row
    const yOf = (m) => G - Math.round(m * V); // world height -> row
    const xOf = (m) => Math.round(W / 2 + m * U); // offset from center -> column
    const mat = o.brick ? 'brick' : 'siding';
    const trim = o.trim || '#ffffff';
    const t = ramp(trim);
    const wx0 = Math.round(W / 2 - (o.w * U) / 2);
    const wx1 = W - wx0;
    // gable: a triangle of the wall material above the walls
    const gTop = yOf(o.H + 0.3) - gableH;
    const gBase = yOf(o.H + 0.3);
    wallFill(P, wx0, gTop, wx1 - wx0, gBase - gTop, o.wall, mat, (x, y) => {
      const k = (gBase - y) / gableH; // 0 at the eaves, 1 at the ridge
      const half = ((wx1 - wx0) / 2) * (1 - k);
      return Math.abs(x + 0.5 - W / 2) <= half;
    });
    // rake trim along the gable edges
    for (let y = gTop; y < gBase; y++) {
      const k = (gBase - y) / gableH;
      const half = Math.round(((wx1 - wx0) / 2) * (1 - k));
      P.px(W / 2 - half, y, t.hl);
      P.px(W / 2 - half + 1, y, t.b);
      P.px(W / 2 + half - 1, y, t.sh);
      P.px(W / 2 + half - 2, y, t.b);
    }
    // the roof's edge along both rakes: a thick shingle band with a lit top and
    // a dark underside, reaching past the walls (the overhang)
    if (o.roof) {
      const rf = ramp(o.roof);
      const ex = wx0 - Math.round(over * U); // eave corner
      const ey = gBase + 2;
      const rx = W / 2;
      const ry = gTop - 3;
      const steps = Math.max(1, rx - ex);
      for (let i = 0; i <= steps; i++) {
        const y = Math.round(ey + ((ry - ey) * i) / steps);
        for (const sd of [-1, 1]) {
          const x = Math.round(sd < 0 ? ex + i : W - 1 - ex - i);
          P.px(x, y - 1, rf.hl);
          P.px(x, y, rf.b);
          P.px(x, y + 1, rf.b);
          P.px(x, y + 2, rf.sh);
          P.px(x, y + 3, rf.dk);
          if (i % 6 === 3) P.px(x, y + 1, rf.sh); // shingle tabs
        }
      }
      // ridge cap
      P.rect(rx - 2, ry - 2, 4, 2, rf.hl);
    }
    // attic vent: a little round window
    const vy = gBase - Math.round(gableH * 0.45);
    if (gableH > 14) {
      const r = 3;
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
          const dd = x * x + y * y;
          if (dd <= r * r + 1)
            P.px(W / 2 + x, vy + y, dd > (r - 1) * (r - 1) + 1 ? t.b : y < 0 ? GLASS_DARK.b : GLASS.sh);
        }
      P.px(W / 2 - 1, vy - 1, GLASS.hl);
    }
    // walls
    const foundTop = yOf(0.35);
    wallFill(P, wx0, gBase, wx1 - wx0, foundTop - gBase, o.wall, mat);
    // corner boards
    for (let y = gBase; y < foundTop; y++) {
      P.px(wx0, y, t.hl);
      P.px(wx0 + 1, y, t.b);
      P.px(wx1 - 2, y, t.b);
      P.px(wx1 - 1, y, t.sh);
    }
    // frieze board under the eaves, and the eave's shadow on the wall
    P.rect(wx0, gBase, wx1 - wx0, 2, t.b);
    P.rect(wx0, gBase, wx1 - wx0, 1, t.hl);
    P.rect(wx0 + 2, gBase + 2, wx1 - wx0 - 4, 3, [40, 30, 60], 60);
    // foundation: stone blocks
    const st = ramp('#a8a29a');
    for (let y = foundTop; y <= G; y++)
      for (let x = wx0 - 2; x < wx1 + 2; x++) {
        const row = Math.floor((y - foundTop) / 4);
        const seam = (y - foundTop) % 4 === 3 || (x + row * 5) % 10 === 0;
        P.px(x, y, seam ? st.sh : (y - foundTop) % 4 === 0 ? st.hl : st.b);
      }
    // windows (front slots; colonial houses get a second floor)
    const winW = Math.round(1.2 * U) - 4;
    const winH = Math.round(1.15 * V) - 4;
    const sill = 1.55 - 1.15 / 2;
    const curtain = o.curtain || ['#f4e6c8', '#ffd6e0', '#d6f0e0', '#fff1b8'][Math.floor(rng() * 4)];
    const flowers = o.flowerBox
      ? o.flowerBox
      : rng() < 0.55
        ? ['#a0764a', '#c0503a', '#3f6e8c', '#5d7a3a'][Math.floor(rng() * 4)]
        : null;
    for (const sx of o.slots) {
      windowArt(P, xOf(sx), yOf(sill + 1.15) + 2, winW, winH, trim, {
        shutter: o.shutter,
        curtain,
        flowers,
      });
    }
    if (o.style === 'colonial')
      for (const sx of [-o.w * 0.32, 0, o.w * 0.32])
        windowArt(
          P,
          xOf(sx),
          yOf(sill + 1.15 + o.h * 0.85) + 2,
          Math.round(1.1 * U) - 4,
          Math.round(1.1 * V) - 4,
          trim,
          {
            shutter: o.shutter,
            curtain,
          },
        );
    // the door sits on the porch (0.35m up)
    doorArt(
      P,
      xOf(o.doorDX),
      yOf(0.35),
      Math.round(1.05 * U) - 2,
      Math.round(2.15 * V),
      o.door || '#7a2e2e',
      trim,
      {
        lamp: true,
        number: true,
      },
    );
    // a little shingled hood over the door (craftsman and farm houses have a full porch roof instead)
    if (o.roof && o.style !== 'craftsman' && o.style !== 'farm') {
      const rf = ramp(o.roof);
      const cx = xOf(o.doorDX);
      const hw = Math.round(0.8 * U);
      const y1 = yOf(0.35) - Math.round(2.15 * V) - 4;
      for (let i = 0; i < 6; i++) {
        const half = hw - (5 - i);
        const c = i === 0 ? rf.hl : i === 5 ? rf.dk : i % 2 ? rf.b : rf.sh;
        P.rect(cx - half, y1 - 5 + i, half * 2, 1, c);
      }
      P.rect(cx - hw + 1, y1 + 1, hw * 2 - 2, 2, [40, 30, 60], 70);
      for (const sd of [-1, 1]) P.rect(cx + sd * (hw - 3) - (sd > 0 ? 1 : 0), y1 + 1, 2, 3, t.b); // brackets
    }
    P.outline();
    return { img: P.canvas(), ax: Math.round(W / 2), ay: Ht };
  });
}

/** A garage door: sectional panels with a row of little windows. */
export function garageFacade(o) {
  return cached(`garage|${o.w}|${o.h}|${o.wall}|${o.trim}`, () => {
    const W = Math.round(o.w * U) + 4;
    const Ht = Math.round(o.h * V) + 4;
    const P = new Pix(W, Ht);
    const d = ramp(o.door || '#f2f2f2');
    const t = ramp(o.trim || '#ffffff');
    P.rect(0, 0, W, Ht, t.b);
    P.rect(0, 0, W, 1, t.hl);
    P.rect(W - 1, 0, 1, Ht, t.sh);
    const x0 = 2;
    const y0 = 3;
    const w = W - 4;
    const h = Ht - 3;
    for (let y = y0; y < y0 + h; y++)
      for (let x = x0; x < x0 + w; x++) {
        const k = (y - y0) % 7;
        P.px(x, y, k === 0 ? d.hl : k === 6 ? d.sh : d.b);
      }
    // shadow under the head trim, windows in the top section
    P.rect(x0, y0, w, 2, [40, 30, 60], 70);
    const n = Math.max(2, Math.round(w / 16));
    for (let i = 0; i < n; i++) {
      const wx = x0 + 3 + Math.round((i * (w - 6)) / n);
      const ww = Math.round((w - 6) / n) - 3;
      P.rect(wx, y0 + 2, ww, 3, GLASS.sh);
      P.px(wx + 1, y0 + 2, GLASS.hl);
    }
    P.outline();
    return { img: P.canvas(), ax: Math.round(W / 2), ay: Ht };
  });
}

/** The front of a brick apartment block: rows of windows, little balconies, an entry with an awning. */
export function apartmentFacade(o) {
  return cached(`apt|${JSON.stringify(o)}`, () => {
    const W = Math.round(o.w * U) + 4;
    const Hm = o.floors * 3;
    const Ht = Math.round((Hm + 0.4) * V) + 4;
    const P = new Pix(W, Ht);
    const G = Ht - 1;
    const yOf = (m) => G - Math.round(m * V);
    const xOf = (m) => Math.round(W / 2 + m * U);
    const x0 = 2;
    const x1 = W - 2;
    wallFill(P, x0, yOf(Hm), x1 - x0, G - yOf(Hm) + 1, o.wall, 'brick');
    // cornice: a light stone band with a shadow under it, and a band between floors
    const st = ramp('#d8d2c4');
    const cy = yOf(Hm + 0.4);
    P.rect(0, cy, W, yOf(Hm) - cy, st.b);
    P.rect(0, cy, W, 1, st.hl);
    P.rect(0, yOf(Hm) - 1, W, 1, st.sh);
    P.rect(x0, yOf(Hm), x1 - x0, 2, [40, 30, 60], 60);
    for (let f = 1; f < o.floors; f++) {
      P.rect(x0, yOf(f * 3) - 1, x1 - x0, 2, st.b);
      P.rect(x0, yOf(f * 3) - 1, x1 - x0, 1, st.hl);
    }
    const rng = mulberry32(o.w * 13 + o.floors);
    const metal = ramp('#3a3d46');
    for (let f = 0; f < o.floors; f++)
      for (let i = 0; i < 5; i++) {
        const wx = -o.w / 2 + 1.6 + i * ((o.w - 3.2) / 4);
        if (f === 0 && i === 2) continue; // the entry
        const lit = rng() < 0.2;
        const curtain = ['#f4e6c8', '#ffd6e0', '#d6f0e0', '#fff1b8', '#c9d6ff'][Math.floor(rng() * 5)];
        windowArt(
          P,
          xOf(wx),
          yOf(f * 3 + 1.6 + 0.65) + 2,
          Math.round(1.1 * U) - 4,
          Math.round(1.3 * V) - 4,
          '#f4f1ea',
          {
            curtain,
            lit,
            flowers: f > 0 && i % 2 === 1 && rng() < 0.5 ? '#a0764a' : null,
          },
        );
        if (f > 0 && i % 2 === 0) {
          // a little balcony: a slab and a railing in front of the window
          const bx = xOf(wx) - Math.round(0.95 * U);
          const bw = Math.round(1.9 * U);
          const by = yOf(f * 3 + 0.8);
          P.rect(bx, by, bw, 2, st.b);
          P.rect(bx, by, bw, 1, st.hl);
          P.rect(bx, by + 2, bw, 1, [40, 30, 60], 80);
          P.rect(bx, by - Math.round(0.8 * V), bw, 1, metal.b);
          for (let k = 0; k < bw; k += 3)
            P.rect(bx + k, by - Math.round(0.8 * V), 1, Math.round(0.8 * V), metal.b);
          if (rng() < 0.5) {
            // a potted plant on the balcony
            const pr = ramp('#c8693c');
            const lf = ramp('#4f9a3a');
            const px = bx + 3 + Math.floor(rng() * (bw - 8));
            P.rect(px, by - 4, 4, 4, pr.b);
            P.rect(px, by - 4, 4, 1, pr.hl);
            P.rect(px - 1, by - 8, 6, 4, lf.b);
            P.rect(px, by - 9, 3, 1, lf.hl);
          }
        }
      }
    // entry: a big door with an awning over it
    doorArt(P, xOf(0), G, Math.round(2.2 * U) - 4, Math.round(2.6 * V), '#5d4037', '#f4f1ea', {
      lamp: false,
    });
    const aw = ramp(o.awning || '#3d5a80');
    const ay = yOf(2.9);
    const ax0 = xOf(-1.5);
    const aw1 = Math.round(3 * U);
    for (let y = 0; y < 7; y++)
      for (let x = 0; x < aw1; x++) {
        const stripe = Math.floor(x / 6) % 2 === 0;
        P.px(ax0 + x, ay + y, y === 0 ? aw.hl : stripe ? aw.b : mixRgb(aw.b, '#ffffff', 0.7));
      }
    for (let x = 0; x < aw1; x += 6) P.rect(ax0 + x + 1, ay + 7, 4, 2, aw.sh); // scalloped edge
    P.rect(ax0, ay + 9, aw1, 2, [40, 30, 60], 60);
    // AC units on the top floor
    for (let k = 0; k < 3; k++) {
      const ux = xOf(o.w / 2 - 1 - k * 1.2) - 7;
      const uy = yOf(Hm - 2.2 + 0.5);
      const m = ramp('#cfcfcf');
      P.rect(ux, uy, 14, 11, m.b);
      P.rect(ux, uy, 14, 1, m.hl);
      for (let y = uy + 3; y < uy + 10; y += 2) P.rect(ux + 2, y, 10, 1, m.sh);
    }
    P.outline();
    return { img: P.canvas(), ax: Math.round(W / 2), ay: Ht };
  });
}

/** One framed window (for long walls like the school's), anchored at the bottom of the glass. */
export function windowPanel(w, h, trim = '#ffffff', seed = 0) {
  return cached(`win|${w}|${h}|${trim}|${seed % 5}`, () => {
    const gw = Math.round(w * U) - 4;
    const gh = Math.round(h * V) - 4;
    const P = new Pix(gw + 8, gh + 8);
    const curtain = ['#f4e6c8', null, '#d6f0e0', null, '#fff1b8'][seed % 5];
    windowArt(P, 4 + gw / 2, 3, gw, gh, trim, { curtain });
    P.outline();
    return { img: P.canvas(), ax: Math.round(4 + gw / 2), ay: 3 + gh };
  });
}

export { wallFill };
