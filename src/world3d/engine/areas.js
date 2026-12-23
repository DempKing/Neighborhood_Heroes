// Dollhouse view: which building you are in or behind, and how the world is cut
// open so the side-on camera always sees you.
import { U } from '../materials.js';

const FAR = 1e4;
const has = (r, x, z, pad = 0) =>
  x > r.minX - pad && x < r.maxX + pad && z > r.minZ - pad && z < r.maxZ + pad;

/** Roofs, ceilings, and the cut lines (the engine eases toward them). */
export function updateAreas(engine) {
  const w = engine.world;
  if (!w) return;
  const p = engine.playerState;
  const cine = engine.camMode === 'cine' && engine.cine;
  const inside = new Set();
  const list = [];
  for (const a of w.areas)
    if (has(a.rect, p.x, p.z)) {
      inside.add(a.id);
      list.push(a);
    }
  let focus = null;
  for (const a of list) if (a.focus) focus = a;
  const covered = (a) => !!(a && a.lid && !inside.has(a.id));
  let cut = FAR;
  let box = null;
  if (list.length && !(cine && !focus && engine.cine.outdoor !== false)) {
    const outer =
      focus || list.reduce((m, a) => (a.rect.maxX - a.rect.minX > m.rect.maxX - m.rect.minX ? a : m));
    const r = outer.rect;
    box = [r.minX - 0.3, r.maxX + 0.3, r.minZ - 0.3, r.maxZ + 0.3];
    for (const a of list) {
      cut = Math.min(cut, a.rect.maxZ - 0.2);
      // walls between rooms, when you're in a back room
      for (const { inner: r } of a.walls)
        if (r && r.maxZ - r.minZ < 0.1 && p.z < r.minZ && p.x > r.minX - 0.4 && p.x < r.maxX + 0.4)
          cut = Math.min(cut, r.minZ - 0.12);
    }
  } else {
    // outdoors behind a building: take the building out of the way
    const at = cine ? engine.cine.center : p;
    const reach = cine ? 40 : 14;
    for (const a of w.areas) {
      if (!a.roof) continue;
      const r = a.rect;
      if (at.z < r.minZ + 0.3 && at.x > r.minX - reach && at.x < r.maxX + reach)
        cut = Math.min(cut, r.minZ - 0.9);
    }
    if (cine && engine.cine.cutZ != null) cut = Math.min(cut, engine.cine.cutZ);
  }
  for (const a of w.areas) {
    const ins = inside.has(a.id);
    const parentIn = a.parent && inside.has(a.parent);
    if (a.roof) a.roof.visible = !ins;
    if (a.lid) a.lid.visible = !ins && !!parentIn;
    a.contents.visible = !covered(a) || ins;
    // rooms with no outside (the basement) only exist while you're in them
    if (a.focus && !a.roof && !a.lid) for (const o of a.objs) o.visible = ins;
  }
  engine.cut = { z: cut, box };
  engine.areaState = { inside, focus, covered, indoor: !!box };
}

/** Eases the cut lines so walls sweep open instead of blinking out. */
export function easeCut(engine, dt, snap = false) {
  const { z, box } = engine.cut || { z: FAR, box: null };
  const p = engine.playerState;
  const near = p.z + 16;
  const k = snap ? 1 : Math.min(1, dt * 9);
  if (z >= FAR) {
    U.uCutZ.value = snap || U.uCutZ.value > near ? FAR : U.uCutZ.value + (near + 6 - U.uCutZ.value) * k;
  } else {
    if (U.uCutZ.value > near) U.uCutZ.value = snap ? z : near;
    U.uCutZ.value += (z - U.uCutZ.value) * k;
  }
  if (box) U.uBox.value.set(...box);
  else U.uBox.value.set(-FAR, FAR, -FAR, FAR);
}
