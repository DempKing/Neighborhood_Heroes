// The characters: chunky toy-like kids and grown-ups with big heads, glossy
// eyes, round hands and big shoes. A character sheet spec (art/charstyle) says
// what someone looks like and wears; everything is merged into one skinned mesh
// so a crowded hallway stays cheap to draw. Arms and legs bend at the elbows and
// knees, and poses blend into each other.
import * as THREE from 'three';
import { ADULT_CAST, adultSpec } from '../../art/charstyle/adults.js';
import { kidSpec, lookSpec } from '../../art/charstyle/figure.js';
import { CLOTH } from '../../art/charstyle/palette.js';
import { KID_BY_ID } from '../data/kids.js';
import { hashString } from '../game/rng.js';
import { BOX, Builder, CYL, HALF_TORUS, mix, shade, TORUS } from './build.js';
import { FACE, faceFor, HEAD, talkFace } from './faces.js';
import { addHat, buildHair, hairBulk, STYLE_ALIASES } from './hair.js';
import { matFor, patch } from './materials.js';
import { softDot } from './textures.js';

function pal(hex) {
  return [hex, shade(hex, 0.78)];
}

/** Character-sheet spec for an engine "look" (kid, player, grown-up), plus uniform overrides. */
export function specForLook(look, opts = {}) {
  let sp;
  const kid = KID_BY_ID.get(look.id);
  if (look.id === 'PLAYER')
    sp = lookSpec(look, { grade: look.grade || 3, heightIn: look.heightIn, perk: look.perk });
  else if (kid) sp = kidSpec(kid, { grade: look.grade && look.grade < 20 ? look.grade : undefined });
  else {
    const cast = ADULT_CAST.find((a) => a.name === look.id || a.name === look.name);
    if (cast) sp = adultSpec(cast);
    else {
      const h = hashString(String(look.id));
      const shirt = CLOTH[look.shirt] ? look.shirt : ['navy', 'teal', 'purple', 'green', 'red'][h % 5];
      sp = adultSpec({
        name: String(look.id),
        role: '',
        skin: look.skin || 'tan',
        hair: [look.hairStyle || 'side part', look.hairColor || 'brown'],
        top: ['polo', 'tee', 'cardigan', 'longsleeve'][h % 4],
        bottom: ['slacks', 'jeans'][h % 2],
        shoe: 'low',
        colors: [shirt, 'white'],
        mood: ['soft', 'smile'],
        props: (look.accessories || []).includes('glasses') ? ['glasses'] : [],
        build: 'average',
      });
    }
  }
  if (opts.uniform) {
    const [main, trim, bottoms] = opts.uniform;
    const m = pal(main);
    const t = pal(trim || '#ffffff');
    sp = {
      ...sp,
      top: 'jersey',
      main: m,
      second: t,
      accent: t,
      pattern: null,
      number: opts.number || sp.number || 7,
      bottom: bottoms === 'pants' ? 'track' : 'shorts',
      bottomColor: bottoms === 'pants' ? m : t,
      kit: true,
    };
  }
  return sp;
}

// Proportions by age: total height, head share of it, half-width of the body, limb radii (meters)
const BANDS = {
  g34: { H: 1.3, head: 0.4, rx: 0.176, arm: 0.049, leg: 0.074, shoe: 1 },
  g56: { H: 1.44, head: 0.365, rx: 0.19, arm: 0.051, leg: 0.077, shoe: 1.06 },
  g78: { H: 1.58, head: 0.335, rx: 0.205, arm: 0.053, leg: 0.08, shoe: 1.12 },
  adult: { H: 1.84, head: 0.285, rx: 0.236, arm: 0.06, leg: 0.09, shoe: 1.24 },
};

// Shapes
/**
 * A tube around the y axis from a profile [[radius, y], ...], made of separate
 * little tiles so stripes and checks have crisp edges. u runs around it (0.5 =
 * front), v up it.
 */
const COLS = 28;
function tube(profile, cols = COLS, rows = 20) {
  const at = (t) => {
    const f = t * (profile.length - 1);
    const i = Math.min(profile.length - 2, Math.floor(f));
    const k = f - i;
    const s = k * k * (3 - 2 * k);
    return [
      profile[i][0] + (profile[i + 1][0] - profile[i][0]) * (profile.smooth ? s : k),
      profile[i][1] + (profile[i + 1][1] - profile[i][1]) * k,
    ];
  };
  const P = (i, j) => {
    const a = (i / cols) * Math.PI * 2 - Math.PI;
    const [r, y] = at(j / rows);
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  const Nn = (i, j) => {
    const a = (i / cols) * Math.PI * 2 - Math.PI;
    const [r0, y0] = at(Math.max(0, (j - 0.5) / rows));
    const [r1, y1] = at(Math.min(1, (j + 0.5) / rows));
    const dy = y1 - y0;
    const dr = r1 - r0;
    const l = Math.hypot(dy, dr) || 1;
    return [(Math.sin(a) * dy) / l, -dr / l, (Math.cos(a) * dy) / l];
  };
  const pos = [];
  const nor = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      for (const [di, dj] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        pos.push(...P(i + di, j + dj));
        nor.push(...Nn(i + di, j + dj));
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.userData = { cols, rows };
  return g;
}
/** Colors a tube tile by tile: fn(u, v) returns a color or null. */
const tiles = (g, fn) => (x, y, z, i) => {
  const c = Math.floor(i / 6);
  return fn(
    ((c % g.userData.cols) + 0.5) / g.userData.cols,
    (Math.floor(c / g.userData.cols) + 0.5) / g.userData.rows,
  );
};
/** Shoe toes, shoulders, ears: small round parts. */
const ORB = new THREE.SphereGeometry(1, 14, 10);
/** A round-ended limb, 1.25 long so neighbors overlap at the joints. */
const LIMB = (() => {
  const pts = [];
  for (let i = 0; i <= 4; i++) {
    const a = -Math.PI / 2 + (i / 4) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(1e-4, Math.cos(a)), -0.41 + Math.sin(a) * 0.215));
  }
  pts.push(new THREE.Vector2(1, 0));
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(1e-4, Math.cos(a)), 0.41 + Math.sin(a) * 0.215));
  }
  return new THREE.LatheGeometry(pts, 14);
})();
const profile = (pts) => Object.assign(pts, { smooth: true });
const TORSO = tube(
  profile([
    [0.0, 0.0],
    [1.02, 0.0],
    [1.1, 0.05],
    [1.08, 0.24],
    [0.98, 0.48],
    [0.86, 0.68],
    [0.71, 0.86],
    [0.5, 0.96],
    [0.34, 0.99],
  ]),
  36,
  26,
);
const BELLY = tube(
  profile([
    [0.0, 0.0],
    [1.0, 0.0],
    [1.1, 0.06],
    [1.24, 0.24],
    [1.16, 0.48],
    [0.95, 0.7],
    [0.73, 0.86],
    [0.5, 0.96],
    [0.34, 0.99],
  ]),
  36,
  26,
);
const PELVIS = tube(
  profile([
    [0.0, -0.05],
    [0.62, -0.04],
    [0.9, 0.1],
    [0.98, 0.5],
    [1.0, 1.0],
  ]),
  28,
  8,
);
/** A sleeve or trouser leg: open at the bottom (y = 0) with a thick hem. */
const SLEEVE = tube([
  [0.8, 0.04],
  [0.98, 0.0],
  [1.05, 0.02],
  [1.05, 0.12],
  [1.0, 0.4],
  [0.95, 0.75],
  [0.82, 0.93],
  [0.5, 1.03],
  [0.0, 1.06],
]);
const SKIRT = tube(
  [
    [0.9, 0.02],
    [1.32, 0.0],
    [1.34, 0.03],
    [1.18, 0.5],
    [1.0, 1.0],
  ],
  36,
  10,
);

/** Cloth patterns over a tube; u around, v up, turned into roughly square patches. */
function patternFn(kind, main, accent) {
  if (!kind) return null;
  const white = CLOTH.white[0];
  if (kind === 'stripes') return (u, v) => (Math.floor(v * 8.6) % 2 ? white : null);
  if (kind === 'plaid')
    return (u, v) => {
      const a = Math.floor(u * 14) % 2;
      const b = Math.floor(v * 8.6) % 2;
      return a && b ? shade(main, 0.52) : a || b ? shade(main, 0.76) : null;
    };
  if (kind === 'dots')
    return (u, v, g) => {
      const n = g === SLEEVE ? 2 : 1;
      const c = Math.floor((u * g.userData.cols) / n);
      const r = Math.floor((v * g.userData.rows) / (n * 2));
      return r % 2 === 0 && c % 4 === r % 4 ? white : null;
    };
  if (kind === 'tiedye') {
    const cs = ['yellow', 'sky', 'purple', 'lime', 'pink', 'orange'].map((k) => CLOTH[k][0]);
    return (u, v) => {
      const d = Math.hypot((u - 0.5) * 3.2, v - 0.52) * 7 + Math.atan2(v - 0.52, (u - 0.5) * 3.2) * 0.9;
      return cs[((Math.floor(d) % 6) + 6) % 6];
    };
  }
  if (kind === 'camo') {
    const cs = [null, shade(main, 0.68), CLOTH.khaki[0], CLOTH.brownc[0]];
    return (u, v) => {
      const n = Math.sin(u * 21 + v * 5) + Math.sin(v * 13 - u * 9) + Math.sin(u * 34 + v * 17) * 0.5;
      return cs[n > 1 ? 2 : n < -1 ? 3 : n < -0.1 ? 1 : 0];
    };
  }
  return accent ? null : null;
}

// Chest prints and numbers
const prints = new Map();
function printTexture(kind, color, edge) {
  const key = `${kind}|${color}|${edge}`;
  if (prints.has(key)) return prints.get(key);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  c.translate(64, 64);
  c.fillStyle = color;
  c.strokeStyle = edge;
  c.lineWidth = 8;
  c.lineJoin = 'round';
  const path = () => {
    c.stroke();
    c.fill();
  };
  c.beginPath();
  if (typeof kind === 'number') {
    c.font = '700 104px "Fredoka", "Arial Rounded MT Bold", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 14;
    c.strokeText(String(kind), 0, 7, 118);
    c.fillText(String(kind), 0, 7, 118);
  } else if (kind === 'bolt') {
    [
      [14, -52],
      [-28, 8],
      [-3, 8],
      [-14, 52],
      [30, -10],
      [4, -10],
    ].forEach(([x, y]) => c.lineTo(x, y));
    c.closePath();
    path();
  } else if (kind === 'heart') {
    c.moveTo(0, 44);
    c.bezierCurveTo(-64, 4, -44, -52, 0, -20);
    c.bezierCurveTo(44, -52, 64, 4, 0, 44);
    path();
  } else if (kind === 'rocket') {
    c.moveTo(0, -54);
    c.quadraticCurveTo(26, -20, 18, 28);
    c.lineTo(34, 46);
    c.lineTo(0, 34);
    c.lineTo(-34, 46);
    c.lineTo(-18, 28);
    c.quadraticCurveTo(-26, -20, 0, -54);
    path();
    c.beginPath();
    c.arc(0, -12, 8, 0, 7);
    c.fillStyle = edge;
    c.fill();
  } else if (kind === 'paw') {
    for (const [x, y, r] of [
      [0, 18, 25],
      [-33, -12, 11],
      [-12, -32, 11],
      [12, -32, 11],
      [33, -12, 11],
    ]) {
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      path();
    }
  } else if (kind === 'dino') {
    c.moveTo(-46, 32);
    c.quadraticCurveTo(-34, -14, 6, -16);
    c.quadraticCurveTo(8, -46, 34, -42);
    c.quadraticCurveTo(54, -38, 48, -22);
    c.lineTo(28, -18);
    c.quadraticCurveTo(34, 10, 22, 34);
    c.lineTo(8, 34);
    c.lineTo(2, 20);
    c.lineTo(-12, 20);
    c.lineTo(-14, 34);
    c.closePath();
    path();
  } else {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 24 : 52;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    path();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.userData.shared = true;
  const m = patch(
    new THREE.MeshLambertMaterial({
      map: t,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      depthWrite: false,
    }),
    'char',
  );
  m.userData.shared = true;
  prints.set(key, m);
  return m;
}
/** A patch wrapped around the chest (a piece of a cylinder). */
const WRAP = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true, -0.5, 1);
WRAP.userData.shared = true;

const hairCache = new Map();
function hairFor(sp, R, hc, hat, fav) {
  const style = STYLE_ALIASES[sp.hairStyle] || sp.hairStyle || 'side part';
  const variant = sp.seed % 3;
  const key = [style, sp.hair[0], sp.dye && sp.dye.color[0], R.toFixed(3), hat, variant, fav].join('|');
  if (!hairCache.has(key)) {
    const [base, dark, light] = sp.hair;
    hairCache.set(
      key,
      buildHair(style, {
        R,
        hc,
        color: base,
        dark: mix(base, dark, 0.75),
        light: mix(base, light, 0.5),
        accent: sp.dye ? sp.dye.color[0] : null,
        skin: sp.skin[0],
        fav,
        hat,
        seed: variant * 97 + 13,
      }),
    );
    if (hairCache.size > 200) hairCache.delete(hairCache.keys().next().value);
  }
  return hairCache.get(key);
}

const C1 = [1, 1, 1];
const Z3 = [0, 0, 0];

/** One shoe on a leg whose ankle is at the origin; the ground is at y = -h. */
function shoe(b, sp, h, f, lr, sd) {
  const up = sp.shoeUpper[0];
  const sole = sp.sole[0];
  const type = sp.shoe;
  const tall = type === 'rain' || type === 'boots';
  const y = -h;
  const w = 0.082 * f;
  const zc = 0.042 * f;
  const ink = shade(up, 0.8);
  // sole: a fat rounded slab
  b.add(
    ORB,
    type === 'lightup' ? '#2f3350' : sole,
    [0, y + 0.028 * f, zc],
    Z3,
    [w * 1.1, 0.03 * f, 0.142 * f],
    null,
    'char',
  );
  b.add(
    CYL,
    type === 'lightup' ? '#2f3350' : sole,
    [0, y + 0.017 * f, zc],
    Z3,
    [w * 1.06, 0.034 * f, 0.138 * f],
    null,
    'char',
  );
  if (type === 'lightup')
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.sphere(
        0.014 * f,
        ['#9bff3b', '#ff7eb6', '#74c0f2', '#ffd23f'][i % 4],
        Math.sin(a) * w * 1.08,
        y + 0.028 * f,
        zc + Math.cos(a) * 0.138 * f,
        C1,
        { mat: 'char' },
      );
    }
  // toe and heel
  b.add(ORB, up, [0, y + 0.052 * f, zc + 0.034 * f], Z3, [w, 0.056 * f, 0.1 * f], null, 'char');
  b.add(ORB, up, [0, y + 0.066 * f, zc - 0.058 * f], Z3, [w * 0.92, 0.07 * f, 0.074 * f], null, 'char');
  if (type === 'slip') {
    b.add(
      ORB,
      sp.skin[0],
      [0, y + 0.086 * f, zc - 0.012 * f],
      Z3,
      [w * 0.66, 0.036 * f, 0.062 * f],
      null,
      'char',
    );
  } else if (tall) {
    const top = Math.min(h * 0.96, 0.2 * f);
    b.cyl(lr * 1.34, lr * 1.18, top - 0.05 * f, up, 0, y + 0.05 * f, -0.004, { mat: 'char' });
    b.add(
      TORUS,
      type === 'rain' ? shade(up, 1.12) : ink,
      [0, y + top, -0.004],
      [Math.PI / 2, 0, 0],
      [lr * 1.3, lr * 1.3, 0.05],
      null,
      'char',
    );
  } else {
    // tongue and laces
    b.add(
      ORB,
      ink,
      [0, y + 0.1 * f, zc - 0.012 * f],
      [-0.5, 0, 0],
      [w * 0.56, 0.028 * f, 0.056 * f],
      null,
      'char',
    );
    for (let i = 0; i < 2; i++)
      b.add(
        LIMB,
        up === CLOTH.white[0] ? sole : '#ffffff',
        [0, y + (0.116 - i * 0.02) * f, zc + (0.004 + i * 0.03) * f],
        [0, 0, Math.PI / 2],
        [0.007 * f, w * 0.56, 0.007 * f],
        null,
        'char',
      );
    if (type === 'high') {
      b.cyl(lr * 1.16, lr * 1.12, 0.055 * f, up, 0, y + 0.095 * f, -0.006, { mat: 'char' });
      b.sphere(0.022 * f, sole, sd * lr * 1.05, y + 0.11 * f, -0.01, [0.5, 1, 1], { mat: 'char' });
    }
  }
}

/** Builds every part of a character. Returns the merged geometry and where the joints are. */
function assemble(sp, fav) {
  const D = BANDS[sp.band] || BANDS.g34;
  const H = D.H * sp.f;
  const k = H / 1.3;
  const W = 1 + (sp.build.w - 1) * 1.7;
  const R = (H * D.head) / 1.9;
  const belowChin = H - R * 1.9 + 0.035 * k;
  const adult = sp.band === 'adult';
  const legLen = belowChin * (adult ? 0.5 : sp.band === 'g78' ? 0.47 : sp.band === 'g56' ? 0.45 : 0.42);
  const torsoLen = belowChin - legLen;
  const rx = D.rx * W * (0.5 + 0.5 * sp.f);
  const rz = rx * (sp.build.belly ? 0.92 : 0.8);
  const ar = D.arm * Math.sqrt(W);
  const lr = D.leg * Math.sqrt(W);
  const legX = rx * 0.46;
  const armLen = torsoLen * (adult ? 0.84 : 0.76);
  const shoulderY = torsoLen * 0.77;
  const sf = D.shoe * (0.6 + 0.4 * sp.f);

  const skin = sp.skin[0];
  const main = sp.main[0];
  const second = sp.second[0];
  const accent = sp.accent[0];
  const top = sp.top;
  const acc = sp.acc;
  const has = (a) => acc.some((x) => x.startsWith(a));
  const white = CLOTH.white[0];
  const bottomC = sp.bottomColor[0];
  const pat = patternFn(sp.pattern, main, accent);

  // what the body, sleeves and collar are made of
  const long = [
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
  ].includes(top);
  const inner = { vest: second, cardigan: second, suit: white, labcoat: second, tie: white }[top];
  const bodyC = top === 'raglan' ? white : top === 'tie' ? white : main;
  const sleeveC = top === 'vest' ? second : top === 'tie' ? white : main;
  const collarC =
    {
      tee: sp.main[1],
      raglan: main,
      jersey: second,
      tank: sp.main[1],
      overalls: sp.main[1],
      longsleeve: sp.main[1],
    }[top] || sp.main[1];

  const parts = []; // [builder, bone]
  const part = (bone) => {
    const b = new Builder('char');
    parts.push([b, bone]);
    return b;
  };

  // body
  const b = part('body');
  const T = sp.build.belly ? BELLY : TORSO;
  b.add(PELVIS, top === 'overalls' ? CLOTH.denim[0] : bottomC, [0, -0.045 * k, 0], Z3, [
    rx * 0.95,
    torsoLen * 0.3,
    rz * 0.95,
  ]);
  const hem =
    torsoLen *
    (['hoodie', 'dino', 'windbreaker', 'track'].includes(top) ? 0.05 : top === 'labcoat' ? -0.2 : 0.09);
  const cloth = tiles(T, (u, v) => {
    const f = Math.abs(u - 0.5); // 0 = front middle, 0.25 = side
    if (top === 'jersey') return Math.abs(f - 0.25) < 0.03 && v < 0.72 ? second : null;
    if (['cardigan', 'suit', 'labcoat'].includes(top)) {
      const open = top === 'suit' ? 0.015 + Math.max(0, v - 0.36) * 0.17 : 0.03 + v * 0.07;
      if (f < open) return inner;
      if (f < open + 0.035) return shade(main, 0.86);
      return null;
    }
    if (top === 'vest') {
      if (v > 0.5 && f < (v - 0.5) * 0.26) return second;
      if (v < 0.12) return shade(main, 0.84);
      return null;
    }
    if (top === 'scrubs' && v > 0.7 && f < (v - 0.7) * 0.3) return shade(skin, 1);
    if (top === 'windbreaker' || top === 'track') {
      if (f < 0.016) return shade(main, 0.6);
      if (v > 0.56) return top === 'track' && v > 0.66 ? null : second;
      if (v < 0.1) return shade(main, 0.8);
      return null;
    }
    if (top === 'hoodie' || top === 'dino' || top === 'longsleeve') {
      if (v < 0.12) return shade(main, 0.84);
      if (top !== 'longsleeve' && v > 0.17 && v < 0.42 && f < 0.13) return shade(main, 0.9);
    }
    if (top === 'polo' && f < 0.03 && v > 0.62) return shade(main, 0.82);
    return pat && top !== 'raglan' ? pat(u, v, T) : null;
  });
  b.add(T, bodyC, [0, hem, 0], Z3, [rx, torsoLen - hem, rz], cloth);
  // neck and collar
  b.cyl(R * 0.34, R * 0.38, torsoLen * 0.2, skin, 0, torsoLen * 0.88, 0);
  const ring = (c, r, y, fat = 0.2, tilt = 0.12) =>
    b.add(
      TORUS,
      c,
      [0, torsoLen * y, rz * 0.02],
      [Math.PI / 2 + tilt, 0, 0],
      [rx * r, rz * r * 1.05, fat * k],
    );
  if (top === 'hoodie' || top === 'dino') {
    b.add(
      ORB,
      shade(main, 0.92),
      [0, torsoLen * 0.93, -rz * 0.72],
      [0.5, 0, 0],
      [rx * 0.78, torsoLen * 0.2, rz * 0.62],
    );
    ring(shade(main, 0.92), 0.58, 0.93, 0.24, 0.3);
    for (const sd of [-1, 1]) {
      b.add(
        LIMB,
        white,
        [sd * rx * 0.24, torsoLen * 0.79, rz * 0.93],
        [-0.12, 0, 0],
        [0.006 * k, torsoLen * 0.12, 0.006 * k],
      );
      b.sphere(0.01 * k, white, sd * rx * 0.24, torsoLen * 0.7, rz * 0.98);
    }
  } else if (top === 'polo' || top === 'tie' || top === 'suit' || top === 'vest') {
    const c = top === 'polo' ? sp.main[1] : top === 'vest' ? second : white;
    ring(c, 0.5, 0.95, 0.17);
    for (const sd of [-1, 1])
      b.add(
        BOX,
        c,
        [sd * rx * 0.2, torsoLen * 0.93, rz * 0.55],
        [-0.85, sd * 0.35, sd * 0.45],
        [rx * 0.32, torsoLen * 0.12, 0.014 * k],
      );
  } else if (top === 'tank') {
    ring(sp.main[1], 0.56, 0.92, 0.12);
  } else ring(collarC, 0.52, 0.94, top === 'jersey' ? 0.13 : 0.11);
  if (top === 'tie' || top === 'suit') {
    const tie = top === 'tie' ? main : second === white ? accent : second;
    b.add(ORB, tie, [0, torsoLen * 0.87, rz * 0.8], Z3, [rx * 0.13, torsoLen * 0.05, 0.02 * k]);
    b.add(BOX, tie, [0, torsoLen * 0.62, rz * 0.985], [-0.1, 0, 0], [rx * 0.24, torsoLen * 0.44, 0.014 * k]);
  }
  if (['cardigan', 'labcoat', 'suit', 'polo'].includes(top))
    for (let i = 0; i < (top === 'polo' ? 2 : 3); i++) {
      const y = top === 'polo' ? 0.8 - i * 0.11 : 0.42 - i * 0.13;
      const X = top === 'polo' ? 0 : rx * 0.3;
      b.sphere(
        0.011 * k,
        top === 'labcoat' ? '#b9c3cf' : top === 'polo' ? white : accent,
        X,
        torsoLen * y,
        rz * (top === 'polo' ? 0.96 : 1.03),
      );
    }
  if (top === 'overalls') {
    const den = CLOTH.denim[0];
    const bib = tube([
      [1.03, 0],
      [1.09, 0.02],
      [1.08, 0.5],
      [1.05, 1],
      [0.98, 1.01],
    ]);
    // the bib is the front third of a tube; the rest is only a waistband
    b.add(bib, den, [0, torsoLen * 0.08, 0], Z3, [rx, torsoLen * 0.24, rz]);
    b.add(BOX, den, [0, torsoLen * 0.5, rz * 0.96], [-0.03, 0, 0], [rx * 1.12, torsoLen * 0.44, 0.05 * k]);
    b.add(
      BOX,
      shade(den, 0.84),
      [0, torsoLen * 0.52, rz * 0.96 + 0.027 * k],
      [-0.03, 0, 0],
      [rx * 0.6, torsoLen * 0.2, 0.012 * k],
    );
    for (const sd of [-1, 1]) {
      const x = sd * rx * 0.44;
      b.add(
        HALF_TORUS,
        den,
        [x, torsoLen * 0.7, 0],
        [0, Math.PI / 2, 0],
        [rz * 0.93, torsoLen * 0.3, 0.13 * k],
      );
      b.add(BOX, den, [x, torsoLen * 0.48, -rz * 0.99], [0, 0, 0], [0.036 * k, torsoLen * 0.44, 0.02 * k]);
      b.sphere(0.017 * k, '#ffcf3d', x, torsoLen * 0.68, rz * 0.96 + 0.034 * k, [1, 1, 0.6]);
    }
  }
  if (top === 'dino')
    for (let i = 0; i < 4; i++)
      b.cone(0.032 * k, 0.075 * k, accent, 0, torsoLen * (0.74 - i * 0.19), -rz * (0.98 + (i ? 0.03 : 0)), {
        rot: [-1.45, 0, 0],
      });
  if (sp.bottom === 'skirt')
    b.add(
      SKIRT,
      bottomC,
      [0, -legLen * 0.44, 0],
      Z3,
      [rx * 0.98, legLen * 0.44 + torsoLen * 0.12, rz * 0.98],
      tiles(SKIRT, (u) => (Math.floor(u * 18) % 2 ? shade(bottomC, 0.88) : null)),
    );
  if (top === 'labcoat')
    b.add(
      SKIRT,
      main,
      [0, -legLen * 0.4, -0.004],
      Z3,
      [rx * 1.0, legLen * 0.42, rz * 1.04],
      tiles(SKIRT, (u) => (Math.abs(u - 0.5) < 0.03 ? bottomC : null)),
    );
  // worn things
  if (has('giant backpack')) {
    b.rbox(rx * 1.7, torsoLen * 0.95, 0.17 * k, shade(accent, 0.92), 0, torsoLen * 0.03, -rz - 0.075 * k);
    b.rbox(rx * 1.2, torsoLen * 0.4, 0.07 * k, shade(accent, 0.76), 0, torsoLen * 0.1, -rz - 0.175 * k);
    for (const sd of [-1, 1])
      b.add(
        HALF_TORUS,
        shade(accent, 0.7),
        [sd * rx * 0.56, torsoLen * 0.55, 0],
        [0, Math.PI / 2, 0],
        [rz * 1.02, torsoLen * 0.42, 0.13 * k],
      );
  }
  if (has('superhero cape')) {
    b.add(
      BOX,
      '#e63946',
      [0, torsoLen * 0.3, -rz * 1.18],
      [0.14, 0, 0],
      [rx * 2.05, torsoLen + legLen * 0.62, 0.022],
    );
    ring('#e63946', 0.58, 0.95, 0.22);
  }
  if (has('fanny pack')) {
    ring('#2f3350', 1.03, 0.13, 0.1, 0);
    b.rbox(rx * 0.95, torsoLen * 0.2, 0.075 * k, '#ff7eb6', 0, torsoLen * 0.05, rz * 1.12);
  }
  if (has('scarf')) {
    ring(has('scarf (') ? '#f4774f' : accent, 0.66, 0.97, 0.42);
    b.rbox(
      rx * 0.34,
      torsoLen * 0.42,
      0.03 * k,
      has('scarf (') ? '#f4774f' : accent,
      rx * 0.34,
      torsoLen * 0.46,
      rz * 0.98,
    );
  }
  if (has('bandana')) {
    ring('#e63946', 0.58, 0.96, 0.24);
    b.add(
      ORB,
      '#e63946',
      [0, torsoLen * 0.88, rz * 0.8],
      [0.3, 0, 0],
      [rx * 0.38, torsoLen * 0.1, 0.03 * k],
    );
  }
  if (has('whistle')) {
    ring('#2f3350', 0.6, 0.9, 0.06, 0.55);
    b.sphere(0.024 * k, '#ffcf3d', 0, torsoLen * 0.62, rz * 1.06, [1.1, 0.8, 0.6]);
  }
  if (has('bowtie'))
    for (const sd of [-1, 1])
      b.add(
        ORB,
        accent,
        [sd * rx * 0.17, torsoLen * 0.88, rz * 0.8],
        [0, 0, sd * 0.25],
        [rx * 0.17, torsoLen * 0.06, 0.022],
      );
  if (has('stethoscope')) {
    ring('#43506b', 0.62, 0.88, 0.09, 0.6);
    b.sphere(0.024 * k, '#c9d1d9', 0, torsoLen * 0.55, rz * 1.04, [1, 1, 0.5]);
  }
  if (has('badge')) b.box(0.05 * k, 0.065 * k, 0.012, '#ffffff', rx * 0.5, torsoLen * 0.56, rz * 0.98);

  // head
  const hc = R * 0.85; // middle of the head above the neck joint
  const h = part('head');
  h.add(HEAD, skin, [0, hc, 0], Z3, [R, R, R]);
  const blush = mix(skin, sp.skin[2], 0.55);
  for (const sd of [-1, 1]) {
    h.add(
      ORB,
      skin,
      [sd * R * 0.985, hc - R * 0.06, -R * 0.02],
      [0, sd * 0.25, 0],
      [R * 0.13, R * 0.235, R * 0.19],
    );
    h.add(
      ORB,
      blush,
      [sd * R * 1.055, hc - R * 0.07, R * 0.03],
      [0, sd * 0.4, 0],
      [R * 0.08, R * 0.15, R * 0.11],
    );
  }
  h.add(ORB, mix(skin, sp.skin[2], 0.42), [0, hc - R * 0.19, R * 0.965], Z3, [
    R * 0.115,
    R * 0.085,
    R * 0.085,
  ]);
  const hat =
    has('baseball cap') || has('ball cap')
      ? 'cap'
      : has('backwards cap')
        ? 'backwards cap'
        : has('beanie')
          ? 'beanie'
          : has('bucket hat')
            ? 'bucket hat'
            : null;
  const hatC = hat === 'bucket hat' && sp.id !== 'PLAYER' ? '#d9bf86' : accent;
  const hatC2 = hat === 'beanie' ? white : hatC === CLOTH.white[0] ? CLOTH.red[0] : CLOTH.white[0];
  if (hat) addHat(h, hat, R, hc, hatC, hatC2, sp.hair[0]);
  const topper = has('viking helmet') || has('top hat');
  const hg = hairFor(sp, R, hc, hat || (topper ? 'beanie' : null), accent);
  if (hg) h.add(hg, '#ffffff', Z3, Z3, C1, (x, y, z, i) => hg.userData.cols[i]);
  const bulk = hairBulk(sp.hairStyle);
  const hband = (c, y, r, tall, tilt = -0.1) =>
    h.add(CYL, c, [0, hc + R * y, 0], [tilt, 0, 0], [r, R * tall, r * 0.98]);
  if (has('viking helmet')) {
    h.add(ORB, '#c4ced8', [0, hc + R * 0.36, 0], Z3, [R * 1.16, R * 0.86, R * 1.14]);
    hband('#9a6b43', 0.38, R * 1.18, 0.16, 0);
    for (const sd of [-1, 1])
      h.cone(R * 0.2, R * 0.75, '#fff6de', sd * R * 1.2, hc + R * 0.5, 0, { rot: [0, 0, -sd * 0.5] });
  }
  if (has('top hat')) {
    h.cyl(R * 1.42, R * 1.42, R * 0.07, '#34303f', 0, hc + R * 0.56, 0);
    h.cyl(R * 0.98, R * 0.92, R * 1.05, '#34303f', 0, hc + R * 0.6, 0);
    h.cyl(R * 0.95, R * 0.95, R * 0.2, '#e63946', 0, hc + R * 0.63, 0);
  }
  if (has('sweatband') && hat !== 'beanie' && hat !== 'bucket hat')
    h.add(
      TORUS,
      accent,
      [0, hc + R * 0.4, 0],
      [Math.PI / 2 - 0.12, 0, 0],
      [R * bulk * 0.97, R * bulk * 0.95, R * 0.62],
    );
  if (has('headphones')) {
    const r = hat ? 1.16 : bulk + 0.05;
    h.add(HALF_TORUS, '#34303f', [0, hc, 0], Z3, [R * r, R * (r + 0.02), R * 0.5]);
    for (const sd of [-1, 1]) {
      h.add(ORB, accent, [sd * R * 1.12, hc - R * 0.05, 0], Z3, [R * 0.16, R * 0.32, R * 0.32]);
      h.add(ORB, '#34303f', [sd * R * 1.2, hc - R * 0.05, 0], Z3, [R * 0.12, R * 0.22, R * 0.22]);
    }
  }
  const lens = (y, r, fc, fat, k2 = 1.03) => {
    for (const sd of [-1, 1]) {
      const a = sd * 0.35;
      h.add(
        TORUS,
        fc,
        [Math.sin(a) * R * k2, hc + R * y, Math.cos(a) * R * 0.97 * k2],
        [0, a, 0],
        [R * r, R * r * 1.08, R * fat],
      );
      h.add(
        LIMB,
        fc,
        [sd * R * 0.88, hc + R * (y + 0.04), R * 0.46],
        [Math.PI / 2, 0, sd * 0.42],
        [R * 0.022, R * 0.56, R * 0.022],
      );
    }
    h.add(
      LIMB,
      fc,
      [0, hc + R * (y + 0.05), R * 0.99 * k2],
      [0, 0, Math.PI / 2],
      [R * 0.024, R * 0.13, R * 0.024],
    );
  };
  if (has('glasses')) lens(0.0, 0.235, sp.seed % 2 ? '#33283a' : '#c23b4b', 0.12);
  if (has('sport goggles')) {
    lens(0.0, 0.25, accent, 0.24);
    h.add(
      TORUS,
      '#34303f',
      [0, hc + R * 0.02, -R * 0.02],
      [Math.PI / 2, 0, 0],
      [R * 1.05, R * 1.02, R * 0.28],
    );
  }
  if (has('goggles up')) {
    lens(0.52, 0.2, '#34303f', 0.24, 0.98 * bulk);
    for (const sd of [-1, 1])
      h.add(ORB, '#8fd3ff', [sd * R * 0.33, hc + R * 0.52, R * 0.9 * bulk], Z3, [
        R * 0.17,
        R * 0.18,
        R * 0.06,
      ]);
  }
  if (has('star earrings'))
    for (const sd of [-1, 1]) h.sphere(R * 0.075, '#ffcf3d', sd * R * 1.02, hc - R * 0.33, R * 0.02);
  if (has('hearing aids'))
    for (const sd of [-1, 1]) h.sphere(R * 0.085, '#6ec6ff', sd * R * 1.08, hc + R * 0.08, -R * 0.12);

  // arms: shoulder at the origin, hanging down
  const ua = armLen * 0.5;
  const fa = armLen - ua;
  const hr = ar * 1.36;
  const sleevePat = pat
    ? tiles(SLEEVE, (u, v) => pat(u, v * (sp.pattern === 'dots' ? 1 : 0.5), SLEEVE))
    : null;
  for (const sd of [-1, 1]) {
    const s = sd < 0 ? 'L' : 'R';
    const u = part(`arm${s}`);
    const f = part(`fore${s}`);
    const limbC = long ? sleeveC : skin;
    const sr = ar * (long ? 1.28 : 1);
    if (!(top === 'tank')) {
      if (long) {
        u.add(ORB, sleeveC, [0, -ar * 0.1, 0], Z3, [sr * 1.04, sr * 1.04, sr * 1.04]);
        u.add(LIMB, sleeveC, [0, -ua * 0.5, 0], Z3, [sr, ua, sr]);
      } else {
        u.add(
          SLEEVE,
          sleeveC,
          [0, -ua * 0.86, 0],
          Z3,
          [ar * 1.55, ua * 0.86 + ar * 1.1, ar * 1.5],
          sleevePat ||
            (top === 'jersey' ? tiles(SLEEVE, (q, v) => (v < 0.3 && v > 0.1 ? second : null)) : null),
        );
        u.add(LIMB, skin, [0, -ua * 0.6, 0], Z3, [ar, ua * 0.8, ar]);
      }
    } else {
      u.add(ORB, skin, [0, 0, 0], Z3, [ar * 1.12, ar * 1.12, ar * 1.12]);
      u.add(LIMB, skin, [0, -ua * 0.5, 0], Z3, [ar, ua, ar]);
    }
    f.add(LIMB, limbC, [0, -fa * 0.46, 0], Z3, [sr * 0.96, fa * 0.82, sr * 0.96]);
    if ((top === 'windbreaker' || top === 'track') && long)
      f.add(LIMB, second, [sd * sr * 0.62, -fa * 0.42, 0], Z3, [sr * 0.45, fa * 0.7, sr * 0.45]);
    if (long)
      f.add(
        TORUS,
        shade(sleeveC, 0.82),
        [0, -fa * 0.94, 0],
        [Math.PI / 2, 0, 0],
        [sr * 0.88, sr * 0.88, 0.16 * k],
      );
    if (acc.some((x) => x.startsWith('rolled-up')) && long)
      f.add(TORUS, shade(sleeveC, 0.9), [0, -fa * 0.2, 0], [Math.PI / 2, 0, 0], [sr, sr, 0.3 * k]);
    // mitten hand with a thumb
    f.add(ORB, skin, [0, -fa - hr * 0.62, 0.004], Z3, [hr * 0.88, hr, hr * 0.96]);
    f.add(
      ORB,
      skin,
      [-sd * hr * 0.42, -fa - hr * 0.36, hr * 0.74],
      [0.5, 0, 0],
      [hr * 0.36, hr * 0.52, hr * 0.36],
    );
    if (sd < 0 && has('friendship bracelets'))
      ['#ff7eb6', '#74c0f2', '#ffd23f'].forEach((c, i) =>
        f.add(
          TORUS,
          c,
          [0, -fa * (0.92 - i * 0.12), 0],
          [Math.PI / 2, 0, 0],
          [ar * 0.96, ar * 0.96, 0.13 * k],
        ),
      );
    if (sd > 0 && has('cast'))
      f.add(LIMB, '#ffffff', [0, -fa * 0.5, 0], Z3, [ar * 1.34, fa * 0.62, ar * 1.34], (x, y, z) =>
        Math.sin(x * 9 + y * 31) > 0.9 ? '#3a86ff' : Math.sin(z * 11 - y * 23) > 0.94 ? '#e63946' : null,
      );
    if (sd > 0 && (has('note') || has('clipboard') || has('book'))) {
      const bk = has('book');
      f.add(
        BOX,
        bk ? '#c23b4b' : '#a5713f',
        [0, -fa - hr * 0.9, hr * 1.1],
        [0.1, 0, 0],
        [0.17 * k, 0.21 * k, bk ? 0.045 : 0.014],
      );
      f.add(
        BOX,
        '#fffdf6',
        [0, -fa - hr * 0.95, hr * 1.1 + (bk ? 0.002 : 0.012)],
        [0.1, 0, 0],
        [0.15 * k, 0.17 * k, bk ? 0.042 : 0.01],
      );
    }
  }

  // legs: hip at the origin
  const th = legLen * 0.45;
  const ankleH = 0.075 * sf;
  const sh = legLen - th - ankleH;
  const bot = sp.bottom;
  const shorts =
    ['shorts', 'cargo', 'bball'].includes(bot) || (bot === 'overall' && sp.seed % 2 === 0 && !adult);
  const stripe =
    ['track', 'bball'].includes(bot) || (sp.kit && bot === 'shorts')
      ? bottomC === white || second === bottomC
        ? main
        : second === main
          ? white
          : second
      : null;
  const sock = has('lucky socks') ? '#ff4d94' : sp.kit ? main : white;
  for (const sd of [-1, 1]) {
    const s = sd < 0 ? 'L' : 'R';
    const u = part(`leg${s}`);
    const f = part(`shin${s}`);
    const legC = bot === 'overall' ? CLOTH.denim[0] : bottomC;
    const side = tiles(SLEEVE, (q) =>
      stripe && Math.abs(q - (sd > 0 ? 0.75 : 0.25)) < 0.05 ? stripe : null,
    );
    if (shorts) {
      const len = th * (bot === 'bball' ? 1.12 : bot === 'cargo' ? 1.05 : 0.94);
      u.add(SLEEVE, legC, [0, -len, 0], Z3, [lr * 1.36, len + lr * 0.55, lr * 1.34], side);
      if (bot === 'cargo')
        u.rbox(0.03 * k, 0.07 * k, 0.075 * k, shade(legC, 0.86), sd * lr * 1.32, -len * 0.82, 0);
      u.add(LIMB, skin, [0, -th * 0.72, 0], Z3, [lr * 0.84, th * 0.56, lr * 0.84]);
    } else if (bot === 'skirt') u.add(LIMB, sp.leggings[0], [0, -th * 0.5, 0], Z3, [lr * 0.9, th, lr * 0.9]);
    else {
      const fat = bot === 'leggings' ? 0.96 : 1.2;
      u.add(LIMB, legC, [0, -th * 0.5, 0], Z3, [lr * fat, th, lr * fat]);
    }
    if (shorts || bot === 'skirt') {
      const c = bot === 'skirt' ? sp.leggings[0] : skin;
      f.add(LIMB, c, [0, -sh * 0.45, 0], Z3, [lr * 0.8, sh, lr * 0.8]);
      if (sp.shoe !== 'slip' && bot !== 'skirt') {
        const tall = has('lucky socks') || sp.kit ? 0.86 : 0.42;
        f.add(
          LIMB,
          sock,
          [0, -sh - ankleH * 0.4 + sh * tall * 0.5, 0],
          Z3,
          [lr * 0.87, sh * tall, lr * 0.87],
          sp.kit ? (x, y) => (y > 0.3 ? second : null) : null,
        );
      }
    } else {
      const fat = bot === 'leggings' ? 0.86 : bot === 'track' ? 1.12 : 1.16;
      f.add(
        SLEEVE,
        legC,
        [0, -sh - ankleH * 0.2, 0],
        Z3,
        [lr * fat, sh + ankleH * 0.2 + lr * 0.6, lr * fat],
        stripe
          ? side
          : bot === 'jeans' || bot === 'overall'
            ? tiles(SLEEVE, (q, v) => (v < 0.2 ? mix(legC, '#ffffff', 0.3) : null))
            : null,
      );
      f.add(ORB, legC, [0, 0, 0], Z3, [lr * fat, lr * fat, lr * fat]);
    }
    if (has('knee pads'))
      f.add(ORB, '#2f3350', [0, -lr * 0.1, lr * 0.42], Z3, [lr * 0.95, lr * 0.9, lr * 0.7]);
    if (sd > 0 && has('band-aid') && shorts)
      f.add(BOX, '#ffd3a1', [0, -lr * 0.2, lr * 0.82], [0, 0, 0.5], [lr * 1.2, lr * 0.4, 0.014]);
    const foot = new Builder('char');
    shoe(foot, sp, ankleH, sf, lr, sd);
    foot.shift = -sh;
    parts.push([foot, `shin${s}`]);
  }

  // joints (parent, position)
  const joints = {
    body: [null, [0, legLen, 0]],
    head: ['body', [0, torsoLen * 0.945, 0]],
    armL: ['body', [-(rx * 0.8 + ar * 0.3), shoulderY, 0]],
    armR: ['body', [rx * 0.8 + ar * 0.3, shoulderY, 0]],
    foreL: ['armL', [0, -ua, 0]],
    foreR: ['armR', [0, -ua, 0]],
    legL: [null, [-legX, legLen, 0]],
    legR: [null, [legX, legLen, 0]],
    shinL: ['legL', [0, -th, 0]],
    shinR: ['legR', [0, -th, 0]],
  };
  const names = Object.keys(joints);
  const world = {};
  for (const n of names) {
    const [p, at] = joints[n];
    world[n] = p ? at.map((v, i) => v + world[p][i]) : at;
  }
  // merge every part, each tied to its joint
  const geos = parts.map(([q, bone]) => {
    const g = q.geometry();
    const o = world[bone];
    g.translate(o[0], o[1] + (q.shift || 0), o[2]);
    return { g, i: names.indexOf(bone) };
  });
  let n = 0;
  let ni = 0;
  for (const { g } of geos) {
    n += g.attributes.position.count;
    ni += g.index.count;
  }
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const si = new Uint8Array(n * 4);
  const sw = new Float32Array(n * 4);
  const idx = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let o = 0;
  let oi = 0;
  for (const { g, i } of geos) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    const c = g.attributes.position.count;
    for (let q = 0; q < c; q++) {
      si[(o + q) * 4] = i;
      sw[(o + q) * 4] = 1;
    }
    const a = g.index.array;
    for (let q = 0; q < a.length; q++) idx[oi++] = a[q] + o;
    o += c;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geom.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geom.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geom.setIndex(new THREE.BufferAttribute(idx, 1));
  geom.userData.shared = true;

  // chest prints
  const wraps = [];
  const wrap = (kind, color, edge, x, y, size, back) => wraps.push({ kind, color, edge, x, y, size, back });
  if (sp.kit || (top === 'jersey' && sp.number)) {
    const c = second === main ? white : second;
    wrap(Number(sp.number) || 7, c, shade(main, 0.62), 0, 0.42, 0.6, false);
    wrap(Number(sp.number) || 7, c, shade(main, 0.62), 0, 0.42, 0.74, true);
  } else if (
    ['tee', 'longsleeve', 'raglan'].includes(top) &&
    sp.emblem &&
    sp.emblem !== 'none' &&
    !sp.pattern
  ) {
    const lightC = new THREE.Color(bodyC).getHSL({}).l > 0.72;
    const c = lightC ? accent : white;
    wrap(
      sp.emblem,
      c,
      shade(bodyC, lightC ? 0.6 : 0.66),
      0,
      0.44,
      sp.bigEmblem || sp.id !== 'PLAYER' ? 0.52 : 0.4,
      false,
    );
  }
  return {
    geom,
    joints,
    names,
    wraps,
    m: { H, R, hc, legLen, torsoLen, rx, rz, th, sh, k, lr, belly: !!sp.build.belly },
    refs: 0,
  };
}

const models = new Map();
const specKeys = new WeakMap();
function specKey(sp) {
  let k = specKeys.get(sp);
  if (!k) specKeys.set(sp, (k = JSON.stringify(sp)));
  return k;
}
function modelFor(sp) {
  const key = specKey(sp);
  let m = models.get(key);
  if (!m) {
    m = assemble(sp);
    models.set(key, m);
    if (models.size > 90)
      for (const [k, v] of models)
        if (v.refs <= 0 && k !== key) {
          v.geom.dispose();
          models.delete(k);
          break;
        }
  }
  return m;
}

const BLOB = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
BLOB.userData.shared = true;
let blobMat = null;

/**
 * Builds a character. Returns { root, height, update(dt, mode, speed),
 * setTalking(on), dispose() }. opts.uniform = [main, trim, 'pants'?], opts.number.
 */
export function buildCharacter(look, opts = {}) {
  return new Character(opts.spec || specForLook(look, opts), String(look.id || 'x'));
}

// Joint angles a pose sets. Arms and legs swing forward with negative x.
const POSE = [
  'lift',
  'lean',
  'turn',
  'roll',
  'nod',
  'look',
  'tilt',
  'aLx',
  'aLz',
  'aRx',
  'aRz',
  'eL',
  'eR',
  'lLx',
  'lRx',
  'lz',
  'kL',
  'kR',
];

export class Character {
  constructor(sp, id) {
    this.sp = sp;
    const md = modelFor(sp);
    md.refs++;
    this.model = md;
    const bones = {};
    for (const n of md.names) {
      const b = new THREE.Bone();
      b.position.set(...md.joints[n][1]);
      bones[n] = b;
      const p = md.joints[n][0];
      if (p) bones[p].add(b);
    }
    this.bones = bones;
    const root = new THREE.Group();
    const mesh = new THREE.SkinnedMesh(md.geom, matFor('char'));
    mesh.add(bones.body, bones.legL, bones.legR);
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(md.names.map((n) => bones[n])), new THREE.Matrix4());
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, md.m.H * 0.55, 0), md.m.H * 1.1);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    this.mesh = mesh;
    this.root = root;
    // face
    this.faces = faceFor(sp);
    this.faces.refs++;
    this.faceMat = patch(
      new THREE.MeshLambertMaterial({
        map: this.faces.open,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
      'char',
    );
    const face = new THREE.Mesh(FACE, this.faceMat);
    face.position.y = md.m.hc;
    face.scale.setScalar(md.m.R);
    face.renderOrder = 1;
    face.receiveShadow = true;
    bones.head.add(face);
    for (const w of md.wraps) {
      const m = new THREE.Mesh(WRAP, printTexture(w.kind, w.color, w.edge));
      const s = w.size * md.m.rx * 2;
      const r = 1.04 * (md.m.belly ? 1.13 : 1);
      // WRAP spans one radian; squeeze it so the print keeps its shape
      m.scale.set(md.m.rx * r, s * 0.92, md.m.rz * r);
      m.position.y = md.m.torsoLen * w.y;
      if (w.back) m.rotation.y = Math.PI;
      m.receiveShadow = true;
      bones.body.add(m);
    }
    if (!blobMat) {
      blobMat = new THREE.MeshBasicMaterial({
        map: softDot(),
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      });
      blobMat.userData.shared = true;
    }
    const blob = new THREE.Mesh(BLOB, blobMat);
    blob.scale.set(md.m.rx * 4, 1, md.m.rx * 3.4);
    blob.position.y = 0.062;
    root.add(blob);
    this.blob = blob;
    this.height = md.m.H + (hairBulk(sp.hairStyle) - 1) * md.m.R;
    this.headY = md.m.H - md.m.R;
    this.talking = false;
    const seed = hashString(id);
    this.t = (seed % 97) / 7;
    this.phase = this.t;
    this.blinkT = 1 + (seed % 31) / 10;
    this.blink = 0;
    this.lookT = 1 + (seed % 23) / 8;
    this.lookAt = 0;
    this.mode = 'idle';
    this.since = 0;
    this.pose = Object.fromEntries(POSE.map((k) => [k, 0]));
    this.update(0.001, 'idle', 1, true);
  }

  setTalking(on) {
    this.talking = on;
  }

  dispose() {
    this.model.refs--;
    this.faces.refs--;
    this.faceMat.dispose();
    this.mesh.skeleton.dispose();
  }

  /** mode: idle, stand, walk, run, sit, cheer, talk, throw, shoot, kick, swing, catch, block, dive, slide, jump. */
  update(dt, mode = 'idle', speed = 1, snap = false) {
    if (mode !== this.mode) {
      this.mode = mode;
      this.since = 0;
    }
    this.since += dt;
    this.t += dt;
    this._face(dt);
    if (!this.root.visible) return;
    const p = this._target(dt, mode, speed);
    const quick = ['throw', 'shoot', 'kick', 'swing', 'dive', 'block', 'catch', 'slide', 'jump'].includes(
      mode,
    );
    const k = snap ? 1 : 1 - Math.exp(-dt * (quick ? 26 : mode === 'run' || mode === 'walk' ? 20 : 11));
    const o = this.pose;
    for (const n of POSE) o[n] += ((p[n] || 0) - o[n]) * k;
    const b = this.bones;
    const { legLen } = this.model.m;
    b.body.position.y = legLen + o.lift;
    b.body.rotation.set(o.lean, o.turn, o.roll);
    b.head.rotation.set(o.nod, o.look, o.tilt);
    b.armL.rotation.set(o.aLx, 0, -o.aLz);
    b.armR.rotation.set(o.aRx, 0, o.aRz);
    b.foreL.rotation.x = -o.eL;
    b.foreR.rotation.x = -o.eR;
    for (const [leg, shin, x, kn, sd] of [
      [b.legL, b.shinL, o.lLx, o.kL, -1],
      [b.legR, b.shinR, o.lRx, o.kR, 1],
    ]) {
      leg.position.y = legLen + o.lift;
      leg.rotation.set(x, 0, sd * o.lz);
      shin.rotation.x = kn;
    }
    this.blob.visible = o.lift < 0.6;
  }

  _face(dt) {
    this.blinkT -= dt;
    if (this.blinkT <= 0) {
      this.blink = 0.12;
      this.blinkT = 2 + Math.random() * 3.6;
    }
    let map = this.faces.open;
    if (this.blink > 0) {
      this.blink -= dt;
      map = this.faces.blink;
    } else if (
      (this.talking || this.mode === 'talk') &&
      Math.sin(this.t * 17) + Math.sin(this.t * 11.3) > 0.1
    )
      map = talkFace(this.faces);
    else if (this.mode === 'cheer') map = talkFace(this.faces);
    if (this.faceMat.map !== map) this.faceMat.map = map;
  }

  /** The joint angles for a moment of an animation. */
  _target(dt, mode, speed) {
    const m = this.model.m;
    const t = this.t;
    const s = this.since;
    const ease = (a, b2, x) => {
      const q = Math.max(0, Math.min(1, x));
      return a + (b2 - a) * q * q * (3 - 2 * q);
    };
    const p = { aLz: 0.26, aRz: 0.26, eL: 0.22, eR: 0.22, lz: 0.03 };
    if (mode === 'walk' || mode === 'run') {
      const run = mode === 'run';
      this.phase += dt * (run ? 13.5 : 9.4 * Math.max(0.6, speed)) * Math.sqrt(1.3 / m.H);
      const a = Math.sin(this.phase);
      const c = Math.cos(this.phase);
      const amp = run ? 1.0 : 0.58;
      p.lLx = -a * amp - (run ? 0.12 : 0);
      p.lRx = a * amp - (run ? 0.12 : 0);
      p.kL = Math.max(0, -c) * (run ? 1.5 : 0.75) + 0.08;
      p.kR = Math.max(0, c) * (run ? 1.5 : 0.75) + 0.08;
      p.aLx = a * amp * (run ? 1.05 : 0.9);
      p.aRx = -a * amp * (run ? 1.05 : 0.9);
      p.eL = run ? 1.45 : 0.4 + Math.max(0, -a) * 0.35;
      p.eR = run ? 1.45 : 0.4 + Math.max(0, a) * 0.35;
      p.aLz = p.aRz = run ? 0.3 : 0.2;
      p.lift = Math.abs(c) * (run ? 0.075 : 0.032) * m.k - (run ? 0.02 : 0.01);
      p.lean = run ? 0.24 : 0.06;
      p.turn = a * (run ? 0.16 : 0.1);
      p.roll = -c * 0.035;
      p.nod = run ? -0.18 : -0.04;
      p.look = -p.turn * 0.8;
      return p;
    }
    if (mode === 'sit') {
      const seat = 0.46 + m.lr * 0.75;
      p.lift = seat - m.legLen + Math.sin(t * 1.6) * 0.004;
      p.lLx = p.lRx = -1.5;
      p.kL = p.kR = 1.35;
      p.aLx = p.aRx = -0.72;
      p.eL = p.eR = 0.75;
      p.aLz = p.aRz = 0.1;
      p.look = this._glance(dt) * 0.7;
      return p;
    }
    if (mode === 'cheer') {
      const j = Math.sin(t * 8);
      p.lift = Math.max(0, j) * 0.24;
      p.aLx = p.aRx = -0.2;
      p.aLz = 2.65 + Math.sin(t * 16) * 0.16;
      p.aRz = 2.65 - Math.sin(t * 16) * 0.16;
      p.eL = p.eR = 0.3;
      p.kL = p.kR = Math.max(0, j) * 0.9;
      p.lLx = p.lRx = -Math.max(0, j) * 0.4;
      p.nod = -0.2;
      return p;
    }
    if (mode === 'talk') {
      const g = Math.sin(t * 3.1);
      p.aRx = -0.75 + g * 0.3;
      p.eR = 1.2 + Math.sin(t * 4.3) * 0.35;
      p.aRz = 0.3;
      p.aLx = -0.2 - Math.max(0, -g) * 0.4;
      p.eL = 0.5 + Math.max(0, -g) * 0.6;
      p.nod = Math.sin(t * 5.2) * 0.06;
      p.tilt = Math.sin(t * 1.7) * 0.07;
      p.turn = Math.sin(t * 1.3) * 0.08;
      p.lift = Math.abs(Math.sin(t * 5.2)) * 0.006;
      return p;
    }
    if (mode === 'throw') {
      const w = ease(0, 1, s / 0.16);
      const f = ease(0, 1, (s - 0.16) / 0.14);
      p.aRx = -2.7 * w + f * 2.2;
      p.aRz = 0.35;
      p.eR = 1.5 * w - f * 1.2;
      p.aLx = -1.1 * w + f * 1.5;
      p.turn = -0.6 * w + f * 1.1;
      p.lean = f * 0.32 - w * 0.08 + 0.02;
      p.lLx = -0.55 * f - 0.1;
      p.lRx = 0.4 * w;
      p.kR = 0.3;
      return p;
    }
    if (mode === 'shoot' || mode === 'block') {
      const u = ease(0, 1, s / 0.18);
      p.aLx = p.aRx = -2.85 * u;
      p.aLz = p.aRz = 0.12;
      p.eL = p.eR = mode === 'block' ? 0.05 : 0.9 - ease(0, 0.85, (s - 0.14) / 0.14);
      p.lift = Math.sin(Math.min(1, s / 0.5) * Math.PI) * 0.2;
      p.kL = p.kR = 0.25;
      p.nod = -0.28;
      return p;
    }
    if (mode === 'kick') {
      const w = ease(0, 1, s / 0.1);
      const f = ease(0, 1, (s - 0.09) / 0.12);
      p.lRx = 0.85 * w - f * 2.05;
      p.kR = 1.3 * w - f * 1.2;
      p.kL = 0.18;
      p.lean = 0.08 - f * 0.2;
      p.aLx = -0.9 * f - 0.2;
      p.aLz = 0.9;
      p.aRx = 0.8 * f;
      p.aRz = 0.75;
      p.turn = 0.3 * w - 0.5 * f;
      return p;
    }
    if (mode === 'swing') {
      const f = ease(0, 1, s / 0.17);
      p.turn = -0.95 + f * 2.2;
      p.look = 0.8 - f * 1.4;
      p.aLx = p.aRx = -1.35;
      p.aLz = -0.35 + f * 0.7;
      p.aRz = 0.35 - f * 0.9;
      p.eL = 0.4;
      p.eR = 0.8 - f * 0.6;
      p.lLx = -0.3;
      p.lRx = 0.3;
      p.kR = 0.35;
      p.kL = 0.15;
      return p;
    }
    if (mode === 'catch') {
      p.aLx = p.aRx = -1.35;
      p.eL = p.eR = 0.75;
      p.aLz = p.aRz = -0.05;
      p.kL = p.kR = 0.45;
      p.lLx = p.lRx = -0.32;
      p.lift = -0.03;
      return p;
    }
    if (mode === 'dive' || mode === 'slide') {
      const f = ease(0, 1, s / 0.16);
      const dive = mode === 'dive';
      p.lean = dive ? 1.25 * f : -0.85 * f;
      p.lift = -m.legLen * (dive ? 0.4 : 0.62) * f;
      p.lLx = dive ? 1.1 * f : -1.5 * f;
      p.lRx = dive ? 1.25 * f : -1.15 * f;
      p.kR = dive ? 0.2 : 0.7 * f;
      p.aLx = p.aRx = dive ? -2.7 * f : 0.7 * f;
      p.aLz = p.aRz = dive ? 0.2 : 0.8;
      p.nod = dive ? -0.75 * f : 0.4 * f;
      return p;
    }
    if (mode === 'jump') {
      p.lLx = -0.75;
      p.kL = 1.15;
      p.lRx = 0.12;
      p.kR = 0.55;
      p.aLx = -0.4;
      p.aRx = -0.6;
      p.aLz = p.aRz = 1.35;
      p.eL = p.eR = 0.5;
      p.nod = -0.12;
      return p;
    }
    if (mode === 'ready' || mode === 'stand') {
      // knees bent, waiting for the ball
      const q = Math.sin(t * 5.5 + this.blinkT * 0) * 0.5 + 0.5;
      p.lift = -0.018 - q * 0.012;
      p.lLx = p.lRx = -0.3 - q * 0.05;
      p.kL = p.kR = 0.52 + q * 0.1;
      p.lz = 0.13;
      p.lean = 0.16;
      p.nod = -0.12;
      p.aLx = p.aRx = -0.45;
      p.eL = p.eR = 0.85;
      p.aLz = p.aRz = 0.34;
      return p;
    }
    // idle: breathing, shifting weight, glancing around
    const br = Math.sin(t * 2.1);
    p.lift = br * 0.005 - 0.003;
    p.aLx = Math.sin(t * 1.05) * 0.05;
    p.aRx = -Math.sin(t * 1.05) * 0.05;
    p.aLz = p.aRz = 0.27 + br * 0.025;
    p.turn = Math.sin(t * 0.55) * 0.05;
    p.roll = Math.sin(t * 0.7) * 0.015;
    p.look = this._glance(dt);
    p.tilt = Math.sin(t * 0.8) * 0.03;
    return p;
  }

  _glance(dt) {
    this.lookT -= dt;
    if (this.lookT < 0) {
      this.lookT = 1.8 + Math.random() * 4;
      this.lookAt = Math.random() < 0.4 ? 0 : (Math.random() - 0.5) * 1.1;
    }
    return this.lookAt;
  }
}
