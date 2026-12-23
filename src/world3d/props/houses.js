// Houses and apartment blocks: modeled siding, roofs, porches, windows and doors.
import { hashString, mulberry32 } from '../../game/rng.js';
import { BOX, mix, PRISM, RBOX, shade } from '../build.js';

/** A window with frame, bars, sill and glass, on a wall facing direction `face` (+1 = +z, or +x with axis 'x'). */
export function windowOn(
  b,
  x,
  y,
  z,
  w,
  h,
  face = 1,
  axis = 'z',
  frame = '#ffffff',
  shutters = null,
  box = null,
) {
  const P = (dx, dz) => (axis === 'z' ? [x + dx, z + dz * face] : [x + dz * face, z + dx]);
  const add = (ww, hh, dd, col, dx, dy, dz, mat, geom = BOX) => {
    const [px, pz] = P(dx, dz);
    b.add(geom, col, [px, y + dy, pz], [0, axis === 'z' ? 0 : Math.PI / 2, 0], [ww, hh, dd], null, mat);
  };
  add(w, h, 0.04, '#7cc4ec', 0, 0, 0.02, 'window');
  // half-drawn curtain behind the glass line
  add(w * 0.2, h, 0.02, '#fff4dd', -w * 0.4, 0, 0.045, 'paint');
  add(w * 0.2, h, 0.02, '#fff4dd', w * 0.4, 0, 0.045, 'paint');
  add(w + 0.24, 0.12, 0.13, frame, 0, h / 2 + 0.05, 0.05, 'paint', RBOX);
  add(0.11, h + 0.1, 0.12, frame, -w / 2 - 0.03, 0, 0.05, 'paint');
  add(0.11, h + 0.1, 0.12, frame, w / 2 + 0.03, 0, 0.05, 'paint');
  add(0.05, h, 0.07, frame, 0, 0, 0.05, 'paint');
  add(w, 0.05, 0.07, frame, 0, 0.04, 0.05, 'paint');
  add(w + 0.34, 0.09, 0.24, frame, 0, -h / 2 - 0.05, 0.1, 'paint', RBOX);
  if (shutters)
    for (const sd of [-1, 1]) {
      const sx = sd * (w / 2 + 0.31);
      add(0.42, h + 0.12, 0.07, shutters, sx, 0, 0.04, 'paint', RBOX);
      for (let k = 0; k < 5; k++)
        add(0.3, 0.045, 0.03, shade(shutters, 0.8), sx, -h * 0.36 + k * h * 0.18, 0.08, 'paint');
    }
  if (box) {
    add(w + 0.1, 0.24, 0.3, '#a9673f', 0, -h / 2 - 0.22, 0.2, 'wood', RBOX);
    for (let k = 0; k < 6; k++) {
      const [px, pz] = P(-w / 2 + 0.12 + (k * (w - 0.24)) / 5, 0.24);
      b.sphere(0.13, '#4fae54', px, y - h / 2 - 0.05, pz, [1, 0.8, 1], { mat: 'leaves', low: true });
      b.sphere(0.07, box, px + 0.03, y - h / 2 + 0.06, pz + 0.08 * face, [1, 1, 1], {
        mat: 'leaves',
        low: true,
      });
    }
  }
}

/** A paneled front door with frame, window, knob, light and doormat. */
function frontDoor(b, x, y, z, color, trim, face = 1, w = 1.1, h = 2.15) {
  b.rbox(w, h, 0.1, color, x, y, z + 0.03 * face, { mat: 'paint' });
  for (const sd of [-1, 1])
    for (const [yy, hh] of [
      [0.18, 0.62],
      [0.95, 0.42],
    ])
      b.rbox(w * 0.34, hh, 0.05, shade(color, 0.84), x + sd * w * 0.21, y + yy, z + 0.08 * face, {
        mat: 'paint',
      });
  b.rbox(w * 0.72, 0.42, 0.05, '#ffe9a8', x, y + 1.55, z + 0.08 * face, { mat: 'window' });
  b.sphere(0.055, '#ffc93c', x + w * 0.36, y + 1.02, z + 0.13 * face, [1, 1, 1], { mat: 'metal' });
  b.rbox(w + 0.36, 0.16, 0.2, trim, x, y + h, z + 0.06 * face, { mat: 'paint' });
  for (const sd of [-1, 1])
    b.box(0.15, h, 0.16, trim, x + sd * (w / 2 + 0.08), y, z + 0.05 * face, { mat: 'paint' });
  b.rbox(0.16, 0.26, 0.16, '#3a3f58', x + w / 2 + 0.36, y + 1.6, z + 0.1 * face, { mat: 'metal' });
  b.sphere(0.075, '#ffe7a3', x + w / 2 + 0.36, y + 1.7, z + 0.19 * face, [1, 1.2, 1], { mat: 'glow' });
  b.rbox(1.0, 0.03, 0.5, '#c98a4b', x, y, z + 0.42 * face, { mat: 'carpet' });
}

/** A gable roof whose triangle faces the street, with thick eaves and white trim. */
function gableRoof(b, x, y, z, w, d, rh, roof, trim, over = 0.5) {
  const slope = Math.atan2(rh, w / 2);
  const len = Math.hypot(w / 2 + over, (rh * (w / 2 + over)) / (w / 2));
  for (const sx of [-1, 1]) {
    const cx = x + (sx * (w / 2 + over)) / 2;
    const cy = y + rh - (rh * ((w / 2 + over) / 2)) / (w / 2);
    b.box(len, 0.2, d + over * 2, roof, cx, cy + 0.1, z, {
      rot: [0, 0, -sx * slope],
      center: true,
      mat: 'shingle',
    });
    for (const sz of [-1, 1])
      b.box(len, 0.24, 0.12, trim, cx, cy + 0.03, z + sz * (d / 2 + over), {
        rot: [0, 0, -sx * slope],
        center: true,
        mat: 'paint',
      });
  }
  b.rbox(0.3, 0.2, d + over * 2 + 0.08, shade(roof, 0.86), x, y + rh + 0.12, z, {
    center: true,
    mat: 'plain',
  });
}
/** A roof that slopes toward the street (ridge across the lot). */
function sideRoof(b, x, y, z, w, d, rh, roof, trim, wall, wallMat, over = 0.5) {
  const slope = Math.atan2(rh, d / 2);
  const len = Math.hypot(d / 2 + over, (rh * (d / 2 + over)) / (d / 2));
  for (const sz of [-1, 1]) {
    const cz = z + (sz * (d / 2 + over)) / 2;
    const cy = y + rh - (rh * ((d / 2 + over) / 2)) / (d / 2);
    b.box(w + over * 2, 0.2, len, roof, x, cy + 0.1, cz, {
      rot: [sz * slope, 0, 0],
      center: true,
      mat: 'shingle',
    });
    b.rbox(w + over * 2 + 0.06, 0.18, 0.16, trim, x, y - (rh * over) / (d / 2), z + sz * (d / 2 + over), {
      mat: 'paint',
    });
  }
  b.add(PRISM, wall, [x, y, z], [0, Math.PI / 2, 0], [d, rh, w - 0.02], null, wallMat);
  b.rbox(w + over * 2, 0.2, 0.3, shade(roof, 0.86), x, y + rh + 0.12, z, { center: true, mat: 'plain' });
}

/** Detailed suburban house facing +z (face=1) or -z (face=-1). Returns door/porch/window positions. */
export function house(b, x, z, opts = {}) {
  const w = opts.w || 8;
  const d = opts.d || 7;
  const h = opts.h || 3.0;
  const face = opts.face ?? 1;
  const wall = opts.wall || '#f2d6a2';
  const roof = opts.roof || '#7a3b2e';
  const trim = opts.trim || '#ffffff';
  const style = opts.style || 'ranch';
  const two = style === 'colonial';
  const H = two ? h * 1.85 : h;
  const wallMat = opts.brick ? 'brick' : 'siding';
  const rng = mulberry32(hashString(`${x},${z},${style}`));
  const door = opts.door || ['#d1495b', '#2a7f9e', '#e08e2b', '#4c8c4a', '#7b5ea7'][Math.floor(rng() * 5)];
  const bloom = ['#ff5d8f', '#ffd23f', '#ff8a3d', '#c77dff'][Math.floor(rng() * 4)];
  const y0 = 0.35;
  b.rbox(w + 0.3, y0 + 0.05, d + 0.3, '#b9b2ab', x, 0, z, { mat: 'concrete' });
  b.box(w, H, d, wall, x, y0, z, { collide: true, mat: wallMat });
  for (const cx of [-1, 1])
    for (const cz of [-1, 1])
      b.box(0.24, H, 0.24, trim, x + cx * (w / 2 - 0.02), y0, z + cz * (d / 2 - 0.02), { mat: 'paint' });
  b.rbox(w + 0.3, 0.2, d + 0.3, trim, x, y0 + H - 0.16, z, { mat: 'paint' });
  if (two) b.rbox(w + 0.12, 0.14, d + 0.12, trim, x, y0 + h - 0.02, z, { mat: 'paint' });
  const fz = z + (d / 2) * face;
  const top = y0 + H;
  const rh = style === 'craftsman' ? 2.0 : style === 'farm' ? 3.0 : 2.4;
  if (style === 'craftsman' || style === 'farm') {
    b.add(PRISM, wall, [x, top, z], [0, 0, 0], [w, rh, d - 0.02], null, wallMat);
    gableRoof(b, x, top, z, w, d, rh, roof, trim, 0.55);
    // attic window in the gable
    b.add(
      BOX,
      '#7cc4ec',
      [x, top + rh * 0.36, fz + 0.02 * face],
      [0, 0, 0],
      [0.8, 0.8, 0.04],
      null,
      'window',
    );
    b.rbox(1.0, 0.1, 0.12, trim, x, top + rh * 0.36 + 0.42, fz + 0.05 * face, { center: true, mat: 'paint' });
    b.rbox(1.04, 0.1, 0.18, trim, x, top + rh * 0.36 - 0.43, fz + 0.06 * face, {
      center: true,
      mat: 'paint',
    });
    for (const sd of [-0.44, 0, 0.44])
      b.box(0.07, 0.84, 0.08, trim, x + sd, top + rh * 0.36, fz + 0.05 * face, {
        center: true,
        mat: 'paint',
      });
  } else {
    sideRoof(b, x, top, z, w, d, rh, roof, trim, wall, wallMat, 0.55);
    // dormers (two-story) or a front gable (ranch)
    const dorm = two ? [-w * 0.27, w * 0.27] : [w * 0.24];
    for (const dx of dorm) {
      const dw = two ? 1.5 : w * 0.42;
      const dh = two ? 1.1 : 0.0;
      const dd = two ? 2.4 : 3.2;
      const rr = two ? 0.75 : 1.5;
      const cz = two ? fz - 1.35 * face : fz - (dd / 2 - 0.15) * face;
      const cy = two ? top + 0.35 : top - 0.05;
      if (dh) b.box(dw, dh, dd, wall, x + dx, cy, cz, { mat: wallMat });
      b.add(PRISM, wall, [x + dx, cy + dh, cz], [0, 0, 0], [dw, rr, dd - 0.02], null, wallMat);
      gableRoof(b, x + dx, cy + dh, cz, dw, dd, rr, roof, trim, 0.25);
      if (two) windowOn(b, x + dx, cy + 0.62, cz + (dd / 2) * face, 0.75, 0.75, face, 'z', trim);
      else
        b.cyl(0.26, 0.26, 0.08, '#7cc4ec', x + dx, cy + 0.6, cz + (dd / 2 + 0.01) * face, {
          rot: [Math.PI / 2, 0, 0],
          mat: 'window',
        });
    }
  }
  if (opts.chimney !== false) {
    const chx = x + w * 0.34;
    const chz = z - face * d * 0.18;
    b.box(0.9, rh + 1.5, 0.9, '#b5604a', chx, top - 0.3, chz, { mat: 'brick' });
    b.rbox(1.12, 0.22, 1.12, '#e4d9cb', chx, top + rh + 1.15, chz, { mat: 'concrete' });
    b.cyl(0.16, 0.2, 0.4, '#c9745a', chx, top + rh + 1.35, chz);
  }
  // porch, steps, front door
  const doorX = style === 'colonial' ? x : x - w * 0.18;
  const porchD = style === 'craftsman' || style === 'farm' ? 2.2 : 1.4;
  const porchW = style === 'farm' ? w : style === 'craftsman' ? 4.2 : 2.9;
  const pcx = style === 'farm' ? x : doorX;
  b.rbox(porchW, y0, porchD, '#d9b98c', pcx, 0, fz + (porchD / 2) * face, { mat: 'wood' });
  for (let i = 0; i < 2; i++)
    b.rbox(1.6, y0 - 0.12 - i * 0.11, 0.36, '#d8d0c6', doorX, 0, fz + (porchD + 0.16 + i * 0.32) * face, {
      mat: 'concrete',
    });
  frontDoor(b, doorX, y0, fz, door, trim, face);
  const py = y0 + 2.55;
  const pr = porchW + 0.5;
  if (style === 'craftsman' || style === 'farm') {
    const posts = style === 'farm' ? [-0.5, -0.17, 0.17, 0.5] : [-0.5, 0.5];
    const pz = fz + (porchD - 0.24) * face;
    for (const k of posts) {
      const px = pcx + k * (porchW - 0.4);
      if (style === 'craftsman') b.rbox(0.5, 0.95, 0.5, '#b9a58f', px, y0, pz, { mat: 'brick' });
      b.rbox(0.22, 2.4, 0.22, trim, px, y0 + 0.05, pz, { mat: 'paint' });
      b.rbox(0.34, 0.14, 0.34, trim, px, y0 + 2.35, pz, { mat: 'paint' });
    }
    // railings, leaving the steps open
    for (const [a, c] of [
      [pcx - porchW / 2 + 0.2, doorX - 0.85],
      [doorX + 0.85, pcx + porchW / 2 - 0.2],
    ]) {
      if (c - a < 0.35) continue;
      b.rbox(c - a, 0.09, 0.1, trim, (a + c) / 2, y0 + 0.78, pz, { mat: 'paint' });
      b.rbox(c - a, 0.07, 0.08, trim, (a + c) / 2, y0 + 0.14, pz, { mat: 'paint' });
      for (let q = a + 0.12; q < c - 0.05; q += 0.21)
        b.box(0.05, 0.64, 0.05, trim, q, y0 + 0.16, pz, { mat: 'paint' });
    }
    b.rbox(pr - 0.2, 0.2, 0.2, trim, pcx, py - 0.18, pz, { mat: 'paint' });
    b.box(pr, 0.16, porchD + 0.7, roof, pcx, py + 0.2, fz + (porchD / 2 - 0.02) * face, {
      center: true,
      rot: [face * 0.16, 0, 0],
      mat: 'shingle',
    });
  } else {
    // little gabled hood on brackets
    const hz = fz + 0.55 * face;
    b.add(PRISM, trim, [doorX, y0 + 2.42, hz], [0, 0, 0], [1.8, 0.62, 1.0], null, 'paint');
    gableRoof(b, doorX, y0 + 2.42, hz, 1.8, 1.0, 0.62, roof, trim, 0.16);
    for (const sd of [-1, 1])
      b.rbox(0.1, 0.6, 0.1, trim, doorX + sd * 0.82, y0 + 1.95, fz + 0.28 * face, {
        mat: 'paint',
        rot: [face * 0.7, 0, 0],
      });
    for (const sd of [-1, 1]) {
      b.cyl(0.2, 0.15, 0.32, '#d97b4f', doorX + sd * 1.12, y0, fz + (porchD - 0.35) * face);
      b.sphere(0.28, '#4fae54', doorX + sd * 1.12, y0 + 0.52, fz + (porchD - 0.35) * face, [1, 1, 1], {
        mat: 'leaves',
      });
      for (let q = 0; q < 4; q++)
        b.sphere(
          0.06,
          bloom,
          doorX + sd * 1.12 + Math.cos(q * 1.6) * 0.2,
          y0 + 0.62 + (q % 2) * 0.12,
          fz + (porchD - 0.35) * face + 0.2 * face,
          [1, 1, 1],
          { mat: 'leaves', low: true },
        );
    }
  }
  // windows
  const slots = style === 'colonial' ? [-w * 0.32, w * 0.32] : [w * 0.24];
  const windows = [];
  for (const sx of slots) {
    const ww = style === 'colonial' ? 1.25 : 2.1;
    windowOn(b, x + sx, y0 + 1.42, fz, ww, 1.3, face, 'z', trim, opts.shutter, bloom);
    windows.push({ x: x + sx, z: fz });
  }
  if (style === 'colonial')
    for (const sx of [-w * 0.32, 0, w * 0.32])
      windowOn(b, x + sx, y0 + h + 1.35, fz, 1.1, 1.2, face, 'z', trim, sx ? opts.shutter : null);
  for (const sd of [-1, 1]) {
    windowOn(b, x + (sd * w) / 2, y0 + 1.45, z + 1.4, 1.0, 1.1, sd, 'x', trim);
    if (two) windowOn(b, x + (sd * w) / 2, y0 + h + 1.35, z + 1.4, 1.0, 1.1, sd, 'x', trim);
  }
  if (opts.garage) {
    const gx = x + (w / 2 + 2.0) * opts.garage;
    const gd = d - 1;
    const gzc = z - face * 0.5;
    b.box(4, 2.7, gd, wall, gx, y0 - 0.05, gzc, { collide: true, mat: wallMat });
    b.rbox(4.3, 0.18, gd + 0.3, trim, gx, 2.9, gzc, { mat: 'paint' });
    sideRoof(b, gx, 3.05, gzc, 4, gd, 1.4, roof, trim, wall, wallMat, 0.35);
    const gz = gzc + (face * gd) / 2;
    b.rbox(3.5, 2.5, 0.12, trim, gx, 0.05, gz + 0.02 * face, { mat: 'paint' });
    for (let r = 0; r < 4; r++)
      for (let q = 0; q < 4; q++)
        b.rbox(
          0.72,
          0.48,
          0.06,
          r === 3 ? '#7cc4ec' : mix(trim, '#c9d1e0', 0.4),
          gx - 1.17 + q * 0.78,
          0.16 + r * 0.56,
          gz + 0.09 * face,
          {
            mat: r === 3 ? 'window' : 'paint',
          },
        );
    b.box(4.0, 0.06, 8, '#d9d3ca', gx, 0, z + face * (d / 2 + 3.6), { mat: 'concrete' });
  }
  return {
    door: { x: doorX, z: fz + (porchD + 0.6) * face },
    porch: { x: doorX, z: fz + porchD * 0.6 * face },
    windows,
  };
}

/** A brick apartment block facing +z: entry with awning, window rows, balconies, roof tanks. */
export function apartment(b, x, z, opts = {}) {
  const w = opts.w || 14;
  const d = opts.d || 9;
  const floors = opts.floors || 3;
  const wall = opts.wall || '#c98b5e';
  const fh = 3;
  const H = floors * fh;
  const fz = z + d / 2;
  const rng = mulberry32(hashString(`apt${x}`));
  const awn = opts.awning || '#2f7fb8';
  b.box(w, H, d, wall, x, 0, z, { collide: true, mat: 'brick' });
  b.rbox(w + 0.3, 0.5, d + 0.3, '#e6dccb', x, 0, z, { mat: 'concrete' });
  for (let f = 1; f < floors; f++)
    b.rbox(w + 0.16, 0.16, d + 0.16, '#efe6d6', x, f * fh, z, { mat: 'concrete' });
  b.rbox(w + 0.7, 0.5, d + 0.7, '#efe6d6', x, H, z, { mat: 'concrete' });
  b.rbox(w + 0.3, 0.6, 0.3, shade(wall, 0.9), x, H + 0.45, fz, { mat: 'brick' });
  for (let f = 0; f < floors; f++) {
    const y = f * fh + 1.75;
    for (const k of [-5.3, -2.9, 2.9, 5.3]) {
      const bal = f > 0 && Math.abs(k) < 4;
      if (bal) {
        // balcony: sliding door, slab, rail, sometimes a plant
        b.box(1.7, 2.1, 0.05, '#7cc4ec', x + k, f * fh + 0.2, fz + 0.02, { mat: 'window' });
        for (const q of [-0.9, 0, 0.9])
          b.box(0.1, 2.2, 0.1, '#ffffff', x + k + q, f * fh + 0.15, fz + 0.05, { mat: 'paint' });
        b.rbox(1.95, 0.12, 0.14, '#ffffff', x + k, f * fh + 2.32, fz + 0.05, { mat: 'paint' });
        b.rbox(2.3, 0.18, 1.2, '#efe6d6', x + k, f * fh - 0.02, fz + 0.6, { mat: 'concrete' });
        b.rbox(2.3, 0.08, 0.08, '#34405e', x + k, f * fh + 1.02, fz + 1.14, { mat: 'metal' });
        for (let q = 0; q <= 10; q++)
          b.box(0.04, 0.9, 0.04, '#34405e', x + k - 1.12 + q * 0.224, f * fh + 0.15, fz + 1.14, {
            mat: 'metal',
          });
        for (const s of [-1, 1])
          b.rbox(0.06, 0.08, 1.1, '#34405e', x + k + s * 1.12, f * fh + 1.02, fz + 0.6, { mat: 'metal' });
        if (rng() < 0.65) {
          b.cyl(0.18, 0.13, 0.28, '#d97b4f', x + k + 0.7, f * fh + 0.16, fz + 0.85);
          b.sphere(0.28, '#4fae54', x + k + 0.7, f * fh + 0.66, fz + 0.85, [1, 1.1, 1], { mat: 'leaves' });
        }
      } else {
        windowOn(
          b,
          x + k,
          y,
          fz,
          1.3,
          1.35,
          1,
          'z',
          '#ffffff',
          null,
          f === 0 && rng() < 0.6 ? '#ff5d8f' : null,
        );
        if (rng() < 0.3) {
          b.rbox(0.8, 0.45, 0.45, '#e3e8ef', x + k, y - 0.62, fz + 0.25, { mat: 'metal' });
          for (let q = 0; q < 4; q++)
            b.box(0.66, 0.03, 0.02, '#8d99ae', x + k, y - 0.55 + q * 0.09, fz + 0.485);
        }
      }
    }
    if (f > 0) windowOn(b, x, y, fz, 1.2, 1.3, 1);
  }
  // entry
  b.rbox(3, 0.2, 1.4, '#d8d0c6', x, 0, fz + 0.6, { mat: 'concrete' });
  b.box(2.2, 2.4, 0.06, '#7cc4ec', x, 0.2, fz + 0.02, { mat: 'window' });
  for (const k of [-1.12, 0, 1.12])
    b.rbox(0.12, 2.5, 0.14, '#34405e', x + k, 0.18, fz + 0.06, { mat: 'metal' });
  b.rbox(2.5, 0.16, 0.16, '#34405e', x, 2.6, fz + 0.06, { mat: 'metal' });
  for (let k = 0; k < 8; k++)
    b.box(0.4, 0.07, 1.6, k % 2 ? '#ffffff' : awn, x - 1.4 + k * 0.4, 2.78, fz + 0.75, {
      rot: [0.28, 0, 0],
      mat: 'fabric',
    });
  for (let k = 0; k < 8; k++)
    b.box(0.4, 0.24, 0.05, k % 2 ? '#ffffff' : awn, x - 1.4 + k * 0.4, 2.36, fz + 1.52, { mat: 'fabric' });
  // roof clutter
  b.rbox(2.6, 1.8, 2.4, shade(wall, 0.92), x + 3.5, H + 0.4, z, { mat: 'brick' });
  b.cyl(1.0, 1.0, 1.7, '#a9673f', x - 3.8, H + 1.3, z - 1, { mat: 'wood' });
  b.cone(1.2, 0.8, '#5b6b8c', x - 3.8, H + 3.0, z - 1);
  for (const [dx, dz] of [
    [-0.7, -0.7],
    [0.7, -0.7],
    [-0.7, 0.7],
    [0.7, 0.7],
  ])
    b.box(0.12, 1.0, 0.12, '#6b4630', x - 3.8 + dx, H + 0.4, z - 1 + dz, { mat: 'wood' });
  return { door: { x, z: z + d / 2 + 1.2 } };
}
