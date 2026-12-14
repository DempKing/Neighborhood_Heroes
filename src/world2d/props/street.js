// Street things: signs, lamps, mailboxes, cars, benches, lawn chairs.
import { BOX, CYL, RBOX, signMesh } from '../build.js';
import { benchArt, carArt, lampArt, mailboxArt } from '../pixel/props.js';

export function addSign(group, text, x, y, z, width = 3, rotY = 0, opts = {}) {
  const s = signMesh(text, width, opts);
  s.position.set(x, y, z);
  s.rotation.y = rotY;
  group.add(s);
  return s;
}
export function streetLamp(b, x, z) {
  b.paint('art', x, z + 0.05, 1, { art: lampArt(), w: 0.9, h: 4.6, d: 0.2 });
  b.colliders.push({ minX: x - 0.1, maxX: x + 0.1, minZ: z - 0.1, maxZ: z + 0.1 });
}
export function mailbox(b, x, z, color = '#2f5d8a', label = '') {
  b.paint('art', x, z + 0.25, 1, { art: mailboxArt(color, label), w: 0.6, h: 1.4, d: 0.5 });
}
export function car(b, x, z, rot = 0, color = '#e63946') {
  const s = Math.sin(rot);
  // parked along the street (side view): the pixel-art car
  if (Math.abs(s) > 0.95) {
    b.paint('art', x, z + 0.92, 1, { art: carArt(color), w: 4.2, h: 1.5, d: 1.84, mirror: s < 0 });
    b.colliders.push({ minX: x - 2.1, maxX: x + 2.1, minZ: z - 1, maxZ: z + 1 });
    return;
  }
  const c = Math.cos(rot);
  const at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  const add = (geom, col, dx, dy, dz, sc, mat, extraRot = [0, 0, 0]) => {
    const [px, pz] = at(dx, dz);
    b.add(geom, col, [px, dy, pz], [extraRot[0], rot + extraRot[1], extraRot[2]], sc, null, mat);
  };
  add(RBOX, color, 0, 0.62, 0, [1.85, 0.62, 4.1], 'shoe');
  add(RBOX, color, 0, 1.12, -0.25, [1.65, 0.62, 2.2], 'shoe');
  add(RBOX, '#1d2733', 0, 1.14, -0.25, [1.67, 0.46, 2.0], 'glass');
  add(BOX, '#e8e8e8', 0, 0.62, 2.06, [1.5, 0.18, 0.06], 'metal');
  for (const sd of [-0.6, 0.6]) {
    add(BOX, '#fff6d6', sd, 0.72, 2.06, [0.32, 0.14, 0.04], 'glow');
    add(BOX, '#d62828', sd, 0.72, -2.06, [0.3, 0.14, 0.04], 'plastic');
  }
  for (const [dx, dz] of [
    [-0.88, 1.3],
    [0.88, 1.3],
    [-0.88, -1.3],
    [0.88, -1.3],
  ]) {
    add(CYL, '#1a1a1a', dx, 0.34, dz, [0.34, 0.26, 0.34], 'rubber', [0, 0, Math.PI / 2]);
    add(CYL, '#c0c7cf', dx * 1.08, 0.34, dz, [0.18, 0.08, 0.18], 'metal', [0, 0, Math.PI / 2]);
  }
  const [mx, mz] = at(0, 0);
  b.colliders.push({ minX: mx - 1.7, maxX: mx + 1.7, minZ: mz - 1.7, maxZ: mz + 1.7 });
}
export function bench(b, x, z, rot = 0, color = '#8d5a3b') {
  const cr = Math.cos(rot);
  if (Math.abs(cr) > 0.95) {
    // facing the camera (or away from it): the pixel-art bench
    b.paint('art', x, z + 0.25 * Math.sign(cr), 1, { art: benchArt(color, cr < 0), w: 1.9, h: 0.9, d: 0.5 });
    return;
  }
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
