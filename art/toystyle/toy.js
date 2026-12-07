// "Toy" character style (proposal): soft 3D-toy look with big heads, glossy eyes,
// rosy cheeks, gradient shading instead of ink outlines, and chunky sneakers.
// Takes the same character spec as art/charstyle/figure.js (kidSpec, lookSpec,
// adultSpec) and returns a front-view SVG in the same 400x720 frame (ground at
// y 680), so the game can swap renderers without other changes.
import { CLOTH, HAIR } from '../charstyle/palette.js';
import { hash, rng } from '../charstyle/util.js';

const CX = 200;
const GROUND = 680;
const r1 = (n) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------- color ---
function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
const lighten = (c, t) => mix(c, '#ffffff', t);
const darken = (c, t) => mix(c, '#1a1010', t);

// ----------------------------------------------------------- svg helpers ---
const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const S = (d, color, w, extra = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
const C = (x, y, r, fill, extra = '') => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}"${extra}/>`;
const E = (x, y, rx, ry, fill, extra = '') =>
  `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${fill}"${extra}/>`;

/** Gradient defs for one character. */
class Defs {
  constructor(uid) {
    this.uid = uid;
    this.list = [];
    this.n = 0;
  }
  /** Soft "lit from the upper left" fill for a base color. */
  soft(base, { hi = 0.35, lo = 0.28, dir = 'diag' } = {}) {
    const id = `${this.uid}g${this.n++}`;
    const [x1, y1, x2, y2] = dir === 'v' ? [0, 0, 0, 1] : dir === 'h' ? [0, 0, 1, 0] : [0, 0, 0.85, 1];
    this.list.push(
      `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${lighten(base, hi)}"/><stop offset="0.45" stop-color="${base}"/><stop offset="1" stop-color="${darken(base, lo)}"/></linearGradient>`,
    );
    return `url(#${id})`;
  }
  /** Round "ball" shading (heads, hands, buns). */
  ball(base, cx = 0.38, cy = 0.3, hi = 0.28, lo = 0.22) {
    const id = `${this.uid}g${this.n++}`;
    this.list.push(
      `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="0.75"><stop offset="0" stop-color="${lighten(base, hi)}"/><stop offset="0.55" stop-color="${base}"/><stop offset="1" stop-color="${darken(base, lo)}"/></radialGradient>`,
    );
    return `url(#${id})`;
  }
  raw(s) {
    this.list.push(s);
  }
  svg() {
    return `<defs>${this.list.join('')}<filter id="${this.uid}blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter><filter id="${this.uid}soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>`;
  }
}

// ------------------------------------------------------------ geometry ---
/** Proportions: kids are ~2.6 heads tall like a vinyl toy; grown-ups ~3.6. */
function layout(sp) {
  const adult = sp.band === 'adult';
  const older = sp.band === 'g56' || sp.band === 'g78';
  const f = sp.f || 1;
  const hr = adult ? 82 : older ? 108 : 122; // head radius (x)
  const hry = hr * 0.96;
  const topY = adult ? 70 : older ? 104 + (1 - f) * 40 : 118 + (1 - f) * 60; // top of skull
  const hy = topY + hry; // head center
  const chin = hy + hry * 0.98;
  const body = GROUND - chin;
  const w = (sp.build && sp.build.w) || 1;
  const belly = sp.build && sp.build.belly ? 1 : 0;
  const sh = (adult ? 66 : 64) * w * (sp.shoulder ? 0.85 + sp.shoulder * 0.1 : 1); // half shoulder width
  const torsoTop = chin - 14;
  const waist = chin + body * (adult ? 0.4 : 0.42);
  const hips = sh * (adult ? 0.86 : 0.92) + belly * 8;
  const crotch = waist + body * (adult ? 0.1 : 0.1);
  const ankle = GROUND - 42;
  const legX = Math.max(26, hips * 0.5);
  const legW = ((sp.build && sp.build.leg) || 24) * (adult ? 1.35 : 1.6);
  const armW = ((sp.build && sp.build.arm) || 19) * (adult ? 1.35 : 1.85);
  return { adult, hr, hry, topY, hy, chin, body, sh, torsoTop, waist, hips, crotch, ankle, legX, legW, armW, belly, w };
}

// ---------------------------------------------------------------- hair ---
const LONG = new Set([
  'long straight',
  'long wavy',
  'bob',
  'locs',
  'box braids',
  'braids',
  'pigtails',
  'ponytail',
  'headband + ponytail',
  'french braid',
  'curly afro',
]);

/** A hair lock: a curved teardrop from a base point toward a tip. */
function lock(bx, by, tx, ty, wid, bend = 0.25) {
  const dx = tx - bx;
  const dy = ty - by;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const mx = bx + dx * 0.5 + nx * len * bend;
  const my = by + dy * 0.5 + ny * len * bend;
  const a = [bx + nx * wid, by + ny * wid];
  const b = [bx - nx * wid, by - ny * wid];
  return `M${r1(a[0])} ${r1(a[1])} Q${r1(mx + nx * wid * 0.7)} ${r1(my + ny * wid * 0.7)} ${r1(tx)} ${r1(ty)} Q${r1(mx - nx * wid * 0.5)} ${r1(my - ny * wid * 0.5)} ${r1(b[0])} ${r1(b[1])} Z`;
}

function hairLayers(sp, g, D, r) {
  const { hr, hry, hy, topY } = g;
  const style = sp.hairStyle || 'messy mop';
  const [base, shade, hi] = sp.hair || HAIR.brown;
  const fillMain = D.soft(base, { hi: 0.18, lo: 0.3 });
  const fillLock = D.soft(base, { hi: 0.3, lo: 0.25, dir: 'v' });
  const dark = darken(shade, 0.15);
  const back = [];
  const front = [];
  const L = (bx, by, tx, ty, wid, bend, fill = fillLock) => P(lock(bx, by, tx, ty, wid, bend), fill);
  const sheen = (y = topY + 22, wdt = 0.5) =>
    S(
      `M${r1(CX - hr * wdt)} ${r1(y + 18)} Q${r1(CX - hr * 0.1)} ${r1(y - 4)} ${r1(CX + hr * 0.25)} ${r1(y + 6)}`,
      lighten(hi, 0.25),
      7,
      ' opacity="0.55"',
    );
  const strands = (n, y0, y1) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = CX - hr * 0.7 + (i / Math.max(1, n - 1)) * hr * 1.4;
      s += S(
        `M${r1(x)} ${r1(y0 + Math.abs(x - CX) * 0.25)} Q${r1(x + 6)} ${r1((y0 + y1) / 2)} ${r1(x - 4)} ${r1(y1)}`,
        dark,
        2.2,
        ' opacity="0.35"',
      );
    }
    return s;
  };
  // Cap over the skull. vol pushes the top up; side = how far down the temples it reaches.
  const cap = (vol = 10, side = 0.35, wide = 1.06) => {
    const x0 = CX - hr * wide;
    const x1 = CX + hr * wide;
    const ys = hy - hry * (0.05 - side);
    return `M${r1(x0)} ${r1(ys)} C${r1(x0 - 6)} ${r1(topY - vol * 0.2)} ${r1(CX - hr * 0.7)} ${r1(topY - vol - 10)} ${r1(CX)} ${r1(topY - vol - 10)} C${r1(CX + hr * 0.7)} ${r1(topY - vol - 10)} ${r1(x1 + 6)} ${r1(topY - vol * 0.2)} ${r1(x1)} ${r1(ys)}`;
  };
  // Fringe edge from right temple to left temple, as a list of [x, y] dips.
  const fringe = (pts) => {
    let d = '';
    let px = null;
    for (const [x, y] of pts) {
      if (px == null) d += ` L${r1(x)} ${r1(y)}`;
      else d += ` Q${r1((px[0] + x) / 2)} ${r1(Math.min(px[1], y) - 14)} ${r1(x)} ${r1(y)}`;
      px = [x, y];
    }
    return `${d} Z`;
  };
  const fy = hy - hry * 0.42; // fringe line
  const tufts = (n, y, len, spread, wid = 18) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const x = CX - spread + t * spread * 2;
      const ang = (t - 0.5) * 1.3;
      s += L(x, y + 10, x + Math.sin(ang) * len, y - Math.cos(ang) * len, wid, 0.18 * (t < 0.5 ? -1 : 1));
    }
    return s;
  };
  const longBack = (len, wave = 0, wide = 1.14) => {
    const yb = hy + len;
    const x0 = CX - hr * wide;
    const x1 = CX + hr * wide;
    let bottom = '';
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const x = x1 - ((x1 - x0) * i) / n;
      const y = yb + (i % 2 ? wave : 0);
      bottom += ` Q${r1(x + (x1 - x0) / n / 2)} ${r1(y + 14)} ${r1(x)} ${r1(y)}`;
    }
    return P(
      `M${r1(x0)} ${r1(hy - 10)} C${r1(x0 - 10)} ${r1(topY - 20)} ${r1(x1 + 10)} ${r1(topY - 20)} ${r1(x1)} ${r1(hy - 10)} L${r1(x1 + (wave ? 8 : 2))} ${r1(yb)}${bottom} Z`,
      D.soft(darken(base, 0.08), { hi: 0.12, lo: 0.35, dir: 'h' }),
    );
  };
  const sidePart = (dir = 1) =>
    P(
      `${cap(10, 0.32)}${fringe([
        [CX + hr * 1.06, hy - hry * 0.3],
        [CX + hr * 0.6 * dir, fy - 10],
        [CX - hr * 0.1 * dir, fy + 8],
        [CX - hr * 0.7 * dir, fy + 14],
        [CX - hr * 1.06, hy - hry * 0.3],
      ])}`,
      fillMain,
    ) + L(CX + hr * 0.35 * dir, topY + 2, CX - hr * 0.75 * dir, fy + 22, 26, 0.12 * dir);

  switch (style) {
    case 'buzz cut':
      front.push(P(`${cap(-6, 0.1, 1.0)}${fringe([[CX + hr, hy - hry * 0.2], [CX, fy - 22], [CX - hr, hy - hry * 0.2]])}`, D.soft(mix(base, sp.skin[0], 0.25), { hi: 0.1, lo: 0.2 })));
      break;
    case 'fade':
      front.push(P(`${cap(-2, 0.05, 1.0)}${fringe([[CX + hr, hy - hry * 0.3], [CX, fy - 22], [CX - hr, hy - hry * 0.3]])}`, fillMain));
      front.push(P(`M${r1(CX - hr)} ${r1(hy - hry * 0.3)} Q${r1(CX - hr * 1.02)} ${r1(hy - hry * 0.05)} ${r1(CX - hr * 0.98)} ${r1(hy + hry * 0.02)} L${r1(CX - hr * 0.9)} ${r1(hy - hry * 0.3)} Z`, mix(base, sp.skin[0], 0.5)));
      front.push(P(`M${r1(CX + hr)} ${r1(hy - hry * 0.3)} Q${r1(CX + hr * 1.02)} ${r1(hy - hry * 0.05)} ${r1(CX + hr * 0.98)} ${r1(hy + hry * 0.02)} L${r1(CX + hr * 0.9)} ${r1(hy - hry * 0.3)} Z`, mix(base, sp.skin[0], 0.5)));
      break;
    case 'spiky':
      front.push(P(`${cap(4, 0.28)}${fringe([[CX + hr * 1.06, hy - hry * 0.3], [CX + hr * 0.55, fy + 4], [CX + hr * 0.15, fy - 6], [CX - hr * 0.25, fy + 6], [CX - hr * 0.65, fy - 2], [CX - hr * 1.06, hy - hry * 0.3]])}`, fillMain));
      front.push(tufts(7, topY + 10, hr * 0.62, hr * 0.78, hr * 0.17));
      break;
    case 'mohawk':
      front.push(P(`${cap(-4, 0.1, 1.0)}${fringe([[CX + hr, hy - hry * 0.3], [CX, fy - 20], [CX - hr, hy - hry * 0.3]])}`, mix(base, sp.skin[0], 0.45)));
      front.push(tufts(5, topY + 8, hr * 0.7, hr * 0.22, hr * 0.15));
      break;
    case 'faux hawk':
      front.push(P(`${cap(0, 0.15, 1.0)}${fringe([[CX + hr, hy - hry * 0.3], [CX, fy - 14], [CX - hr, hy - hry * 0.3]])}`, fillMain));
      front.push(tufts(5, topY + 10, hr * 0.5, hr * 0.32, hr * 0.17));
      break;
    case 'cowlick':
      front.push(sidePart(1));
      front.push(L(CX + hr * 0.2, topY - 2, CX + hr * 0.45, topY - hr * 0.42, 14, -0.6));
      break;
    case 'side part':
      front.push(sidePart(1));
      break;
    case 'curtains':
      front.push(P(`${cap(10, 0.3)}${fringe([[CX + hr * 1.06, hy - hry * 0.2], [CX + hr * 0.45, fy + 22], [CX + 4, fy - 18], [CX - 4, fy - 18], [CX - hr * 0.45, fy + 22], [CX - hr * 1.06, hy - hry * 0.2]])}`, fillMain));
      front.push(L(CX - 2, topY + 4, CX - hr * 0.8, fy + 30, 24, -0.2) + L(CX + 2, topY + 4, CX + hr * 0.8, fy + 30, 24, 0.2));
      break;
    case 'bowl cut':
      front.push(P(`${cap(10, 0.62, 1.1)}${fringe([[CX + hr * 1.1, hy - hry * 0.02], [CX + hr * 0.75, fy + 18], [CX + hr * 0.25, fy + 22], [CX - hr * 0.25, fy + 22], [CX - hr * 0.75, fy + 18], [CX - hr * 1.1, hy - hry * 0.02]])}`, fillMain));
      front.push(strands(9, topY - 4, fy + 14));
      break;
    case 'shaggy':
    case 'messy mop': {
      const k = style === 'shaggy' ? 1.12 : 1.08;
      front.push(P(`${cap(16, 0.55, k)}${fringe([[CX + hr * k, hy], [CX + hr * 0.7, fy + 26], [CX + hr * 0.35, fy + 12], [CX, fy + 28], [CX - hr * 0.35, fy + 12], [CX - hr * 0.7, fy + 26], [CX - hr * k, hy]])}`, fillMain));
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const x = CX - hr * 0.8 + t * hr * 1.6;
        front.push(L(x, topY + 6, x + (t - 0.5) * 30 + (r() - 0.5) * 16, fy + 26 + r() * 16, 15, (t - 0.5) * 0.4));
      }
      front.push(L(CX - hr * 0.1, topY - 8, CX - hr * 0.3, topY - hr * 0.3, 12, -0.5) + L(CX + hr * 0.15, topY - 8, CX + hr * 0.4, topY - hr * 0.28, 12, 0.5));
      break;
    }
    case 'curly top':
    case 'curly afro':
    case 'high puff':
    case 'twists': {
      const afro = style === 'curly afro';
      const puff = style === 'high puff';
      const R = afro ? hr * 1.42 : hr * 1.1;
      const cy = afro ? hy - hry * 0.18 : hy - hry * 0.32;
      const coil = (x, y, rad, layer) => {
        layer.push(C(x, y, rad, D.ball(base, 0.35, 0.3, 0.25, 0.3)));
        layer.push(S(`M${r1(x - rad * 0.45)} ${r1(y)} q${r1(rad * 0.45)} ${r1(-rad * 0.6)} ${r1(rad * 0.8)} ${r1(-rad * 0.1)}`, dark, 2, ' opacity="0.4"'));
      };
      if (afro) {
        back.push(C(CX, cy, R, D.ball(darken(base, 0.1), 0.4, 0.3, 0.15, 0.3)));
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2;
          coil(CX + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.88, hr * 0.2, back);
        }
      }
      if (puff) {
        front.push(P(`${cap(-2, 0.18, 1.02)}${fringe([[CX + hr, hy - hry * 0.3], [CX, fy - 14], [CX - hr, hy - hry * 0.3]])}`, fillMain));
        const py = topY - hr * 0.35;
        front.push(C(CX, py, hr * 0.55, D.ball(base, 0.35, 0.3, 0.2, 0.3)));
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          coil(CX + Math.cos(a) * hr * 0.48, py + Math.sin(a) * hr * 0.44, hr * 0.15, front);
        }
        front.push(P(`M${r1(CX - hr * 0.3)} ${r1(topY + 2)} Q${r1(CX)} ${r1(topY + 14)} ${r1(CX + hr * 0.3)} ${r1(topY + 2)} L${r1(CX + hr * 0.26)} ${r1(topY - 10)} Q${r1(CX)} ${r1(topY)} ${r1(CX - hr * 0.26)} ${r1(topY - 10)} Z`, sp.accent ? sp.accent[0] : '#ff6fae'));
        break;
      }
      front.push(P(`${cap(4, 0.3, 1.05)}${fringe([[CX + hr * 1.05, hy - hry * 0.3], [CX, fy - 4], [CX - hr * 1.05, hy - hry * 0.3]])}`, fillMain));
      const n = afro ? 13 : style === 'twists' ? 0 : 11;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const a = Math.PI * (1.05 + t * 0.9);
        coil(CX + Math.cos(a) * hr * 0.88, cy + 6 + Math.sin(a) * hry * (afro ? 0.88 : 0.66), hr * (afro ? 0.2 : 0.21), front);
      }
      if (!afro && style !== 'twists') for (let i = 0; i < 4; i++) coil(CX - hr * 0.45 + i * hr * 0.3, fy + 2, hr * 0.15, front);
      if (style === 'twists')
        for (let i = 0; i < 9; i++) {
          const t = i / 8;
          const x = CX - hr * 0.85 + t * hr * 1.7;
          const y0 = topY + 6 + Math.abs(t - 0.5) * 40;
          const ang = (t - 0.5) * 1.6;
          const len = hr * 0.5;
          front.push(L(x, y0 + 12, x + Math.sin(ang) * len, y0 - Math.cos(ang) * len * 0.8, 11, 0.1));
          front.push(S(`M${r1(x - 6)} ${r1(y0 + 4)} l12 -8 M${r1(x - 5 + Math.sin(ang) * 14)} ${r1(y0 - 12)} l11 -7`, dark, 2, ' opacity="0.45"'));
        }
      break;
    }
    case 'locs':
      back.push(longBack(hry * 1.25, 0, 1.12));
      front.push(P(`${cap(6, 0.3)}${fringe([[CX + hr * 1.06, hy - hry * 0.3], [CX, fy], [CX - hr * 1.06, hy - hry * 0.3]])}`, fillMain));
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        const x = CX - hr * 1.02 + t * hr * 2.04;
        if (Math.abs(t - 0.5) < 0.3) continue;
        front.push(P(lock(x, hy - hry * 0.5, x + (t - 0.5) * 20, hy + hry * 1.15, 11, 0.04), fillLock));
      }
      break;
    case 'long straight':
    case 'long wavy':
    case 'bob': {
      const bob = style === 'bob';
      back.push(longBack(bob ? hry * 0.75 : hry * 1.55, style === 'long wavy' ? 12 : 0, bob ? 1.16 : 1.12));
      front.push(sidePart(-1));
      const len = bob ? hry * 0.75 : hry * 1.5;
      for (const d of [-1, 1])
        front.push(L(CX + d * hr * 0.98, hy - hry * 0.45, CX + d * hr * (style === 'long wavy' ? 1.12 : 1.0), hy + len, 24, style === 'long wavy' ? 0.15 * d : 0.03 * d));
      break;
    }
    case 'ponytail':
    case 'headband + ponytail': {
      back.push(L(CX + hr * 0.75, topY + hr * 0.3, CX + hr * 1.35, hy + hry * 0.9, 30, -0.3, fillLock));
      front.push(P(`${cap(4, 0.3)}${fringe([[CX + hr * 1.06, hy - hry * 0.3], [CX + hr * 0.3, fy - 8], [CX - hr * 0.4, fy + 4], [CX - hr * 1.06, hy - hry * 0.3]])}`, fillMain));
      front.push(strands(7, topY, fy));
      front.push(C(CX + hr * 0.82, topY + hr * 0.34, 11, sp.accent ? sp.accent[0] : '#e63946'));
      if (style === 'headband + ponytail')
        front.push(S(`M${r1(CX - hr * 1.02)} ${r1(fy + 4)} Q${r1(CX)} ${r1(topY - 18)} ${r1(CX + hr * 1.02)} ${r1(fy + 4)}`, sp.accent ? sp.accent[0] : '#e63946', 13));
      break;
    }
    case 'pigtails':
    case 'space buns': {
      front.push(P(`${cap(2, 0.3)}${fringe([[CX + hr * 1.06, hy - hry * 0.3], [CX + 4, fy - 14], [CX - 4, fy - 14], [CX - hr * 1.06, hy - hry * 0.3]])}`, fillMain));
      front.push(S(`M${CX} ${r1(topY - 8)} L${CX} ${r1(fy - 12)}`, dark, 3, ' opacity="0.5"'));
      for (const d of [-1, 1]) {
        if (style === 'space buns') {
          front.push(C(CX + d * hr * 0.62, topY + 4, hr * 0.33, D.ball(base, 0.35, 0.3, 0.3, 0.3)));
          front.push(S(`M${r1(CX + d * hr * 0.62 - 14)} ${r1(topY)} q14 -12 28 0`, dark, 2.4, ' opacity="0.4"'));
        } else {
          back.push(L(CX + d * hr * 0.95, hy - hry * 0.5, CX + d * hr * 1.4, hy + hry * 0.45, 26, 0.2 * d, fillLock));
          front.push(C(CX + d * hr * 0.98, hy - hry * 0.5, 10, sp.accent ? sp.accent[0] : '#ffd23f'));
        }
      }
      break;
    }
    case 'braids':
    case 'box braids':
    case 'french braid': {
      const fr = style === 'french braid';
      if (style === 'box braids') back.push(longBack(hry * 1.4, 0, 1.12));
      front.push(P(`${cap(4, 0.3)}${fringe([[CX + hr * 1.06, hy - hry * 0.3], [CX + 4, fy - 12], [CX - 4, fy - 12], [CX - hr * 1.06, hy - hry * 0.3]])}`, fillMain));
      front.push(strands(8, topY, fy - 6));
      const sides = fr ? [1] : [-1, 1];
      for (const d of sides) {
        const x = CX + d * hr * (fr ? 1.02 : 0.98);
        let y = hy - hry * 0.3;
        for (let i = 0; i < 6; i++) {
          front.push(E(x + (i % 2 ? 4 : -4) * d, y, 15, 17, D.ball(base, 0.4, 0.3, 0.25, 0.3)));
          y += 25;
        }
        front.push(C(x, y - 6, 8, sp.accent ? sp.accent[0] : '#3a86ff'));
      }
      break;
    }
    case 'top bun':
    case 'bun':
      front.push(C(CX, topY - hr * 0.12, hr * 0.36, D.ball(base, 0.35, 0.3, 0.25, 0.3)));
      front.push(sidePart(1));
      break;
    case 'bald':
      front.push(E(CX - hr * 0.35, topY + hr * 0.2, hr * 0.22, hr * 0.1, lighten(sp.skin[0], 0.35), ' opacity="0.6"'));
      return { back: back.join(''), front: front.join('') };
    default:
      front.push(sidePart(1));
  }
  // chunky sculpted clumps sweeping from the crown, like a vinyl toy's hair
  const CLUMPY = { 'bowl cut': 0, shaggy: 0, 'messy mop': 0, 'side part': -1, cowlick: -1, curtains: 0, spiky: 0, 'long straight': 1, 'long wavy': 1, bob: 1, ponytail: 1, 'headband + ponytail': 1, braids: 0, 'box braids': 0, 'french braid': 0, locs: 0, 'faux hawk': 0, 'top bun': -1, bun: -1, 'pigtails': 0, 'space buns': 0 };
  if (style in CLUMPY) {
    const sw = CLUMPY[style];
    // big leaf-shaped locks from the top of the head down over the forehead and temples,
    // each with a soft shadow under it so they read as sculpted clumps
    const tips = [
      [-1.02, 0.1], [-0.78, -0.12], [-0.45, -0.2], [-0.12, -0.16], [0.2, -0.2], [0.52, -0.16], [0.82, -0.06], [1.02, 0.12],
    ];
    const order = [0, 7, 1, 6, 2, 5, 3, 4];
    for (const i of order) {
      const [tx, tyk] = tips[i];
      const bx = CX + tx * hr * 0.35 + sw * hr * 0.12;
      const by = topY - 6 + Math.abs(tx) * 10;
      const tipX = CX + tx * hr * 0.98 + sw * tx * 6;
      const tipY = fy + 14 + tyk * hry * 0.5 + (Math.abs(tx) > 0.9 ? hry * 0.25 : 0) + (r() - 0.5) * 10;
      const wid = hr * (0.22 + r() * 0.05);
      const bend = tx * 0.22 + sw * 0.12;
      front.push(`<g transform="translate(2 6)" opacity="0.45">${P(lock(bx, by, tipX, tipY, wid, bend), darken(shade, 0.25))}</g>`);
      front.push(P(lock(bx, by, tipX, tipY, wid, bend), D.soft(i % 2 ? base : lighten(base, 0.06), { hi: 0.38, lo: 0.3, dir: 'v' })));
    }
  }
  if (!['buzz cut', 'bald', 'curly afro', 'curly top', 'twists', 'high puff'].includes(style)) front.push(sheen());
  // Dye streaks / tips
  if (sp.dye) {
    const c = sp.dye.color[0];
    if (sp.dye.kind === 'tips') front.push(S(`M${r1(CX - hr * 0.7)} ${r1(fy + 4)} Q${CX} ${r1(fy - 18)} ${r1(CX + hr * 0.7)} ${r1(fy + 4)}`, c, 9, ' opacity="0.85"'));
    else front.push(L(CX - hr * 0.35, topY + 4, CX - hr * 0.62, fy + 20, 11, -0.15, c));
  }
  return { back: back.join(''), front: front.join('') };
}

// ---------------------------------------------------------------- face ---
function face(sp, g, D) {
  const { hr, hry, hy } = g;
  const s = hr / 114; // face scale
  const ey = hy + hry * 0.14;
  const ex = hr * 0.4;
  const out = [];
  const [brow, mouth, eyeMod] = [sp.brow || 'soft', sp.mouth || 'smile', sp.eyeMod];
  const eyeCol = sp.eyes || '#5A3A22';
  const browCol = darken((sp.hair && sp.hair[1]) || '#3b2416', 0.2);
  // cheeks
  for (const d of [-1, 1]) out.push(E(CX + d * hr * 0.6, ey + 40 * s, 24 * s, 15 * s, sp.skin[2], ` opacity="0.55" filter="url(#${D.uid}blur)"`));
  // eyes
  const rx = (g.adult ? 17 : 23) * s;
  const ry = (g.adult ? 19 : 27) * s;
  const iris = D.ball(eyeCol, 0.5, 0.75, 0.3, 0.55);
  for (const d of [-1, 1]) {
    const x = CX + d * ex;
    const half = eyeMod === 'half' || eyeMod === 'lids';
    out.push(E(x, ey, rx, ry, '#ffffff'));
    out.push(E(x + (eyeMod === 'aside' ? 4 * s : 0), ey + (eyeMod === 'up' ? -3 : 2) * s, rx * 0.86, ry * 0.86, iris));
    out.push(E(x + (eyeMod === 'aside' ? 4 * s : 0), ey + 3 * s, rx * 0.44, ry * 0.46, '#120c0a'));
    out.push(C(x - rx * 0.3, ey - ry * 0.32, rx * 0.3, '#ffffff'));
    out.push(C(x + rx * 0.3, ey + ry * 0.3, rx * 0.12, '#ffffff', ' opacity="0.9"'));
    // upper lid line + lash flick
    out.push(S(`M${r1(x - rx * 1.02)} ${r1(ey - ry * 0.25)} Q${r1(x)} ${r1(ey - ry * 1.22)} ${r1(x + rx * 1.02)} ${r1(ey - ry * 0.25)}`, '#2a1a14', 4.2 * s));
    out.push(S(`M${r1(x + d * rx * 0.98)} ${r1(ey - ry * 0.32)} l${r1(d * 7 * s)} ${r1(-5 * s)}`, '#2a1a14', 3.4 * s));
    if (half) out.push(P(`M${r1(x - rx * 1.05)} ${r1(ey - ry * 0.1)} Q${r1(x)} ${r1(ey - ry * 1.3)} ${r1(x + rx * 1.05)} ${r1(ey - ry * 0.1)} Z`, sp.skin[0]));
    // brows
    const by = ey - ry - 16 * s;
    const tilt = { angry: 8, worried: -8, sly: d * 5, cocked: d > 0 ? -7 : 2, high: -4, level: 0, soft: -2 }[brow] || 0;
    const inner = by + (brow === 'angry' ? 8 : brow === 'worried' ? -6 : 0) * s;
    const outer = by + tilt * s * (brow === 'angry' || brow === 'worried' ? -0.6 : 1);
    out.push(S(`M${r1(x - d * rx * 0.75)} ${r1(inner)} Q${r1(x)} ${r1(Math.min(inner, outer) - 6 * s)} ${r1(x + d * rx * 0.95)} ${r1(outer + 2 * s)}`, browCol, 8 * s));
  }
  // nose
  out.push(E(CX, ey + 30 * s, 11 * s, 8.5 * s, D.ball(mix(sp.skin[0], sp.skin[2], 0.45), 0.4, 0.3, 0.2, 0.12)));
  out.push(E(CX - 3 * s, ey + 27 * s, 3.4 * s, 2.4 * s, '#ffffff', ' opacity="0.45"'));
  // mouth
  const my = ey + 56 * s;
  const mw = (g.adult ? 18 : 22) * s;
  const lip = darken(sp.skin[1], 0.35);
  const tooth = !(sp.acc || []).some((a) => a.startsWith('missing front tooth'));
  const braces = (sp.acc || []).some((a) => a.startsWith('braces'));
  if (['grin', 'open', 'smile'].includes(mouth)) {
    const h = (mouth === 'grin' ? 22 : mouth === 'open' ? 18 : 13) * s;
    const w = mouth === 'grin' ? mw * 1.15 : mw;
    const d = `M${r1(CX - w)} ${r1(my - 3 * s)} Q${CX} ${r1(my + 2 * s)} ${r1(CX + w)} ${r1(my - 3 * s)} Q${r1(CX + w * 0.8)} ${r1(my + h)} ${CX} ${r1(my + h)} Q${r1(CX - w * 0.8)} ${r1(my + h)} ${r1(CX - w)} ${r1(my - 3 * s)} Z`;
    out.push(P(d, '#7a2a26'));
    out.push(E(CX, my + h * 0.78, w * 0.5, h * 0.3, '#e0707a'));
    if (tooth) out.push(P(`M${r1(CX - w * 0.78)} ${r1(my - 1 * s)} Q${CX} ${r1(my + 3 * s)} ${r1(CX + w * 0.78)} ${r1(my - 1 * s)} L${r1(CX + w * 0.7)} ${r1(my + 5 * s)} Q${CX} ${r1(my + 8 * s)} ${r1(CX - w * 0.7)} ${r1(my + 5 * s)} Z`, '#ffffff'));
    else out.push(P(`M${r1(CX - w * 0.78)} ${r1(my - 1 * s)} L${r1(CX - 4 * s)} ${r1(my + 1 * s)} L${r1(CX - 4 * s)} ${r1(my + 6 * s)} L${r1(CX - w * 0.7)} ${r1(my + 5 * s)} Z M${r1(CX + 5 * s)} ${r1(my + 1 * s)} L${r1(CX + w * 0.78)} ${r1(my - 1 * s)} L${r1(CX + w * 0.7)} ${r1(my + 5 * s)} L${r1(CX + 5 * s)} ${r1(my + 6 * s)} Z`, '#ffffff'));
    if (braces) out.push(S(`M${r1(CX - w * 0.7)} ${r1(my + 3 * s)} Q${CX} ${r1(my + 6 * s)} ${r1(CX + w * 0.7)} ${r1(my + 3 * s)}`, '#9aa5b1', 2.5 * s));
  } else {
    const w = mouth === 'small' ? mw * 0.55 : mw * 0.8;
    const curve = { smirk: 0, flat: 0, frown: -7, small: 5 }[mouth] ?? 5;
    const d =
      mouth === 'smirk'
        ? `M${r1(CX - w)} ${r1(my + 2 * s)} Q${r1(CX)} ${r1(my + 6 * s)} ${r1(CX + w)} ${r1(my - 6 * s)}`
        : `M${r1(CX - w)} ${r1(my)} Q${CX} ${r1(my + curve * s)} ${r1(CX + w)} ${r1(my)}`;
    out.push(S(d, lip, 4.5 * s));
  }
  // freckles
  if ((sp.acc || []).some((a) => a.startsWith('freckles')))
    for (const d of [-1, 1]) for (const [fx, fy2] of [[0.52, 30], [0.62, 26], [0.58, 36], [0.68, 33]]) out.push(C(CX + d * hr * fx, ey + fy2 * s, 2.2 * s, darken(sp.skin[1], 0.1), ' opacity="0.7"'));
  return out.join('');
}

// ------------------------------------------------------------ clothing ---
function patternFill(sp, D, kind, col, uid, x0, y0, x1, y1) {
  const W = x1 - x0;
  let s = '';
  const a = (sp.second || CLOTH.white)[0];
  if (kind === 'stripes') s += `<rect x="${x0}" y="${r1(y0 + (y1 - y0) * 0.34)}" width="${W}" height="${r1((y1 - y0) * 0.16)}" fill="${a}"/>`;
  if (kind === 'plaid') {
    for (let y = y0; y < y1; y += 26) s += `<rect x="${x0}" y="${y}" width="${W}" height="9" fill="${CLOTH.navy[0]}" opacity="0.4"/>`;
    for (let x = x0; x < x1; x += 26) s += `<rect x="${x}" y="${y0}" width="9" height="${y1 - y0}" fill="${CLOTH.navy[0]}" opacity="0.4"/>`;
  }
  if (kind === 'dots') for (let y = y0 + 10; y < y1; y += 22) for (let x = x0 + ((y / 22) % 2) * 11; x < x1; x += 22) s += C(x, y, 4.5, '#ffffff', ' opacity="0.9"');
  if (kind === 'camo') {
    const r = rng(hash(uid));
    for (let i = 0; i < 14; i++) s += E(x0 + r() * W, y0 + r() * (y1 - y0), 14 + r() * 12, 8 + r() * 8, [CLOTH.brownc[0], '#3f5a24', CLOTH.khaki[0]][i % 3], ` transform="rotate(${Math.round(r() * 60 - 30)})" transform-origin="${r1(x0 + W / 2)} ${r1((y0 + y1) / 2)}" opacity="0.85"`);
  }
  if (kind === 'tiedye') {
    const cs = ['#ff7eb6', '#ffd23f', '#3a86ff', '#57cc99', '#8e6ce6'];
    for (let i = 5; i > 0; i--) s += C((x0 + x1) / 2, (y0 + y1) / 2, i * 26, cs[i % cs.length], ' opacity="0.85"');
  }
  return s;
}

function body(sp, g, D, uid) {
  const { chin, sh, torsoTop, waist, hips, crotch, ankle, legX, legW, armW, adult } = g;
  const acc = sp.acc || [];
  const has = (p) => acc.some((a) => a.startsWith(p));
  const skinFill = D.soft(sp.skin[0], { hi: 0.18, lo: 0.22, dir: 'h' });
  const main = (sp.main || CLOTH.red)[0];
  const second = (sp.second || CLOTH.white)[0];
  const bottomC = (sp.bottomColor || CLOTH.denim)[0];
  const top = sp.top || 'tee';
  const bottom = sp.bottom || 'shorts';
  const longLegs = ['jeans', 'track', 'slacks', 'leggings', 'cargo-long', 'overall'].includes(bottom) || adult;
  const longSleeve = ['longsleeve', 'hoodie', 'windbreaker', 'cardigan', 'labcoat', 'suit', 'dino'].includes(top) || (top === 'tie' && adult);
  const out = { back: [], legs: [], arms: [], torso: [], over: [] };
  const hem = longLegs ? ankle : bottom === 'skirt' ? crotch + 26 : bottom === 'bball' ? crotch + 64 : crotch + 44;

  // ---- cape and backpack behind the body
  if (has('superhero cape')) out.back.push(P(`M${r1(CX - sh * 0.8)} ${r1(torsoTop + 8)} L${r1(CX - sh * 1.3)} ${r1(g.crotch + 20)} Q${CX} ${r1(g.crotch + 44)} ${r1(CX + sh * 1.3)} ${r1(g.crotch + 20)} L${r1(CX + sh * 0.8)} ${r1(torsoTop + 8)} Z`, D.soft('#e63946', { dir: 'h' })));
  if (has('giant backpack')) out.back.push(`<rect x="${r1(CX - sh * 1.18)}" y="${r1(torsoTop + 6)}" width="${r1(sh * 2.36)}" height="${r1((waist - torsoTop) * 1.15)}" rx="34" fill="${D.soft((sp.accent || CLOTH.blue)[0], { dir: 'h' })}"/>`);

  // ---- legs
  const legTop = crotch - 30;
  for (const d of [-1, 1]) {
    const x = CX + d * legX;
    out.legs.push(`<rect x="${r1(x - legW / 2)}" y="${r1(legTop)}" width="${r1(legW)}" height="${r1(ankle - legTop + 6)}" rx="${r1(legW / 2)}" fill="${skinFill}"/>`);
    if (!longLegs) {
      // socks
      const sockCol = has('lucky socks') ? '#ffffff' : '#ffffff';
      out.legs.push(`<rect x="${r1(x - legW / 2 - 1)}" y="${r1(ankle - 26)}" width="${r1(legW + 2)}" height="34" rx="8" fill="${D.soft(sockCol, { hi: 0, lo: 0.12, dir: 'h' })}"/>`);
      if (has('lucky socks')) out.legs.push(`<rect x="${r1(x - legW / 2 - 1)}" y="${r1(ankle - 20)}" width="${r1(legW + 2)}" height="5" fill="#e63946"/><rect x="${r1(x - legW / 2 - 1)}" y="${r1(ankle - 11)}" width="${r1(legW + 2)}" height="5" fill="#3a86ff"/>`);
      if (has('band-aid') && d < 0) out.legs.push(`<rect x="${r1(x - 12)}" y="${r1(hem + (ankle - hem) * 0.35)}" width="24" height="10" rx="4" fill="#f2c79a" transform="rotate(-20 ${r1(x)} ${r1(hem + (ankle - hem) * 0.35)})"/>`);
      if (has('knee pads')) out.legs.push(`<rect x="${r1(x - legW / 2 - 3)}" y="${r1(hem + (ankle - hem) * 0.25)}" width="${r1(legW + 6)}" height="26" rx="10" fill="${D.soft('#3a3a44')}"/>`);
    }
    // shoes: chunky sneaker seen from the front
    const sx = x + d * 4;
    const sw = legW * (adult ? 1.5 : 1.7);
    const shoeY = GROUND - (adult ? 44 : 52);
    const upper = (sp.shoeUpper || CLOTH.white)[0];
    const boot = sp.shoe === 'boots' || sp.shoe === 'rain';
    const high = sp.shoe === 'high' || boot;
    if (high) out.legs.push(`<rect x="${r1(sx - legW * 0.62)}" y="${r1(shoeY - 26)}" width="${r1(legW * 1.24)}" height="40" rx="12" fill="${D.soft(upper, { dir: 'h' })}"/>`);
    out.legs.push(P(`M${r1(sx - sw / 2)} ${r1(GROUND - 6)} Q${r1(sx - sw / 2 - 2)} ${r1(shoeY - 2)} ${r1(sx)} ${r1(shoeY - 4)} Q${r1(sx + sw / 2 + 2)} ${r1(shoeY - 2)} ${r1(sx + sw / 2)} ${r1(GROUND - 6)} Z`, D.soft(upper, { hi: 0.3, lo: 0.25 })));
    // toe cap + sole
    out.legs.push(E(sx, GROUND - 14, sw * 0.42, 10, lighten(upper, 0.25), ' opacity="0.6"'));
    const soleCol = sp.shoe === 'lightup' ? '#7ef9ff' : (sp.sole || CLOTH.white)[0];
    out.legs.push(`<rect x="${r1(sx - sw / 2 - 3)}" y="${r1(GROUND - 12)}" width="${r1(sw + 6)}" height="13" rx="6.5" fill="${D.soft(soleCol, { hi: 0.1, lo: 0.15, dir: 'v' })}"/>`);
    if (sp.shoe === 'lightup') out.legs.push(`<rect x="${r1(sx - sw / 2 - 3)}" y="${r1(GROUND - 12)}" width="${r1(sw + 6)}" height="13" rx="6.5" fill="#7ef9ff" filter="url(#${uid}soft)" opacity="0.9"/>`);
    if (!boot) {
      // laces + side stripe
      for (let i = 0; i < 3; i++) out.legs.push(S(`M${r1(sx - 8)} ${r1(shoeY + 4 + i * 7)} L${r1(sx + 8)} ${r1(shoeY + 4 + i * 7)}`, '#ffffff', 3));
      out.legs.push(S(`M${r1(sx + d * sw * 0.22)} ${r1(GROUND - 30)} Q${r1(sx + d * sw * 0.38)} ${r1(GROUND - 22)} ${r1(sx + d * sw * 0.44)} ${r1(GROUND - 16)}`, upper === '#F7F4EA' ? '#3A86FF' : '#ffffff', 4, ' opacity="0.9"'));
    }
  }

  // ---- bottoms
  const bfill = D.soft(bottomC, { hi: 0.22, lo: 0.3, dir: 'h' });
  const wx = hips;
  if (bottom === 'skirt') {
    out.legs.push(P(`M${r1(CX - wx)} ${r1(waist - 8)} L${r1(CX + wx)} ${r1(waist - 8)} L${r1(CX + wx * 1.25)} ${r1(hem)} Q${CX} ${r1(hem + 12)} ${r1(CX - wx * 1.25)} ${r1(hem)} Z`, bfill));
    for (const t of [-0.5, 0, 0.5]) out.legs.push(S(`M${r1(CX + t * wx * 0.7)} ${r1(waist + 6)} L${r1(CX + t * wx * 1.1)} ${r1(hem)}`, darken(bottomC, 0.2), 2.5, ' opacity="0.5"'));
  } else {
    const lw = legW * (longLegs ? 1.25 : 1.55);
    let d = `M${r1(CX - wx)} ${r1(waist - 8)} L${r1(CX + wx)} ${r1(waist - 8)}`;
    d += ` Q${r1(CX + wx + 4)} ${r1(crotch)} ${r1(CX + legX + lw / 2)} ${r1(hem)}`;
    d += ` L${r1(CX + legX - lw / 2)} ${r1(hem + 2)} L${r1(CX + 3)} ${r1(crotch + 6)} L${r1(CX - 3)} ${r1(crotch + 6)} L${r1(CX - legX + lw / 2)} ${r1(hem + 2)} L${r1(CX - legX - lw / 2)} ${r1(hem)}`;
    d += ` Q${r1(CX - wx - 4)} ${r1(crotch)} ${r1(CX - wx)} ${r1(waist - 8)} Z`;
    out.legs.push(P(d, bfill));
    // waistband, fly seam, side stripes
    out.legs.push(`<rect x="${r1(CX - wx)}" y="${r1(waist - 8)}" width="${r1(wx * 2)}" height="12" rx="5" fill="${darken(bottomC, 0.12)}"/>`);
    if (['jeans', 'cargo', 'shorts', 'overall'].includes(bottom) && bottomC !== CLOTH.navy[0]) out.legs.push(S(`M${CX} ${r1(waist + 4)} L${CX} ${r1(crotch - 4)}`, darken(bottomC, 0.25), 2.4, ' opacity="0.6"'));
    if (['track', 'bball', 'shorts'].includes(bottom) && bottom !== 'shorts')
      for (const s2 of [-1, 1]) out.legs.push(S(`M${r1(CX + s2 * (wx + 1))} ${r1(waist + 6)} Q${r1(CX + s2 * (wx + 3))} ${r1(crotch)} ${r1(CX + s2 * (legX + lw / 2 - 2))} ${r1(hem - 4)}`, '#ffffff', 5));
    if (bottom === 'cargo') for (const s2 of [-1, 1]) out.legs.push(`<rect x="${r1(CX + s2 * (legX + lw * 0.1) - 13)}" y="${r1(crotch + 2)}" width="26" height="24" rx="5" fill="${darken(bottomC, 0.12)}"/>`);
    if (bottom === 'jeans' || (longLegs && bottom !== 'track')) for (const s2 of [-1, 1]) out.legs.push(`<rect x="${r1(CX + s2 * legX - lw / 2)}" y="${r1(hem - 12)}" width="${r1(lw)}" height="12" rx="4" fill="${darken(bottomC, 0.15)}"/>`);
  }
  if (has('fanny pack')) out.over.push(`<rect x="${r1(CX - 38)}" y="${r1(waist - 4)}" width="76" height="30" rx="13" fill="${D.soft('#ff7eb6')}"/>`);

  // ---- arms (A-pose) with hands
  const shoulderY = torsoTop + 26;
  const handY = waist + (adult ? 20 : 30);
  const arm = (d) => {
    const x0 = CX + d * (sh - armW * 0.45);
    const x1 = CX + d * (sh + armW * 1.3);
    return { x0, x1, path: `M${r1(x0)} ${r1(shoulderY)} Q${r1(CX + d * (sh + armW * 0.6))} ${r1((shoulderY + handY) / 2 - 6)} ${r1(x1)} ${r1(handY)}` };
  };
  for (const d of [-1, 1]) {
    const a = arm(d);
    out.arms.push(S(a.path, sp.skin[1], armW + 2));
    out.arms.push(S(a.path, sp.skin[0], armW - 3));
    out.arms.push(`<g transform="translate(${-d * 3} -2)">${S(a.path, lighten(sp.skin[0], 0.18), armW * 0.3, ' opacity="0.6"')}</g>`);
    // hand
    out.arms.push(E(a.x1 + d * 2, handY + 12, armW * 0.62, armW * 0.7, D.ball(sp.skin[0], 0.4, 0.3, 0.18, 0.2)));
    out.arms.push(E(a.x1 - d * armW * 0.45, handY + 4, armW * 0.22, armW * 0.34, sp.skin[0], ` transform="rotate(${d * 25} ${r1(a.x1 - d * armW * 0.45)} ${r1(handY + 4)})"`));
    if (has('sweatband')) out.arms.push(`<rect x="${r1(a.x1 - armW * 0.6)}" y="${r1(handY - 18)}" width="${r1(armW * 1.2)}" height="14" rx="6" fill="${(sp.accent || CLOTH.blue)[0]}" transform="rotate(${d * -28} ${r1(a.x1)} ${r1(handY - 11)})"/>`);
    if (has('friendship bracelets') && d > 0) out.arms.push(S(`M${r1(a.x1 - armW * 0.55)} ${r1(handY - 8)} l${r1(armW * 1.1)} -6`, '#ff7eb6', 4) + S(`M${r1(a.x1 - armW * 0.55)} ${r1(handY - 1)} l${r1(armW * 1.1)} -6`, '#57cc99', 4));
    if (has('cast') && d < 0) out.arms.push(S(`M${r1(CX + d * (sh + armW * 0.6))} ${r1((shoulderY + handY) / 2 + 6)} L${r1(a.x1 + d * 2)} ${r1(handY - 6)}`, '#f7f4ea', armW + 4) + C(a.x1 + d * 22, handY - 22, 3, '#e63946') + C(a.x1 + d * 14, handY - 34, 3, '#3a86ff'));
  }

  // ---- torso
  const tw = waist + (top === 'labcoat' ? 110 : top === 'overalls' ? 0 : 6);
  const torsoD = `M${r1(CX - 30)} ${r1(torsoTop)} Q${r1(CX - sh + 6)} ${r1(torsoTop + 2)} ${r1(CX - sh)} ${r1(torsoTop + 26)} Q${r1(CX - sh - 2)} ${r1(torsoTop + 60)} ${r1(CX - hips - (g.belly ? 8 : 0))} ${r1(tw)} L${r1(CX + hips + (g.belly ? 8 : 0))} ${r1(tw)} Q${r1(CX + sh + 2)} ${r1(torsoTop + 60)} ${r1(CX + sh)} ${r1(torsoTop + 26)} Q${r1(CX + sh - 6)} ${r1(torsoTop + 2)} ${r1(CX + 30)} ${r1(torsoTop)} Z`;
  const shirtC = top === 'overalls' || top === 'vest' ? second : top === 'labcoat' ? '#ffffff' : top === 'dino' ? '#57cc99' : main;
  const tfill = D.soft(shirtC, { hi: 0.25, lo: 0.3 });
  const clip = `${uid}torso`;
  D.raw(`<clipPath id="${clip}"><path d="${torsoD}"/></clipPath>`);
  out.torso.push(P(torsoD, tfill));
  if (sp.pattern && !['overalls', 'vest', 'labcoat'].includes(top)) out.torso.push(`<g clip-path="url(#${clip})">${patternFill(sp, D, sp.pattern, sp.main, uid, CX - sh - 10, torsoTop, CX + sh + 10, tw)}</g>`);
  // soft fold shading under the chest and at the hem
  out.torso.push(`<g clip-path="url(#${clip})">${E(CX, tw + 6, sh * 1.1, 22, darken(shirtC, 0.25), ' opacity="0.35"')}${E(CX, chin + 4, sh * 0.7, 18, darken(shirtC, 0.35), ` opacity="0.45" filter="url(#${uid}soft)"`)}</g>`);
  // sleeves
  const sleeveCol = top === 'raglan' ? second : shirtC;
  if (top !== 'tank') {
    for (const d of [-1, 1]) {
      const a = arm(d);
      if (longSleeve) {
        out.torso.push(S(a.path, darken(sleeveCol, 0.18), armW + 10));
        out.torso.push(S(a.path, sleeveCol, armW + 3));
        out.torso.push(`<g transform="translate(${-d * 3} -2)">${S(a.path, lighten(sleeveCol, 0.2), armW * 0.35, ' opacity="0.55"')}</g>`);
        out.torso.push(S(`M${r1(a.x1 - armW * 0.62)} ${r1(handY - 8)} L${r1(a.x1 + armW * 0.62)} ${r1(handY - 14)}`, darken(sleeveCol, 0.1), 10));
      } else {
        const sx = CX + d * (sh - 2);
        const ex = CX + d * (sh + armW * 0.7);
        const ey = shoulderY + (handY - shoulderY) * 0.38;
        out.torso.push(P(`M${r1(CX + d * (sh - 20))} ${r1(torsoTop + 6)} Q${r1(sx + d * 18)} ${r1(torsoTop + 8)} ${r1(ex + d * 14)} ${r1(ey - 4)} L${r1(ex - d * armW * 0.7)} ${r1(ey + 16)} Q${r1(CX + d * (sh - 8))} ${r1(torsoTop + 60)} ${r1(CX + d * (sh - 22))} ${r1(torsoTop + 50)} Z`, D.soft(sleeveCol, { hi: 0.25, lo: 0.25 })));
        if (top === 'jersey') out.torso.push(S(`M${r1(ex + d * 14)} ${r1(ey - 4)} L${r1(ex - d * armW * 0.7)} ${r1(ey + 16)}`, second, 6));
      }
    }
  }
  // neckline / details per top
  const ny = torsoTop + 2;
  if (['tee', 'raglan', 'jersey', 'longsleeve', 'tank'].includes(top)) out.torso.push(S(`M${r1(CX - 30)} ${r1(ny)} Q${CX} ${r1(ny + 22)} ${r1(CX + 30)} ${r1(ny)}`, top === 'jersey' ? second : darken(shirtC, 0.15), 7));
  if (top === 'polo' || top === 'tie') {
    for (const d of [-1, 1]) out.torso.push(P(`M${CX} ${r1(ny + 14)} L${r1(CX + d * 34)} ${r1(ny - 4)} L${r1(CX + d * 28)} ${r1(ny + 22)} Z`, lighten(shirtC, top === 'tie' ? 0.9 : 0.15)));
    if (top === 'polo') for (let i = 0; i < 2; i++) out.torso.push(C(CX, ny + 24 + i * 14, 3.2, '#ffffff'));
    else out.torso.push(P(`M${r1(CX - 7)} ${r1(ny + 14)} L${r1(CX + 7)} ${r1(ny + 14)} L${r1(CX + 10)} ${r1(waist - 30)} L${CX} ${r1(waist - 18)} L${r1(CX - 10)} ${r1(waist - 30)} Z`, D.soft(second)));
  }
  if (top === 'hoodie' || top === 'dino') {
    out.torso.push(P(`M${r1(CX - 52)} ${r1(ny - 4)} Q${CX} ${r1(ny + 34)} ${r1(CX + 52)} ${r1(ny - 4)} Q${CX} ${r1(ny + 12)} ${r1(CX - 52)} ${r1(ny - 4)} Z`, darken(shirtC, 0.15)));
    for (const d of [-1, 1]) out.torso.push(S(`M${r1(CX + d * 14)} ${r1(ny + 16)} l${d * 2} 40`, '#ffffff', 3.5));
    out.torso.push(P(`M${r1(CX - 46)} ${r1(tw - 56)} L${r1(CX + 46)} ${r1(tw - 56)} L${r1(CX + 56)} ${r1(tw - 8)} L${r1(CX - 56)} ${r1(tw - 8)} Z`, darken(shirtC, 0.08)));
  }
  if (top === 'jersey') out.torso.push(`<text x="${CX}" y="${r1(torsoTop + (tw - torsoTop) * 0.7)}" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${r1(sh * 0.9)}" fill="${second}">${sp.number || 7}</text>`);
  if (top === 'vest' || top === 'cardigan' || top === 'suit' || top === 'labcoat') {
    const vc = top === 'labcoat' ? '#ffffff' : main;
    for (const d of [-1, 1]) out.torso.push(P(`M${r1(CX + d * 30)} ${r1(torsoTop)} Q${r1(CX + d * sh)} ${r1(torsoTop + 4)} ${r1(CX + d * sh)} ${r1(torsoTop + 30)} L${r1(CX + d * (hips + 2))} ${r1(tw)} L${r1(CX + d * 12)} ${r1(tw)} L${r1(CX + d * 8)} ${r1(torsoTop + 60)} Z`, D.soft(vc, { dir: 'h' })));
    if (top !== 'labcoat') for (let i = 0; i < 3; i++) out.torso.push(C(CX - 14, torsoTop + 76 + i * 22, 3.4, darken(vc, 0.3)));
  }
  if (top === 'overalls') {
    const oc = CLOTH.denim[0];
    out.torso.push(`<rect x="${r1(CX - hips * 0.62)}" y="${r1(waist - (waist - torsoTop) * 0.55)}" width="${r1(hips * 1.24)}" height="${r1((waist - torsoTop) * 0.55 + 8)}" rx="10" fill="${D.soft(oc)}"/>`);
    for (const d of [-1, 1]) {
      out.torso.push(S(`M${r1(CX + d * hips * 0.5)} ${r1(waist - (waist - torsoTop) * 0.5)} L${r1(CX + d * (sh - 16))} ${r1(torsoTop + 4)}`, oc, 13));
      out.torso.push(C(CX + d * hips * 0.5, waist - (waist - torsoTop) * 0.48, 5, '#ffd23f'));
    }
  }
  if (sp.emblem && sp.emblem !== 'none' && ['tee', 'raglan', 'longsleeve', 'tank'].includes(top) && !sp.pattern) {
    const ex = CX - sh * 0.36;
    const ey = torsoTop + 58;
    const col = (sp.accent || CLOTH.yellow)[0];
    const em = {
      star: `M${ex} ${ey - 13} L${ex + 4} ${ey - 4} L${ex + 13} ${ey - 4} L${ex + 6} ${ey + 2} L${ex + 9} ${ey + 12} L${ex} ${ey + 6} L${ex - 9} ${ey + 12} L${ex - 6} ${ey + 2} L${ex - 13} ${ey - 4} L${ex - 4} ${ey - 4} Z`,
      bolt: `M${ex + 4} ${ey - 15} L${ex - 9} ${ey + 2} L${ex} ${ey + 2} L${ex - 4} ${ey + 15} L${ex + 9} ${ey - 2} L${ex} ${ey - 2} Z`,
      heart: `M${ex} ${ey + 11} C${ex - 18} ${ey} ${ex - 12} ${ey - 15} ${ex} ${ey - 6} C${ex + 12} ${ey - 15} ${ex + 18} ${ey} ${ex} ${ey + 11} Z`,
    }[sp.emblem] || `M${ex} ${ey - 13} L${ex + 4} ${ey - 4} L${ex + 13} ${ey - 4} L${ex + 6} ${ey + 2} L${ex + 9} ${ey + 12} L${ex} ${ey + 6} L${ex - 9} ${ey + 12} L${ex - 6} ${ey + 2} L${ex - 13} ${ey - 4} L${ex - 4} ${ey - 4} Z`;
    out.torso.push(P(em, sp.bigEmblem ? '#ffd23f' : col, sp.bigEmblem ? ` transform="translate(${r1(sh * 0.36)} 4) scale(1.6)" transform-origin="${ex} ${ey}"` : ''));
  }
  // backpack straps, bandana, scarf, whistle
  if (has('giant backpack')) for (const d of [-1, 1]) out.over.push(S(`M${r1(CX + d * (sh - 22))} ${r1(torsoTop + 2)} Q${r1(CX + d * (sh - 30))} ${r1(torsoTop + 60)} ${r1(CX + d * (sh - 18))} ${r1(waist - 8)}`, darken((sp.accent || CLOTH.blue)[0], 0.2), 13));
  if (has('bandana')) out.over.push(P(`M${r1(CX - 44)} ${r1(chin - 12)} L${r1(CX + 44)} ${r1(chin - 12)} L${CX} ${r1(chin + 40)} Z`, D.soft('#e63946')));
  if (has('scarf')) out.over.push(`<rect x="${r1(CX - 56)}" y="${r1(chin - 18)}" width="112" height="26" rx="13" fill="${D.soft('#8e6ce6')}"/><rect x="${r1(CX + 18)}" y="${r1(chin)}" width="24" height="64" rx="10" fill="${D.soft('#8e6ce6')}"/>`);
  if ((sp.acc || []).includes('whistle')) out.over.push(S(`M${r1(CX - 30)} ${r1(torsoTop)} Q${CX} ${r1(torsoTop + 70)} ${r1(CX + 30)} ${r1(torsoTop)}`, '#e63946', 3) + `<rect x="${r1(CX - 9)}" y="${r1(torsoTop + 44)}" width="18" height="12" rx="4" fill="#c9d1d9"/>`);
  return out;
}

// ---------------------------------------------------------- head extras ---
function headwear(sp, g, D) {
  const { hr, hry, hy, topY } = g;
  const acc = sp.acc || [];
  const has = (p) => acc.some((a) => a.startsWith(p));
  const out = [];
  const col = (sp.accent || CLOTH.red)[0];
  const capCol = (sp.main || CLOTH.red)[0];
  const fy = hy - hry * 0.4;
  if (has('backwards cap') || has('ball cap') || has('baseball cap')) {
    const back = has('backwards cap');
    out.push(P(`M${r1(CX - hr * 1.08)} ${r1(fy + 6)} C${r1(CX - hr * 1.1)} ${r1(topY - 40)} ${r1(CX + hr * 1.1)} ${r1(topY - 40)} ${r1(CX + hr * 1.08)} ${r1(fy + 6)} Q${CX} ${r1(fy - 10)} ${r1(CX - hr * 1.08)} ${r1(fy + 6)} Z`, D.soft(capCol, { hi: 0.3, lo: 0.3 })));
    out.push(S(`M${CX} ${r1(topY - 28)} L${CX} ${r1(fy - 4)}`, darken(capCol, 0.2), 3, ' opacity="0.6"'));
    out.push(C(CX, topY - 28, 7, darken(capCol, 0.1)));
    if (back) out.push(P(`M${r1(CX - hr * 0.4)} ${r1(fy - 2)} Q${CX} ${r1(fy - 16)} ${r1(CX + hr * 0.4)} ${r1(fy - 2)} L${r1(CX + hr * 0.3)} ${r1(fy - 26)} Q${CX} ${r1(fy - 34)} ${r1(CX - hr * 0.3)} ${r1(fy - 26)} Z`, darken(capCol, 0.3)));
    else out.push(P(`M${r1(CX - hr * 0.85)} ${r1(fy + 2)} Q${CX} ${r1(fy - 12)} ${r1(CX + hr * 0.85)} ${r1(fy + 2)} Q${r1(CX + hr * 0.6)} ${r1(fy + 30)} ${CX} ${r1(fy + 30)} Q${r1(CX - hr * 0.6)} ${r1(fy + 30)} ${r1(CX - hr * 0.85)} ${r1(fy + 2)} Z`, D.soft(darken(capCol, 0.1), { dir: 'v' })));
  }
  if (has('beanie')) {
    out.push(P(`M${r1(CX - hr * 1.08)} ${r1(fy + 8)} C${r1(CX - hr * 1.12)} ${r1(topY - 50)} ${r1(CX + hr * 1.12)} ${r1(topY - 50)} ${r1(CX + hr * 1.08)} ${r1(fy + 8)} Z`, D.soft(col, { hi: 0.3, lo: 0.3 })));
    out.push(`<rect x="${r1(CX - hr * 1.12)}" y="${r1(fy - 18)}" width="${r1(hr * 2.24)}" height="32" rx="14" fill="${D.soft(darken(col, 0.1), { dir: 'v' })}"/>`);
    for (let i = 0; i < 14; i++) out.push(S(`M${r1(CX - hr + i * hr * 0.155)} ${r1(fy - 14)} l0 24`, darken(col, 0.25), 2.5, ' opacity="0.45"'));
  }
  if (has('bucket hat')) {
    out.push(P(`M${r1(CX - hr * 1.0)} ${r1(fy)} C${r1(CX - hr * 0.95)} ${r1(topY - 40)} ${r1(CX + hr * 0.95)} ${r1(topY - 40)} ${r1(CX + hr * 1.0)} ${r1(fy)} Z`, D.soft(CLOTH.khaki[0])));
    out.push(E(CX, fy + 4, hr * 1.32, 20, D.soft(darken(CLOTH.khaki[0], 0.1), { dir: 'v' })));
  }
  if (has('sweatband') || has('headband')) out.push(S(`M${r1(CX - hr * 1.04)} ${r1(fy + 12)} Q${CX} ${r1(fy - 6)} ${r1(CX + hr * 1.04)} ${r1(fy + 12)}`, col, 22));
  if (has('headphones')) {
    out.push(S(`M${r1(CX - hr * 1.05)} ${r1(hy)} C${r1(CX - hr * 1.1)} ${r1(topY - 50)} ${r1(CX + hr * 1.1)} ${r1(topY - 50)} ${r1(CX + hr * 1.05)} ${r1(hy)}`, '#3a3a44', 12));
    for (const d of [-1, 1]) out.push(E(CX + d * hr * 1.04, hy + 6, 20, 30, D.soft(col)));
  }
  if (has('glasses') || has('sport goggles')) {
    const ey = hy + hry * 0.14;
    const ex = hr * 0.4;
    for (const d of [-1, 1]) out.push(C(CX + d * ex, ey, hr * 0.27, '#ffffff', ` fill-opacity="0.12" stroke="${has('sport goggles') ? '#3a86ff' : '#2a1e1a'}" stroke-width="5"`));
    out.push(S(`M${r1(CX - ex + hr * 0.27)} ${r1(ey)} Q${CX} ${r1(ey - 8)} ${r1(CX + ex - hr * 0.27)} ${r1(ey)}`, '#2a1e1a', 4));
  }
  if (has('eye patch')) {
    const ey = hy + hry * 0.14;
    out.push(S(`M${r1(CX - hr)} ${r1(ey - 40)} L${r1(CX + hr)} ${r1(ey + 10)}`, '#2a1e1a', 4) + E(CX + hr * 0.4, ey, hr * 0.24, hr * 0.26, '#2a1e1a'));
  }
  if ((sp.acc || []).includes('beard')) out.push(P(`M${r1(CX - hr * 0.85)} ${r1(hy + hry * 0.2)} Q${r1(CX - hr * 0.8)} ${r1(hy + hry * 1.2)} ${CX} ${r1(hy + hry * 1.18)} Q${r1(CX + hr * 0.8)} ${r1(hy + hry * 1.2)} ${r1(CX + hr * 0.85)} ${r1(hy + hry * 0.2)} Q${CX} ${r1(hy + hry * 0.95)} ${r1(CX - hr * 0.85)} ${r1(hy + hry * 0.2)} Z`, D.soft(sp.hair[0], { dir: 'v' })));
  if ((sp.acc || []).includes('mustache') || (sp.acc || []).includes('beard')) out.push(P(`M${r1(CX - 30)} ${r1(hy + hry * 0.62)} Q${CX} ${r1(hy + hry * 0.42)} ${r1(CX + 30)} ${r1(hy + hry * 0.62)} Q${CX} ${r1(hy + hry * 0.54)} ${r1(CX - 30)} ${r1(hy + hry * 0.62)} Z`, sp.hair[1]));
  return out.join('');
}

// ---------------------------------------------------------------- main ---
/** Front-view SVG of a character in the toy style. */
export function renderToy(spIn) {
  const sp = { ...spIn, acc: [...(spIn.acc || []), ...(spIn.props || [])] };
  const uid = `t${(sp.id || 'x').replace(/[^A-Za-z0-9]/g, '')}${hash(JSON.stringify([sp.hairStyle, sp.top, sp.main, sp.skin])) % 9999}`;
  const D = new Defs(uid);
  const g = layout(sp);
  const r = rng(sp.seed || hash(sp.id || 'x'));
  const hair = hairLayers(sp, g, D, r);
  const b = body(sp, g, D, uid);
  const hatted = (sp.acc || []).some((a) => ['beanie', 'bucket hat', 'backwards cap', 'ball cap', 'baseball cap'].includes(a));
  const showFrontHair = !hatted || LONG.has(sp.hairStyle);
  const hood = sp.top === 'dino';
  const { hr, hry, hy } = g;
  const skinHead = D.ball(sp.skin[0], 0.36, 0.3, 0.2, 0.16);
  const parts = [];
  parts.push(E(CX, GROUND, g.sh * 1.4, 16, '#000000', ' opacity="0.18"'));
  parts.push(...b.back);
  parts.push(hair.back);
  parts.push(...b.legs);
  parts.push(...b.arms);
  parts.push(...b.torso);
  parts.push(...b.over);
  // head: ears, neck shadow, skull
  for (const d of [-1, 1]) {
    parts.push(E(CX + d * hr * 0.98, hy + hry * 0.16, hr * 0.2, hr * 0.25, D.ball(sp.skin[0], 0.5, 0.4, 0.15, 0.15)));
    parts.push(E(CX + d * hr * 1.0, hy + hry * 0.16, hr * 0.09, hr * 0.13, sp.skin[2], ' opacity="0.45"'));
    if ((sp.acc || []).some((a) => a.startsWith('star earrings'))) parts.push(C(CX + d * hr * 1.0, hy + hry * 0.4, 6, '#ffd23f'));
    if ((sp.acc || []).some((a) => a.startsWith('hearing aids'))) parts.push(E(CX + d * hr * 1.06, hy + hry * 0.06, 6, 12, '#ff7eb6'));
  }
  if (hood) parts.push(E(CX, hy - 6, hr * 1.22, hry * 1.18, D.soft('#57cc99', { dir: 'v' })));
  parts.push(E(CX, hy, hr, hry, skinHead));
  // jaw shadow onto the neck area and a soft forehead sheen
  parts.push(E(CX - hr * 0.3, hy - hry * 0.45, hr * 0.35, hry * 0.16, '#ffffff', ' opacity="0.12"'));
  parts.push(face(sp, g, D));
  if (hood) {
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (1.15 + i * 0.175);
      const x = CX + Math.cos(a) * hr * 1.22;
      const y = hy - 6 + Math.sin(a) * hry * 1.18;
      parts.push(P(lock(x, y + 10, x + Math.cos(a) * 30, y + Math.sin(a) * 30, 13, 0), '#ffd23f'));
    }
    parts.push(P(`M${r1(CX - hr * 1.2)} ${r1(hy - 10)} Q${r1(CX - hr * 1.05)} ${r1(hy - hry * 1.02)} ${CX} ${r1(hy - hry * 1.0)} Q${r1(CX + hr * 1.05)} ${r1(hy - hry * 1.02)} ${r1(CX + hr * 1.2)} ${r1(hy - 10)} Q${CX} ${r1(hy - hry * 0.75)} ${r1(CX - hr * 1.2)} ${r1(hy - 10)} Z`, D.soft('#57cc99', { dir: 'v' })));
    for (const d of [-1, 1]) parts.push(P(`M${r1(CX + d * hr * 0.3)} ${r1(hy - hry * 0.86)} l${d * 10} 16 l${d * 10} -16 Z`, '#ffffff'));
  } else if (showFrontHair) parts.push(hair.front);
  parts.push(headwear(sp, g, D));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 720" width="400" height="720">${D.svg()}${parts.join('')}</svg>`;
}
