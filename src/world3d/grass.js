// Tall grass for the mowing job: a clump of blades on every uncut cell that
// drops to a short striped lawn when the mower goes over it.
import * as THREE from 'three';

/** One clump: a handful of tapered blades, light at the tips. */
function clump(size) {
  const pos = [];
  const col = [];
  const norm = [];
  const root = new THREE.Color('#3f9434');
  const tip = new THREE.Color('#9bdc5c');
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const r = size * 0.55 * Math.sqrt((i + 0.5) / 11);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 0.26 + ((i * 7) % 5) * 0.035;
    const w = 0.045;
    const t = a * 1.7;
    const [dx, dz] = [Math.cos(t) * w, Math.sin(t) * w];
    pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + Math.cos(a) * 0.07, h, z + Math.sin(a) * 0.07);
    for (const c of [root, root, tip]) col.push(c.r, c.g, c.b);
    for (let k = 0; k < 3; k++) norm.push(Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25 + 0.2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  return g;
}

/**
 * Grass over a lawn split into square cells ({ x, z }). Returns the mesh to add
 * and mow(cell), which cuts one cell.
 */
export function tallGrass(lawn, cells, size) {
  const mesh = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const tall = new THREE.InstancedMesh(clump(size), mat, cells.length);
  const short = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ roughness: 1 }),
    cells.length,
  );
  const m = new THREE.Matrix4();
  const gone = new THREE.Matrix4().makeScale(0, 0, 0);
  const index = new Map();
  cells.forEach((c, i) => {
    index.set(c, i);
    const k = 0.85 + ((i * 31) % 10) / 30;
    m.makeRotationY(i * 1.3);
    m.scale(new THREE.Vector3(1, k, 1));
    m.setPosition(c.x, 0.02, c.z);
    tall.setMatrixAt(i, m);
    m.makeTranslation(c.x, 0.035, c.z);
    short.setMatrixAt(i, gone);
    const stripe = Math.floor((c.x - lawn.x) / 1.1) % 2;
    short.setColorAt(i, new THREE.Color(stripe ? '#a4e070' : '#83cc55'));
  });
  tall.receiveShadow = short.receiveShadow = true;
  tall.frustumCulled = short.frustumCulled = false;
  mesh.add(tall, short);
  const mow = (c) => {
    const i = index.get(c);
    tall.setMatrixAt(i, gone);
    short.setMatrixAt(i, m.makeTranslation(c.x, 0.035, c.z));
    tall.instanceMatrix.needsUpdate = short.instanceMatrix.needsUpdate = true;
  };
  return { mesh, mow };
}
