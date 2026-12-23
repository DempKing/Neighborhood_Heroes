// Sculpts the head of a character onto a Clay: skull, ears, glossy eyes with
// lids that blink, brows, beards and glasses. R is the head's size and at its
// middle, in the figure's resting pose.
import { BROW_DARK, HAIR } from '../../art/charstyle/palette.js';
import { mix, shade } from './build.js';
import { lerp, smooth, STUFF } from './clay.js';
import { headAt, mouthOf, SPOT } from './faces.js';

const LASH = '#1d1416';
/** Brow shapes: [inner end up, middle up, outer end up, extra on the right brow] in head sizes. */
const BROWS = {
  soft: [0, 0.03, -0.03, 0],
  high: [0.05, 0.09, 0.02, 0],
  level: [-0.01, 0.01, -0.02, 0],
  cocked: [-0.01, 0.01, -0.02, 0.075],
  angry: [-0.06, 0.01, 0.02, 0],
  worried: [0.07, 0.02, -0.07, 0],
  sly: [0.005, 0.035, -0.02, 0.03],
};

/** Size and place of the eyes (in head sizes): kids have bigger ones. */
export function eyesOf(sp) {
  const r = { adult: 0.215, g78: 0.246, g56: 0.264 }[sp.band] || 0.28;
  const [x, y, z] = headAt(SPOT.eyeA, SPOT.eyeE);
  return { r, x, y, z: z - r * 0.36, turn: 0.24, flat: 0.74 };
}

/**
 * hair: { cap, all } from hair.js, how far the hair stands out in a direction.
 */
export function sculptHead(clay, sp, R, at, has, hair) {
  const skin = sp.skin[0];
  const blush = sp.skin[2];
  const pt = (p) => [at[0] + p[0] * R, at[1] + p[1] * R, at[2] + p[2] * R];
  // skull: more points where the face is
  const mouth = mouthOf(sp);
  const rows = [
    -1.571, -1.36, -1.2, -1.09, -1.0, -0.93, -0.87, -0.83, -0.795, -0.765, -0.74, -0.715, -0.69, -0.665,
    -0.635, -0.6, -0.56, -0.52, -0.485, -0.455, -0.425, -0.39, -0.35, -0.3, -0.24, -0.16, -0.06, 0.06, 0.2,
    0.36, 0.6, 0.9, 1.2, 1.571,
  ];
  const nu = 56;
  const az = (u) => {
    const q = u * 2 - 1;
    return Math.PI * (0.3 * q + 0.7 * q * q * q);
  };
  clay.grid(
    nu,
    rows.length - 1,
    (u, v) => pt(headAt(az(u), rows[Math.round(v * (rows.length - 1))], 1, mouth)),
    {
      closed: true,
      bone: 'head',
      stuff: STUFF.skin,
      color: (u, v) => {
        const a = az(u);
        const e = rows[Math.round(v * (rows.length - 1))];
        const nose = Math.exp(-(a * a) / 0.03 - (e - SPOT.noseE) ** 2 / 0.02);
        const cheek = Math.exp(-((Math.abs(a) - 0.68) ** 2) / 0.12 - (e + 0.45) ** 2 / 0.07);
        const c = mix(skin, blush, Math.min(0.6, nose * 0.34 + cheek * 0.24));
        // darker in the eye sockets and where the jaw turns under
        const socket = Math.exp(
          -((Math.abs(a) - SPOT.eyeA) ** 2) / 0.05 - (e - SPOT.eyeE - 0.05) ** 2 / 0.045,
        );
        return mix(c, sp.skin[1], Math.min(0.55, socket * 0.42 + 0.4 * smooth(-0.95, -1.35, e)));
      },
    },
  );
  // ears: a rolled rim around a hollow
  const rings = [
    [0.35, -0.2],
    [0.85, -0.17],
    [1.0, -0.04],
    [0.97, 0.07],
    [0.82, 0.1],
    [0.68, 0.03],
    [0.42, 0.0],
    [0.001, 0.005],
  ];
  // ears under a curtain of hair would only poke through it
  const hidden = (sd) => {
    let n = 0;
    for (const a of [1.4, 1.5, 1.6, 1.7])
      for (const e of [-0.3, -0.2, -0.1]) if (hair.capAt(sd * a, e) > 1.03) n++;
    return n > 7;
  };
  const covered = hidden(1);
  for (const sd of covered ? [] : [-1, 1]) {
    const t = 0.92;
    clay.grid(
      16,
      rings.length - 1,
      (u, v) => {
        const [k, d] = rings[Math.round(v * (rings.length - 1))];
        const q = u * Math.PI * 2;
        const h = Math.cos(q) * k * 0.225;
        const w = Math.sin(q) * k * 0.165 * (1 + 0.22 * Math.cos(q));
        // the ear's face looks outward and forward; its front edge joins the head
        const x = 1.085 + d * Math.sin(t) + w * Math.cos(t);
        const z = -0.03 + d * Math.cos(t) - w * Math.sin(t);
        return pt([sd * x, -0.14 + h, z]);
      },
      {
        closed: true,
        flip: sd > 0,
        bone: 'head',
        stuff: STUFF.skin,
        color: (u, v) => mix(skin, blush, v > 0.75 ? 0.5 : 0.22),
        shade: (u, v) => (v > 0.7 ? 0.72 : 1),
      },
    );
  }

  // eyes
  const E = eyesOf(sp);
  const patch = has('eye patch');
  const lidded = sp.eyeMod === 'lids' || sp.brow === 'sly';
  const look = [sp.eyeMod === 'aside' ? -0.16 : 0, sp.eyeMod === 'up' ? 0.14 : 0];
  for (const sd of [-1, 1]) {
    if (patch && sd < 0) continue;
    const s = sd < 0 ? 'L' : 'R';
    const cs = Math.cos(E.turn);
    const sn = Math.sin(E.turn) * sd;
    // a point of the eyeball: eye space (x right, y up, z out) to the figure
    const put = (x, y, z) => {
      const zz = z * E.flat;
      return pt([sd * E.x + x * cs + zz * sn, E.y + y, E.z - x * sn + zz * cs]);
    };
    const ball = (a, e, k) => [
      Math.sin(a) * Math.cos(e) * E.r * k,
      Math.sin(e) * E.r * k,
      Math.cos(a) * Math.cos(e) * E.r * k,
    ];
    clay.grid(14, 12, (u, v) => put(...ball((u - 0.5) * 2.7, (v - 0.5) * 2.9, 1)), {
      bone: `eye${s}`,
      group: 'eye',
      stuff: STUFF.eye,
      color: sp.eyes,
      uv: (u, v) => {
        const [x, y] = ball((u - 0.5) * 2.7, (v - 0.5) * 2.9, 1);
        return [x / E.r - look[0] + sd * 0.05, y / E.r - look[1]];
      },
    });
    // the upper lid is a cap turning around the line through both corners of the eye
    const open = lidded ? 0.3 : 0.72;
    const cap = (u, t, k) => {
      const c = (u - 0.5) * Math.PI;
      const w = Math.cos(c);
      return [Math.sin(c) * E.r * k, Math.sin(t) * w * E.r * k, Math.cos(t) * w * E.r * k];
    };
    const lidC = mix(skin, sp.skin[1], 0.22);
    clay.grid(16, 7, (u, v) => put(...cap(u, lerp(open, 2.5, v), 1.05)), {
      bone: `lid${s}`,
      group: 'eye',
      stuff: STUFF.skin,
      color: lidC,
    });
    // lashes: a thick dark line along the lid with a flick at the outer corner
    const lash = [];
    for (let i = 0; i <= 14; i++) {
      const u = 0.03 + (i / 14) * 0.94;
      const out = sd > 0 ? u : 1 - u;
      const f = smooth(0.8, 1, out);
      const p = cap(u, open - 0.03, 1.085 + f * 0.09);
      lash.push(put(p[0] + sd * f * 0.03, p[1] + f * 0.035, p[2]));
    }
    clay.sweep(
      lash,
      5,
      (t) => {
        const out = sd > 0 ? t : 1 - t;
        return R * (0.012 + 0.03 * Math.sin(Math.min(1, out * 0.84 + 0.03) * Math.PI) ** 0.8);
      },
      { bone: `lid${s}`, group: 'eye', stuff: STUFF.matte, color: LASH },
    );
    // the lower lid: a soft skin edge that the eyeball rests on
    const low = lidded ? -0.6 : -0.78;
    clay.grid(14, 3, (u, v) => put(...cap(u, lerp(-1.9, low, v), lerp(1.045, lidded ? 1.045 : 1.02, v))), {
      bone: `eye${s}`,
      group: 'eye',
      stuff: STUFF.skin,
      color: skin,
    });
    const ends = (inner, outer) => (sd > 0 ? [inner, outer] : [1 - inner, 1 - outer]);
    const rim = (t, k, fat, [from, to], opt) => {
      const path = [];
      for (let i = 0; i <= 14; i++) path.push(put(...cap(lerp(from, to, i / 14), t, k)));
      clay.sweep(path, 6, (q) => R * fat * (0.35 + 0.65 * Math.sin(Math.PI * q) ** 0.6), {
        group: 'eye',
        stuff: STUFF.skin,
        ...opt,
      });
    };
    // the fold of skin above the lid
    rim(open + 0.4, 1.05, 0.032, ends(0.12, 0.7), { bone: `eye${s}`, color: mix(skin, sp.skin[1], 0.12) });
  }
  if (patch) {
    const [px, py, pz] = headAt(-SPOT.eyeA, SPOT.eyeE, 1.0);
    clay.egg(pt([px, py, pz]), [R * 0.3, R * 0.3, R * 0.09], {
      bone: 'head',
      stuff: STUFF.leather,
      color: '#2a2026',
      turn: -0.36,
    });
    const strap = [];
    for (let i = 0; i <= 28; i++) {
      const a = -Math.PI + (i / 28) * Math.PI * 2;
      // it meets the top of the patch and passes above both ears
      const e = 0.23 + 0.1 * Math.sin(a + 0.35) - 0.13 * Math.exp(-(((a + SPOT.eyeA) / 0.35) ** 2));
      strap.push(pt(headAt(a, e, Math.max(1.02, hair.cap(a, e) + 0.012))));
    }
    clay.sweep(strap, 5, () => [R * 0.03, R * 0.012], {
      loop: true,
      bone: 'head',
      stuff: STUFF.leather,
      color: '#2a2026',
      up: (p) => [p[0] - at[0], 0, p[2] - at[2]],
    });
  }

  // brows
  const light = ['blonde', 'platinum blonde', 'strawberry blonde', 'white', 'gray'].some(
    (n) => HAIR[n] === sp.hair,
  );
  const browC =
    sp.hair === HAIR.white || sp.hair === HAIR.gray
      ? sp.hair[1]
      : light
        ? mix(BROW_DARK, '#2c1f22', 0.7)
        : mix(sp.hair[1], '#1a1010', 0.3);
  const [inn, mid, out, right] = BROWS[sp.brow] || BROWS.soft;
  const thick = sp.band === 'adult' ? 0.058 : 0.067;
  for (const sd of [-1, 1]) {
    const y0 = SPOT.eyeE + E.r * 1.05 + 0.13 + (sd > 0 ? right : 0);
    const path = [];
    let under = false; // from where a fringe hides the end of the brow, it stays below the skin
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const lift = (1 - t) ** 2 * inn + 2 * t * (1 - t) * mid * 2 + t * t * out;
      const [a, e] = [sd * lerp(0.17, 0.72, t), y0 + lift + 0.05 * Math.sin(t * Math.PI)];
      if (t > 0.5 && hair.at(a, e) > 1.03) under = true;
      path.push(pt(headAt(a, e, under ? 0.95 : 1.012)));
    }
    clay.sweep(
      path,
      8,
      (t) => {
        const w = thick * (0.5 + 0.72 * Math.sin(Math.min(1, t * 1.15 + 0.1) * Math.PI) - 0.2 * t);
        return [R * Math.max(0.018, w), R * 0.03];
      },
      {
        bone: 'head',
        group: 'brow',
        stuff: STUFF.matte,
        color: browC,
        up: (p) => [p[0] - at[0], p[1] - at[1], p[2] - at[2]],
      },
    );
  }

  // beard and mustache
  if (sp.acc.includes('beard')) {
    const top = (a) => {
      const m = Math.abs(a);
      return m < 0.42
        ? SPOT.mouthE - 0.2 + 0.08 * smooth(0.2, 0.42, m)
        : lerp(SPOT.mouthE - 0.12, 0.02, smooth(0.42, 1.35, m) ** 0.8);
    };
    clay.grid(
      36,
      10,
      (u, v) => {
        const a = (u - 0.5) * 2.9;
        const e = lerp(-1.45, top(a), v);
        const k = 1.0 + 0.11 * Math.sqrt(Math.max(0, 1 - v)) * smooth(0, 0.12, u) * smooth(0, 0.12, 1 - u);
        return pt(headAt(a, e, k));
      },
      {
        bone: 'head',
        group: 'beard',
        stuff: STUFF.hair,
        extra: 9,
        color: sp.hair[0],
        uv: (u, v) => [u * 2.2, v],
        shade: (u, v) => 0.8 + 0.2 * v,
      },
    );
  }
  if (sp.acc.includes('beard') || sp.acc.includes('mustache'))
    for (const sd of [-1, 1]) {
      const path = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        path.push(pt(headAt(sd * lerp(0.015, 0.42, t), SPOT.mouthE + 0.13 - 0.13 * t * t, 1.03)));
      }
      clay.sweep(path, 8, (t) => [R * 0.07 * Math.sqrt(1 - t * 0.85), R * 0.045 * (1 - t * 0.6)], {
        bone: 'head',
        group: 'beard',
        stuff: STUFF.hair,
        extra: 9,
        color: mix(sp.hair[0], sp.hair[1], 0.3),
        up: (p) => [p[0] - at[0], 0, p[2] - at[2]],
        uv: (u, v) => [u * 0.5, v],
      });
    }

  // glasses: rounded frames on the nose, arms back to the ears
  const frames = (y, w, h, fat, c, armC, out) => {
    for (const sd of [-1, 1]) {
      const path = [];
      const n = 32;
      const cx = sd * E.x * 1.04;
      for (let i = 0; i <= n; i++) {
        const q = (i / n) * Math.PI * 2;
        const f = (v) => Math.sign(v) * Math.abs(v) ** 0.55;
        const x = cx + f(Math.cos(q)) * w * (1 + 0.06 * Math.sin(q));
        const yy = y + f(Math.sin(q)) * h;
        path.push(pt([x, yy, out - 0.2 * (Math.abs(x) - 0.2) ** 2 - 0.06 * Math.max(0, Math.abs(x) - 0.4)]));
      }
      clay.sweep(path, 7, () => [R * fat * 0.85, R * fat * 0.85], {
        loop: true,
        bone: 'head',
        group: 'specs',
        stuff: STUFF.plastic,
        color: c,
      });
      // the arms lie on the hair at the temples, go over the ears and hook behind them
      const hx = E.x * 1.04 + w;
      const hy = y + h * 0.62;
      const hz = out - 0.2 * (hx - 0.2) ** 2 - 0.06 * (hx - 0.4);
      const k0 = Math.hypot(hx, hy / 0.97, hz / 0.96);
      const a0 = Math.atan2(hx, hz / 0.96);
      const e0 = Math.asin(hy / 0.97 / k0);
      const N = 18;
      const K = [];
      const dir = (i) => {
        const t = i / N;
        return [
          lerp(a0, covered ? 1.4 : 1.8, t),
          lerp(e0, 0.13, smooth(0, 0.6, t)) - 0.1 * smooth(0.88, 1, t),
        ];
      };
      for (let i = 0; i <= N; i++) {
        const [a, e] = dir(i);
        // long hair falls over the arms, short hair lies under them
        const lie = covered ? 1.02 : Math.min(1.36, hair.all(sd * a, e)) + 0.032;
        K.push(i === 0 ? k0 : Math.max(lerp(k0, 1.06, smooth(0, 0.45, i / N)), lie));
      }
      for (let pass = 0; pass < 6; pass++)
        for (let i = 1; i < N; i++) K[i] = Math.max(K[i], (K[i - 1] + K[i + 1]) / 2);
      const arm = K.map((k, i) => {
        const [a, e] = dir(i);
        return pt([
          sd * Math.sin(a) * Math.cos(e) * k,
          Math.sin(e) * 0.97 * k,
          Math.cos(a) * Math.cos(e) * 0.96 * k,
        ]);
      });
      clay.sweep(arm, 6, () => [R * 0.02, R * 0.036], {
        bone: 'head',
        group: 'specs',
        stuff: STUFF.plastic,
        color: armC,
        up: [0, 1, 0],
      });
    }
    const bx = E.x * 1.04 - w;
    clay.sweep(
      [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((t) =>
        pt([t * bx, y + h * 0.42 + 0.02 * (1 - t * t), out + 0.012]),
      ),
      6,
      () => [R * fat * 0.85, R * fat * 0.8],
      { bone: 'head', group: 'specs', stuff: STUFF.plastic, color: c, up: [0, 1, 0] },
    );
  };
  const front = E.z + E.r * E.flat + 0.1;
  if (has('sport goggles')) frames(E.y - 0.01, 0.325, 0.262, 0.044, '#54565e', sp.accent[0], front);
  else if (has('glasses'))
    frames(
      E.y - 0.01,
      0.335,
      0.28,
      0.03,
      sp.seed % 2 ? '#33283a' : '#b23a48',
      sp.seed % 2 ? '#33283a' : shade('#b23a48', 0.8),
      front,
    );
}
