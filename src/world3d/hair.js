// Hair and hats, built from the head's own shape so they always fit.
//
// The head is an ellipsoid (R, 0.97R, 0.96R) centered at (0, hc, 0) in head
// space. A direction on it is (a, e): azimuth a (0 = straight ahead, +x to the
// kid's left as seen from the front... i.e. +x) and elevation e (radians above
// the eye line). Hair is a shell grown from a real hairline (forehead,
// temples, sideburns, around the ears, nape) plus tapered "locks" for bangs,
// spikes, ponytails, braids, twists and locs. Long hair drapes straight down
// like a curtain. Hats define a line the hair is clipped to, so nothing pokes
// through a cap or beanie.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mix, shade } from './build.js';
import { mulberry32 } from '../game/rng.js';
import { colorOf, STUFF } from './clay.js';

const SY = 0.97;
const SZ = 0.96;
const TAU = Math.PI * 2;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const wrapA = (a) => {
  let x = a;
  while (x > Math.PI) x -= TAU;
  while (x < -Math.PI) x += TAU;
  return x;
};

/** Point on (or k times out from) the head surface. */
function hp(R, hc, a, e, k = 1) {
  const ce = Math.cos(e);
  return new THREE.Vector3(
    Math.sin(a) * ce * R * k,
    hc + Math.sin(e) * R * SY * k,
    Math.cos(a) * ce * R * SZ * k,
  );
}

// ------------------------------------------------------------- hairline --
const HAIRLINE = [
  [0, 0.5],
  [0.55, 0.42],
  [0.95, 0.26],
  [1.28, -0.12],
  [1.4, 0.06],
  [1.57, 0.16],
  [1.78, 0.08],
  [1.98, -0.3],
  [2.5, -0.55],
  [Math.PI, -0.62],
];
function baseHairline(a, front = 0.5) {
  const x = Math.abs(wrapA(a));
  for (let i = 1; i < HAIRLINE.length; i++) {
    const [x1, y1] = HAIRLINE[i];
    if (x <= x1) {
      const [x0, y0] = HAIRLINE[i - 1];
      const t = smooth(0, 1, (x - x0) / (x1 - x0));
      const v0 = i === 1 ? front : y0;
      const v1 = y1;
      return lerp(v0, v1, t);
    }
  }
  return HAIRLINE[HAIRLINE.length - 1][1];
}

/** The hairline of hair combed down from a middle part: high at the part, low by the ears. */
const PARTED = (a) => {
  if (a < 1.16) return lerp(0.87, -0.3, (a / 1.16) ** 1.95);
  if (a < 1.75) return lerp(-0.3, 0.05, smooth(1.16, 1.32, a)) - 0.06 * smooth(1.6, 1.75, a);
  return lerp(0.08, -0.62, smooth(1.75, 2.1, a)) - 0.12 * smooth(2.1, 2.5, a) + 0.2 * smooth(2.75, 3.14, a);
};

// ------------------------------------------------------------- hat lines --
/** Elevation of a hat's bottom edge at azimuth a (hair is tucked under it). */
export function hatLine(hat, a) {
  const f = 0.5 + 0.5 * Math.cos(a); // 1 front, 0 back
  if (hat === 'cap') return 0.14 + 0.4 * f;
  if (hat === 'backwards cap') return 0.16 + 0.34 * f;
  if (hat === 'beanie') return 0.12 + 0.36 * f;
  if (hat === 'bucket hat') return 0.24 + 0.24 * f;
  return 9;
}

// ------------------------------------------------------------ geometry ---
const tmpC = new THREE.Color();
function geomFrom(pos, uv, col, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function pushColor(arr, hex, f = 1) {
  tmpC.copy(colorOf(hex)).multiplyScalar(f);
  arr.push(tmpC.r, tmpC.g, tmpC.b);
}

/**
 * The main hair shell. opts:
 *  T thickness (R units), front hairline elevation, ridges/ridgeAmp (combed
 *  grooves), swirl, part (azimuth of a part line), curl (bumpy texture),
 *  drape(a) -> hanging length (R units), flare, top (extra crown volume),
 *  sides (thickness multiplier on the sides, <1 = faded), sideStart (elevation
 *  where side fade ends), stubble (mix toward skin), hat, bowl (flat hairline).
 */
function shell(ctx, o) {
  const { R, hc, color, dark, light, skin, hat } = ctx;
  const A = o.A || (o.ridges && o.ridges > 8 ? 72 : 48);
  const NC = o.drape ? 7 : 0;
  const NK = 16;
  const pos = [];
  const uv = [];
  const col = [];
  const idx = [];
  const rows = NC + NK + 1;
  const T = o.T ?? 0.08;
  const front = o.front ?? 0.5;
  const EDR = -0.08;
  for (let i = 0; i <= A; i++) {
    const a = -Math.PI + (i / A) * TAU;
    let eb =
      o.bowl != null && Math.abs(a) < 2.3
        ? Math.max(o.bowl - Math.max(0, Math.abs(a) - 1.2) * 0.25, baseHairline(a, front) - 0.3)
        : o.line
          ? Math.min(o.line(Math.abs(a)), 1.4)
          : baseHairline(a, front);
    const low = eb;
    if (o.lowSides) eb -= o.lowSides * smooth(0.8, 1.6, Math.abs(a));
    // Pointed tufts along the hairline (sculpted cartoon locks), aligned with the ridges.
    if (o.tufts)
      eb -=
        (o.tuftDepth ?? 0.14) *
        Math.pow(1 - Math.abs(Math.sin(((a - (o.tuftShift || 0)) * o.tufts) / 2)), 1.6) *
        (o.tuftBack ? 1 : 1 - 0.6 * smooth(1.6, 2.6, Math.abs(a)));
    // hair goes around the ears, not through them
    const m = Math.abs(a);
    if (!o.drape) eb = lerp(eb, Math.max(eb, low, 0.09), smooth(1.24, 1.36, m) * (1 - smooth(1.82, 1.95, m)));
    const L = o.drape ? Math.max(0, o.drape(a)) : 0;
    const dr = smooth(0, 0.35, L);
    const eStart = lerp(eb, EDR, dr);
    const eTop = hat ? Math.min(Math.PI / 2, hatLine(hat, a) + 0.14) : Math.PI / 2;
    const kAt = (e, edgeT) => {
      // a full, rounded edge, like clay pressed onto the head
      const rise = Math.min(1, Math.max(0, (e - eb) / 0.24));
      const prof = Math.sqrt(1 - (1 - rise) ** 2) * (1 - dr) + dr;
      let side = 1;
      if (o.sides != null)
        side = lerp(o.sides, 1, smooth(o.sideStart ?? 0.45, (o.sideStart ?? 0.45) + 0.12, e));
      let k = 1.028 + T * prof * side * (1 + (o.top || 0) * smooth(0.6, 1.5, e));
      if (o.ridges) {
        const ph = o.ridges * (a + (o.swirl || 0) * (Math.PI / 2 - e)) + (o.part != null ? 0 : 0);
        const cr = Math.cos(ph - (o.tuftShift || 0) * o.ridges);
        k +=
          (o.ridgeAmp ?? 0.018) *
          (o.chunky ? Math.sqrt(Math.max(0, (cr + 1) / 2)) * 2 - 1 : cr) *
          smooth(0, 0.25, e - eb) *
          side;
      }
      // A swoop of volume rising off the forehead, and a raised crest down the middle.
      if (o.quiff)
        k +=
          o.quiff *
          Math.exp(-(a * a) / (2 * 0.5 * 0.5)) *
          Math.exp(-((e - 1.0) ** 2) / (2 * 0.3 * 0.3)) *
          prof;
      if (o.crest) {
        const da = Math.min(Math.abs(a), Math.PI - Math.abs(a));
        k +=
          o.crest *
          Math.exp(-(da * da) / (2 * 0.28 * 0.28)) *
          smooth(0.45, 1.1, e) *
          (1 - 0.45 * smooth(1.25, 1.57, e)) *
          prof;
      }
      if (o.curl)
        k +=
          o.curl *
          (Math.sin(a * 13 + e * 7) * Math.sin(e * 15 - a * 5) + 0.5 * Math.sin(a * 23 - e * 19)) *
          prof;
      if (o.part != null) {
        const d = Math.abs(wrapA(a - o.part));
        k -= 0.03 * (1 - smooth(0, 0.07, d)) * smooth(0.6, 0.9, e);
      }
      if (o.center) {
        // combed apart along the middle of the head
        const x = Math.abs(Math.sin(a) * Math.cos(e));
        k -= 0.055 * (1 - smooth(0, 0.13, x)) * smooth(0.2, 0.6, e);
      }
      if (hat) k = Math.min(k, 1.075);
      return k;
    };
    const colAt = (e, k, a2, isEdge) => {
      let c = color;
      const band = 1 - smooth(0.1, 0.45, Math.abs(e - (o.shineE ?? 0.95)));
      if (band > 0) c = mix(c, light, band * 0.35);
      if (o.stubble) c = mix(c, skin, o.stubble * (1 - smooth(0.5, 0.7, e) * (o.stubbleTopOnly ? 1 : 0)));
      if (o.sides != null && o.sides < 0.5)
        c = mix(c, skin, (1 - smooth(o.sideStart ?? 0.45, (o.sideStart ?? 0.45) + 0.1, e)) * 0.45);
      if (o.part != null && Math.abs(wrapA(a2 - o.part)) < 0.035 && e > 0.6) c = mix(c, dark, 0.8);
      if (o.center && Math.abs(Math.sin(a2) * Math.cos(e)) < 0.02) c = mix(c, dark, 0.9);
      if (isEdge && ctx.accent && o.drape) c = ctx.accent;
      return c;
    };
    // which strand a point belongs to: strands run from the crown, or gather at a tie
    const strand = (e, d = 0) => {
      if (o.coils) return [Math.sin(a) * (Math.PI / 2 - e + d), Math.cos(a) * (Math.PI / 2 - e + d)];
      if (!o.gather) return [a + (o.swirl || 0) * (Math.PI / 2 - e) + 7, Math.PI / 2 - e + d];
      const [ga, ge] = o.gather;
      const side = o.center && (a < 0 || (a === 0 && i < A / 2)) ? -1 : 1;
      const g = [Math.sin(ga) * Math.cos(ge) * side, Math.sin(ge), Math.cos(ga) * Math.cos(ge)];
      const p = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
      // two directions across the tie; the seam of the angle points down the neck
      const ux = [g[2], 0, -g[0]];
      const l = Math.hypot(ux[0], ux[2]) || 1;
      ux[0] /= l;
      ux[2] /= l;
      const uy = [g[1] * ux[2], g[2] * ux[0] - g[0] * ux[2], -g[1] * ux[0]];
      const px = p[0] * ux[0] + p[2] * ux[2];
      const py = p[0] * uy[0] + p[1] * uy[1] + p[2] * uy[2];
      return [
        Math.atan2(px, py) * side + 7,
        Math.acos(Math.max(-1, Math.min(1, p[0] * g[0] + p[1] * g[1] + p[2] * g[2]))),
      ];
    };
    // curtain rows (bottom -> equator)
    // Columns without a drape collapse their curtain rows onto the hairline.
    const ring = hp(R, hc, a, eStart, kAt(eStart) + (o.flare || 0) * 0.3 * dr);
    for (let r = 0; r < NC; r++) {
      const t = r / NC; // 0 = bottom tip, 1 = top of curtain
      const d = (1 - t) * L * R;
      const fl = 1 + (o.flare || 0) * (1 - t) * 0.6 + (o.wave ? o.wave * Math.sin((d / R) * 7 + a * 3) : 0);
      const tuck = r === 0 ? 0.94 : 1;
      const p = new THREE.Vector3(ring.x * fl * tuck, ring.y - d, ring.z * fl * tuck);
      // keep hanging hair behind the shoulders' front at the sides
      pos.push(p.x, p.y, p.z);
      uv.push(...strand(EDR, (1 - t) * L));
      const c = colAt(EDR, 1, a, r === 0 && L > 0.2);
      pushColor(col, c, lerp(0.86, 1, t));
    }
    // cap rows
    for (let r = 0; r <= NK; r++) {
      const t = r / NK;
      const e = Math.min(eTop, lerp(eStart, Math.PI / 2, t));
      const k = kAt(e);
      const p = hp(R, hc, a, e, k);
      pos.push(p.x, p.y, p.z);
      uv.push(...strand(e));
      pushColor(col, colAt(e, k, a, false), r === 0 && !L ? 0.7 : 1);
    }
  }
  for (let i = 0; i < A; i++)
    for (let r = 0; r < rows - 1; r++) {
      const a0 = i * rows + r;
      const b0 = (i + 1) * rows + r;
      idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
    }
  return made(
    geomFrom(pos, uv, col, idx),
    o.coils ? STUFF.curls : o.stubble ? STUFF.matte : STUFF.hair,
    o.coils || (o.clumps ?? 2.6),
  );
}

/** Notes what a piece of hair is made of and how many combed clumps it has per unit of uv.x. */
function made(g, stuff, clumps) {
  const n = g.attributes.position.count;
  g.setAttribute(
    'made',
    new THREE.Float32BufferAttribute(
      new Float32Array(n * 2).map((_, i) => (i % 2 ? clumps : stuff)),
      2,
    ),
  );
  return g;
}

/**
 * A tapered, flattened lock of hair along a cubic Bezier (head space).
 * w/t: width and thickness at root and tip. opts: braid, twist, round tip, colors.
 */
function lock(ctx, pts, w0, w1, t0, t1, o = {}) {
  const { hc } = ctx;
  const P = pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)));
  const segs = o.segs || 12;
  const sides = o.sides || 8;
  const pos = [];
  const uv = [];
  const col = [];
  const idx = [];
  const center = new THREE.Vector3(0, hc, 0);
  const bez = (t) => {
    const u = 1 - t;
    return P[0]
      .clone()
      .multiplyScalar(u * u * u)
      .add(P[1].clone().multiplyScalar(3 * u * u * t))
      .add(P[2].clone().multiplyScalar(3 * u * t * t))
      .add(P[3].clone().multiplyScalar(t * t * t));
  };
  const root = o.rootColor || ctx.dark;
  const mid = o.color || ctx.color;
  const tipC = o.tipColor || ctx.accent || ctx.light;
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const p = bez(t);
    const tn = bez(Math.min(1, t + 0.01))
      .sub(bez(Math.max(0, t - 0.01)))
      .normalize();
    const out = o.out ? new THREE.Vector3(...o.out) : p.clone().sub(center).normalize();
    const n = out.sub(tn.clone().multiplyScalar(out.dot(tn))).normalize();
    const b = new THREE.Vector3().crossVectors(tn, n).normalize();
    let taper = o.roundTip ? Math.sqrt(Math.max(0, 1 - Math.pow(t, o.blunt || 6))) : 1;
    if (o.pointy) taper = Math.pow(1 - t, 0.8);
    if (o.pointy2) taper = Math.sqrt(Math.max(0, 1 - t ** 2.4)); // a brush tip
    if (o.pinch) taper *= lerp(o.pinch, 1, smooth(0.02, 0.3, t)) * Math.sqrt(Math.min(1, t * 40 + 0.01));
    let w = lerp(w0, w1, t) * taper;
    let th = lerp(t0, t1, t) * taper;
    if (o.braid) {
      const m = 0.72 + 0.34 * Math.abs(Math.sin(t * Math.PI * o.braid));
      w *= m;
      th *= m;
    }
    if (s === segs && !o.roundTip && !o.pointy) {
      w *= 0.4;
      th *= 0.4;
    }
    const tw = (o.twist || 0) * t * TAU;
    for (let j = 0; j <= sides; j++) {
      const ang = (j / sides) * TAU + tw;
      const q = p
        .clone()
        .add(b.clone().multiplyScalar(Math.cos(ang) * w))
        .add(n.clone().multiplyScalar(Math.sin(ang) * th));
      pos.push(q.x, q.y, q.z);
      uv.push(j / sides + 3 + (o.twist || 0) * t, t * (o.vLen || 1.5));
      let c =
        t < 0.35
          ? mix(root, mid, t / 0.35)
          : mix(mid, tipC, Math.max(0, (t - 0.55) / 0.45) * (o.tipMix ?? 0.5));
      if (o.braid) c = shade(c, 0.8 + 0.2 * Math.abs(Math.sin(t * Math.PI * o.braid)));
      if (o.band != null && Math.abs(t - o.band) < 0.035) c = o.bandColor || ctx.fav;
      pushColor(col, c);
    }
  }
  const rs = sides + 1;
  for (let s = 0; s < segs; s++)
    for (let j = 0; j < sides; j++) {
      const a0 = s * rs + j;
      const b0 = (s + 1) * rs + j;
      idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
    }
  return made(geomFrom(pos, uv, col, idx), o.stuff ?? STUFF.hair, o.clumps ?? 3);
}

/** A flat band along a path, lying on the head. */
function ribbon(path, center, w, h, color) {
  const pos = [];
  const uv = [];
  const col = [];
  const idx = [];
  const sides = 8;
  path.forEach((p, s) => {
    const tn = path[Math.min(path.length - 1, s + 1)]
      .clone()
      .sub(path[Math.max(0, s - 1)])
      .normalize();
    const out = p.clone().sub(center);
    out.addScaledVector(tn, -out.dot(tn)).normalize();
    const b = new THREE.Vector3().crossVectors(tn, out);
    for (let j = 0; j <= sides; j++) {
      const q = (j / sides) * TAU;
      const v = p
        .clone()
        .addScaledVector(b, Math.cos(q) * w)
        .addScaledVector(out, Math.sin(q) * h);
      pos.push(v.x, v.y, v.z);
      uv.push(j / sides, s / path.length);
      pushColor(col, color);
      if (j < sides && s < path.length - 1) {
        const a = s * (sides + 1) + j;
        idx.push(a, a + sides + 1, a + 1, a + sides + 1, a + sides + 2, a + 1);
      }
    }
  });
  return made(geomFrom(pos, uv, col, idx), STUFF.jersey, 0);
}

/** A bumpy ball of hair (puffs, buns, afro clusters, pompoms). */
const icoCache = new Map();
function ico(detail) {
  if (!icoCache.has(detail)) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    icoCache.set(detail, mergeVertices(g));
  }
  return icoCache.get(detail);
}
function puff(ctx, c, r, o = {}) {
  const g = ico(o.detail ?? 3);
  const p = g.attributes.position;
  const pos = [];
  const uv = [];
  const col = [];
  const seed = o.seed || 1;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    const bump =
      1 +
      (o.bump ?? 0.09) *
        (Math.sin(v.x * 11 + seed) * Math.sin(v.y * 13 - seed) * Math.sin(v.z * 12 + 2 * seed) * 2 +
          0.4 * Math.sin(v.x * 25 + v.y * 21));
    const q = v.clone().multiplyScalar(r * bump);
    q.x *= o.sx || 1;
    q.y *= o.sy || 1;
    q.z *= o.sz || 1;
    pos.push(c.x + q.x, c.y + q.y, c.z + q.z);
    if (o.coils) uv.push(v.x * 1.4 + v.z * 0.5 + seed, v.y * 1.4 + v.z * 0.5);
    else
      uv.push(Math.acos(Math.max(-1, Math.min(1, v.y))) * 0.62 + 0.3 * Math.sin(Math.atan2(v.z, v.x)), v.y);
    const cc = bump < 0.98 ? ctx.dark : bump > 1.08 ? mix(ctx.color, ctx.light, 0.4) : ctx.color;
    pushColor(col, o.colorFixed || cc);
  }
  return made(
    geomFrom(pos, uv, col, Array.from(g.index.array)),
    o.coils ? STUFF.curls : (o.stuff ?? (o.spiral ? STUFF.hair : STUFF.matte)),
    o.coils || 3,
  );
}

/**
 * A real plait: fat lobes crossing over each other left and right down a path of
 * points, with a hair tie and a loose tuft at the end. r = its half width.
 */
function plait(ctx, path, r, n, o = {}) {
  const P = path.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)));
  const line = new THREE.CatmullRomCurve3(P);
  const len = line.getLength();
  const step = (len * (o.tail ?? 0.86)) / n;
  const pos = [];
  const uv = [];
  const col = [];
  const idx = [];
  const face = new THREE.Vector3(...(o.out || [0, 0, 1]));
  const U = o.lo ? 6 : 10;
  const V = o.lo ? 4 : 7;
  const place = (t) => {
    const p = line.getPointAt(Math.min(1, t));
    const tn = line.getTangentAt(Math.min(1, t));
    const f = face.clone().addScaledVector(tn, -face.dot(tn)).normalize();
    return { p, tn, f, x: new THREE.Vector3().crossVectors(tn, f).normalize() };
  };
  for (let i = 0; i < n * 2; i++) {
    const t = ((i / 2 + 0.5) * step) / len;
    const { p, tn, f, x } = place(t);
    const sd = i % 2 ? 1 : -1;
    const w = r * lerp(1, 0.72, i / (n * 2));
    // each lobe leans in toward the middle as it goes down
    const along = tn
      .clone()
      .multiplyScalar(0.9)
      .addScaledVector(x, -sd * 0.52)
      .normalize();
    const across = new THREE.Vector3().crossVectors(f, along).normalize();
    const c = p.clone().addScaledVector(x, sd * w * 0.36);
    const base = pos.length / 3;
    for (let b = 0; b <= V; b++)
      for (let a = 0; a <= U; a++) {
        const e = (b / V - 0.5) * Math.PI;
        const q = (a / U) * TAU;
        const h = Math.cos(e) ** 0.8;
        const v = c
          .clone()
          .addScaledVector(along, Math.sin(e) * step * 0.92)
          .addScaledVector(across, Math.cos(q) * h * w * 0.64)
          .addScaledVector(f, Math.sin(q) * h * w * 0.82);
        pos.push(v.x, v.y, v.z);
        uv.push(a / U + 3 + i * 0.37, b / V);
        pushColor(
          col,
          mix(ctx.color, ctx.accent && i > n * 1.5 ? ctx.accent : ctx.light, 0.25),
          0.74 + 0.3 * Math.sin((b / V) * Math.PI),
        );
        if (a < U && b < V) {
          const s0 = base + b * (U + 1) + a;
          idx.push(s0, s0 + 1, s0 + U + 1, s0 + 1, s0 + U + 2, s0 + U + 1);
        }
      }
  }
  const g = made(geomFrom(pos, uv, col, idx), STUFF.hair, 2);
  // which way round the lobes come out depends on the path; make them face outward
  const out = [g];
  const end = (n * step) / len;
  const a = place(end + 0.01);
  const w = r * 0.72;
  if (!o.lo || o.tie) {
    const ring = [-0.4, 0.5].map((d) => {
      const c = a.p.clone().addScaledVector(a.tn, d * w * 0.55);
      return puff(ctx, c, w * 0.95, {
        colorFixed: ctx.fav,
        bump: 0,
        detail: 2,
        sy: 0.42,
        stuff: STUFF.rubber,
      });
    });
    out.push(...ring);
  }
  const b1 = place(Math.min(1, end + 0.05)).p;
  const tip = line.getPointAt(1);
  out.push(
    lock(
      ctx,
      [a.p, b1.clone().addScaledVector(a.tn, w * 0.3), b1.clone().lerp(tip, 0.7), tip],
      w * 0.55,
      w * 0.95,
      w * 0.5,
      w * 0.85,
      {
        segs: 8,
        sides: 8,
        pointy2: true,
        out: o.out || [0, 0, 1],
      },
    ),
  );
  return mergeGeometries(out, false);
}

/**
 * How far hair stands out from the head, measured from its points: returns
 * { near, exact }, each fn(azimuth, elevation) -> k (1 = the scalp); near looks around a little. What lies on the hair (glasses,
 * headbands, straps) uses it to stay outside.
 */
function outline(geoms, R, hc) {
  const NA = 72;
  const NE = 36;
  const map = new Float32Array(NA * NE).fill(1);
  const mark = (x, y, z) => {
    const k = Math.hypot(x, y, z);
    if (!k) return;
    const i = Math.floor(((Math.atan2(x, z) + Math.PI) / TAU) * NA) % NA;
    const j = Math.min(
      NE - 1,
      Math.floor((Math.asin(Math.max(-1, Math.min(1, y / k))) / Math.PI + 0.5) * NE),
    );
    map[j * NA + i] = Math.max(map[j * NA + i], k);
  };
  for (const g of geoms) {
    const q = g.attributes.position;
    const at = (i) => [q.getX(i) / R, (q.getY(i) - hc) / (R * SY), q.getZ(i) / (R * SZ)];
    const I = g.index.array;
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [at(I[t]), at(I[t + 1]), at(I[t + 2])];
      mark(...a);
      mark((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      mark((c[0] + b[0]) / 2, (c[1] + b[1]) / 2, (c[2] + b[2]) / 2);
      mark((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);
    }
  }
  const cell = (a, e) => [
    Math.floor(((wrapA(a) + Math.PI) / TAU) * NA),
    Math.min(NE - 1, Math.floor((e / Math.PI + 0.5) * NE)),
  ];
  const near = (a, e) => {
    const [i, j] = cell(a, e);
    let k = 1;
    for (let y = Math.max(0, j - 1); y <= Math.min(NE - 1, j + 1); y++)
      for (let x = i - 1; x <= i + 1; x++) k = Math.max(k, map[y * NA + ((x + NA) % NA)]);
    return k;
  };
  const exact = (a, e) => {
    const [i, j] = cell(a, e);
    return map[j * NA + (i % NA)];
  };
  return { near, exact };
}

// --------------------------------------------------------------- styles --
/** Old roster styles that are no longer drawn map to these. */
export const STYLE_ALIASES = { hijab: 'long wavy', patka: 'crew cut', bun: 'top bun' };

/**
 * Build the hair of a style. ctx: { R, hc, color, dark, light, accent, skin, fav, hat, seed, short }
 * (short: long hair ends above a backpack).
 * Returns a geometry (or null for bald).
 */
export function buildHair(styleIn, ctx) {
  const style = STYLE_ALIASES[styleIn] || styleIn;
  if (style === 'bald') return null;
  const { R, hc } = ctx;
  const rng = mulberry32(ctx.seed || 1);
  const hat = ctx.hat;
  const H = (a, e, k) => hp(R, hc, a, e, k);
  const parts = [];
  const add = (g) => {
    if (g) parts.push(g);
  };
  const covered = (a, e) => hat && e > hatLine(hat, a) - 0.04;
  // Lock from a root on the scalp, heading in a tangential direction then out/down.
  const L = (a, e, k0, a2, e2, k2, a3, e3, k3, w, th, o) => {
    if (covered(a, e) && !(o && o.keep)) return;
    add(
      lock(
        ctx,
        [H(a, e, k0), H(lerp(a, a2, 0.5), lerp(e, e2, 0.5), lerp(k0, k2, 0.6)), H(a2, e2, k2), H(a3, e3, k3)],
        w * R,
        w * R * 0.55,
        th * R,
        th * R * 0.5,
        o,
      ),
    );
  };
  // Long hanging strand (locs, braids) from the scalp down the back/sides.
  const hang = (a0, e, len, w, o = {}) => {
    // strands part around the ears
    const m = Math.abs(a0);
    const a = m > 1.2 && m < 1.95 ? Math.sign(a0) * (m < 1.5 ? 1.14 : 2.0) : a0;
    const top = H(a, e * 0.72, 0.99);
    const below = H(a, -0.1, 1.12 + (o.away || 0));
    const end = below.clone();
    end.y -= len * R * (ctx.short ? 0.62 : 1);
    end.x *= 1.06;
    end.z *= 1.06;
    if (covered(a, e) && !o.keep) return;
    add(
      lock(ctx, [top, H(a, e * 0.45, 1.2), below, end], w * R, w * R * 0.85, w * R, w * R * 0.8, {
        segs: 14,
        sides: 7,
        roundTip: true,
        blunt: 24,
        ...o,
      }),
    );
  };
  let shellK = 0;
  const shells = [];
  const S = (o) => {
    shellK = (o.T ?? 0.08) - 0.04;
    const g = shell(ctx, o);
    shells.push(g);
    add(g);
  };

  switch (style) {
    case 'buzz cut':
      S({ T: 0.025, stubble: 0.35, front: 0.55 });
      break;
    case 'crew cut':
      S({
        T: 0.11,
        front: 0.52,
        ridges: 12,
        ridgeAmp: 0.04,
        chunky: 1,
        tufts: 12,
        tuftDepth: 0.08,
        sides: 0.55,
        sideStart: 0.35,
        top: 0.15,
        quiff: 0.12,
      });
      break;
    case 'fade':
      S({
        T: 0.11,
        front: 0.55,
        sides: 0.15,
        sideStart: 0.62,
        ridges: 11,
        ridgeAmp: 0.05,
        chunky: 1,
        tufts: 11,
        tuftDepth: 0.1,
        top: 0.25,
        quiff: 0.2,
      });
      break;
    case 'side part':
      S({
        T: 0.13,
        front: 0.5,
        part: 0.55,
        ridges: 13,
        ridgeAmp: 0.05,
        chunky: 1,
        swirl: 0.45,
        tufts: 13,
        tuftDepth: 0.16,
        tuftShift: 0.1,
        sides: 0.8,
        sideStart: 0.3,
        top: 0.15,
        quiff: 0.12,
      });
      break;
    case 'spiky':
      S({ T: 0.11, front: 0.52, ridges: 12, ridgeAmp: 0.04, chunky: 1, tufts: 12, tuftDepth: 0.1 });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU - Math.PI + (rng() - 0.5) * 0.2;
        const e = 0.75 + (i % 3) * 0.22;
        const front = Math.cos(a) > 0.3;
        L(
          a,
          e,
          0.95,
          a,
          e + 0.12,
          1.22 + shellK,
          a * 1.04,
          e + (front ? 0.3 : 0.18),
          1.38 + shellK + rng() * 0.1,
          0.4,
          0.18,
          { pointy: true, segs: 10, sides: 12, tipMix: 0.6 },
        );
      }
      L(0, 1.3, 0.95, 0.15, 1.42, 1.26 + shellK, 0.1, 1.5, 1.44 + shellK, 0.42, 0.2, {
        pointy: true,
        segs: 10,
        sides: 12,
        tipMix: 0.6,
      });
      break;
    case 'faux hawk':
      S({
        T: 0.09,
        front: 0.52,
        sides: 0.3,
        sideStart: 0.6,
        ridges: 12,
        ridgeAmp: 0.04,
        chunky: 1,
        tufts: 12,
        tuftDepth: 0.1,
        crest: 0.24,
        quiff: 0.1,
      });
      break;
    case 'mohawk':
      S({ T: 0.02, front: 0.52, stubble: 0.5 });
      // A crest of spikes along the middle of the head, front to back.
      for (let i = 0; i < 9; i++) {
        const phi = lerp(0.6, Math.PI - 0.35, i / 8);
        const a = phi <= Math.PI / 2 ? 0 : Math.PI;
        const e = phi <= Math.PI / 2 ? phi : Math.PI - phi;
        const lift = 1.5 + 0.12 * Math.sin((i / 8) * Math.PI);
        L(a, e, 1.02, a, Math.min(1.56, e + 0.04), 1.3, a, Math.min(1.56, e + 0.08), lift, 0.15, 0.13, {
          pointy: true,
          segs: 8,
        });
      }
      break;
    case 'cowlick':
      S({
        T: 0.13,
        front: 0.5,
        ridges: 12,
        ridgeAmp: 0.05,
        chunky: 1,
        swirl: 1.0,
        tufts: 12,
        tuftDepth: 0.18,
        quiff: 0.14,
      });
      L(
        Math.PI - 0.2,
        1.3,
        0.95,
        Math.PI - 0.1,
        1.45,
        1.2 + shellK,
        Math.PI,
        1.5,
        1.32 + shellK,
        0.34,
        0.16,
        { pointy: true, segs: 10, sides: 12, tipMix: 0.6 },
      ); // the cowlick at the crown
      break;
    case 'messy mop':
      S({
        T: 0.16,
        front: 0.45,
        ridges: 10,
        ridgeAmp: 0.07,
        chunky: 1,
        swirl: 0.8,
        tufts: 10,
        tuftDepth: 0.32,
        tuftBack: true,
        curl: 0.008,
        top: 0.25,
      });
      break;
    case 'curtains':
      S({
        T: 0.14,
        front: 0.48,
        part: 0,
        ridges: 12,
        ridgeAmp: 0.05,
        chunky: 1,
        tufts: 12,
        tuftDepth: 0.26,
        tuftShift: 0.26,
        lowSides: 0.15,
      });
      break;
    case 'bowl cut':
      S({
        T: 0.16,
        front: 0.34,
        bowl: 0.3,
        ridges: 18,
        ridgeAmp: 0.04,
        chunky: 1,
        tufts: 18,
        tuftDepth: 0.09,
        tuftBack: true,
      });
      break;
    case 'shaggy':
      S({
        T: 0.16,
        front: 0.4,
        lowSides: 0.3,
        ridges: 10,
        ridgeAmp: 0.07,
        chunky: 1,
        swirl: 0.5,
        tufts: 10,
        tuftDepth: 0.36,
        tuftBack: true,
        top: 0.2,
      });
      break;
    case 'pixie':
      S({
        T: 0.12,
        front: 0.5,
        ridges: 12,
        ridgeAmp: 0.05,
        chunky: 1,
        swirl: -0.6,
        tufts: 12,
        tuftDepth: 0.2,
        sides: 0.7,
        sideStart: 0.3,
      });
      break;
    case 'curly top':
      S({ T: 0.16, front: 0.52, top: 0.5, curl: 0.028, sides: 0.6, sideStart: 0.3, coils: 6.5 });
      for (let i = 0; i < 16; i++) {
        const a = (i % 2 ? 1 : -1) * (0.1 + (i / 16) * 1.5);
        const e = 0.62 + 0.8 * rng();
        if (!covered(a, e))
          add(
            puff(ctx, H(a, e, 1.1 + shellK), R * (0.2 + 0.06 * rng()), {
              bump: 0.05,
              seed: i,
              detail: 2,
              coils: 2.3,
            }),
          );
      }
      break;
    case 'curly afro':
      // Under a hat the afro still puffs out around it.
      if (hat) S({ T: 0.16, front: 0.48, curl: 0.03, lowSides: 0.1, coils: 7 });
      else S({ T: 0.5, front: 0.5, curl: 0.03, top: 0.3, lowSides: 0.1, coils: 7.5 });
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU * 5 + 0.3;
        const e = hat ? 0.05 + rng() * 0.2 : 0.02 + (i / 26) * 1.35;
        if (Math.cos(a) > (hat ? 0.45 : 0.62) && e < 0.62) continue;
        if (hat && covered(a, e)) continue;
        add(
          puff(ctx, H(a, e, hat ? 1.22 : 1.3), R * (hat ? 0.24 : 0.34), {
            bump: 0.05,
            seed: i,
            detail: 2,
            coils: 2.4,
          }),
        );
      }
      break;
    case 'high puff':
      S({ T: 0.05, front: 0.62, gather: [Math.PI, 1.42], clumps: 4.5, shineE: 0.7 });
      if (!hat) {
        const c = H(0, 1.45, 1.3);
        c.z -= R * 0.15;
        add(puff(ctx, c, R * 0.62, { bump: 0.06, seed: 3, sy: 0.85, coils: 3.6 }));
        add(
          lock(
            ctx,
            [H(0.0, 1.25, 1.08), H(0, 1.3, 1.12), H(0, 1.34, 1.14), H(0, 1.38, 1.16)],
            R * 0.34,
            R * 0.34,
            R * 0.12,
            R * 0.12,
            { segs: 2, sides: 12, color: ctx.fav, rootColor: ctx.fav, tipColor: ctx.fav },
          ),
        );
      }
      break;
    case 'twists':
      S({ T: 0.06, front: 0.52, coils: 8 });
      for (let i = 0; i < 30; i++) {
        const ring = i % 3;
        const a = -Math.PI + (i / 30) * TAU + rng() * 0.12;
        const e = [0.42, 0.82, 1.2][ring];
        if (ring === 0 && Math.abs(a) < 0.8) continue;
        L(a, e, 1.04, a * 1.03, e + 0.02, 1.32, a * 1.06, e - 0.24, 1.5 + rng() * 0.1, 0.105, 0.105, {
          twist: 2.2,
          clumps: 2,
          roundTip: true,
          blunt: 10,
          segs: 9,
          sides: 7,
        });
      }
      break;
    case 'locs':
      S({ T: 0.07, front: 0.55, clumps: 3.4 });
      for (let i = 0; i < 22; i++) {
        const a = -Math.PI + ((i + 0.5) / 22) * TAU;
        if (Math.abs(a) < 0.9) continue;
        hang(a, 0.75 + (i % 2) * 0.3, 0.95 + rng() * 0.35, 0.115, {
          twist: 2.5,
          clumps: 2,
          away: (i % 2) * 0.06,
        });
      }
      for (const [a, b] of [
        [-0.35, -1.15],
        [-0.1, -0.85],
        [0.15, 0.95],
        [0.4, 1.2],
      ])
        L(a, 1.05, 0.98, b * 0.8, 0.75, 1.17, b, 0.12, 1.12, 0.115, 0.115, {
          roundTip: true,
          blunt: 12,
          twist: 1.6,
          clumps: 2,
          sides: 7,
        });
      break;
    case 'cornrows':
      S({ T: 0.05, front: 0.56, clumps: 3.2, gather: [Math.PI, -0.5] });
      break;
    case 'box braids':
      S({ T: 0.07, front: 0.58, clumps: 3.6 });
      for (let i = 0; i < 22; i++) {
        const a = -Math.PI + ((i + 0.5) / 22) * TAU;
        if (Math.abs(a) < 0.9) continue;
        hang(a, 0.75 + (i % 2) * 0.3, 1.35 + (i % 3) * 0.12, 0.1, {
          braid: 12,
          segs: 26,
          sides: 6,
          tipColor: ctx.color,
          away: (i % 2) * 0.06,
        });
      }
      break;
    case 'braids':
      S({ T: 0.1, line: PARTED, center: 1, gather: [1.95, -0.62], A: 60, clumps: 2.7 });
      for (const sd of [-1, 1]) {
        const top = H(sd * 1.86, -0.42, 1.02);
        const y = top.y;
        add(
          plait(
            ctx,
            [
              [sd * R * 0.8, y + R * 0.12, top.z],
              [sd * R * 0.98, y - R * 0.3, R * 0.02],
              [sd * R * 0.93, y - R * 0.95, R * 0.3],
              [sd * R * 0.86, y - R * 1.6, R * 0.38],
              [sd * R * 0.84, y - R * 2.0, R * 0.38],
            ],
            R * 0.2,
            7,
          ),
        );
      }
      break;
    case 'french braid':
      S({ T: 0.1, front: 0.6, gather: [Math.PI, -0.42], clumps: 2.4, tufts: 0 });
      {
        const z = (e, k) => H(Math.PI, e, k);
        const end = z(-0.75, 1.1);
        add(
          plait(
            ctx,
            [z(0.75, 1.1), z(0.2, 1.13), z(-0.35, 1.14), end, [0, end.y - R * 0.75, end.z + R * 0.12]],
            R * 0.21,
            9,
            { out: [0, 0, -1] },
          ),
        );
      }
      break;
    case 'pigtails':
      S({ T: 0.1, line: PARTED, center: 1, gather: [1.75, 0.32], A: 60, clumps: 2.7 });
      for (const sd of [-1, 1]) {
        // Short bunches tied high on the sides, puffing out and down (bible pigtails).
        const root = H(sd * 1.72, 0.3, 1.14);
        const mid = root.clone().add(new THREE.Vector3(sd * R * 0.42, R * 0.08, 0));
        const end = root.clone().add(new THREE.Vector3(sd * R * 0.46, -R * 1.0, R * 0.05));
        add(
          lock(
            ctx,
            [root, mid, end.clone().add(new THREE.Vector3(sd * R * 0.08, R * 0.2, 0)), end],
            R * 0.24,
            R * 0.3,
            R * 0.26,
            R * 0.2,
            { segs: 14, roundTip: true, sides: 10, pinch: 0.42 },
          ),
        );
        add(
          puff(ctx, root.clone().add(new THREE.Vector3(sd * R * 0.06, 0, 0)), R * 0.17, {
            colorFixed: ctx.fav,
            bump: 0.02,
            detail: 2,
            sx: 0.62,
            stuff: STUFF.jersey,
          }),
        );
      }
      break;
    case 'ponytail':
    case 'headband + ponytail': {
      if (style === 'ponytail')
        // swept over the forehead and back to the tie
        S({
          T: 0.13,
          front: 0.56,
          ridges: 9,
          ridgeAmp: 0.03,
          chunky: 1,
          swirl: 0.7,
          tufts: 9,
          tuftDepth: 0.2,
          quiff: 0.05,
        });
      else S({ T: 0.1, front: 0.62, gather: [2.3, 0.7], clumps: 2.4 });
      // Tied high at the back, off to one side, so it shows past the head from the front (bible ponytail).
      const root = H(2.3, hat === 'cap' || hat === 'backwards cap' ? 0.32 : 0.7, 1.12);
      const out = root.clone().setY(0).normalize();
      const end = root.clone().addScaledVector(out, R * 0.55);
      end.y -= R * 1.25;
      add(
        lock(
          ctx,
          [
            root,
            root
              .clone()
              .addScaledVector(out, R * 0.4)
              .add(new THREE.Vector3(0, R * 0.05, 0)),
            root
              .clone()
              .addScaledVector(out, R * 0.6)
              .add(new THREE.Vector3(0, -R * 0.6, 0)),
            end,
          ],
          R * 0.3,
          R * 0.2,
          R * 0.26,
          R * 0.14,
          { segs: 16, sides: 10, roundTip: true, keep: true, pinch: 0.42 },
        ),
      );
      add(
        puff(ctx, root.clone().addScaledVector(out, R * 0.03), R * 0.19, {
          colorFixed: ctx.fav,
          bump: 0.02,
          detail: 2,
          stuff: STUFF.jersey,
        }),
      );
      if (style === 'headband + ponytail' && !hat) {
        // over the top of the head from ear to ear, lying on the hair
        const on = outline(shells, R, hc).near;
        const path = [];
        for (let i = 0; i <= 24; i++) {
          const t = (i / 24 - 0.5) * 2 * 1.5;
          const v = new THREE.Vector3(Math.sin(t), Math.cos(t) * 0.93, Math.cos(t) * 0.37);
          const a = Math.atan2(v.x, v.z);
          const e = Math.asin(v.y);
          path.push(H(a, e, on(a, e) + 0.012));
        }
        add(ribbon(path, new THREE.Vector3(0, hc, 0), R * 0.1, R * 0.03, ctx.fav));
      }
      break;
    }
    case 'space buns':
      S({ T: 0.1, line: PARTED, center: 1, gather: [0.75, 1.2], A: 60, clumps: 2.4 });
      if (!hat)
        for (const sd of [-1, 1])
          add(puff(ctx, H(sd * 0.75, 1.2, 1.25), R * 0.36, { bump: 0.05, seed: sd + 3, spiral: true }));
      break;
    case 'top bun':
      S({ T: 0.09, front: 0.6, gather: [0.01, 1.45], clumps: 2.4, shineE: 0.8 });
      if (!hat) add(puff(ctx, H(0, 1.45, 1.22), R * 0.38, { bump: 0.05, seed: 9, spiral: true, sy: 0.85 }));
      break;
    case 'bob':
      S({
        T: 0.12,
        front: 0.32,
        ridges: 14,
        ridgeAmp: 0.035,
        chunky: 1,
        tufts: 14,
        tuftDepth: 0.08,
        tuftBack: true,
        drape: (a) => smooth(0.9, 1.4, Math.abs(a)) * 0.62,
        flare: 0.08,
      });
      break;
    case 'long straight':
    case 'long wavy': {
      const wavy = style === 'long wavy';
      S({
        T: wavy ? 0.15 : 0.12,
        line: PARTED,
        center: 1,
        clumps: wavy ? 2.2 : 2.6,
        A: 60,
        drape: (a) =>
          smooth(1.15, 1.4, Math.abs(a)) * (wavy ? 1.35 : 1.5) * (ctx.short ? 0.62 : 1) +
          0.22 * smooth(1.6, 3, Math.abs(a)) +
          0.05 * Math.sin(a * 11),
        flare: wavy ? 0.06 : -0.06,
        wave: wavy ? 0.045 : 0,
      });
      // full locks in front of the shoulders give the edge of the hair some body
      for (const sd of [-1, 1]) {
        const at = (a, d, k) => {
          const p = H(sd * a, -0.05, k);
          p.y -= d * R * (ctx.short ? 0.7 : 1);
          return p;
        };
        const w = wavy ? 0.05 : 0;
        add(
          lock(
            ctx,
            [
              H(sd * 1.22, 0.42, 0.96),
              at(1.3, 0.15, 1.12 + w),
              at(1.24, 0.8, 1.12 - w),
              at(1.12, 1.5, 0.98 + w),
            ],
            R * 0.16,
            R * 0.15,
            R * 0.1,
            R * 0.1,
            {
              segs: 14,
              sides: 9,
              roundTip: true,
              clumps: 2,
              tipMix: ctx.accent ? 0.9 : 0.4,
            },
          ),
        );
      }
      break;
    }
    default:
      S({ T: 0.12, front: 0.5, ridges: 11, ridgeAmp: 0.04, chunky: 1, tufts: 11, tuftDepth: 0.2 });
  }
  if (!parts.length) return null;
  const merged = mergeGeometries(parts, false);
  const cap = outline(shells, R, hc);
  merged.userData.cap = cap.near; // the hair on the head
  merged.userData.capAt = cap.exact;
  const whole = outline([merged], R, hc);
  merged.userData.all = whole.near; // and what hangs from it
  merged.userData.at = whole.exact; // in one spot, without its surroundings
  for (const p of parts) p.dispose();
  merged.computeBoundingSphere();
  const m = merged.attributes.made;
  merged.userData.stuff = Array.from({ length: m.count }, (_, i) => [m.getX(i), m.getY(i)]);
  return merged;
}

// ----------------------------------------------------------------- hats --
/** Approximate outer radius factor of a style's hair (for headbands, headphones...). */
export function hairBulk(style) {
  const s = STYLE_ALIASES[style] || style;
  return (
    {
      'curly afro': 1.5,
      shaggy: 1.15,
      'messy mop': 1.15,
      'bowl cut': 1.14,
      bob: 1.13,
      'long wavy': 1.13,
      'curly top': 1.12,
    }[s] || 1.09
  );
}
