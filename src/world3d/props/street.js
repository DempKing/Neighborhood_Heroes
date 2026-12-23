// Street things: signs, lamps, mailboxes, cars, benches, lawn chairs.
import * as THREE from 'three';
import { BOX, CYL, mix, RBOX, shade, signMesh, SPHERE_LO } from '../build.js';
import { frame, yawTilt } from './furniture.js';

export function addSign(group, text, x, y, z, width = 3, rotY = 0, opts = {}) {
  const s = signMesh(text, width, opts);
  s.position.set(x, y, z);
  s.rotation.y = rotY;
  group.add(s);
  return s;
}
const DISC = new THREE.RingGeometry(0.001, 1, 28, 6).rotateX(-Math.PI / 2);
export function streetLamp(b, x, z) {
  const c = '#2f3a5f';
  b.cyl(0.2, 0.26, 0.3, c, x, 0, z, { mat: 'metal' });
  b.cyl(0.065, 0.1, 3.7, c, x, 0.25, z, { mat: 'metal' });
  b.cyl(0.16, 0.1, 0.12, c, x, 3.9, z, { mat: 'metal' });
  b.cyl(0.26, 0.16, 0.5, '#fff0b8', x, 4.0, z, { mat: 'glow' });
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    b.box(0.035, 0.52, 0.035, c, x + Math.cos(a) * 0.23, 4.0, z + Math.sin(a) * 0.23, { mat: 'metal' });
  }
  b.cone(0.38, 0.3, c, x, 4.5, z, { mat: 'metal' });
  b.sphere(0.07, '#ffc93c', x, 4.84, z, [1, 1, 1], { mat: 'metal' });
  b.add(
    DISC,
    '#000000',
    [x, 0.09, z],
    [0, 0, 0],
    [4.6, 1, 3],
    (px, py, pz) => mix('#ffb452', '#000000', Math.min(1, Math.hypot(px, pz)) ** 0.55),
    'pool',
  );
  b.colliders.push({ minX: x - 0.1, maxX: x + 0.1, minZ: z - 0.1, maxZ: z + 0.1 });
}
export function mailbox(b, x, z, color = '#2f7fb8') {
  b.rbox(0.13, 1.0, 0.13, '#a9673f', x, 0, z, { mat: 'wood' });
  b.rbox(0.34, 0.26, 0.6, color, x, 0.98, z, { mat: 'plastic' });
  b.add(CYL, color, [x, 1.22, z], [Math.PI / 2, 0, 0], [0.17, 0.6, 0.17], null, 'plastic');
  b.box(0.26, 0.2, 0.02, shade(color, 0.8), x, 1.04, z + 0.305, { mat: 'plastic' });
  b.sphere(0.03, '#ffc93c', x, 1.22, z + 0.32, [1, 1, 1], { mat: 'metal' });
  b.box(0.03, 0.3, 0.05, '#ff4d5e', x + 0.19, 1.15, z + 0.1, { mat: 'plastic' });
  b.box(0.03, 0.1, 0.16, '#ff4d5e', x + 0.19, 1.38, z + 0.04, { mat: 'plastic' });
}
/** Car body profile, nose toward +x, drawn in (length, height) and extruded across the width. */
const side = (pts, depth, bevel) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 4,
  });
  g.translate(0, 0, -depth / 2);
  return g;
};
const BODY = side(
  [
    [-1.92, 0.42],
    [1.9, 0.42],
    [1.98, 0.6],
    [1.9, 0.84],
    [1.0, 0.98],
    [-1.9, 1.0],
    [-2.0, 0.8],
  ],
  1.5,
  0.12,
);
const CABIN = side(
  [
    [-1.55, 0.98],
    [0.95, 0.98],
    [0.35, 1.5],
    [-1.2, 1.52],
  ],
  1.28,
  0.08,
);
const GLASS_S = side(
  [
    [-1.32, 1.04],
    [0.74, 1.04],
    [0.28, 1.45],
    [-1.12, 1.46],
  ],
  1.46,
  0.01,
);
export function car(b, x, z, rot = 0, color = '#e63946') {
  // rot 0 = nose toward +z; the profile's nose is +x
  const yaw = rot - Math.PI / 2;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const at = (l, w) => [x + l * c + w * s, z - l * s + w * c];
  const add = (geom, col, l, y, w, sc, mat, r = [0, yaw, 0]) => {
    const [px, pz] = at(l, w);
    b.add(geom, col, [px, y, pz], r, sc, null, mat);
  };
  add(BODY, color, 0, 0, 0, [1, 1, 1], 'gloss');
  add(CABIN, color, 0, 0, 0, [1, 1, 1], 'gloss');
  add(GLASS_S, '#2b3a5c', 0, 0, 0, [1, 1, 1], 'gloss');
  for (const sd of [-1, 1]) add(BOX, color, -0.3, 1.25, sd * 0.735, [0.09, 0.44, 0.02], 'gloss');
  add(RBOX, '#2b3a5c', 0.68, 1.26, 0, [0.05, 0.52, 1.26], 'gloss', yawTilt(yaw, 0, 0.86));
  add(RBOX, '#e9edf3', 2.05, 0.52, 0, [0.14, 0.2, 1.7], 'metal');
  add(RBOX, '#e9edf3', -2.08, 0.54, 0, [0.14, 0.2, 1.7], 'metal');
  for (const sd of [-0.62, 0.62]) {
    add(SPHERE_LO, '#fff6d0', 1.98, 0.78, sd, [0.09, 0.13, 0.15], 'glow');
    add(RBOX, '#ff4040', -2.08, 0.82, sd, [0.06, 0.15, 0.28], 'plastic');
    add(RBOX, '#e9edf3', 0.05, 0.86, sd * 1.41, [0.2, 0.05, 0.03], 'metal');
  }
  for (const l of [-1.2, 1.22])
    for (const sd of [-1, 1]) {
      const [wx, wz] = at(l, sd * 0.78);
      const r = yawTilt(yaw, Math.PI / 2, 0);
      b.add(CYL, '#262a38', [wx, 0.36, wz], r, [0.37, 0.26, 0.37], null, 'rubber');
      b.add(CYL, '#eef1f6', [wx, 0.36, wz], r, [0.2, 0.28, 0.2], null, 'metal');
      b.add(CYL, '#8f9bb3', [wx, 0.36, wz], r, [0.07, 0.3, 0.07], null, 'metal');
    }
  const lx = Math.abs(c) * 2.1 + Math.abs(s) * 1.0;
  const lz = Math.abs(s) * 2.1 + Math.abs(c) * 1.0;
  b.colliders.push({ minX: x - lx, maxX: x + lx, minZ: z - lz, maxZ: z + lz });
}
/** A yellow school bus, nose toward rot (0 = +z). */
export function schoolBus(b, x, z, rot = 0) {
  const f = frame(b, x, z, rot - Math.PI / 2);
  const Y = '#ffc22e';
  f.rbox(7.2, 1.9, 2.3, Y, -0.6, 0.6, 0, 'gloss');
  f.rbox(6.9, 0.3, 2.1, '#fff3d0', -0.6, 2.42, 0, 'gloss');
  f.rbox(1.7, 1.05, 2.1, Y, 3.6, 0.6, 0, 'gloss');
  f.rbox(0.16, 0.35, 2.3, '#2b2f3f', 4.5, 0.45, 0, 'rubber').rbox(
    0.16,
    0.35,
    2.4,
    '#2b2f3f',
    -4.25,
    0.45,
    0,
    'rubber',
  );
  for (const sd of [-1, 1]) {
    for (const y of [0.85, 1.32]) f.box(7.3, 0.07, 0.04, '#2b2f3f', -0.6, y, sd * 1.16, 'plain');
    for (let k = 0; k < 7; k++)
      f.rbox(0.76, 0.62, 0.05, '#8fd0f0', -3.7 + k * 0.92, 1.62, sd * 1.15, 'window');
    f.rbox(0.12, 0.6, 0.6, '#ff4040', 0.9, 0.95, sd * 1.2, 'plastic');
    for (const l of [-2.7, 3.2]) {
      f.hcyl(0.5, 0.34, '#262a38', l, 0.5, sd * 1.0, 'z', 'rubber');
      f.hcyl(0.26, 0.38, '#eef1f6', l, 0.5, sd * 1.0, 'z', 'metal');
    }
    f.ball(0.14, '#fff6d0', 4.45, 1.05, sd * 0.75, 'glow');
    f.ball(0.1, '#ff9a3d', 2.85, 2.5, sd * 0.8, 'glow').ball(0.1, '#ff4040', 2.85, 2.5, sd * 0.45, 'glow');
  }
  f.rbox(0.06, 0.95, 1.9, '#2b3a5c', 3.02, 1.5, 0, 'gloss');
  const [sx, sz] = f.at(-0.6, 1.2);
  return { side: { x: sx, z: sz, rot: rot - Math.PI / 2 } };
}
export function bench(b, x, z, rot = 0, color = '#c07a45') {
  for (let i = 0; i < 3; i++)
    b.add(
      BOX,
      color,
      [x - Math.sin(rot) * (i * 0.15 - 0.15), 0.45, z - Math.cos(rot) * (i * 0.15 - 0.15)],
      [0, rot, 0],
      [1.8, 0.05, 0.12],
      null,
      'wood',
    );
  for (let i = 0; i < 2; i++)
    b.add(
      BOX,
      color,
      [x - Math.sin(rot) * 0.25, 0.65 + i * 0.18, z - Math.cos(rot) * 0.25],
      [0, rot, 0],
      [1.8, 0.1, 0.04],
      null,
      'wood',
    );
  for (const sd of [-0.75, 0.75])
    b.add(
      BOX,
      '#2f3238',
      [x + Math.cos(rot) * sd, 0.3, z - Math.sin(rot) * sd],
      [0, rot, 0],
      [0.06, 0.6, 0.5],
      null,
      'metal',
    );
}
export function lawnChair(b, x, z, rot = 0, color = '#4cc9f0') {
  b.add(
    BOX,
    color,
    [x, 0.38, z],
    [0, rot, 0],
    [0.55, 0.05, 0.5],
    (px, py, pz) => (Math.floor((px + 0.5) * 6) % 2 ? '#ffffff' : null),
    'fabric',
  );
  b.add(
    BOX,
    color,
    [x - Math.sin(rot) * 0.26, 0.68, z - Math.cos(rot) * 0.26],
    [0.3, rot, 0],
    [0.55, 0.6, 0.04],
    (px) => (Math.floor((px + 0.5) * 6) % 2 ? '#ffffff' : null),
    'fabric',
  );
  for (const sd of [-0.27, 0.27])
    b.add(
      BOX,
      '#c0c7cf',
      [x + Math.cos(rot) * sd, 0.2, z - Math.sin(rot) * sd],
      [0, rot, 0],
      [0.03, 0.4, 0.5],
      null,
      'metal',
    );
}
