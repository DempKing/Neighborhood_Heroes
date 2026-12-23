// Trees, bushes, flowers, grass and fences. Foliage is built from soft clumps
// and sways in the wind (see the 'sway' materials).
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hashString, mulberry32 } from '../../game/rng.js';
import { mix, PRISM, shade } from '../build.js';
import { patch } from '../materials.js';

const seedAt = (x, z) => mulberry32(hashString(`${x.toFixed(1)},${z.toFixed(1)}`));

/** A lumpy leaf clump: a ball with soft dents, lighter toward the top. */
const CLUMPS = [0, 1, 2].map((k) => {
  const g = new THREE.IcosahedronGeometry(1, 5);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n =
      Math.sin(v.x * 5.1 + k * 2) * Math.sin(v.y * 4.7 + k) * Math.sin(v.z * 5.3 - k) +
      0.45 * Math.sin(v.x * 9 + v.y * 8 + k) * Math.sin(v.z * 10 - k);
    v.multiplyScalar(1 + n * 0.13);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const smooth = mergeVertices(g, 1e-3); // one shared vertex per corner, so the shading is soft
  smooth.computeVertexNormals();
  return smooth;
});
export const LEAF = ['#57b34a', '#6cc24f', '#3fa35a', '#9ccb4b', '#f2a03d', '#e2603c'];

function clump(b, k, color, x, y, z, r, sy = 0.86) {
  const top = mix(color, '#fff3a0', 0.26);
  const low = mix(shade(color, 0.66), '#1d4f6b', 0.22);
  b.add(
    CLUMPS[k % 3],
    color,
    [x, y, z],
    [0, k * 1.7 + x, 0],
    [r, r * sy, r],
    (px, py) => (py > 0 ? mix(color, top, py) : mix(color, low, -py)),
    'leaves',
  );
}

export function tree(b, x, z, s = 1, kind = 0) {
  const r = seedAt(x, z);
  const color = LEAF[Math.abs(kind) % LEAF.length];
  const h = 2.1 * s;
  const lean = (r() - 0.5) * 0.12;
  b.cyl(0.13 * s, 0.24 * s, h + 0.7 * s, '#8a5a3c', x, 0, z, { mat: 'bark', rot: [0, 0, lean] });
  b.cyl(0.24 * s, 0.4 * s, 0.24 * s, '#7a4e34', x, 0, z, { mat: 'bark' });
  for (const sd of [-1, 1])
    b.cyl(0.05 * s, 0.09 * s, 1.1 * s, '#8a5a3c', x + sd * 0.35 * s, h - 0.25 * s, z, {
      mat: 'bark',
      rot: [0, 0, -sd * 0.75],
    });
  const y = h + 1.15 * s;
  clump(b, 0, color, x, y + 0.15 * s, z, 1.42 * s);
  const n = 5;
  const a0 = r() * 6;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2;
    clump(
      b,
      i,
      i % 2 ? color : shade(color, 0.96),
      x + Math.cos(a) * 1.05 * s,
      y - 0.38 * s + r() * 0.35 * s,
      z + Math.sin(a) * 0.95 * s,
      (0.82 + r() * 0.2) * s,
    );
  }
  clump(b, 1, mix(color, '#fff3a0', 0.12), x + (r() - 0.5) * 0.6 * s, y + 1.05 * s, z, 0.92 * s);
  b.colliders.push({ minX: x - 0.28 * s, maxX: x + 0.28 * s, minZ: z - 0.28 * s, maxZ: z + 0.28 * s });
}
export function pine(b, x, z, s = 1) {
  b.cyl(0.14 * s, 0.22 * s, 1.0 * s, '#7a4e34', x, 0, z, { mat: 'bark' });
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const r = (1.5 - i * 0.32) * s;
    const c = mix('#2f8a5b', '#7fcf7a', i / tiers);
    b.add(
      CONE_SOFT,
      c,
      [x, (0.7 + i * 0.82) * s, z],
      [0, i, 0],
      [r, 1.5 * s, r],
      (px, py) => mix(shade(c, 0.72), c, Math.min(1, py * 2.2)),
      'leaves',
    );
  }
  b.colliders.push({ minX: x - 0.2 * s, maxX: x + 0.2 * s, minZ: z - 0.2 * s, maxZ: z + 0.2 * s });
}
const CONE_SOFT = (() => {
  const pts = [
    [0.0001, 0],
    [0.9, 0.02],
    [1, 0.08],
    [0.93, 0.17],
    [0.5, 0.58],
    [0.16, 0.93],
    [0.0001, 1],
  ].map(([a, c]) => new THREE.Vector2(a, c));
  return new THREE.LatheGeometry(pts, 14);
})();
export function bush(b, x, z, s = 1, color = '#4fae54') {
  const r = seedAt(x, z);
  clump(b, 0, color, x, 0.36 * s, z, 0.56 * s, 0.82);
  clump(b, 1, shade(color, 0.95), x + 0.4 * s, 0.26 * s, z + 0.08 * s, 0.4 * s, 0.82);
  clump(b, 2, color, x - 0.4 * s, 0.27 * s, z + 0.05 * s, 0.42 * s, 0.82);
  const c = ['#ff7eb6', '#ffffff', '#ffd23f'][Math.floor(r() * 3)];
  if (r() < 0.6)
    for (let i = 0; i < 5; i++) {
      const a = 0.5 + r() * 2.1;
      const e = 0.25 + r() * 0.8;
      b.sphere(
        0.055 * s,
        c,
        x + Math.cos(a) * Math.cos(e) * 0.62 * s,
        0.36 * s + Math.sin(e) * 0.46 * s,
        z + Math.sin(a) * Math.cos(e) * 0.58 * s,
        [1, 1, 1],
        { mat: 'leaves' },
      );
    }
}
const PETALS = ['#ff5d8f', '#ffd23f', '#ffffff', '#9b6bff', '#ff8a3d'];
/** A flower bed: soil, a stone edge and rows of blooms. */
export function flowers(b, x, z, w, d) {
  const r = seedAt(x, z);
  b.rbox(w, 0.14, d, '#7a5238', x, 0, z, { mat: 'dirt' });
  const n = Math.min(70, Math.round(w * d * 7));
  for (let i = 0; i < n; i++) {
    const fx = x + (r() - 0.5) * (w - 0.3);
    const fz = z + (r() - 0.5) * (d - 0.25);
    const h = 0.24 + r() * 0.22;
    b.cyl(0.014, 0.014, h, '#3f9a4a', fx, 0.1, fz, { mat: 'leaves', seg: 6 });
    b.sphere(0.085, '#4fae54', fx, 0.18, fz, [1.3, 0.6, 1], { mat: 'leaves', low: true });
    b.sphere(0.085, PETALS[Math.floor(r() * PETALS.length)], fx, 0.12 + h, fz, [1, 0.62, 1], {
      mat: 'leaves',
      low: true,
    });
    b.sphere(0.034, '#ffe066', fx, 0.165 + h, fz + 0.03, [1, 1, 1], { mat: 'leaves', low: true });
  }
}

/** One tuft: three curved blades. */
const TUFT = (() => {
  const pos = [];
  const nor = [];
  const idx = [];
  const col = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    const o = [Math.cos(a) * 0.035, Math.sin(a) * 0.03];
    const lean = [Math.cos(a) * 0.09, Math.sin(a) * 0.07];
    const h = 0.17 + (k % 2) * 0.07;
    const base = pos.length / 3;
    pos.push(o[0] - 0.024, 0, o[1], o[0] + 0.024, 0, o[1], o[0] + lean[0], h, o[1] + lean[1]);
    nor.push(0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3);
    col.push(0.72, 0.74, 0.7, 0.72, 0.74, 0.7, 1.12, 1.12, 0.95);
    idx.push(base, base + 1, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
})();
let tuftMat = null;
/** Little tufts scattered over lawns (areas: {x, z, w, d}), kept off anything solid. */
export function grassTufts(areas, count, avoid = [], seed = 7) {
  const g = new THREE.Group();
  const rng = mulberry32(seed);
  const total = areas.reduce((t, a) => t + a.w * a.d, 0) || 1;
  if (!tuftMat) {
    tuftMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'sway');
    tuftMat.userData.shared = true;
  }
  const cells = new Map();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const n = Math.min(count, Math.round(total * 1.1));
  for (let i = 0; i < n; i++) {
    let pick = rng() * total;
    const a = areas.find((ar) => (pick -= ar.w * ar.d) <= 0) || areas[0];
    const x = a.x + (rng() - 0.5) * a.w;
    const z = a.z + (rng() - 0.5) * a.d;
    if (avoid.some((r) => x > r.minX - 0.15 && x < r.maxX + 0.15 && z > r.minZ - 0.15 && z < r.maxZ + 0.15))
      continue;
    const s = 0.7 + rng() * 0.6;
    q.setFromAxisAngle(up, rng() * 6);
    m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
    const c = Math.floor(x / 26);
    if (!cells.has(c)) cells.set(c, []);
    cells.get(c).push([m.clone(), rng()]);
  }
  const c = new THREE.Color();
  for (const list of cells.values()) {
    const mesh = new THREE.InstancedMesh(TUFT, tuftMat, list.length);
    list.forEach(([mm, t], i) => {
      mesh.setMatrixAt(i, mm);
      mesh.setColorAt(i, c.set(mix('#6cbf4a', '#8fd65a', t)));
    });
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    g.add(mesh);
  }
  return g;
}

export function fence(b, x1, z1, x2, z2, color = '#fbf6ea', h = 1.0) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const pad = 0.15;
  b.colliders.push({
    minX: Math.min(x1, x2) - pad,
    maxX: Math.max(x1, x2) + pad,
    minZ: Math.min(z1, z2) - pad,
    maxZ: Math.max(z1, z2) + pad,
  });
  const ang = Math.atan2(x2 - x1, z2 - z1);
  // broken into short runs so long fences can be culled like everything else
  const runs = Math.max(1, Math.round(len / 2.4));
  const at = (t) => [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t];
  for (let i = 0; i < runs; i++) {
    const [mx, mz] = at((i + 0.5) / runs);
    for (const k of [0.3, 0.72])
      b.box(0.05, 0.09, len / runs, shade(color, 0.92), mx, h * k, mz, { rot: [0, ang, 0], mat: 'paint' });
    const [px, pz] = at(i / runs);
    b.box(0.13, h + 0.1, 0.13, color, px, 0, pz, { mat: 'paint', rot: [0, ang, 0] });
    b.box(0.18, 0.05, 0.18, color, px, h + 0.1, pz, { mat: 'paint', rot: [0, ang, 0] });
  }
  const [ex, ez] = at(1);
  b.box(0.13, h + 0.1, 0.13, color, ex, 0, ez, { mat: 'paint', rot: [0, ang, 0] });
  const n = Math.max(2, Math.round(len / 0.3));
  for (let i = 0; i <= n; i++) {
    const [px, pz] = at(i / n);
    b.box(0.045, h - 0.08, 0.14, color, px, 0.05, pz, { rot: [0, ang, 0], mat: 'paint' });
    b.add(PRISM, color, [px, h - 0.03, pz], [0, ang + Math.PI / 2, 0], [0.14, 0.1, 0.045], null, 'paint');
  }
}
