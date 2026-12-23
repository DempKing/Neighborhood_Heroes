// The Builder: scenes are written as many small shapes (box, cyl, sphere...), and
// each builder merges them into a few meshes, one per material and per stretch
// of street, so a whole neighborhood is only a handful of draw calls. Also the
// shared palettes and the painted signs and labels.
import * as THREE from 'three';
import * as BIBLE from '../../art/charstyle/palette.js';
import { cutDepth, matFor, NO_CAST, patch, texSize } from './materials.js';

export { matFor };

// Unit shapes (scaled per use).
export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 20);
export const CYL6 = new THREE.CylinderGeometry(1, 1, 1, 6);
export const CONE = new THREE.ConeGeometry(1, 1, 20);
export const SPHERE = new THREE.SphereGeometry(1, 22, 16);
export const SPHERE_LO = new THREE.SphereGeometry(1, 12, 9);
export const CAPSULE = (() => {
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(1e-4, Math.cos(a)), -0.5 + Math.sin(a)));
  }
  for (let i = 1; i < 8; i++) pts.push(new THREE.Vector2(1, -0.5 + i / 8));
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(1e-4, Math.cos(a)), 0.5 + Math.sin(a)));
  }
  return new THREE.LatheGeometry(pts, 16);
})();
export const TORUS = new THREE.TorusGeometry(1, 0.25, 10, 28);
export const HALF_TORUS = new THREE.TorusGeometry(1, 0.22, 8, 18, Math.PI);
/** A triangular prism (gable): base 1 wide, 1 tall, 1 deep. */
export const PRISM = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(0.5, 0);
  s.lineTo(0, 1);
  s.lineTo(-0.5, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  return g;
})();
export const GABLE = PRISM;

/** Rounded box template: every vertex is a corner sign plus a direction, so the bevel keeps its size at any scale. */
const RB = (() => {
  const corner = [];
  const dir = [];
  const idx = [];
  const t = [-1, -1, 1, 1];
  const k = [-1, 0, 0, 1];
  const v = new THREE.Vector3();
  for (let axis = 0; axis < 3; axis++)
    for (const sd of [-1, 1]) {
      const base = corner.length / 3;
      const u = (axis + 1) % 3;
      const w = (axis + 2) % 3;
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const c = [0, 0, 0];
          const d = [0, 0, 0];
          c[axis] = sd;
          c[u] = t[i];
          c[w] = t[j];
          d[axis] = sd;
          d[u] = k[i];
          d[w] = k[j];
          v.set(...d).normalize();
          corner.push(...c);
          dir.push(v.x, v.y, v.z);
        }
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          const a = base + i * 4 + j;
          const b = a + 4;
          if (sd > 0) idx.push(a, b, a + 1, b, b + 1, a + 1);
          else idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
    }
  return { corner, dir, idx };
})();
/** Marker geometry for rounded boxes (the Builder expands it from the template above). */
export const RBOX = new THREE.BoxGeometry(1, 1, 1);

const taperCache = new Map();
function taper(ratio) {
  const k = Math.round(ratio * 100) / 100;
  if (!taperCache.has(k)) taperCache.set(k, new THREE.CylinderGeometry(k, 1, 1, 20));
  return taperCache.get(k);
}

const src = new WeakMap();
/** Plain arrays of a geometry (cached): positions, normals, index. */
function arrays(geom) {
  let a = src.get(geom);
  if (!a) {
    if (!geom.attributes.normal) geom.computeVertexNormals();
    const n = geom.attributes.position.count;
    const idx = geom.index ? Array.from(geom.index.array) : Array.from({ length: n }, (_, i) => i);
    a = { p: geom.attributes.position.array, n: geom.attributes.normal.array, idx, count: n };
    src.set(geom, a);
  }
  return a;
}
const segsFor = (s) => (s < 0.12 ? 1 : s < 1.3 ? 10 : s < 5 ? 24 : 60);
const splitBoxes = new Map();
/** A finely split box whose little squares can each have their own color (stripes, checks). */
function splitBox(w, h, d) {
  const k = [segsFor(w), segsFor(h) > 24 ? 24 : segsFor(h), segsFor(d) > 24 ? 24 : segsFor(d)];
  const key = k.join();
  if (!splitBoxes.has(key)) splitBoxes.set(key, new THREE.BoxGeometry(1, 1, 1, ...k).toNonIndexed());
  return splitBoxes.get(key);
}

const m4 = new THREE.Matrix4();
const q4 = new THREE.Quaternion();
const e3 = new THREE.Euler();
const v3 = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const col = new THREE.Color();
const NO_AO = new Set(['glow', 'glass', 'window', 'water', 'char', 'pool']);
const CHUNK = 26; // meters of street per mesh

export class Builder {
  constructor(defaultMat = 'plain') {
    this.parts = new Map();
    this.colliders = [];
    this.defaultMat = defaultMat;
  }
  /**
   * Adds a shape. shadeFn(x, y, z) in the shape's own space can return another
   * color for that spot (stripes, checks).
   */
  add(geom, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], shadeFn = null, mat = null) {
    const key = mat || this.defaultMat;
    const [sx, sy, sz] = scale;
    let P;
    let N;
    let idx;
    let count;
    let L = null; // unit-space positions for shadeFn
    const box = geom === BOX || geom === RBOX;
    let quads = false;
    if (box && shadeFn) {
      const a = arrays(splitBox(sx, sy, sz));
      ({ n: N, idx, count } = a);
      L = a.p;
      quads = true;
    } else if (geom === RBOX) {
      const r = Math.min(0.09, 0.32 * Math.min(Math.abs(sx), Math.abs(sy), Math.abs(sz)));
      count = RB.corner.length / 3;
      P = new Float32Array(count * 3);
      for (let i = 0; i < count; i++)
        for (let k = 0; k < 3; k++)
          P[i * 3 + k] = RB.corner[i * 3 + k] * (scale[k] / 2 - r) + RB.dir[i * 3 + k] * r;
      N = RB.dir;
      idx = RB.idx;
    } else {
      const a = arrays(geom);
      ({ n: N, idx, count } = a);
      L = a.p;
    }
    if (!P) {
      P = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        P[i * 3] = L[i * 3] * sx;
        P[i * 3 + 1] = L[i * 3 + 1] * sy;
        P[i * 3 + 2] = L[i * 3 + 2] * sz;
      }
    }
    q4.setFromEuler(e3.set(rot[0], rot[1], rot[2]));
    m4.compose(v3.set(pos[0], pos[1], pos[2]), q4, one);
    const rm = m4.elements;
    const flat = !rot[0] && !rot[1] && !rot[2];
    const invert = sx * sy * sz < 0;
    const pos2 = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const cols = new Float32Array(count * 3);
    const size = texSize(key);
    const ds = geom === RBOX && !quads ? [1, 1, 1] : [sx || 1, sy || 1, sz || 1];
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < count; i++) {
      const x = P[i * 3];
      const y = P[i * 3 + 1];
      const z = P[i * 3 + 2];
      pos2[i * 3] = rm[0] * x + rm[4] * y + rm[8] * z + rm[12];
      const wy = (pos2[i * 3 + 1] = rm[1] * x + rm[5] * y + rm[9] * z + rm[13]);
      pos2[i * 3 + 2] = rm[2] * x + rm[6] * y + rm[10] * z + rm[14];
      if (wy < y0) y0 = wy;
      if (wy > y1) y1 = wy;
      let nx = N[i * 3] / ds[0];
      let ny = N[i * 3 + 1] / ds[1];
      let nz = N[i * 3 + 2] / ds[2];
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      nor[i * 3] = rm[0] * nx + rm[4] * ny + rm[8] * nz;
      nor[i * 3 + 1] = rm[1] * nx + rm[5] * ny + rm[9] * nz;
      nor[i * 3 + 2] = rm[2] * nx + rm[6] * ny + rm[10] * nz;
      // texture coordinates in meters, from the two axes across the face
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);
      const az = Math.abs(nz);
      const ox = flat ? pos[0] : 0;
      const oy = flat ? pos[1] : 0;
      const oz = flat ? pos[2] : 0;
      let u;
      let v;
      let turn;
      if (ay >= ax && ay >= az) {
        u = x + ox;
        v = -(z + oz);
        turn = key === 'shingle' ? !flat : key === 'wood' && Math.abs(sz) > Math.abs(sx);
        if (key === 'shingle' && !flat && rot[2] > 0) u = -u;
      } else if (ax >= az) {
        u = z + oz;
        v = y + oy;
        turn = key === 'wood' && Math.abs(sy) > Math.abs(sz);
      } else {
        u = x + ox;
        v = y + oy;
        turn = key === 'wood' && Math.abs(sy) > Math.abs(sx);
      }
      uv[i * 2] = (turn ? v : u) / size;
      uv[i * 2 + 1] = (turn ? (key === 'shingle' ? -u : u) : v) / size;
    }
    col.set(color);
    const [cr, cg, cb] = [col.r, col.g, col.b];
    const h = y1 - y0;
    const ao = h > 0.22 && !NO_AO.has(key);
    for (let i = 0; i < count; i++) {
      let r = cr;
      let g = cg;
      let b = cb;
      if (shadeFn && L) {
        let c;
        if (quads) {
          const f = Math.floor(i / 6) * 18; // both triangles of a little square share its center
          const at = (o) =>
            (L[f + o] + L[f + 3 + o] + L[f + 6 + o] + L[f + 9 + o] + L[f + 12 + o] + L[f + 15 + o]) / 6;
          c = shadeFn(at(0), at(1), at(2), i);
        } else c = shadeFn(L[i * 3], L[i * 3 + 1], L[i * 3 + 2], i);
        if (c) {
          col.set(c);
          r = col.r;
          g = col.g;
          b = col.b;
        }
      }
      let f = 1;
      if (ao) {
        const t = Math.min(1, (pos2[i * 3 + 1] - y0) / Math.min(h, 2.4));
        f = 0.7 + 0.3 * t;
      }
      cols[i * 3] = r * f;
      cols[i * 3 + 1] = g * f * (ao ? 1 : 1);
      cols[i * 3 + 2] = b * (f + (1 - f) * 0.35); // shaded parts lean blue
    }
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push({ pos: pos2, nor, uv, cols, idx, count, x: pos[0], invert });
    return this;
  }
  _collide(x, z, w, d) {
    this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }
  /** Adds a box standing on y (or centered on it with opts.center). */
  box(w, h, d, color, x, y, z, opts = {}) {
    this.add(
      opts.round ? RBOX : BOX,
      color,
      [x, y + (opts.center ? 0 : h / 2), z],
      opts.rot || [0, 0, 0],
      [w, h, d],
      opts.shade,
      opts.mat,
    );
    if (opts.collide) this._collide(x, z, w, d);
    return this;
  }
  /** Adds a box with soft edges. */
  rbox(w, h, d, color, x, y, z, opts = {}) {
    return this.box(w, h, d, color, x, y, z, { ...opts, round: true });
  }
  cyl(rt, rb, h, color, x, y, z, opts = {}) {
    const g = opts.seg === 6 ? CYL6 : rt === rb ? CYL : rt > rb ? taper(rt / rb) : taper(rt / rb);
    this.add(g, color, [x, y + h / 2, z], opts.rot || [0, 0, 0], [rb, h, rb], opts.shade, opts.mat);
    if (opts.collide) this._collide(x, z, rb * 2, rb * 2);
    return this;
  }
  cone(r, h, color, x, y, z, opts = {}) {
    return this.add(CONE, color, [x, y + h / 2, z], opts.rot || [0, 0, 0], [r, h, r], opts.shade, opts.mat);
  }
  sphere(r, color, x, y, z, sc = [1, 1, 1], opts = {}) {
    return this.add(
      opts.low || r < 0.12 ? SPHERE_LO : SPHERE,
      color,
      [x, y, z],
      opts.rot || [0, 0, 0],
      [r * sc[0], r * sc[1], r * sc[2]],
      opts.shade,
      opts.mat,
    );
  }
  /** Everything as one geometry (for characters, whose parts share a material). */
  geometry() {
    const all = [];
    for (const list of this.parts.values()) all.push(...list);
    this.parts = new Map();
    return merge(all);
  }
  get empty() {
    return this.parts.size === 0;
  }
  /** The finished meshes in a group: one per material (long scenes are split along x so far parts can be skipped). */
  mesh(opts = {}) {
    const group = new THREE.Group();
    let lo = Infinity;
    let hi = -Infinity;
    for (const list of this.parts.values())
      for (const p of list) {
        lo = Math.min(lo, p.x);
        hi = Math.max(hi, p.x);
      }
    const long = hi - lo > CHUNK * 2;
    for (const [key, list] of this.parts) {
      const cells = new Map();
      for (const p of list) {
        const c = long ? Math.floor(p.x / CHUNK) : 0;
        if (!cells.has(c)) cells.set(c, []);
        cells.get(c).push(p);
      }
      for (const cell of cells.values()) {
        const m = new THREE.Mesh(merge(cell), matFor(key));
        m.castShadow = opts.castShadow ?? !NO_CAST.has(key);
        m.receiveShadow = opts.receiveShadow ?? key !== 'glow';
        if (m.castShadow) m.customDepthMaterial = cutDepth;
        if (key === 'glass' || key === 'water') m.renderOrder = 3;
        group.add(m);
      }
    }
    this.parts = new Map();
    return group;
  }
}

/** Joins parts into one indexed geometry. */
function merge(list) {
  let n = 0;
  let ni = 0;
  for (const p of list) {
    n += p.count;
    ni += p.idx.length;
  }
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const cols = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const idx = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let o = 0;
  let oi = 0;
  for (const p of list) {
    pos.set(p.pos, o * 3);
    nor.set(p.nor, o * 3);
    cols.set(p.cols, o * 3);
    uv.set(p.uv, o * 2);
    for (let i = 0; i < p.idx.length; i += 3) {
      idx[oi++] = p.idx[i] + o;
      idx[oi++] = p.idx[i + (p.invert ? 2 : 1)] + o;
      idx[oi++] = p.idx[i + (p.invert ? 1 : 2)] + o;
    }
    o += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

// Palettes
// Colors come from the Character Design Bible palette (art/charstyle/palette.js).
const B = (map) => Object.fromEntries(Object.entries(map).map(([k, v]) => [k, v[0]]));
export const SKIN = B(BIBLE.SKIN);
/** Hair colors. */
export const HAIR = {
  ...Object.fromEntries(
    [
      'black',
      'dark brown',
      'brown',
      'light brown',
      'auburn',
      'ginger',
      'strawberry blonde',
      'blonde',
      'platinum blonde',
    ].map((k) => [k, BIBLE.HAIR[k][0]]),
  ),
  'dyed blue tips': BIBLE.HAIR['dark brown'][0],
  'dyed pink streak': BIBLE.HAIR.brown[0],
  'dyed green streak': BIBLE.HAIR.brown[0],
};
/** Hair highlight colors. */
export const HAIR_ACCENT = {
  'dyed blue tips': BIBLE.DYE.blue[0],
  'dyed pink streak': BIBLE.DYE.pink[0],
  'dyed green streak': BIBLE.DYE.green[0],
};
export const EYES = { ...BIBLE.EYES };
/** Outfit colors. */
export const OUTFIT = Object.fromEntries(
  [
    'red',
    'orange',
    'yellow',
    'lime',
    'green',
    'teal',
    'sky blue',
    'navy',
    'purple',
    'pink',
    'black',
    'white',
    'gray',
    'tie-dye',
    'camo',
    'plaid',
    'polka dot',
    'striped',
  ].map((k) => [k, BIBLE.CLOTH[BIBLE.FAVORITE[k][0]][0]]),
);

const clamp255 = (v) => Math.max(0, Math.min(255, Math.round(v)));
const rgbOf = (hex) => {
  const c = new THREE.Color(hex);
  const n = c.getHex();
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hexOf = (c) => `#${c.map((v) => clamp255(v).toString(16).padStart(2, '0')).join('')}`;

/** Lightens or darkens a hex color. */
export function shade(hex, f) {
  return hexOf(rgbOf(hex).map((v) => v * f));
}

export function mix(a, b, t) {
  const B = rgbOf(b);
  return hexOf(rgbOf(a).map((v, i) => v + (B[i] - v) * t));
}

// Labels
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A texture with text on it. */
export function textTexture(text, opts = {}) {
  const font = opts.font || 'bold 52px "Lilita One", "Trebuchet MS", sans-serif';
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 56;
  cv.width = Math.max(64, w);
  cv.height = opts.height || 88;
  ctx.font = font;
  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    roundRect(ctx, 3, 3, cv.width - 6, cv.height - 6, opts.radius ?? 18);
    ctx.fill();
    if (opts.border) {
      ctx.lineWidth = 6;
      ctx.strokeStyle = opts.border;
      ctx.stroke();
    }
  }
  ctx.fillStyle = opts.color || '#2a1e1a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (opts.stroke) {
    ctx.lineWidth = 8;
    ctx.strokeStyle = opts.stroke;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, cv.width / 2, cv.height / 2 + 3);
  }
  ctx.fillText(text, cv.width / 2, cv.height / 2 + 3);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, aspect: cv.width / cv.height };
}

/** A flat picture that is lit and cut away like everything else in the world. */
export function pictureMaterial(tex, opts = {}) {
  return patch(new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.05, ...opts }));
}

/** A painted sign (a board with lettering), facing +z. */
export function signMesh(text, width, opts = {}) {
  const { tex, aspect } = textTexture(text, {
    bg: opts.bg || '#fff8e7',
    border: opts.border || '#3b2a20',
    color: opts.color,
    font: opts.font,
    stroke: opts.stroke,
  });
  const h = width / aspect;
  const g = new THREE.Group();
  const b = new Builder();
  b.rbox(width * 0.985, h * 0.95, 0.09, shade(opts.border || opts.bg || '#3b2a20', 0.9), 0, 0, -0.052, {
    center: true,
    mat: 'paint',
  });
  g.add(b.mesh());
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, h), pictureMaterial(tex));
  face.receiveShadow = true;
  g.add(face);
  return g;
}

/** A readable name plate: cream pill, dark name, colored status dot. Its height is set per frame by the engine. */
export function nameplate(text, accent = '#adb5bd') {
  const font = '800 58px "Fredoka", "Nunito", sans-serif';
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  ctx.font = font;
  const H = 104;
  const dot = 17;
  const padL = 34 + dot * 2;
  const padR = 34;
  cv.width = Math.ceil(ctx.measureText(text).width) + padL + padR;
  cv.height = H;
  ctx.fillStyle = 'rgba(30,34,64,0.28)';
  roundRect(ctx, 4, 12, cv.width - 8, H - 16, (H - 16) / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, 4, 4, cv.width - 8, H - 16, (H - 16) / 2);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(22 + dot, H / 2 - 4, dot, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = font;
  ctx.fillStyle = '#232a4d';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, padL, H / 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }),
  );
  sp.userData.aspect = cv.width / H;
  sp.center.set(0.5, 0);
  sp.renderOrder = 20;
  return sp;
}

/** Floating text label that always faces the screen. */
export function sprite(text, height = 0.4, opts = {}) {
  const { tex, aspect } = textTexture(text, {
    bg: opts.bg || 'rgba(35,42,77,0.86)',
    color: opts.color || '#ffffff',
    font: opts.font || '700 42px "Fredoka", "Nunito", sans-serif',
    height: 72,
    radius: 34,
  });
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }),
  );
  sp.scale.set(height * aspect, height, 1);
  sp.renderOrder = 19;
  return sp;
}
