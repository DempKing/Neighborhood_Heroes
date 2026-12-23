// Sculpts everything below the head onto a Clay: slim bodies, layered clothes
// with real collars, cuffs and hems, hands with fingers, and chunky sneakers.
// All of it is built in the resting pose (arms straight down) in meters, feet at y = 0.
import { CLOTH } from '../../art/charstyle/palette.js';
import { mix, shade } from './build.js';
import { curve, lerp, PATTERNS, smooth, STUFF } from './clay.js';

const TAU = Math.PI * 2;
/** A softly squared circle, so bodies and shoes aren't perfect tubes. */
const squared = (a, n) => {
  const s = Math.sin(a);
  const c = Math.cos(a);
  const k = (Math.abs(s) ** n + Math.abs(c) ** n) ** (-1 / n);
  return [s * k, c * k];
};

const WIDTH = curve([
  [0, 0.94],
  [0.12, 1.0],
  [0.4, 0.96],
  [0.62, 0.96],
  [0.78, 0.95],
  [0.87, 0.86],
  [0.94, 0.68],
  [1, 0.5],
]);
const WIDTH_ROUND = curve([
  [0, 1.05],
  [0.15, 1.2],
  [0.35, 1.22],
  [0.6, 1.06],
  [0.78, 0.96],
  [0.87, 0.87],
  [0.94, 0.68],
  [1, 0.5],
]);
const DEPTH = curve([
  [0, 0.98],
  [0.15, 1.0],
  [0.45, 0.97],
  [0.7, 1.0],
  [0.84, 0.88],
  [0.94, 0.74],
  [1, 0.66],
]);
const DEPTH_ROUND = curve([
  [0, 1.12],
  [0.18, 1.42],
  [0.38, 1.42],
  [0.62, 1.16],
  [0.84, 0.92],
  [0.94, 0.74],
  [1, 0.66],
]);

/** Clothes that cover the arms. */
export const LONG = new Set([
  'hoodie',
  'longsleeve',
  'windbreaker',
  'dino',
  'vest',
  'cardigan',
  'suit',
  'labcoat',
  'track',
  'tie',
]);

/**
 * The torso as a surface: at(u, v, out) with u around it (0.5 = front), v from
 * the hem (0) to the base of the neck (1), out in meters from the body.
 */
export function torsoOf(m) {
  const W = m.belly ? WIDTH_ROUND : WIDTH;
  const D = m.belly ? DEPTH_ROUND : DEPTH;
  return (u, v, out = 0) => {
    const a = (u - 0.5) * TAU;
    const [s, c] = squared(a, 2.35);
    const y = m.hip + v * m.torso;
    const w = W(v) * m.rx + out;
    const d = D(v) * m.rz + out;
    // the chest leans a touch forward, the neck comes out toward the back
    const z = c * d + m.rz * (0.05 * Math.sin(Math.min(1, v) * Math.PI) - 0.1 * smooth(0.75, 1, v));
    return [s * w, y + out * smooth(0.8, 1, v) * 0.8, z];
  };
}

/** Everything the clothes need to know about a spec. */
function outfit(sp) {
  const white = CLOTH.white[0];
  const top = sp.top;
  const main = sp.main[0];
  // a vest always goes over a white shirt; its second color is in the diamonds
  const inner = { vest: white, cardigan: sp.second[0], suit: white, labcoat: sp.second[0], tie: white }[top];
  const knit = ['vest', 'cardigan', 'longsleeve', 'dino', 'hoodie'].includes(top);
  return {
    top,
    main,
    dark: sp.main[1],
    white,
    inner,
    body: top === 'raglan' || top === 'tie' ? white : top === 'overalls' ? sp.second[0] : main,
    sleeve: top === 'vest' || top === 'tie' ? white : top === 'overalls' ? sp.second[0] : main,
    stuff: knit ? STUFF.knit : top === 'labcoat' || top === 'suit' ? STUFF.twill : STUFF.jersey,
    pattern: top === 'raglan' || sp.kit ? 0 : PATTERNS[sp.pattern] || 0,
    sleevePattern: ['raglan', 'vest', 'tie'].includes(top) || sp.kit ? 0 : PATTERNS[sp.pattern] || 0,
    pattern2: { stripes: white, plaid: '#ffe08a', dots: white, camo: CLOTH.khaki[0] }[sp.pattern] || white,
  };
}

export function sculptBody(clay, sp, m, has) {
  const o = outfit(sp);
  const at = torsoOf(m);
  const { top, main } = o;
  const k = m.k;
  const around = TAU * (m.rx + m.rz) * 0.5;
  const size = [around, m.torso];
  const cloth = { bone: 'body', stuff: o.stuff, size };
  const printed = { pattern: o.pattern, color2: o.pattern2 };
  const rib = { bone: 'body', stuff: STUFF.rib };
  /** A band of the torso from v0 to v1, all the way around. */
  const shell = (v0, v1, out, opt, nu = 32, nv = 14) =>
    clay.grid(nu, nv, (u, v) => at(u, lerp(v0, v1, v), typeof out === 'function' ? out(u, v) : out), {
      ...cloth,
      closed: true,
      ...opt,
      uv: (u, v) => [(u - 0.5) * around, lerp(v0, v1, v) * m.torso],
    });
  /** A flat piece sewn onto the torso: u0..u1, v0..v1 (u in turns from the front). */
  const patch = (u0, u1, v0, v1, out, opt, nu = 6, nv = 6) =>
    clay.grid(
      nu,
      nv,
      (u, v) => {
        const edge = u === 0 || u === 1 || v === 0 || v === 1;
        return at(0.5 + lerp(u0, u1, u), lerp(v0, v1, v), edge ? out * 0.25 : out);
      },
      { ...cloth, group: 'body', size: [(u1 - u0) * around, (v1 - v0) * m.torso], ...opt },
    );
  /** A cord along the torso through [u, v] points. */
  const cord = (pts, r, out, opt) =>
    clay.sweep(
      pts.map(([u, v]) => at(0.5 + u, v, out)),
      6,
      () => r,
      { bone: 'body', group: 'body', stuff: STUFF.jersey, up: (p) => [p[0], 0, p[2] + 1e-4], ...opt },
    );
  const button = (u, v, out, c, r = 0.0085 * k) =>
    clay.egg(
      at(0.5 + u, v, out),
      [r, r, r * 0.55],
      { bone: 'body', group: 'body', stuff: STUFF.plastic, color: c },
      8,
      5,
    );

  // hips: what the trousers or skirt start from
  const bottom = top === 'overalls' ? CLOTH.denim[0] : sp.bottomColor[0];
  const skirted = sp.bottom === 'skirt';
  clay.grid(
    28,
    7,
    (u, v) => {
      const [s, c] = squared((u - 0.5) * TAU, 2.35);
      const w = Math.sqrt(smooth(-0.02, 0.4, v)) * 0.94;
      return [s * m.rx * w, m.hip + lerp(-0.078, 0.05, v) * m.H, c * m.rz * w * (skirted ? 1 : 0.76)];
    },
    {
      closed: true,
      bone: 'body',
      group: 'hips',
      stuff: STUFF.twill,
      size: [around, 0.12 * m.H],
      color: bottom,
    },
  );

  // the neck
  clay.grid(
    14,
    5,
    (u, v) => {
      const a = (u - 0.5) * TAU;
      const r = m.neckR * (1 + 0.08 * (1 - v) ** 2);
      const y = lerp(m.hip + m.torso * 0.93, m.headY + m.R * 0.22, v);
      return [Math.sin(a) * r, y, Math.cos(a) * r - 0.012 * k];
    },
    {
      closed: true,
      stuff: STUFF.skin,
      color: mix(sp.skin[0], sp.skin[1], 0.12),
      group: 'neck',
      weigh: (p, u, v) => ['body', 'head', smooth(0.3, 0.95, v) * 0.8],
    },
  );
  /** A collar band standing around the neck. */
  const collar = (c, h, out, opt = {}, flare = 0) =>
    clay.grid(
      28,
      5,
      (u, v) => {
        // up the outside, over the top, a little way down the inside
        const f = v * 5;
        const y = [0, 0.55, 0.95, 1, 0.7, 0][f];
        const r = [0.5, 1, 0.9, 0.35, -0.1, -0.2][f];
        const [s, q] = squared((u - 0.5) * TAU, 2.1);
        const base = 0.5 * m.rx + out;
        return [
          s * (base + r * 0.011 * k + flare * y),
          m.hip + m.torso * 0.965 + y * h - 0.012 * k * q,
          q * (base * 0.98 + r * 0.011 * k + flare * y) - m.rz * 0.09,
        ];
      },
      { ...rib, group: 'collar', closed: true, color: c, size: [TAU * 0.46 * m.rx, h], ...opt },
    );
  /** A stitched edge around an armhole. */
  const armhole = (c, r, out) => {
    for (const sd of [-1, 1]) {
      const path = [];
      for (let i = 0; i <= 18; i++) {
        const q = (i / 18) * TAU;
        const y = Math.cos(q) * r * 1.12;
        path.push([
          sd * (m.armX - m.ar * 0.12 + out - Math.max(0, y) * 0.55 + Math.max(0, -y) * 0.1),
          m.armY + y - m.ar * 0.25,
          Math.sin(q) * r,
        ]);
      }
      clay.sweep(path, 6, () => [0.0075 * k, 0.012 * k], {
        ...rib,
        group: 'armhole',
        loop: true,
        color: c,
        up: [1, 0, 0],
      });
    }
  };
  /** The ribbed band at the bottom of a sweater, with the knit puffing out above it. */
  const puff = (u, v) =>
    0.004 * k + 0.012 * k * Math.sin(Math.min(1, v * 4.5) * Math.PI) ** 0.7 * (v < 0.23 ? 1 : 0);
  const waist = (c, stuff = STUFF.rib) => {
    clay.grid(
      32,
      4,
      (u, v) => at(u, lerp(-0.04, 0.085, v), [-0.004, 0.0075, 0.0085, 0.0085, 0.004][Math.round(v * 4)] * k),
      { ...rib, stuff, group: 'waist', closed: true, color: c, size: [around, m.torso * 0.12] },
    );
  };
  /** An open front (cardigan, jacket, coat): a shell with a gap that widens toward the top. */
  const jacket = (gap, v0, out, opt) => {
    clay.grid(
      34,
      14,
      (u, v) => {
        const vv = lerp(v0, 0.985, v);
        const g = gap(vv);
        const turn = u === 0 || u === 1 ? 0.2 : 1;
        return at(0.5 + g + u * (1 - 2 * g), vv, out * turn);
      },
      { ...cloth, group: 'jacket', color: main, ...opt },
    );
    for (const sd of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const v = lerp(v0 + 0.005, 0.97, i / 10);
        pts.push([sd * (gap(v) + 0.004), v]);
      }
      cord(pts, [0.0045 * k, 0.011 * k], out, {
        stuff: o.stuff === STUFF.knit ? STUFF.rib : STUFF.twill,
        color: o.dark,
        group: 'jacket',
        up: (p) => [-p[2], 0, p[0]],
      });
    }
  };
  /** A folded shirt collar with two points. */
  const points = (c, out = 0.006) => {
    collar(c, 0.026 * k, 0.003 * k, { stuff: STUFF.jersey });
    for (const sd of [-1, 1])
      clay.grid(
        5,
        4,
        (u, v) => {
          const a = sd * lerp(0.02, 0.2, u);
          const drop = 0.075 * (1 - u) ** 0.7 + 0.028;
          return at(
            0.5 + a,
            1.0 - v * drop * 1.35,
            (out + 0.01 * (1 - v) + 0.003 * Math.sin(v * Math.PI)) * k,
          );
        },
        { ...cloth, group: 'collar', stuff: STUFF.jersey, color: c, flip: sd > 0, size: [0.04, 0.03] },
      );
  };

  // ------------------------------------------------------------- tops --
  const hemLine = (c, v = 0.055) =>
    clay.grid(32, 2, (u, t) => at(u, lerp(-0.012, v, t), [0.001, 0.0062, 0.0045][Math.round(t * 2)] * k), {
      ...cloth,
      group: 'waist',
      closed: true,
      color: c,
      size: [around, 0.02],
    });
  if (top === 'vest') {
    shell(0.5, 1, 0, { color: o.white, stuff: STUFF.jersey }, 32, 9);
    const V = 0.105;
    const neck = (u) => {
      const f = Math.abs(u - 0.5);
      return f < V ? lerp(0.6, 0.955, (f / V) ** 0.92) : 0.955;
    };
    // columns bunch up at the front so the V has a clean point
    const cu = (u) => {
      const q = u * 2 - 1;
      return 0.5 + 0.5 * (0.45 * q + 0.55 * q * Math.abs(q));
    };
    clay.grid(44, 14, (u, v) => at(cu(u), lerp(0.06, neck(cu(u)), v), puff(u, v) + 0.004 * k), {
      ...cloth,
      ...printed,
      closed: true,
      color: main,
      uv: (u, v) => [(cu(u) - 0.5) * around, v * m.torso],
    });
    const rim = [];
    for (let i = 0; i <= 44; i++) rim.push([cu(i / 44) - 0.5, neck(cu(i / 44)) + 0.004]);
    cord(rim, [0.012 * k, 0.0055 * k], 0.0085 * k, {
      stuff: STUFF.rib,
      color: o.dark,
      loop: true,
      uv: (u, v) => [v * around * 1.3, u],
    });
    waist(o.dark);
    armhole(o.dark, m.ar * 1.5, 0.004 * k);
    collar(o.white, 0.013 * k, 0.001 * k, { stuff: STUFF.rib });
    // argyle diamonds
    for (const u of [-0.115, 0.115])
      clay.grid(
        10,
        10,
        (p, q) => {
          const x = p + q - 1;
          const y = q - p;
          const h = 0.27 + y * 0.092;
          return at(0.5 + u + x * 0.036, h, puff(0, (h - 0.06) / 0.895) + 0.0062 * k);
        },
        {
          ...cloth,
          group: 'body',
          color: sp.second[0] === o.white ? sp.accent[0] : sp.second[0],
          size: [0.05, 0.05],
        },
      );
  } else if (top === 'cardigan' || top === 'suit' || top === 'labcoat') {
    shell(0, 1, 0, { color: o.inner, stuff: STUFF.jersey }, 30, 12);
    if (top === 'cardigan') {
      jacket((v) => 0.022 + 0.085 * smooth(0.42, 1, v), 0.03, 0.009 * k, {});
      collar(o.inner, 0.018 * k, 0);
      waist(o.dark);
      for (let i = 0; i < 4; i++) button(0.034, 0.12 + i * 0.105, 0.012 * k, sp.accent[0]);
      for (const sd of [-1, 1])
        patch(sd * 0.17 - 0.05, sd * 0.17 + 0.05, 0.14, 0.34, 0.0125 * k, { color: mix(main, o.dark, 0.35) });
    } else {
      const suit = top === 'suit';
      const gap = (v) => (suit ? -0.012 + 0.126 * smooth(0.36, 0.95, v) : 0.02 + 0.09 * smooth(0.4, 1, v));
      jacket(gap, suit ? -0.1 : -0.12, 0.01 * k, {});
      points(o.inner);
      // lapels
      for (const sd of [-1, 1])
        clay.grid(
          4,
          10,
          (u, v) => {
            const vv = lerp(suit ? 0.4 : 0.52, 0.985, v);
            const w = 0.075 * Math.sin(Math.min(1, v * 1.15 + 0.03) * Math.PI) ** 0.6 + 0.006;
            return at(0.5 + sd * (gap(vv) - 0.004 + u * w), vv, (0.0135 + 0.004 * Math.sin(u * Math.PI)) * k);
          },
          { ...cloth, group: 'jacket', color: mix(main, o.dark, 0.45), flip: sd < 0, size: [0.03, 0.15] },
        );
      for (let i = 0; i < (suit ? 2 : 3); i++)
        button(suit ? 0.012 : 0.036, 0.3 - i * 0.13, 0.013 * k, suit ? '#2b2530' : '#b9c3cf');
      for (const sd of [-1, 1])
        patch(sd * 0.17 - 0.05, sd * 0.17 + 0.05, 0.02, suit ? 0.08 : 0.22, 0.0135 * k, {
          color: mix(main, o.dark, 0.3),
        });
      if (!suit) patch(0.09, 0.17, 0.52, 0.66, 0.013 * k, { color: mix(main, o.dark, 0.3) });
    }
  } else if (top === 'overalls') {
    shell(0, 1, 0, { color: o.body, ...printed });
    collar(shade(o.body, 0.86), 0.016 * k, 0);
    const den = CLOTH.denim[0];
    const wear = { stuff: STUFF.twill, color: den };
    shell(-0.06, 0.24, (u, v) => (v > 0.99 ? 0.003 : 0.0085) * k, wear, 32, 5);
    patch(-0.16, 0.16, 0.18, 0.72, 0.0105 * k, wear, 10, 8);
    patch(-0.13, 0.13, 0.14, 0.42, 0.0085 * k, { ...wear, flip: false }, 8, 5);
    patch(-0.085, 0.085, 0.36, 0.6, 0.015 * k, { ...wear, color: shade(den, 0.88) });
    cord(
      [
        [-0.155, 0.705],
        [-0.08, 0.712],
        [0, 0.714],
        [0.08, 0.712],
        [0.155, 0.705],
      ],
      [0.006 * k, 0.0035 * k],
      0.011 * k,
      { stuff: STUFF.twill, color: shade(den, 0.8) },
    );
    for (const sd of [-1, 1]) {
      const strap = [];
      for (let i = 0; i <= 16; i++) {
        const q = i / 16;
        // from the bib, over the shoulder and down the back to the waist
        const x = sd * lerp(m.rx * 0.56, m.rx * 0.2, smooth(0.45, 1, q));
        const v = q < 0.5 ? lerp(0.66, 0.965, smooth(0, 1, q * 2)) : lerp(0.965, 0.22, (q - 0.5) * 2);
        const front = Math.cos(Math.min(1, Math.max(0, (q - 0.28) / 0.34)) * Math.PI);
        const p = at(0.5, v, 0.0085 * k);
        const b = at(0, v, 0.0085 * k);
        const z = front > 0 ? p[2] * front : -b[2] * front;
        strap.push([x, p[1] + (1 - Math.abs(front)) * 0.012 * k, z]);
      }
      clay.sweep(strap, 6, () => [0.015 * k, 0.0045 * k], {
        bone: 'body',
        group: 'body',
        stuff: STUFF.twill,
        color: den,
        up: (p) => [0, Math.max(0, p[1] - m.hip - m.torso * 0.72), p[2]],
      });
      button(sd * 0.118, 0.66, 0.0165 * k, '#ffcf3d', 0.0125 * k);
    }
  } else {
    // one layer: tees, jerseys, hoodies, shirts
    const sweater = ['hoodie', 'dino', 'longsleeve', 'windbreaker', 'track'].includes(top);
    const v0 = sweater ? 0.06 : -0.01;
    if (top === 'scrubs' || top === 'tank') {
      // a deeper neckline: skin shows above the cloth
      shell(0.6, 1, -0.001 * k, { color: sp.skin[0], stuff: STUFF.skin }, 28, 7);
      const tank = top === 'tank';
      const line = (u) => {
        const f = Math.abs(u - 0.5);
        if (!tank) return f < 0.09 ? lerp(0.72, 0.96, (f / 0.09) ** 0.9) : 0.965;
        const side = Math.abs(f - 0.25);
        return f < 0.12 ? lerp(0.8, 0.95, (f / 0.12) ** 2) : side < 0.07 ? 0.93 : 0.955;
      };
      const cu = (u) => {
        const q = u * 2 - 1;
        return 0.5 + 0.5 * (0.5 * q + 0.5 * q * Math.abs(q));
      };
      clay.grid(40, 13, (u, v) => at(cu(u), lerp(v0, line(cu(u)), v), 0.005 * k), {
        ...cloth,
        ...printed,
        closed: true,
        color: main,
        uv: (u, v) => [(cu(u) - 0.5) * around, v * m.torso],
      });
      const rim = [];
      for (let i = 0; i <= 40; i++) rim.push([cu(i / 40) - 0.5, line(cu(i / 40))]);
      cord(rim, [0.009 * k, 0.005 * k], 0.006 * k, { color: o.dark, loop: true });
      if (tank) armhole(o.dark, m.ar * 1.35, 0.002 * k);
      else patch(0.08, 0.17, 0.5, 0.66, 0.0095 * k, { color: shade(main, 0.92) });
    } else {
      const block = top === 'windbreaker' || (top === 'track' && !sp.kit);
      shell(v0, 1, sweater ? puff : 0.002 * k, { color: o.body, ...printed }, 34, 15);
      if (block) {
        const c = sp.second[0];
        shell(0.56, top === 'track' ? 0.66 : 0.99, 0.007 * k, { color: c }, 32, top === 'track' ? 2 : 7);
      }
    }
    if (sweater) waist(o.dark);
    else hemLine(o.pattern ? o.dark : mix(o.body, shade(o.body, 0.8), 0.4));
    if (top === 'jersey')
      for (const sd of [-1, 1])
        clay.grid(3, 8, (u, v) => at(0.5 + sd * 0.25 + (u - 0.5) * 0.07, lerp(0.0, 0.7, v), 0.0058 * k), {
          ...cloth,
          group: 'body',
          color: sp.second[0],
          size: [0.05, 0.2],
        });
    if (top === 'hoodie' || top === 'dino') {
      // the hood lying on the back, a kangaroo pocket and drawstrings
      const c = shade(main, 0.94);
      clay.grid(
        22,
        9,
        (u, v) => {
          const a = u * TAU;
          const e = (v - 0.5) * Math.PI;
          const x = Math.sin(a) * Math.cos(e) * m.rx * 0.8;
          const y = Math.sin(e) * m.torso * 0.15;
          const z = Math.cos(a) * Math.cos(e) * m.rz * 0.6;
          return [x, m.hip + m.torso * 0.93 + y - z * 0.35 - Math.abs(x) * 0.12, -m.rz * 0.72 + z];
        },
        { ...cloth, closed: true, group: 'hood', color: c, size: [0.4, 0.15] },
      );
      const lip = [];
      for (let i = 0; i <= 26; i++) {
        const a = -Math.PI + (i / 26) * TAU;
        const q = Math.cos(a);
        lip.push([
          Math.sin(a) * m.rx * 0.6,
          m.hip + m.torso * (0.985 - 0.085 * smooth(-0.1, 1, q)) + (q < 0 ? 0.014 * k : 0),
          q * m.rz * (q > 0 ? 0.7 : 0.78) - m.rz * 0.06,
        ]);
      }
      clay.sweep(lip, 8, () => [0.017 * k, 0.02 * k], {
        ...cloth,
        group: 'hood',
        loop: true,
        color: c,
        up: [0, 1, 0],
      });
      patch(
        -0.13,
        0.13,
        0.1,
        0.36,
        0.0135 * k,
        { color: shade(main, 0.92), pattern: o.pattern, color2: o.pattern2 },
        10,
        6,
      );
      for (const sd of [-1, 1]) {
        cord(
          [
            [sd * 0.055, 0.86],
            [sd * 0.057, 0.78],
            [sd * 0.052, 0.7],
            [sd * 0.056, 0.63],
          ],
          0.0038 * k,
          0.012 * k,
          { color: o.white },
        );
        clay.egg(
          at(0.5 + sd * 0.056, 0.62, 0.012 * k),
          [0.0055 * k, 0.011 * k, 0.0055 * k],
          { bone: 'body', group: 'body', stuff: STUFF.plastic, color: sp.accent[0] },
          7,
          5,
        );
      }
      if (top === 'dino')
        for (let i = 0; i < 4; i++) {
          const v = 0.76 - i * 0.18;
          const p = at(0, v, 0);
          clay.grid(
            8,
            3,
            (u, t) => {
              const a = u * TAU;
              const r = 0.034 * k * (1 - t) ** 0.8;
              return [
                Math.sin(a) * r * 0.45,
                p[1] + Math.cos(a) * r * 1.3 + t * 0.012 * k,
                p[2] - t * 0.062 * k + 0.004,
              ];
            },
            { ...cloth, group: 'spikes', closed: true, flip: false, color: sp.accent[0] },
          );
        }
    } else if (top === 'polo') {
      points(o.dark);
      patch(-0.022, 0.022, 0.66, 0.955, 0.0075 * k, { color: mix(main, o.dark, 0.5) }, 3, 6);
      for (let i = 0; i < 2; i++) button(0, 0.87 - i * 0.1, 0.0095 * k, o.white, 0.007 * k);
    } else if (top === 'tie') {
      points(o.white);
      patch(-0.02, 0.02, 0.02, 0.95, 0.005 * k, { color: shade(o.white, 0.94) }, 3, 8);
      patch(0.085, 0.165, 0.5, 0.66, 0.0065 * k, { color: shade(o.white, 0.95) });
    } else if (top === 'windbreaker' || top === 'track') {
      collar(top === 'track' ? sp.second[0] : main, 0.034 * k, 0.004 * k, { stuff: STUFF.jersey }, 0.004 * k);
      cord(
        [0, 0.2, 0.4, 0.6, 0.8, 0.95].map((v) => [0, v]),
        [0.004 * k, 0.0035 * k],
        0.0105 * k,
        { stuff: STUFF.metal, color: '#c9d1d9' },
      );
      clay.egg(
        at(0.5, 0.9, 0.015 * k),
        [0.005 * k, 0.012 * k, 0.004 * k],
        { bone: 'body', group: 'body', stuff: STUFF.metal, color: '#dfe6ec' },
        6,
        5,
      );
    } else if (top !== 'tank' && top !== 'scrubs') {
      const c = { raglan: main, jersey: sp.second[0] }[top] || o.dark;
      collar(c, 0.016 * k, 0.001 * k);
    }
  }
  // a tie, under a jacket or on its own
  if (top === 'tie' || top === 'suit') {
    const c = top === 'tie' ? main : sp.second[0] === o.white ? sp.accent[0] : sp.second[0];
    clay.egg(
      at(0.5, 0.915, 0.0135 * k),
      [0.0145 * k, 0.013 * k, 0.01 * k],
      { bone: 'body', group: 'tie', stuff: STUFF.twill, color: c },
      8,
      6,
    );
    clay.grid(
      4,
      9,
      (u, v) => {
        const vv = lerp(top === 'suit' ? 0.4 : 0.12, 0.9, v);
        const w = (v < 0.12 ? v / 0.12 : 1) * lerp(0.042, 0.017, smooth(0.1, 1, v));
        return at(0.5 + (u - 0.5) * 2 * w, vv, (u === 0 || u === 1 ? 0.006 : 0.011) * k);
      },
      { bone: 'body', group: 'tie', stuff: STUFF.twill, color: c, size: [0.05, 0.2] },
    );
  }

  // ------------------------------------------------------ skirt, coat --
  const drape = (len, c, wide, opt, gap = 0, out = 0.008) =>
    clay.grid(
      gap ? 36 : 54,
      gap ? 6 : 8,
      (u, v) => {
        // a skirt is closed underneath by a lining, so that it stays a solid shape when sitting
        const t = gap ? 1 - v : Math.min(1, (1 - v) / 0.75); // 0 at the waist, 1 at the hem
        const lining = gap || v >= 0.25 ? 1 : v < 0.01 ? 0.001 : 0.6;
        const uu = gap ? 0.5 + gap + u * (1 - 2 * gap) : u;
        const [s, q] = squared((uu - 0.5) * TAU, 2.2);
        const pleat = gap ? 1 : 1 + 0.045 * t * Math.cos(u * TAU * 18);
        const w = (1 + wide * t ** 0.85) * pleat * lining;
        return [
          s * (m.rx + out * k) * w,
          m.hip + 0.03 * m.H - t * len + (1 - lining) * 0.03 * k,
          q * (m.rz + out * k) * w,
        ];
      },
      {
        closed: !gap,
        group: 'skirt',
        stuff: STUFF.twill,
        color: c,
        size: [around * 1.2, len],
        // the cloth follows the legs, more toward the hem
        shade: (u, v) => (!gap && v < 0.24 ? 0.6 : 1),
        weigh: (p, u, v) => {
          const t = gap ? 1 - v : Math.min(1, (1 - v) / 0.75);
          const w = smooth(0.05, 0.6, t) * 0.92;
          const right = smooth(-0.6, 0.6, p[0] / m.rx);
          return ['body', 'legL', w * (1 - right), 'legR', w * right];
        },
        ...opt,
      },
    );
  if (skirted) {
    drape(0.03 * m.H + m.thigh * (m.adult ? 1.02 : 0.8), bottom, 0.32, {});
  }
  if (top === 'labcoat') drape(0.03 * m.H + m.thigh * 0.95, main, 0.16, { group: 'jacket' }, 0.03, 0.02);
  return { at, outfit: o, around };
}

const block = (top) => top === 'windbreaker' || top === 'track';

// ----------------------------------------------------------------- arms --
export function sculptArms(clay, sp, m, has) {
  const o = outfit(sp);
  const { top } = o;
  const long = LONG.has(top);
  const k = m.k;
  const elbow = m.armY - m.upper;
  const wrist = elbow - m.fore;
  const skin = sp.skin[0];
  const palm = mix(skin, sp.skin[2], 0.3);
  for (const sd of [-1, 1]) {
    const s = sd < 0 ? 'L' : 'R';
    const x0 = sd * m.armX;
    const bend = (p) => [`arm${s}`, `fore${s}`, smooth(elbow + m.ar * 1.3, elbow - m.ar * 1.3, p[1])];
    const group = `arm${s}`;
    /** A sleeve or arm from height y1 (top) down to y0; radius(t) with t = 0 at the top. */
    const tube = (y1, y0, nv, radius, opt, nu = 14) =>
      clay.grid(
        nu,
        nv,
        (u, v) => {
          const a = (u + 0.5) * TAU; // the seam is at the back
          const t = 1 - v;
          const r = radius(t, a);
          const y = Array.isArray(r) ? r[1] : lerp(y1, y0, t);
          const q = Array.isArray(r) ? r[0] : r;
          return [x0 + Math.sin(a) * q, y, Math.cos(a) * q];
        },
        { closed: true, weigh: bend, group, size: [TAU * m.ar, y1 - y0], ...opt },
      );
    // the bare arm (or just the wrist, under a long sleeve)
    const armR = (y) => {
      const t = (m.armY - y) / (m.upper + m.fore);
      return (
        m.ar * (0.98 - 0.12 * t - 0.2 * smooth(0.6, 1, t) + 0.05 * Math.sin(smooth(0.45, 0.85, t) * Math.PI))
      );
    };
    if (long)
      tube(
        wrist + 0.02 * k,
        wrist - 0.016 * k,
        2,
        (t) => armR(wrist) * (1 - 0.02 * t),
        { stuff: STUFF.skin, color: skin },
        12,
      );
    else
      tube(
        m.armY + m.ar * 0.6,
        wrist - 0.016 * k,
        14,
        (t) => {
          const y = lerp(m.armY + m.ar * 0.6, wrist - 0.016 * k, t);
          return (
            armR(y) *
            (y > m.armY ? Math.sqrt(Math.max(0, 1 - ((y - m.armY) / (m.ar * 0.62)) ** 2)) * 1.02 : 1.02)
          );
        },
        {
          stuff: STUFF.skin,
          color: (u, v) => mix(skin, sp.skin[2], 0.16 * Math.exp(-((v - 0.52) ** 2) / 0.006)),
        },
        12,
      );

    if (long) {
      const cuff = 0.03 * k;
      const rolled = has('rolled-up');
      const end = rolled ? elbow - m.fore * 0.12 : wrist + cuff * 0.75;
      const ribbed = !['suit', 'labcoat', 'tie'].includes(top);
      const wide = { suit: 1.42, labcoat: 1.42, tie: 1.3 }[top] || 1.34;
      const topY = m.armY + m.ar * 1.12;
      if (rolled)
        tube(
          elbow + m.ar,
          wrist - 0.016 * k,
          8,
          (t) => armR(lerp(elbow + m.ar, wrist, t)),
          { stuff: STUFF.skin, color: skin },
          12,
        );
      tube(
        topY,
        end,
        20,
        (t, a) => {
          const y = lerp(topY, end, t);
          const dome = y > m.armY ? Math.sqrt(Math.max(0, 1 - ((y - m.armY) / (m.ar * 1.14)) ** 2)) : 1;
          // cloth gathers above the cuff and wrinkles at the elbow
          const gather = ribbed
            ? 0.34 * Math.exp(-(((t - 0.84) / 0.12) ** 2)) - 0.12 * smooth(0.94, 1, t)
            : 0;
          const fold =
            0.05 * Math.sin(t * 46 + a * 1.0) * Math.exp(-(((y - elbow) / (m.ar * 1.5)) ** 2)) +
            0.05 * Math.sin(t * 58 - a) * smooth(0.72, 0.85, t) * (1 - smooth(0.93, 1, t));
          return m.ar * dome * (wide - 0.12 * t + gather + fold);
        },
        {
          stuff: top === 'vest' || top === 'tie' ? STUFF.jersey : o.stuff,
          color: o.sleeve,
          pattern: o.sleevePattern,
          color2: o.pattern2,
          uv: (u, v) => [u * TAU * m.ar * 1.3, v * (topY - end) + 0.03],
        },
        16,
      );
      if (block(top)) {
        // a stripe down the outside of the arm
        clay.grid(
          3,
          14,
          (u, v) => {
            const t = lerp(0.9, 0.12, v);
            const a = sd * (Math.PI / 2 + (u - 0.5) * 0.7 * sd);
            const r = m.ar * (wide - 0.12 * t + 0.09 + 0.2 * Math.exp(-(((t - 0.86) / 0.1) ** 2)));
            return [x0 + Math.sin(a) * r, lerp(topY, end, t), Math.cos(a) * r];
          },
          { weigh: bend, group, stuff: STUFF.jersey, color: sp.second[0], flip: sd < 0 },
        );
      }
      const cc = top === 'vest' || top === 'tie' ? shade(o.white, 0.97) : top === 'suit' ? o.white : o.dark;
      const cr = rolled ? 1.4 : ribbed ? 1.02 : 1.22;
      const h = rolled ? cuff * 1.1 : cuff;
      const rings = [
        [0.72, 0.25],
        [0.86, 0],
        [1.03, 0.04],
        [1.08, 0.3],
        [1.08, 0.75],
        [1.0, 1.02],
        [0.8, 1.06],
      ];
      const cy = rolled ? end - h * 0.35 : wrist - 0.004 * k;
      tube(
        0,
        0,
        rings.length - 1,
        (t) => {
          const [r, y] = rings[Math.round((1 - t) * (rings.length - 1))];
          return [m.ar * cr * r, cy + y * h];
        },
        {
          stuff: ribbed || rolled ? STUFF.rib : STUFF.jersey,
          color: rolled ? o.sleeve : cc,
          group: `cuff${s}`,
          size: [TAU * m.ar * 1.05, h],
        },
        16,
      );
    } else if (top !== 'tank') {
      // a short sleeve: open below, with a turned hem
      const y0 = m.armY - m.upper * 0.74;
      const y1 = m.armY + m.ar * 1.14;
      const rings = [
        [1.02, 0.16],
        [1.36, 0.03],
        [1.5, 0],
        [1.55, 0.02],
        [1.53, 0.12],
        [1.48, 0.13],
        [1.42, 0.3],
        [1.36, 0.45],
        [1.3, 0.6],
        [1.22, 0.74],
        [1.06, 0.86],
        [0.74, 0.96],
        [0.001, 1],
      ];
      const n = rings.length - 1;
      const edge = top === 'jersey' ? sp.second[0] : top === 'raglan' || top === 'overalls' ? null : o.dark;
      tube(
        0,
        0,
        n,
        (t) => {
          const [r, y] = rings[Math.round((1 - t) * n)];
          return [m.ar * r, lerp(y0, y1, y)];
        },
        {
          stuff: o.stuff,
          color: o.sleeve,
          pattern: o.sleevePattern,
          color2: o.pattern2,
          shade: (u, v) => (v * n < 1.5 ? 0.6 : 1),
          uv: (u, v) => [u * TAU * m.ar * 1.4, rings[Math.round(v * n)][1] * (y1 - y0)],
        },
        18,
      );
      if (edge)
        tube(
          0,
          0,
          3,
          (t) => {
            const [r, y] = [
              [1.5, -0.012],
              [1.575, 0.0],
              [1.575, 0.12],
              [1.5, 0.135],
            ][Math.round((1 - t) * 3)];
            return [m.ar * r, lerp(y0, y1, y)];
          },
          { stuff: STUFF.jersey, color: top === 'jersey' ? edge : mix(o.sleeve, edge, 0.6), group },
          18,
        );
    }

    // the hand, fingers relaxed; the thumb points forward
    hand(clay, sp, m, [x0, wrist, 0], sd, `fore${s}`, skin, palm);

    if (sd < 0 && has('friendship bracelets'))
      ['#ff7eb6', '#74c0f2', '#ffd23f'].forEach((c, i) => {
        const y = (long ? wrist - 0.004 * k : wrist + 0.01 * k) + i * 0.0095 * k;
        const r = long ? m.ar * 1.14 : armR(y) * 1.1;
        tube(0, 0, 4, (t) => [r + 0.004 * k * Math.sin(t * Math.PI), y - 0.0045 * k + 0.009 * k * (1 - t)], {
          stuff: STUFF.rib,
          color: c,
          group: `cuff${s}`,
        });
      });
    if (sd > 0 && has('cast')) {
      const y1 = elbow - m.fore * 0.1;
      const y0 = wrist - 0.022 * k;
      const ink = ['#3a86ff', '#e63946', '#2a9d8f'];
      tube(
        y1,
        y0,
        12,
        (t) => m.ar * (1.42 - 0.22 * t) * (t < 0.04 || t > 0.96 ? 0.9 : 1),
        {
          stuff: STUFF.matte,
          group: `cuff${s}`,
          color: (u, v) => {
            const n = Math.sin(u * 40 + v * 9) * Math.sin(v * 31 - u * 8);
            return n > 0.72 ? ink[Math.floor(u * 9) % 3] : '#f6f3ea';
          },
        },
        22,
      );
    }
  }
}

function hand(clay, sp, m, at, sd, bone, skin, warm) {
  const h = m.hand; // wrist to fingertips
  const turn = -sd * 0.42; // the back of the hand looks out and a little forward
  const cs = Math.cos(turn);
  const sn = Math.sin(turn);
  // hand space: x = away from the body (back of the hand), y = up, z = toward the thumb
  const put = (x, y, z) => [at[0] + sd * (x * cs) + z * sn, at[1] + y, at[2] + z * cs - sd * x * sn];
  const o = { bone, group: `hand${bone}`, stuff: STUFF.skin, color: skin };
  clay.grid(
    12,
    8,
    (u, v) => {
      const a = u * TAU;
      const t = 1 - v;
      const e = t < 0.12 ? 1 : 1;
      const w =
        lerp(0.19, 0.265, smooth(0, 0.45, t)) *
        Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2)) *
        e;
      const d = lerp(0.165, 0.15, t) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.76) / 0.24) ** 2));
      return put(sd * Math.sin(a) * d * h * sd, (0.06 - t * 0.6) * h, Math.cos(a) * w * h);
    },
    { ...o, closed: true, flip: sd < 0 },
  );
  // fingers: root spot across the palm, length, thickness
  const finger = (pts, r) =>
    clay.sweep(
      pts.map((p) => put(p[0] * h, p[1] * h, p[2] * h)),
      7,
      (t) => r * h * (1.04 - 0.2 * t),
      { ...o, flip: sd < 0 ? false : false, cap: 1, up: [0, 0, 1] },
    );
  for (const [z, len, r, curl] of [
    [0.18, 0.4, 0.083, 0.1],
    [0.058, 0.44, 0.087, 0.13],
    [-0.064, 0.41, 0.084, 0.17],
    [-0.178, 0.33, 0.075, 0.2],
  ])
    finger(
      [
        [0.0, -0.4, z * 0.9],
        [0.0, -0.4 - len * 0.42, z * 1.02],
        [-curl * 0.55, -0.4 - len * 0.76, z * 1.02],
        [-curl * 1.5, -0.4 - len * 1.02, z * 0.98],
      ],
      r,
    );
  finger(
    [
      [-0.02, -0.12, 0.13],
      [-0.06, -0.24, 0.25],
      [-0.1, -0.38, 0.31],
      [-0.13, -0.5, 0.315],
    ],
    0.09,
  );
}

// ----------------------------------------------------------------- legs --
export function sculptLegs(clay, sp, m, has) {
  const k = m.k;
  const bot = sp.bottom;
  const skin = sp.skin[0];
  const white = CLOTH.white[0];
  const shorts =
    ['shorts', 'cargo', 'bball'].includes(bot) || (bot === 'overall' && sp.seed % 2 === 0 && !m.adult);
  const legC = bot === 'overall' ? CLOTH.denim[0] : sp.bottomColor[0];
  const stripe =
    ['track', 'bball'].includes(bot) || (sp.kit && bot === 'shorts')
      ? legC === white || sp.second[0] === legC
        ? sp.main[0]
        : sp.second[0] === sp.main[0]
          ? white
          : sp.second[0]
      : null;
  const knee = m.hip - m.thigh;
  const ankle = m.ankle;
  const stuff = bot === 'track' || bot === 'bball' || sp.kit ? STUFF.jersey : STUFF.twill;
  const skirted = bot === 'skirt';
  const full = Math.max(1, (m.rz * 0.88) / (m.lr * 1.1)); // the seat is as deep as the hips
  for (const sd of [-1, 1]) {
    const s = sd < 0 ? 'L' : 'R';
    const x0 = sd * m.legX;
    const group = `leg${s}`;
    const bend = (p) => [`leg${s}`, `shin${s}`, smooth(knee + m.lr * 0.95, knee - m.lr * 0.95, p[1])];
    /** Rings [radius, y, z offset] from the bottom up. */
    const rings = (list, nu, opt) =>
      clay.grid(
        nu,
        list.length - 1,
        (u, v) => {
          const a = (u + 0.5) * TAU; // the seam is at the back
          const [r, y, z = 0, sq = 2, deep = 1] = list[Math.round(v * (list.length - 1))];
          const [q, c] = squared(a, sq);
          return [x0 + q * r, y, c * r * deep + z];
        },
        { closed: true, weigh: bend, group, size: [TAU * m.lr, m.hip * 0.8], ...opt },
      );
    const legR = curve([
      [ankle - 0.01, m.lr * 0.62],
      [lerp(ankle, knee, 0.25), m.lr * 0.68],
      [lerp(ankle, knee, 0.62), m.lr * 0.83],
      [knee, m.lr * 0.78],
      [lerp(knee, m.hip, 0.4), m.lr * 0.9],
      [m.hip, m.lr * 1.06],
    ]);
    const calf = (y) => -0.12 * m.lr * Math.sin(smooth(ankle, knee, y) * Math.PI);
    const bare = (y0, y1, n, opt) => {
      const list = [];
      for (let i = 0; i <= n; i++) {
        const y = lerp(y0, y1, i / n);
        list.push([legR(y), y, calf(y)]);
      }
      rings(list, 14, opt);
    };
    if (shorts || skirted) {
      const tights = skirted && !m.adult;
      bare(ankle - 0.012 * k, m.hip - m.thigh * 0.12, 17, {
        stuff: tights ? STUFF.jersey : STUFF.skin,
        color: tights
          ? sp.leggings[0]
          : (u, v) => {
              const y = lerp(ankle, m.hip, v);
              return mix(
                skin,
                sp.skin[2],
                0.2 * Math.exp(-(((y - knee) / (m.lr * 0.8)) ** 2)) * (Math.cos(u * TAU) < 0 ? 1 : 0.2),
              );
            },
      });
    }
    if (shorts) {
      const len = m.thigh * (bot === 'bball' ? 0.98 : bot === 'cargo' ? 0.86 : 0.6);
      const y0 = m.hip - len;
      const flare = bot === 'bball' ? 1.5 : bot === 'cargo' ? 1.42 : 1.4;
      const turned = !['bball'].includes(bot) && !sp.kit;
      const top = m.hip - 0.004 * m.H;
      const list = [
        [m.lr * 1.0, y0 + 0.022 * k],
        [m.lr * (flare - 0.1), y0 + 0.004 * k],
        [m.lr * flare, y0],
      ];
      for (let i = 1; i <= 7; i++) {
        const t = i / 7;
        list.push([
          m.lr * (lerp(flare + 0.02, 1.1, smooth(0, 1, t)) + 0.012 * Math.sin(i * 2.4 + sd)),
          lerp(y0 + 0.004 * k, top, t),
          0,
          2.3,
          lerp(1, full, smooth(0.35, 1, t)),
        ]);
      }
      list.push([m.lr * 0.8, top + m.lr * 0.4, 0, 2.3, full], [0.0001, top + m.lr * 0.6]);
      rings(list, 20, { stuff, color: legC, shade: (u, v) => (v < 0.15 ? 0.6 : 1) });
      if (turned) {
        const h = 0.03 * k;
        const f = m.lr * flare;
        rings(
          [
            [f * 0.94, y0 + 0.003 * k],
            [f * 1.05, y0 - 0.002 * k],
            [f * 1.085, y0 + h * 0.2, 0, 2.3],
            [f * 1.08, y0 + h * 0.8, 0, 2.3],
            [f * 1.02, y0 + h, 0, 2.3],
          ],
          20,
          { stuff, color: shade(legC, 0.97), group: `cuff${group}`, size: [TAU * f, h * 1.5] },
        );
      }
      if (bot === 'cargo') pocket(m.lr * 1.33, y0 + len * 0.22, y0 + len * 0.62);
      if (stripe) side(y0 + 0.004 * k, top, () => m.lr * (flare + 0.05), 0.5);
    } else if (!skirted) {
      // long trousers, folding a little on the shoe
      const slim = { leggings: 0.0, track: 0.24, jeans: 0.2, overall: 0.26 }[bot] ?? 0.24;
      // low shoes go under the trousers, boots go over them
      const boots = sp.shoe === 'rain' || sp.shoe === 'boots';
      const y0 = m.shoe * (boots ? 0.17 : sp.shoe === 'slip' ? 0.068 : 0.094);
      const hem = boots ? m.lr * 0.9 : Math.max(m.lr * (0.8 + slim * 1.35), slim ? 0.05 * m.shoe : 0);
      const list = [
        [m.lr * (0.7 + slim * 0.9), y0 + 0.018 * k],
        [hem * 0.96, y0 + 0.001 * k],
        [hem, y0],
      ];
      const top = m.hip - 0.004 * m.H;
      const n = 19;
      for (let i = 1; i <= n; i++) {
        const y = lerp(y0 + 0.002 * k, top, i / n);
        const low = boots ? 0 : 1 - smooth(0, 0.3, i / n);
        const fold =
          slim *
          (0.16 * Math.sin(i * 2.15 + sd) * low +
            0.1 * Math.sin(i * 2.6) * Math.exp(-(((y - knee) / (m.lr * 1.2)) ** 2)));
        const r = legR(y) * 1.03 + m.lr * (slim * (0.95 + 0.4 * low) + fold);
        list.push([
          boots ? lerp(hem, r, smooth(0, 0.25, i / n)) : Math.max(r, hem * (1 - smooth(0.02, 0.3, i / n))),
          y,
          calf(y) * 0.7,
          slim ? 2.2 : 2,
          lerp(1, full, smooth(0.62, 1, i / n)),
        ]);
      }
      list.push([m.lr * 0.85, top + m.lr * 0.4, 0, 2.2, full], [0.0001, top + m.lr * 0.6]);
      rings(list, 16, {
        stuff: bot === 'leggings' ? STUFF.jersey : stuff,
        color: legC,
        shade: (u, v) => (v < 0.06 ? 0.6 : 1),
      });
      if ((bot === 'jeans' || bot === 'overall') && !boots) {
        const f = hem * 1.01;
        const h = 0.026 * k;
        rings(
          [
            [f * 0.9, y0 + 0.002 * k],
            [f * 1.08, y0 - 0.001 * k],
            [f * 1.12, y0 + h * 0.25],
            [f * 1.11, y0 + h * 0.8],
            [f * 1.02, y0 + h],
          ],
          16,
          { stuff, color: mix(legC, '#ffffff', 0.32), group: `cuff${group}` },
        );
      }
      if (stripe) side(y0 + 0.02 * k, top, (y) => legR(y) * 1.03 + m.lr * (slim * 1.2 + 0.05), 0.5);
    }
    // socks
    if ((shorts || (skirted && m.adult)) && !['slip', 'rain', 'boots'].includes(sp.shoe)) {
      const tall = has('lucky socks') || sp.kit ? 0.74 : 0.36;
      const c = has('lucky socks') ? '#ff4d94' : sp.kit ? sp.main[0] : white;
      const y1 = lerp(ankle, knee, tall);
      const list = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const y = lerp(ankle - 0.02 * k, y1, t);
        const bulge = 0.07 * Math.sin(t * 13) * (1 - t) + (t > 0.8 ? 0.06 : 0);
        list.push([legR(y) * 1.1 + m.lr * (0.03 + bulge * 0.5), y, calf(y)]);
      }
      list.push([legR(y1) * 1.0, y1 + 0.003 * k, calf(y1)]);
      rings(list, 16, {
        stuff: STUFF.rib,
        color: (u, v) => (sp.kit && v > 0.62 && v < 0.8 ? sp.second[0] : c),
        size: [TAU * m.lr * 0.8, 0.1],
        group: `sock${s}`,
      });
    }
    if (has('knee pads')) kneePad(x0, group, `shin${s}`);
    if (sd > 0 && has('band-aid') && shorts) {
      const z = legR(knee) + 0.002 * k;
      clay.sweep(
        [-1, -0.5, 0, 0.5, 1].map((t) => [
          x0 + t * 0.021 * k,
          knee - 0.004 * k + t * 0.013 * k,
          z - 0.0085 * k * t * t,
        ]),
        6,
        () => [0.0095 * k, 0.0028 * k],
        { bone: `shin${s}`, group, stuff: STUFF.matte, color: '#f3c596' },
      );
    }
    shoe(clay, sp, m, x0, sd, `shin${s}`, legR);

    function side(y0, y1, r, w) {
      clay.grid(
        2,
        12,
        (u, v) => {
          const y = lerp(y0, y1, v);
          const a = sd * (Math.PI / 2) + (u - 0.5) * w;
          return [x0 + Math.sin(a) * r(y), y, Math.cos(a) * r(y)];
        },
        { weigh: bend, group, stuff: STUFF.jersey, color: stripe },
      );
    }
    function pocket(r, y0, y1) {
      for (const [a0, a1, b0, b1, out, c] of [
        [0.55, 2.3, y0, y1, 0.008, 0.95],
        [0.5, 2.35, lerp(y0, y1, 0.74), y1 + 0.006 * k, 0.012, 0.88],
      ])
        clay.grid(
          6,
          4,
          (u, v) => {
            const a = sd * lerp(a0, a1, sd > 0 ? u : 1 - u);
            const edge = u === 0 || u === 1 || v === 0 || v === 1;
            const q = r + (edge ? 0 : out * k);
            return [x0 + Math.sin(a) * q, lerp(b0, b1, v), Math.cos(a) * q];
          },
          { weigh: bend, group, stuff, color: shade(legC, c) },
        );
    }
    function kneePad(x, g, bone) {
      const grey = '#6a6c78';
      const h = 0.056 * m.H;
      const list = [];
      for (let i = 0; i <= 6; i++) {
        const y = knee - h * 0.55 + (i / 6) * h;
        const end = i === 0 || i === 6;
        list.push([legR(y) * 1.12 + (end ? 0 : 0.004 * k), y, calf(y)]);
      }
      rings(list, 16, { stuff: STUFF.rubber, color: shade(grey, 0.86), group: `pad${g}` });
      const z = legR(knee) * 0.92;
      clay.grid(
        12,
        7,
        (u, v) => {
          const a = u * TAU;
          const e = v * Math.PI * 0.5;
          const [q, c] = squared(a, 3.2);
          const w = Math.cos(e) ** 0.55;
          return [
            x + q * m.lr * 0.78 * w,
            knee - 0.004 * m.H + c * h * 0.42 * w,
            z + Math.sin(e) * m.lr * 0.5,
          ];
        },
        { closed: true, flip: true, bone, group: `pad${g}`, stuff: STUFF.rubber, color: grey },
      );
      clay.sweep(
        [-1, -0.5, 0, 0.5, 1].map((t) => [
          x + t * m.lr * 0.42,
          knee + h * 0.2,
          z + m.lr * (0.47 - 0.05 * t * t),
        ]),
        6,
        () => [0.0042 * k, 0.003 * k],
        { bone, group: `pad${g}`, stuff: STUFF.rubber, color: sp.accent[0] },
      );
    }
  }
}

// ---------------------------------------------------------------- shoes --
function shoe(clay, sp, m, x0, sd, bone, legR) {
  const f = m.shoe;
  const type = sp.shoe;
  const up = sp.shoeUpper[0];
  const sole = type === 'lightup' ? '#2f3350' : sp.sole[0];
  const L = 0.112 * f; // half length
  const W = 0.056 * f; // half width
  const zc = 0.044 * f;
  const toe = sd * 0.14; // feet turn out a little
  const [ct, st] = [Math.cos(toe), Math.sin(toe)];
  const put = (x, y, z) => [x0 + x * ct + z * st, y, z * ct - x * st];
  const tall = type === 'rain' || type === 'boots';
  const covered =
    !['shorts', 'cargo', 'bball', 'skirt'].includes(sp.bottom) &&
    !(sp.bottom === 'overall' && sp.seed % 2 === 0 && !m.adult);
  const high = (type === 'high' || type === 'lightup') && !covered; // under trousers only the low part shows
  /** Footprint point at angle a: an egg that is wider at the toes. */
  const foot = (a, k = 1) => {
    const [s, c] = squared(a, 2.5);
    const z = c;
    const w = 0.86 + 0.14 * smooth(-0.6, 0.55, z) + 0.03 * s * sd * -1;
    return [s * W * w * k, c * L * k + zc];
  };
  const group = `shoe${bone}`;
  const base = { bone, group, closed: true };
  const solH = (tall ? 0.026 : 0.034) * f;
  // sole: a thick slab with rounded edges and a slightly lifted toe
  const slab = [
    [0.0001, 0.004],
    [0.9, 0.0],
    [1.03, 0.1],
    [1.07, 0.35],
    [1.07, 0.75],
    [1.03, 0.98],
    [0.9, 1.05],
  ];
  const lift = (z) => 0.012 * f * smooth(0.45, 1.15, (z - zc) / L) ** 1.5;
  clay.grid(
    26,
    slab.length - 1,
    (u, v) => {
      const [q, y] = slab[Math.round(v * (slab.length - 1))];
      const [x, z] = foot(u * TAU, q);
      return put(x, y * solH + lift(z), z);
    },
    { ...base, stuff: STUFF.rubber, color: sole, shade: (u, v) => (v < 0.2 ? 0.7 : 1) },
  );
  // a groove line around the sole
  if (type === 'lightup')
    for (let i = 0; i < 9; i++) {
      const [x, z] = foot((i / 9) * TAU + 0.2, 1.07);
      clay.egg(
        put(x, solH * 0.52 + lift(z), z),
        [0.0085 * f, 0.0075 * f, 0.0085 * f],
        { bone, group, stuff: STUFF.plastic, color: ['#b4ff5e', '#ff8cc0', '#84d0ff', '#ffe05a'][i % 4] },
        7,
        5,
      );
    }

  // upper: rings rising from the sole; the front rolls back over the toes to the ankle
  const rimY = (tall ? 0.19 : high ? 0.128 : type === 'slip' ? 0.078 : 0.098) * f;
  const open = Math.max(W * 0.6, legR(m.ankle) * (tall ? 1.34 : 1.14)); // half width of the opening
  const throat = zc * 0 + open * 1.05; // how far forward the opening reaches
  const back = -(L * 0.965 - zc);
  const n = 11;
  const upper = (a, t) => {
    // t: 0 at the sole, 1 at the rim
    const [s, c] = squared(a, lerp(2.5, 2.1, t));
    const side =
      lerp(W * (0.86 + 0.14 * smooth(-0.6, 0.55, c)) * 1.0, open, smooth(0.25, 0.95, t)) *
      (1 + 0.05 * Math.sin(t * Math.PI));
    // toe box: a quarter round, then the tongue's slope
    const round = Math.sqrt(Math.max(0, 1 - Math.min(1, t / 0.66) ** 3));
    const front = lerp(throat + (L + zc - throat) * 0.42 * (1 - t), L + zc, round * 0.92 + 0.08 * (1 - t));
    const rear =
      lerp(back, -open * 1.02 - (tall ? 0 : 0.004 * f), smooth(0.2, 1, t)) *
      (1 + 0.04 * Math.sin(t * Math.PI));
    const mid = lerp(zc * 0.6, 0, t);
    const z = c > 0 ? mid + (front - mid) * c : mid - (rear - mid) * c;
    const h = solH * 0.8 + (rimY - solH * 0.8) * t;
    // the rim dips at the sides and rises at the heel
    const dip = type === 'slip' ? 0 : 0.012 * f * t ** 3 * (c < 0 ? c * c : 0.9 * c * c * c);
    return [s * side, h + dip + lift(z) * (1 - t), z];
  };
  const upC = type === 'lightup' ? up : up;
  clay.grid(26, n, (u, v) => put(...upper(u * TAU, v)), {
    ...base,
    stuff: tall ? STUFF.plastic : STUFF.leather,
    color: upC,
    shade: (u, v) => 0.84 + 0.16 * smooth(0, 0.22, v),
  });
  if (type === 'slip' && sp.bottom !== 'track' && sp.bottom !== 'slacks') {
    // skin or tights inside a slip-on
    clay.grid(
      14,
      3,
      (u, v) => {
        const p = upper(u * TAU, 0.98);
        const q = 1 - v * 0.98;
        return put(p[0] * q, p[1] - 0.012 * f + v * 0.014 * f, p[2] * q);
      },
      {
        ...base,
        group: `foot${bone}`,
        stuff: STUFF.skin,
        color: sp.bottom === 'skirt' && !m.adult ? sp.leggings[0] : sp.skin[0],
      },
    );
  }
  // padded collar
  const rim = [];
  for (let i = 0; i <= 20; i++) rim.push(put(...upper((i / 20) * TAU, 1)));
  clay.sweep(rim, 7, () => [(tall ? 0.008 : 0.0105) * f, (tall ? 0.008 : 0.011) * f], {
    bone,
    group,
    loop: true,
    stuff: tall ? STUFF.plastic : STUFF.leather,
    color: type === 'rain' ? shade(up, 1.1) : shade(up, 0.93),
    up: [0, 1, 0],
  });
  clay.grid(
    14,
    2,
    (u, v) => {
      const p = upper(u * TAU, 1);
      return put(p[0] * (1 - v), p[1] - 0.006 * f, p[2] * (1 - v));
    },
    { ...base, stuff: STUFF.matte, color: '#2a2530' },
  );
  if (tall || type === 'slip') return;
  /** A piece laid on the shoe, between two angles and two heights. */
  const piece = (a0, a1, t0, t1, out, c, opt = {}, nu = 8, nv = 4) =>
    clay.grid(
      nu,
      nv,
      (u, v) => {
        const p = upper(lerp(a0, a1, u), lerp(t0, t1(u), v));
        const edge = u === 0 || u === 1 || v === 0 || v === 1 ? 0.1 : 1;
        const q = Math.hypot(p[0], p[2] - zc) || 1;
        const o = out * f * edge;
        return put(p[0] + (p[0] / q) * o * 0.8, p[1] + o * 0.6, p[2] + ((p[2] - zc) / q) * o * 0.8);
      },
      { bone, group, stuff: STUFF.leather, color: c, ...opt },
    );
  // toe cap, heel counter
  const capC = type === 'high' && sp.sole[0] === CLOTH.white[0] ? sole : mix(up, shade(up, 0.8), 0.2);
  piece(-0.95, 0.95, 0.02, (u) => 0.2 + 0.2 * Math.sin(u * Math.PI), 0.0045, capC, {}, 14, 4);
  piece(Math.PI - 0.62, Math.PI + 0.62, 0.02, () => 0.72, 0.0045, mix(up, shade(up, 0.8), 0.25), {}, 8, 4);
  // tongue
  const top = upper(0, 1);
  clay.grid(
    8,
    6,
    (u, v) => {
      const p = upper(0, lerp(0.62, 1, v));
      const x = (u - 0.5) * 2;
      const w = lerp(0.7, 0.95, v) * open;
      const peak = (covered ? 0.004 : 0.024) * f * smooth(0.6, 1, v);
      return put(
        x * w,
        p[1] + peak + (1 - x * x) * 0.006 * f,
        p[2] - 0.0 * f - x * x * 0.018 * f + 0.002 * f,
      );
    },
    { bone, group, stuff: STUFF.leather, color: mix(up, '#ffffff', 0.08) },
  );
  if (!covered)
    clay.egg(
      put(0, top[1] + 0.022 * f, top[2] - 0.004 * f),
      [open * 0.9, 0.011 * f, 0.0125 * f],
      { bone, group, stuff: STUFF.leather, color: mix(up, '#ffffff', 0.08), turn: toe },
      10,
      6,
    );
  // laces: fat round bars across the front
  const lace = up === CLOTH.white[0] ? sole : '#fbf7ee';
  const rows = high ? 4 : 3;
  const last = covered ? 0.84 : 0.93;
  for (let i = 0; i < rows; i++) {
    const t = lerp(0.56, last, i / (rows - 1));
    const half = lerp(0.62, 0.8, i / (rows - 1));
    const path = [];
    for (let j = 0; j <= 8; j++) {
      const q = (j / 8) * 2 - 1;
      const p = upper(q * half, t);
      const out = (0.011 - 0.0095 * q ** 4) * f;
      path.push(put(p[0], p[1] + out, p[2] + out * 0.6));
    }
    clay.sweep(path, 6, () => 0.0062 * f, { bone, group, stuff: STUFF.rib, color: lace, up: [0, 1, 0] });
  }
}
