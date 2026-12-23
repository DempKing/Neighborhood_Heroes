// Clay: sculpts a character out of smooth surfaces and merges them into one
// skinned geometry. Every point carries its joint weights (so elbows and knees
// bend like soft cloth) and says what it is made of, so that the shader in
// figureShader.js can add knit, ribs, hair strands and glossy eyes.
import * as THREE from 'three';

/** What a surface is made of (read by figureShader.js). */
export const STUFF = {
  skin: 0,
  knit: 1, // sweaters, hoodies: small V stitches
  rib: 2, // cuffs, hems, collars, socks
  jersey: 3, // smooth T-shirt cloth
  twill: 4, // denim, khaki, canvas
  hair: 5,
  leather: 6, // shoes, belts
  rubber: 7, // soles, pads
  plastic: 8, // frames, buttons
  metal: 9,
  eye: 10,
  matte: 11,
  curls: 12, // tight curls: little coils side by side
};
/** Cloth patterns; the second color fills them in. */
export const PATTERNS = { stripes: 1, plaid: 2, dots: 3, tiedye: 4, camo: 5 };

/** A color by name, parsed once. */
const colors = new Map();
export function colorOf(hex) {
  if (!colors.has(hex)) {
    if (colors.size > 4000) colors.clear();
    colors.set(hex, new THREE.Color(hex));
  }
  return colors.get(hex);
}
const col = new THREE.Color();
const col2 = new THREE.Color();

export class Clay {
  constructor(bones) {
    this.bone = new Map(bones.map((b, i) => [b, i]));
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.col2 = [];
    this.fig = [];
    this.si = [];
    this.sw = [];
    this.idx = [];
    this.group = [];
    this.count = 0;
  }

  _vertex(p, n, c, c2, fig, w, group) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c.r, c.g, c.b);
    this.col2.push(c2.r, c2.g, c2.b);
    this.fig.push(fig[0], fig[1], fig[2], fig[3]);
    const a = this.bone.get(w[0]);
    const b = w[1] ? this.bone.get(w[1]) : 0;
    const c3 = w[3] ? this.bone.get(w[3]) : 0;
    const t = w[1] ? w[2] : 0;
    const t3 = w[3] ? w[4] : 0;
    this.si.push(a, b, c3, 0);
    this.sw.push(1 - t - t3, t, t3, 0);
    this.group.push(group);
    this.count++;
  }

  /**
   * A sheet of nu x nv little faces: fn(u, v) returns a point, u and v from 0 to 1.
   * Seen from outside, u runs right and v runs up. Options:
   *  color        a color, or fn(u, v) returning one
   *  shade        fn(u, v) returning a brightness
   *  stuff        what it's made of (STUFF); pattern + color2 for printed cloth
   *  size         [width, height] of the sheet in meters, for the stitches (measured if left out)
   *  uv           fn(u, v, p) returning stitch coordinates instead
   *  extra        a number for the shader
   *  bone         the joint it hangs on, or weigh(p, u, v) -> [bone, bone2, share of bone2, bone3, share of bone3]
   *  closed       u wraps around (a tube)
   *  flip         turn the sheet inside out
   *  group        parts of the same group don't darken each other
   */
  grid(nu, nv, fn, o) {
    const w = nu + 1;
    const P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv));
    const at = (i, j) => P[j * w + i];
    const N = [];
    const sgn = o.flip ? -1 : 1;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const l = i > 0 ? at(i - 1, j) : o.closed ? at(nu - 1, j) : at(i, j);
        const r = i < nu ? at(i + 1, j) : o.closed ? at(1, j) : at(i, j);
        const d = at(i, Math.max(0, j - 1));
        const t = at(i, Math.min(nv, j + 1));
        const ax = r[0] - l[0];
        const ay = r[1] - l[1];
        const az = r[2] - l[2];
        const bx = t[0] - d[0];
        const by = t[1] - d[1];
        const bz = t[2] - d[2];
        const x = ay * bz - az * by;
        const y = az * bx - ax * bz;
        const z = ax * by - ay * bx;
        const len = Math.hypot(x, y, z);
        N.push(len > 1e-9 ? [(sgn * x) / len, (sgn * y) / len, (sgn * z) / len] : null);
      }
    // the tip of a dome has no direction of its own: it looks where its neighbors look
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        if (N[j * w + i]) continue;
        const s = [0, 0, 0];
        for (const q of [j - 1, j + 1])
          if (q >= 0 && q <= nv)
            for (let k = 0; k <= nu; k++) {
              const n = N[q * w + k];
              if (n && !n.tip) for (let e = 0; e < 3; e++) s[e] += n[e];
            }
        const len = Math.hypot(...s) || 1;
        N[j * w + i] = Object.assign([s[0] / len, s[1] / len, s[2] / len], { tip: true });
      }
    const base = this.count;
    const code = (o.stuff || 0) + 16 * (o.pattern || 0);
    // without a size, measure the sheet along its middle
    const span = (n, f) =>
      Array.from({ length: n }, (_, i) => dist(f(i), f(i + 1))).reduce((a, b) => a + b, 0);
    const [sw, sh] = o.size || [span(nu, (i) => at(i, nv >> 1)), span(nv, (j) => at(nu >> 1, j))];
    if (typeof o.color !== 'function') col.set(o.color);
    col2.set(o.color2 || '#ffffff');
    const base0 = col.clone();
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const v = j / nv;
        const p = at(i, j);
        if (typeof o.color === 'function') col.copy(colorOf(o.color(u, v, p)));
        else col.copy(base0);
        if (o.shade) col.multiplyScalar(o.shade(u, v, p));
        const st = o.uv ? o.uv(u, v, p) : [u * sw, v * sh];
        const wt = o.weigh ? o.weigh(p, u, v) : [o.bone];
        this._vertex(p, N[j * w + i], col, col2, [code, st[0], st[1], o.extra || 0], wt, o.group || o.bone);
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = base + j * w + i;
        const b = a + 1;
        const c = a + w;
        const d = c + 1;
        if (o.flip) this.idx.push(a, c, b, b, c, d);
        else this.idx.push(a, b, c, b, d, c);
      }
    return this;
  }

  /**
   * A tube along a path of points. radius(t) returns [across, along up] (or one
   * number); up is the direction the second radius points. Round ends unless closed.
   */
  sweep(path, sides, radius, o) {
    const n = path.length;
    const up = o.up || [0, 0, 1];
    const frames = path.map((p, i) => {
      const a = path[i > 0 ? i - 1 : o.loop ? n - 2 : 0];
      const b = path[i < n - 1 ? i + 1 : o.loop ? 1 : n - 1];
      const t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const q = typeof up === 'function' ? up(p, i / (n - 1)) : up;
      const d = dot(q, t);
      const y = unit([q[0] - t[0] * d, q[1] - t[1] * d, q[2] - t[2] * d]);
      return { p, t, y, x: cross(y, t) };
    });
    // rounded ends: extra rings that close the tube
    const rings = frames.map((f, i) => ({ f, k: 1, s: 0, t: i / (n - 1) }));
    if (!o.loop && !o.open) {
      const cap = (f, dir, t) => [0.72, 0.0001].map((k, i) => ({ f, k, s: dir * (i ? 1 : 0.7), t }));
      rings.unshift(...cap(frames[0], -1, 0).reverse());
      rings.push(...cap(frames[n - 1], 1, 1));
    }
    const m = rings.length - 1;
    const len = o.length || path.reduce((s, p, i) => (i ? s + dist(p, path[i - 1]) : 0), 0);
    const r0 = radius(0.5);
    return this.grid(
      sides,
      m,
      (u, v) => {
        const g = rings[Math.round(v * m)];
        const a = u * Math.PI * 2;
        const r = radius(g.t);
        const rx = r.length ? r[0] : r;
        const ry = r.length ? r[1] : r;
        const c = Math.cos(a) * rx * g.k;
        const s = Math.sin(a) * ry * g.k;
        const e = g.s * Math.min(rx, ry) * (o.cap ?? 0.8);
        const { p, t, x, y } = g.f;
        return [0, 1, 2].map((i) => p[i] + x[i] * c + y[i] * s + t[i] * e);
      },
      { closed: true, size: [Math.PI * 2 * (r0.length ? (r0[0] + r0[1]) / 2 : r0), len], ...o },
    );
  }

  /** An egg: center, radii, and optionally a turn (radians around y). */
  egg(c, r, o, nu = 12, nv = 8) {
    const [cy, sy] = [Math.cos(o.turn || 0), Math.sin(o.turn || 0)];
    const [ct, st] = [Math.cos(o.tip || 0), Math.sin(o.tip || 0)];
    return this.grid(
      nu,
      nv,
      (u, v) => {
        const a = u * Math.PI * 2;
        const e = (v - 0.5) * Math.PI;
        const x = Math.sin(a) * Math.cos(e) * r[0];
        const y0 = Math.sin(e) * r[1];
        const z0 = Math.cos(a) * Math.cos(e) * r[2];
        const y = y0 * ct - z0 * st;
        const z = y0 * st + z0 * ct;
        return [c[0] + x * cy + z * sy, c[1] + y, c[2] - x * sy + z * cy];
      },
      { closed: true, size: [r[0] * 5, r[1] * 3], ...o },
    );
  }

  /** Adds a finished geometry (with vertex colors) hanging on one joint. */
  absorb(g, bone, at, o = {}) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const c = g.attributes.color;
    const uv = o.uv && g.attributes.uv;
    const base = this.count;
    col2.set('#ffffff');
    for (let i = 0; i < p.count; i++) {
      col.setRGB(c.getX(i), c.getY(i), c.getZ(i));
      const q = [p.getX(i) + at[0], p.getY(i) + at[1], p.getZ(i) + at[2]];
      this._vertex(
        q,
        [n.getX(i), n.getY(i), n.getZ(i)],
        col,
        col2,
        [o.stuff || 0, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, o.extra || 0],
        o.weigh ? o.weigh(q) : [bone],
        o.group || bone,
      );
    }
    for (const i of g.index.array) this.idx.push(base + i);
    return this;
  }

  /**
   * Adds hair (hair.js): its uv are strand coordinates and userData.stuff says what
   * each point is made of and how many combed clumps fit in one unit of uv.x.
   * Long hair hangs from the head but rests on the body below the chin:
   * rest(p) moves a point out of the clothes.
   */
  absorbHair(g, at, chin, reach, rest) {
    const own = g.userData.stuff;
    const from = this.count;
    this.absorb(g, 'head', at, {
      uv: true,
      group: 'hair',
      weigh: (p) => ['head', 'body', 0.8 * smooth(chin, chin - reach, p[1])],
    });
    for (let i = 0; i < own.length; i++) {
      const q = (from + i) * 3;
      const p = rest(this.pos.slice(q, q + 3));
      for (let e = 0; e < 3; e++) this.pos[q + e] = p[e];
      this.fig[(from + i) * 4] = own[i][0];
      this.fig[(from + i) * 4 + 3] = own[i][1];
    }
    return this;
  }

  /** Makes everything added after point number `from` narrower (k times as wide). */
  squeeze(from, k) {
    for (let i = from * 3; i < this.pos.length; i += 3) {
      this.pos[i] *= k;
      const n = unit([this.nor[i] / k, this.nor[i + 1], this.nor[i + 2]]);
      for (let e = 0; e < 3; e++) this.nor[i + e] = n[e];
    }
  }

  /**
   * Bakes the soft shade that gathers in creases: under the hair, inside collars,
   * below hems, between the arms and the body. The figure is dropped into a coarse
   * grid of little boxes, and every point looks out in a few directions to see how
   * soon it runs into something.
   */
  settle(cell = 0.0125) {
    const { pos, nor, idx } = this;
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i++) {
      lo[i % 3] = Math.min(lo[i % 3], pos[i]);
      hi[i % 3] = Math.max(hi[i % 3], pos[i]);
    }
    const pad = 8;
    const n = lo.map((v, k) => Math.ceil((hi[k] - v) / cell) + pad * 2);
    const box = new Uint8Array(n[0] * n[1] * n[2]);
    const at = (x, y, z) =>
      Math.floor((x - lo[0]) / cell) +
      pad +
      n[0] * (Math.floor((y - lo[1]) / cell) + pad + n[1] * (Math.floor((z - lo[2]) / cell) + pad));
    const thin = ['brow', 'specs', 'eye'];
    for (let t = 0; t < idx.length; t += 3) {
      if (thin.includes(this.group[idx[t]])) continue;
      const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
      const long = Math.max(
        Math.abs(pos[a] - pos[b]) + Math.abs(pos[a + 1] - pos[b + 1]) + Math.abs(pos[a + 2] - pos[b + 2]),
        Math.abs(pos[a] - pos[c]) + Math.abs(pos[a + 1] - pos[c + 1]) + Math.abs(pos[a + 2] - pos[c + 2]),
      );
      const m = Math.max(1, Math.ceil(long / cell));
      for (let i = 0; i <= m; i++)
        for (let j = 0; j <= m - i; j++) {
          const u = i / m;
          const v = j / m;
          const w = 1 - u - v;
          box[
            at(
              pos[a] * w + pos[b] * u + pos[c] * v,
              pos[a + 1] * w + pos[b + 1] * u + pos[c + 1] * v,
              pos[a + 2] * w + pos[b + 2] * u + pos[c + 2] * v,
            )
          ] = 1;
        }
    }
    const steps = [2.2, 3.4, 5, 7];
    const shade = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) {
      const stuff = this.fig[i * 4] % 16;
      if (stuff === STUFF.eye) continue;
      const p = i * 3;
      const [nx, ny, nz] = [nor[p], nor[p + 1], nor[p + 2]];
      // just off the surface, in boxes
      const x = (pos[p] - lo[0]) / cell + pad + nx * 0.9;
      const y = (pos[p + 1] - lo[1]) / cell + pad + ny * 0.9;
      const z = (pos[p + 2] - lo[2]) / cell + pad + nz * 0.9;
      let shut = 0;
      let all = 0;
      for (let q = 0; q < AROUND.length; q++) {
        const d = AROUND[q];
        const facing = d[0] * nx + d[1] * ny + d[2] * nz;
        if (facing < 0.25) continue;
        all += facing;
        for (let j = 0; j < 4; j++) {
          const l = steps[j];
          if (box[((x + d[0] * l) | 0) + n[0] * (((y + d[1] * l) | 0) + n[1] * ((z + d[2] * l) | 0))]) {
            shut += facing * (1 - j * 0.2);
            break;
          }
        }
      }
      shade[i] = smooth(0.08, 0.95, shut / (all || 1));
    }
    // soften it from point to point
    const sum = new Float32Array(this.count);
    const num = new Float32Array(this.count);
    for (let pass = 0; pass < 3; pass++) {
      sum.fill(0);
      num.fill(0);
      for (let t = 0; t < idx.length; t += 3) {
        const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
        const s = shade[a] + shade[b] + shade[c];
        sum[a] += s;
        sum[b] += s;
        sum[c] += s;
        num[a] += 3;
        num[b] += 3;
        num[c] += 3;
      }
      for (let i = 0; i < this.count; i++) if (num[i]) shade[i] = sum[i] / num[i];
    }
    for (let i = 0; i < this.count; i++) {
      const stuff = this.fig[i * 4] % 16;
      const k = 1 - 0.62 * shade[i];
      const p = i * 3;
      // the shade keeps some warmth, more so on skin
      this.col[p] *= k ** (stuff === STUFF.skin ? 0.8 : 0.94);
      this.col[p + 1] *= k;
      this.col[p + 2] *= k ** 1.05;
    }
  }

  /** Soft contact shadows baked into the colors: big round shapes darken what faces them. */
  darken(blockers) {
    const facing = new Map(); // which shapes darken a group of parts
    for (const g of new Set(this.group))
      facing.set(
        g,
        blockers.filter((b) => !b.groups.includes(g)),
      );
    for (let i = 0; i < this.count; i++) {
      if (this.fig[i * 4] % 16 === STUFF.eye) continue;
      let k = 1;
      for (const b of facing.get(this.group[i])) {
        const x = b.c[0] - this.pos[i * 3];
        const y = b.c[1] - this.pos[i * 3 + 1];
        const z = b.c[2] - this.pos[i * 3 + 2];
        const d = Math.hypot(x, y, z) || 1;
        const turned = (this.nor[i * 3] * x + this.nor[i * 3 + 1] * y + this.nor[i * 3 + 2] * z) / d;
        k *= 1 - b.k * Math.max(0, turned * 0.8 + 0.2) * Math.min(1, (b.r * b.r) / (d * d));
      }
      this.col[i * 3] *= k;
      this.col[i * 3 + 1] *= Math.pow(k, 1.12);
      this.col[i * 3 + 2] *= Math.pow(k, 1.18);
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    const f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.pos, 3));
    g.setAttribute('normal', f(this.nor, 3));
    g.setAttribute('color', f(this.col, 3));
    g.setAttribute('color2', f(this.col2, 3));
    g.setAttribute('fig', f(this.fig, 4));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.si), 4));
    g.setAttribute('skinWeight', f(this.sw, 4));
    const I = this.count > 65535 ? Uint32Array : Uint16Array;
    g.setIndex(new THREE.BufferAttribute(new I(this.idx), 1));
    return g;
  }
}

/** 14 directions, all around: the sides and corners of a cube. */
const AROUND = [];
for (const x of [-1, 0, 1])
  for (const y of [-1, 0, 1])
    for (const z of [-1, 0, 1])
      if (Math.abs(x) + Math.abs(y) + Math.abs(z) !== 2 && (x || y || z))
        AROUND.push([x, y, z].map((v) => v / Math.hypot(x, y, z)));

export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const lerp = (a, b, t) => a + (b - a) * t;
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** A smooth curve through [x, y] knots: returns y for x. */
export function curve(knots) {
  const n = knots.length;
  const slope = knots.map((k, i) => {
    const a = knots[Math.max(0, i - 1)];
    const b = knots[Math.min(n - 1, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0] || 1);
  });
  return (x) => {
    if (x <= knots[0][0]) return knots[0][1];
    if (x >= knots[n - 1][0]) return knots[n - 1][1];
    let i = 0;
    while (x > knots[i + 1][0]) i++;
    const h = knots[i + 1][0] - knots[i][0];
    const t = (x - knots[i][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * knots[i][1] +
      (t3 - 2 * t2 + t) * h * slope[i] +
      (3 * t2 - 2 * t3) * knots[i + 1][1] +
      (t3 - t2) * h * slope[i + 1]
    );
  };
}
