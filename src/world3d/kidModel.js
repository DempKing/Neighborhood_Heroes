// The characters: animated-film kids and grown-ups with round heads, glossy
// eyes, slim limbs, real clothes and chunky sneakers. A character sheet spec
// (art/charstyle) says what someone looks like and wears. figureHead.js,
// figureBody.js and hair.js sculpt it, and everything is merged into one skinned
// mesh so a crowded hallway stays cheap to draw. Arms and legs bend at the
// elbows and knees, eyes blink, and poses blend into each other.
import * as THREE from 'three';
import { ADULT_CAST, adultSpec } from '../../art/charstyle/adults.js';
import { kidSpec, lookSpec } from '../../art/charstyle/figure.js';
import { CLOTH } from '../../art/charstyle/palette.js';
import { KID_BY_ID } from '../data/kids.js';
import { hashString } from '../game/rng.js';
import { Builder, CYL, mix, shade, TORUS } from './build.js';
import { Clay, lerp, smooth, STUFF } from './clay.js';
import { faceFor, facePatch, mouthOf, talkFace } from './faces.js';
import { LONG, sculptArms, sculptBody, sculptLegs, torsoOf } from './figureBody.js';
import { eyesOf, sculptHead } from './figureHead.js';
import { buildHair, hairBulk, STYLE_ALIASES } from './hair.js';
import { sculptHat } from './hats.js';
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

// Proportions by age: total height (meters), head height and leg length as shares
// of it, half-width of the body, arm and leg radii, shoe size
const BANDS = {
  g34: { H: 1.3, head: 0.243, leg: 0.45, rx: 0.112, arm: 0.0265, lr: 0.0465, shoe: 1.06 },
  g56: { H: 1.44, head: 0.238, leg: 0.464, rx: 0.121, arm: 0.0285, lr: 0.0495, shoe: 1.13 },
  g78: { H: 1.58, head: 0.226, leg: 0.477, rx: 0.132, arm: 0.0305, lr: 0.0525, shoe: 1.2 },
  adult: { H: 1.84, head: 0.205, leg: 0.485, rx: 0.163, arm: 0.037, lr: 0.066, shoe: 1.3 },
};

/** Heads are a little narrower than they are deep. */
const SLIM = 0.98;

const ORB = new THREE.SphereGeometry(1, 14, 10);
const STAR = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.45 : 1;
    s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false });
})();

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
const hairCache = new Map();
function hairFor(sp, R, hc, hat, fav, short) {
  const style = STYLE_ALIASES[sp.hairStyle] || sp.hairStyle || 'side part';
  const variant = sp.seed % 3;
  const key = [style, sp.hair[0], sp.dye && sp.dye.color[0], R.toFixed(3), hat, variant, fav, short].join(
    '|',
  );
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
        short,
        seed: variant * 97 + 13,
      }),
    );
    if (hairCache.size > 200) hairCache.delete(hairCache.keys().next().value);
  }
  return hairCache.get(key);
}

const Z3 = [0, 0, 0];

/** The character sheet's bright flat colors as cloth: deeper and a little softer. */
const wash = new Map();
function cloth(hex) {
  if (!wash.has(hex)) {
    const hsl = new THREE.Color(hex).getHSL({});
    if (hsl.l > 0.88) return hex; // white stays white
    const purple = Math.max(0, 1 - Math.abs(hsl.h - 0.74) / 0.08); // purples glow too much in the light
    const k =
      (1 - 0.52 * purple) *
      (1 - 0.3 * Math.min(1, hsl.s * 1.6) * (1 - Math.abs(hsl.h - 0.14) * 2 > 0.8 ? 0.4 : 1));
    wash.set(
      hex,
      `#${new THREE.Color().setHSL(hsl.h, hsl.s * (0.8 - 0.22 * purple), hsl.l * k).getHexString()}`,
    );
  }
  return wash.get(hex);
}
function dyed(sp) {
  const out = { ...sp };
  for (const k of ['main', 'second', 'bottomColor', 'leggings', 'shoeUpper', 'sole'])
    out[k] = sp[k].map(cloth);
  out.skin = sp.skin.map((c) => {
    const hsl = new THREE.Color(c).getHSL({});
    return `#${new THREE.Color().setHSL(hsl.h, hsl.s * 0.76, Math.min(0.86, hsl.l + 0.12 * (1 - hsl.l) + 0.012)).getHexString()}`;
  });
  return out;
}

/** Builds every part of a character. Returns the merged geometry and where the joints are. */
function assemble(sheet) {
  const sp = dyed(sheet);
  const D = BANDS[sp.band] || BANDS.g34;
  const adult = sp.band === 'adult';
  const H = D.H * sp.f;
  const k = H / 1.3;
  const W = 1 + (sp.build.w - 1) * 1.7;
  const R = (H * D.head) / 1.9;
  const hc = R * 0.98; // middle of the head above the head joint (just under the chin)
  const headY = H - R * 0.97 - hc; // the chin is a little below this
  const hip = H * D.leg;
  const ar = D.arm * Math.sqrt(W) * sp.f;
  const lr = D.lr * Math.sqrt(W) * sp.f;
  const rx = D.rx * W * sp.f;
  const torso = headY - hip - H * (adult ? 0.03 : 0.036);
  const sf = D.shoe * (0.5 + 0.5 * sp.f);
  const armLen = H * (adult ? 0.235 : 0.215);
  const m = {
    H,
    R,
    hc,
    k,
    headY,
    hip,
    torso,
    rx,
    rz: rx * (sp.build.belly ? 0.8 : 0.72),
    neckR: Math.min(rx * 0.42, R * (adult ? 0.36 : 0.26)),
    ar,
    lr,
    legX: rx * 0.47,
    armX: rx * 0.93 + ar * 0.1,
    armY: hip + torso * 0.81,
    upper: armLen * 0.5,
    fore: armLen * 0.5,
    hand: H * (adult ? 0.082 : 0.078),
    thigh: hip * 0.44,
    ankle: 0.09 * sf,
    shoe: sf,
    belly: !!sp.build.belly,
    adult,
    legLen: hip,
  };
  const knee = hip - m.thigh;

  const { acc, top } = sp;
  const main = sp.main[0];
  const second = sp.second[0];
  const accent = sp.accent[0];
  const has = (a) => acc.some((x) => x.startsWith(a));
  const white = CLOTH.white[0];

  // joints: [parent, place on the parent, turn around y, squash of z]
  const E = eyesOf(sp);
  const eye = (sd) => ['head', [sd * E.x * R * SLIM, hc + E.y * R, E.z * R], sd * E.turn, E.flat];
  const joints = {
    body: [null, [0, hip, 0]],
    head: ['body', [0, headY - hip, 0]],
    armL: ['body', [-m.armX, m.armY - hip, 0]],
    armR: ['body', [m.armX, m.armY - hip, 0]],
    foreL: ['armL', [0, -m.upper, 0]],
    foreR: ['armR', [0, -m.upper, 0]],
    legL: [null, [-m.legX, hip, 0]],
    legR: [null, [m.legX, hip, 0]],
    shinL: ['legL', [0, knee - hip, 0]],
    shinR: ['legR', [0, knee - hip, 0]],
    eyeL: eye(-1),
    eyeR: eye(1),
    lidL: ['eyeL', [0, 0, 0]],
    lidR: ['eyeR', [0, 0, 0]],
  };
  const names = Object.keys(joints);
  const clay = new Clay(names);

  sculptBody(clay, sp, m, has);
  sculptArms(clay, sp, m, has);
  sculptLegs(clay, sp, m, has);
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
  const topper = has('viking helmet') || has('top hat');
  const hg = hairFor(sp, R, hc, hat || (topper ? 'beanie' : null), accent, has('giant backpack'));
  const bare = () => 1;
  const hair = hg ? hg.userData : { cap: bare, all: bare, at: bare, capAt: bare };

  const neckUp = clay.count;
  sculptHead(clay, sp, R, [0, headY + hc, 0], has, hair);

  // head: hats, hair and what goes over them (built around the head joint)
  const onHead = (stuff, make) => {
    const b = new Builder('char');
    make(b);
    if (!b.empty) clay.absorb(b.geometry(), 'head', [0, headY, 0], { stuff, group: 'hat' });
  };
  const hatC = hat === 'bucket hat' && sp.id !== 'PLAYER' ? '#d9bf86' : accent;
  const hatC2 = hat === 'beanie' ? white : hatC === CLOTH.white[0] ? CLOTH.red[0] : CLOTH.white[0];
  if (hat)
    sculptHat(clay, hat, R, [0, headY + hc, 0], hatC, hatC2, sp.hairStyle === 'bald' ? null : sp.hair[0]);
  if (hg) clay.absorbHair(hg, [0, headY, 0], headY + R * 0.1, R * 1.3, restOn(sp, m, has));
  if (has('viking helmet')) {
    onHead(STUFF.metal, (h) => {
      h.add(ORB, '#c4ced8', [0, hc + R * 0.36, 0], Z3, [R * 1.16, R * 0.86, R * 1.14]);
    });
    onHead(STUFF.leather, (h) => {
      h.add(CYL, '#9a6b43', [0, hc + R * 0.38, 0], Z3, [R * 1.18, R * 0.16, R * 1.16]);
      for (const sd of [-1, 1])
        h.cone(R * 0.2, R * 0.75, '#fff6de', sd * R * 1.2, hc + R * 0.5, 0, { rot: [0, 0, -sd * 0.5] });
    });
  }
  if (has('top hat'))
    onHead(STUFF.twill, (h) => {
      h.cyl(R * 1.42, R * 1.42, R * 0.07, '#34303f', 0, hc + R * 0.56, 0);
      h.cyl(R * 0.98, R * 0.92, R * 1.05, '#34303f', 0, hc + R * 0.6, 0);
      h.cyl(R * 0.95, R * 0.95, R * 0.2, '#e63946', 0, hc + R * 0.63, 0);
    });
  /** A band around the hair at elevation y, tilted so that it sits high on the forehead. */
  const band = (c, y, w, out, stuff) => {
    const n = 36;
    const tilt = (a) => y + 0.1 * Math.cos(a);
    const over = sp.hairStyle.startsWith('curly') ? hair.all : hair.cap; // around the curls, too
    const K = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const e = tilt(a);
      K.push(Math.max(1.03, over(a, e - w * 0.6), over(a, e + w * 0.6)));
    }
    for (let pass = 0; pass < 8; pass++)
      for (let i = 0; i < n; i++) K[i] = Math.max(K[i], (K[(i + n - 1) % n] + K[(i + 1) % n]) / 2);
    const path = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const e = tilt(a);
      const k = K[i % n] + 0.005;
      path.push([
        Math.sin(a) * Math.cos(e) * R * k,
        headY + hc + Math.sin(e) * R * 0.97 * k,
        Math.cos(a) * Math.cos(e) * R * 0.96 * k,
      ]);
    }
    clay.sweep(path, 8, () => [R * w, R * out], {
      loop: true,
      bone: 'head',
      group: 'hat',
      stuff,
      color: c,
      up: (p) => [p[0], (p[1] - headY - hc) * 0.6, p[2]],
      uv: (u, v) => [v * R * 6, u],
    });
  };
  if (has('sweatband') && hat !== 'beanie' && hat !== 'bucket hat')
    band(accent, 0.46, 0.105, 0.04, STUFF.rib);
  if (has('headphones')) {
    // the bow lies on the hair all the way over the head
    const n = 24;
    const K = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n - 0.5) * Math.PI;
      K.push(hat ? 1.15 : Math.max(1.1, hair.cap(t < 0 ? -1.571 : 1.571, Math.PI / 2 - Math.abs(t)) + 0.02));
    }
    for (let pass = 0; pass < 6; pass++)
      for (let i = 1; i < n; i++) K[i] = Math.max(K[i], (K[i - 1] + K[i + 1]) / 2);
    clay.sweep(
      K.map((q, i) => {
        const t = (i / n - 0.5) * Math.PI;
        return [Math.sin(t) * R * q, headY + hc + Math.cos(t) * R * 0.97 * q, 0];
      }),
      8,
      () => [R * 0.09, R * 0.035],
      {
        bone: 'head',
        group: 'hat',
        stuff: STUFF.plastic,
        color: '#34303f',
        up: (p) => [p[0], p[1] - headY - hc, 0],
      },
    );
    const cup = Math.max(1.16, K[0] + 0.02);
    onHead(STUFF.plastic, (h) => {
      for (const sd of [-1, 1]) {
        h.add(ORB, accent, [sd * R * cup, hc - R * 0.1, 0], Z3, [R * 0.15, R * 0.3, R * 0.3]);
        h.add(ORB, '#34303f', [sd * R * (cup + 0.09), hc - R * 0.1, 0], Z3, [R * 0.11, R * 0.2, R * 0.2]);
      }
    });
  }
  if (has('goggles up'))
    onHead(STUFF.plastic, (h) => {
      const q = hair.cap(0.35, 0.62) + 0.03;
      for (const sd of [-1, 1]) {
        const at = [sd * R * 0.31, hc + R * 0.6, R * 0.8 * q];
        h.add(TORUS, '#34303f', at, [-0.5, sd * 0.3, 0], [R * 0.21, R * 0.18, R * 0.3]);
        h.add(ORB, '#8fd3ff', at, [-0.5, sd * 0.3, 0], [R * 0.19, R * 0.16, R * 0.06]);
      }
    });
  if (has('goggles up')) band('#34303f', 0.56, 0.05, 0.02, STUFF.rubber);
  if (has('star earrings'))
    onHead(STUFF.metal, (h) => {
      for (const sd of [-1, 1]) {
        h.sphere(R * 0.06, '#ffcf3d', sd * R * 1.08, hc - R * 0.42, R * 0.03, [1, 1, 0.6]);
        h.add(STAR, '#ffcf3d', [sd * R * 1.08, hc - R * 0.56, R * 0.03], Z3, [R * 0.13, R * 0.13, R * 0.13]);
      }
    });
  if (has('hearing aids'))
    onHead(STUFF.plastic, (h) => {
      for (const sd of [-1, 1])
        h.add(
          ORB,
          '#4aa8ee',
          [sd * R * 1.13, hc + R * 0.02, -R * 0.13],
          [0.3, 0, 0],
          [R * 0.05, R * 0.14, R * 0.07],
        );
    });

  clay.squeeze(neckUp, SLIM);
  wear(clay, sp, m, has);
  clay.settle();
  clay.darken([
    {
      c: [0, headY + hc, 0],
      r: R * 1.02,
      k: 0.62,
      groups: ['head', 'eye', 'brow', 'beard', 'specs', 'hat', 'hair'],
    },
    {
      c: [0, hip + torso * 0.62, 0],
      r: rx * 0.95,
      k: 0.5,
      groups: [
        'body',
        'jacket',
        'waist',
        'collar',
        'armhole',
        'hood',
        'tie',
        'neck',
        'spikes',
        'worn',
        'head',
        'eye',
        'brow',
        'beard',
        'specs',
        'hat',
        'hair',
      ],
    },
    {
      c: [0, hip + torso * 0.1, 0],
      r: rx,
      k: 0.55,
      groups: [
        'body',
        'jacket',
        'waist',
        'collar',
        'armhole',
        'hood',
        'tie',
        'neck',
        'worn',
        'spikes',
        'head',
        'eye',
        'brow',
        'beard',
        'specs',
        'hat',
        'hair',
      ],
    },
    {
      c: [-m.legX, hip * 0.6, 0],
      r: lr * 1.1,
      k: 0.35,
      groups: ['legL', 'cuffL', 'sockL', 'padlegL', 'cufflegL', 'shoeshinL', 'footshinL'],
    },
    {
      c: [m.legX, hip * 0.6, 0],
      r: lr * 1.1,
      k: 0.35,
      groups: ['legR', 'cuffR', 'sockR', 'padlegR', 'cufflegR', 'shoeshinR', 'footshinR'],
    },
  ]);
  const geom = clay.geometry();
  geom.userData.shared = true;

  // prints on the chest and back, laid on the shirt
  const wraps = [];
  const at = torsoOf(m);
  const around = Math.PI * (m.rx + m.rz) * 1.06;
  const wrap = (kind, color, edge, y, size, back) => {
    const s = size * rx * 2;
    const pos = [];
    const uv = [];
    const idx = [];
    const n = 9;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const u = (back ? 0 : 0.5) + ((i / n - 0.5) * s) / around;
        pos.push(...at(u, y + ((j / n - 0.5) * s) / torso, 0.0045 * k));
        uv.push(i / n, j / n);
        if (i < n && j < n) {
          const q = j * (n + 1) + i;
          idx.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.userData.shared = true;
    wraps.push({ kind, color, edge, geom: g });
  };
  const body = top === 'raglan' ? white : main;
  if (sp.kit || (top === 'jersey' && sp.number)) {
    const c = second === main ? white : second;
    wrap(Number(sp.number) || 7, c, shade(main, 0.62), 0.5, 0.92, false);
    wrap(Number(sp.number) || 7, c, shade(main, 0.62), 0.5, 1.05, true);
  } else if (
    ['tee', 'longsleeve', 'raglan'].includes(top) &&
    sp.emblem &&
    sp.emblem !== 'none' &&
    !sp.pattern
  ) {
    const lightC = new THREE.Color(body).getHSL({}).l > 0.72;
    const c = lightC ? accent : white;
    wrap(
      sp.emblem,
      c,
      shade(body, lightC ? 0.6 : 0.66),
      0.52,
      sp.bigEmblem || sp.id !== 'PLAYER' ? 0.85 : 0.6,
      false,
    );
  }
  return {
    geom,
    joints,
    names,
    wraps,
    m,
    lid: sp.eyeMod === 'lids' || sp.brow === 'sly' ? 0.75 : 1.3,
    refs: 0,
  };
}

/** The backpack: middle and half height, the side against the back, and how deep it is. */
function packOf(sp, m, has) {
  const under = has('superhero cape') ? 0.05 : ['hoodie', 'dino'].includes(sp.top) ? 0.022 : 0.004;
  return {
    y: m.hip + m.torso * 0.45,
    h: m.torso * 0.5,
    back: -m.rz * (m.belly ? 1.3 : 1) - under * m.k,
    deep: 0.13 * m.k,
  };
}

/** Where hanging hair comes to rest: moves a point of it out of the shoulders, the clothes and the backpack. */
function restOn(sp, m, has) {
  const at = torsoOf(m);
  const pack = has('giant backpack') ? packOf(sp, m, has) : null;
  const cape = has('superhero cape') ? 0.05 * m.k : 0;
  const thick = (LONG.has(sp.top) ? 0.02 : 0.012) * m.k;
  const sleeve = m.ar * (LONG.has(sp.top) ? 1.5 : 1.35);
  return (p) => {
    let [x, y, z] = p;
    const v = (y - m.hip) / m.torso;
    if (v > 1 || v < 0) return p;
    // the body, and the shoulders on either side of it
    const w = at(0.75, v, thick)[0];
    const d = z > 0 ? at(0.5, v, thick)[2] : -at(0, v, thick)[2] + cape * smooth(0.98, 0.8, v);
    const q = Math.hypot(x / w, z / d);
    if (q < 1) {
      const s = Math.sign(z) || 1;
      z = s * d * (Math.sqrt(1 - Math.min(1, (x / w) ** 2)) + 0.12 * q);
    }
    const dx = Math.abs(x) - m.armX;
    const up = Math.max(0, y - m.armY);
    const arm = Math.sqrt(Math.max(0, sleeve * sleeve - up * up));
    const near = Math.hypot(dx, z);
    if (near < arm)
      z = (z < 0 ? -1 : 1) * Math.sqrt(Math.max(0, arm * arm - dx * dx)) * (1 + (0.1 * near) / arm);
    if (pack && z < 0 && Math.abs(x) < m.rx && y < pack.y + pack.h + 0.03 * m.k)
      z = Math.min(z, pack.back - pack.deep - 0.02 * m.k + 0.2 * (z - pack.back));
    return [x, y, z];
  };
}

/** Things worn over the clothes: scarves, capes, backpacks, whistles... */
function wear(clay, sp, m, has) {
  const at = torsoOf(m);
  const { k, rx, rz, torso, hip } = m;
  const accent = sp.accent[0];
  const worn = { bone: 'body', group: 'worn' };
  const thick = LONG.has(sp.top) ? 0.016 * k : 0.008 * k;
  /** A loop around the neck, hanging down to v = low in front. */
  const loop = (c, low, r, stuff, out = thick, wide = 0.62) => {
    const path = [];
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const f = Math.max(0, Math.cos(a));
      const v = 1 - (1 - low) * f ** 0.8;
      const p = at(
        0.5 +
          (Math.sin(a) * 0.25 * (Math.cos(a) > 0 ? 1 - 0.55 * f : 1) +
            (Math.cos(a) < 0 ? 0.5 * Math.sign(Math.sin(a) || 1) - Math.sin(a) * 0.5 : 0)) *
            wide,
        v,
        out,
      );
      path.push(p);
    }
    clay.sweep(path, 6, () => r, { ...worn, loop: true, stuff, color: c, up: (p) => [p[0], 0, p[2] + 1e-4] });
  };
  /** A thick ring around the neck. */
  const ring = (c, r, y, fat, stuff, tilt = 0.1) => {
    const path = [];
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const p = [
        Math.sin(a) * rx * r,
        hip + torso * y - Math.cos(a) * rx * tilt,
        Math.cos(a) * rz * r * 1.12 - rz * 0.06,
      ];
      // never inside the shirt
      const q = at(0.5 + a / (Math.PI * 2), Math.min(1, (p[1] - hip) / torso), thick * 0.5 + fat * 0.55);
      path.push(Math.hypot(q[0], q[2]) > Math.hypot(p[0], p[2]) ? [q[0], p[1], q[2]] : p);
    }
    clay.sweep(path, 9, (t) => fat * (1 + 0.1 * Math.sin(t * 31)), {
      ...worn,
      loop: true,
      stuff,
      color: c,
      up: [0, 1, 0],
    });
  };
  if (has('giant backpack')) {
    const c = shade(accent, 0.92);
    const box = (w, h, d, y, z, color) =>
      clay.grid(
        20,
        10,
        (u, v) => {
          const a = u * Math.PI * 2;
          const e = (v - 0.5) * Math.PI;
          const q = (t, n) => Math.sign(t) * Math.abs(t) ** n;
          const ce = Math.cos(e) ** 0.35;
          return [
            q(Math.sin(a), 0.4) * ce * w,
            y + q(Math.sin(e), 0.5) * h,
            z + q(Math.cos(a), 0.4) * ce * d,
          ];
        },
        { ...worn, closed: true, stuff: STUFF.twill, color, size: [0.8, 0.4] },
      );
    const { y, h, back, deep } = packOf(sp, m, has);
    box(rx * 0.98, h, deep / 2, y, back - deep / 2, c);
    box(rx * 0.74, h * 0.42, 0.036 * k, y - h * 0.34, back - deep - 0.006 * k, shade(accent, 0.78));
    clay.sweep(
      [-1, -0.5, 0, 0.5, 1].map((t) => [
        t * 0.03 * k,
        y + h + (1 - t * t) * 0.022 * k - 0.004 * k,
        back - deep * 0.4,
      ]),
      6,
      () => 0.006 * k,
      { ...worn, stuff: STUFF.twill, color: shade(accent, 0.7) },
    );
    // straps: up the chest, over the shoulders and down to the pack, lying on the clothes
    const x0 = rx * 0.56;
    const lift = thick + (sp.top === 'overalls' ? 0.016 : 0.007) * k;
    /** The point of the shirt at height v that is x0 from the middle, in front (1) or behind (-1). */
    const lies = (v, side, out) => {
      let [lo, hi] = [0, 0.25];
      for (let i = 0; i < 16; i++) {
        const mid = (lo + hi) / 2;
        if (at(0.5 + mid, v, out)[0] < x0) lo = mid;
        else hi = mid;
      }
      return at(side > 0 ? 0.5 + lo : 1 - lo, v, out);
    };
    let top = 0.8;
    while (top < 0.99 && at(0.75, top + 0.005, lift)[0] > x0) top += 0.005;
    const path = [];
    const ups = [];
    const n = 11;
    for (const side of [1, -1])
      for (let i = side > 0 ? 0 : 1; i <= n; i++) {
        // closer together near the shoulder, where it curves
        const t = side > 0 ? 1 - (1 - i / n) ** 1.8 : 1 - (i / n) ** 1.8;
        const v = lerp(side > 0 ? 0.16 : 0.62, top, t);
        const p = lies(v, side, lift);
        const q = lies(v, side, lift + 0.01);
        const turn = smooth(0.8, 1, t);
        path.push(p);
        ups.push([0.2 * (1 - turn) * (q[0] - p[0]), turn * 0.01 + q[1] - p[1], (q[2] - p[2]) * (1 - turn)]);
      }
    const end = path[path.length - 1];
    path.push([end[0], end[1] - 0.01 * k, back + 0.01 * k]);
    ups.push(ups[ups.length - 1]);
    for (const sd of [-1, 1])
      clay.sweep(
        path.map((p) => [sd * p[0], p[1], p[2]]),
        8,
        () => [0.015 * k, 0.0055 * k],
        {
          ...worn,
          stuff: STUFF.twill,
          color: shade(accent, 0.7),
          up: (p, t) => {
            const q = ups[Math.round(t * (ups.length - 1))];
            return [sd * q[0], q[1], q[2]];
          },
        },
      );
  }
  if (has('superhero cape')) {
    const pack = has('giant backpack'); // under a pack the cape lies flat
    const len = torso * 0.95 + m.thigh * 0.95;
    for (const [gap, color, flip] of [
      [0.02, '#d92f3f', true],
      [0.016, '#a81f30', false],
    ])
      clay.grid(
        26,
        14,
        (u, v) => {
          const t = 1 - v;
          const x = (u - 0.5) * 2;
          const wide = rx * (0.62 + 0.85 * smooth(0, 1, t));
          const fold = Math.sin(u * Math.PI * 7) * 0.016 * k * (pack ? smooth(0.5, 0.9, t) * 0.5 : t);
          const y = hip + torso * 0.965 - t * len - x * x * 0.02 * k * (1 - t);
          const hang =
            -rz * (0.62 + 0.62 * smooth(0, 0.3, t)) -
            (pack ? smooth(0.55, 1, t) * 0.05 : t * 0.07) * k +
            x * x * 0.035 * k * (1 - t);
          // it falls from the widest part of the back
          const lies = at(0, Math.max(0.25, Math.min(1, (y - hip) / torso)), thick)[2];
          return [
            x * wide,
            y,
            Math.min(hang, lies) - gap * k + Math.min(fold, 0.004 * k + Math.max(0, lies - hang)),
          ];
        },
        { ...worn, stuff: STUFF.jersey, color, flip, size: [0.4, len] },
      );
    ring('#d92f3f', 0.56, 0.965, 0.0125 * k, STUFF.jersey);
    clay.egg(at(0.5, 0.9, 0.012 * k), [0.014 * k, 0.014 * k, 0.006 * k], {
      ...worn,
      stuff: STUFF.metal,
      color: '#ffcf3d',
    });
  }
  if (has('fanny pack')) {
    const path = [];
    for (let i = 0; i <= 28; i++) path.push(at(i / 28, 0.12, 0.014 * k));
    clay.sweep(path, 6, () => [0.0115 * k, 0.004 * k], {
      ...worn,
      loop: true,
      stuff: STUFF.twill,
      color: '#2f3350',
      up: (p) => [p[0], 0, p[2]],
    });
    const c = at(0.5, 0.1, 0.03 * k);
    const q = (t, n) => Math.sign(t) * Math.abs(t) ** n;
    clay.grid(
      18,
      8,
      (u, v) => {
        const a = u * Math.PI * 2;
        const e = (v - 0.5) * Math.PI;
        const ce = Math.cos(e) ** 0.5;
        const x = q(Math.sin(a), 0.6) * ce * rx * 0.62;
        return [
          x,
          c[1] + q(Math.sin(e), 0.6) * 0.036 * k,
          c[2] + q(Math.cos(a), 0.6) * ce * 0.03 * k - ((x * x) / rx) * 0.35,
        ];
      },
      { ...worn, closed: true, stuff: STUFF.twill, color: '#f06ba6', size: [0.3, 0.1] },
    );
    clay.sweep(
      [-1, 0, 1].map((t) => [t * rx * 0.4, c[1] + 0.012 * k, c[2] + 0.0295 * k - t * t * 0.008 * k]),
      5,
      () => 0.0025 * k,
      { ...worn, stuff: STUFF.metal, color: '#e8edf2' },
    );
  }
  if (has('scarf')) {
    const c = has('scarf (') ? '#ef6a45' : accent;
    ring(c, 0.6, 0.985, 0.03 * k, STUFF.knit, 0.12);
    ring(shade(c, 0.93), 0.52, 1.05, 0.022 * k, STUFF.knit, 0.05);
    clay.grid(
      6,
      9,
      (u, v) => {
        const p = at(
          0.5 + 0.065 + (u - 0.5) * 0.1 * (1.05 - 0.2 * v),
          0.4 + v * 0.55,
          thick + (u === 0 || u === 1 ? 0 : 0.011 * k),
        );
        return p;
      },
      {
        ...worn,
        stuff: STUFF.knit,
        color: (u, v) => (v < 0.12 || (v > 0.2 && v < 0.35) ? '#fff3dc' : c),
        size: [0.05, 0.13],
      },
    );
  }
  if (has('bandana')) {
    ring('#d92f3f', 0.6, 0.985, 0.017 * k, STUFF.jersey, 0.14);
    clay.grid(
      10,
      6,
      (u, v) => {
        const x = (u - 0.5) * 2;
        return at(
          0.5 + x * 0.17 * (0.06 + 0.94 * v),
          0.68 + v * 0.27,
          thick + 0.009 * k + 0.008 * k * Math.sin(v * Math.PI),
        );
      },
      { ...worn, stuff: STUFF.jersey, pattern: 3, color: '#d92f3f', color2: '#ffffff', size: [0.13, 0.1] },
    );
  }
  if (has('whistle')) {
    loop('#2f3350', 0.62, 0.0032 * k, STUFF.jersey);
    const p = at(0.5, 0.59, thick + 0.01 * k);
    clay.egg(p, [0.017 * k, 0.0125 * k, 0.0095 * k], { ...worn, stuff: STUFF.metal, color: '#ffcf3d' });
    clay.egg(
      [p[0] + 0.016 * k, p[1] + 0.006 * k, p[2]],
      [0.012 * k, 0.006 * k, 0.006 * k],
      { ...worn, stuff: STUFF.metal, color: '#ffcf3d' },
      8,
      5,
    );
  }
  if (has('bowtie')) {
    const p = at(0.5, 0.93, thick);
    for (const sd of [-1, 1])
      clay.grid(
        8,
        6,
        (u, v) => {
          const a = u * Math.PI * 2;
          const h = (0.007 + 0.015 * v) * k * (v > 0.99 ? 0.6 : 1);
          return [
            p[0] + sd * (0.003 + v * 0.032) * k,
            p[1] + Math.cos(a) * h,
            p[2] + 0.004 * k + Math.sin(a) * sd * h * 0.5,
          ];
        },
        { ...worn, closed: true, stuff: STUFF.twill, color: accent, flip: false },
      );
    clay.egg(
      [p[0], p[1], p[2] + 0.006 * k],
      [0.0075 * k, 0.0095 * k, 0.0075 * k],
      { ...worn, stuff: STUFF.twill, color: shade(accent, 0.85) },
      8,
      6,
    );
  }
  if (has('stethoscope')) {
    loop('#43506b', 0.56, 0.005 * k, STUFF.rubber);
    clay.egg(at(0.5, 0.54, thick + 0.006 * k), [0.015 * k, 0.015 * k, 0.006 * k], {
      ...worn,
      stuff: STUFF.metal,
      color: '#c9d1d9',
    });
  }
  if (has('badge'))
    clay.grid(3, 3, (u, v) => at(0.5 + 0.1 + u * 0.06, 0.5 + v * 0.16, thick + 0.006 * k), {
      ...worn,
      stuff: STUFF.plastic,
      color: (u, v) => (v > 0.7 ? '#3a86ff' : '#ffffff'),
    });
  // carried in the right hand
  if (has('note') || has('clipboard') || has('book')) {
    const bk = has('book');
    const b = new Builder('char');
    b.rbox(0.12 * k, 0.16 * k, bk ? 0.03 * k : 0.01, bk ? '#b23a48' : '#a5713f', 0, -0.08 * k, 0);
    b.rbox(
      0.108 * k,
      bk ? 0.15 * k : 0.13 * k,
      bk ? 0.024 * k : 0.008,
      '#fffdf6',
      bk ? 0.008 * k : 0,
      bk ? -0.075 * k : -0.075 * k,
      bk ? 0 : 0.005,
    );
    clay.absorb(b.geometry(), 'foreR', [m.armX, m.armY - m.upper - m.fore - m.hand * 0.72, m.hand * 0.5], {
      stuff: STUFF.matte,
      group: 'held',
    });
  }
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
          for (const w of v.wraps) w.geom.dispose();
          models.delete(k);
          break;
        }
  }
  return m;
}

/** Seconds a blink takes. */
const BLINK = 0.16;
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
      const [p, at, turn = 0, flat = 1] = md.joints[n];
      b.position.set(...at);
      b.rotation.y = turn;
      b.scale.z = flat;
      bones[n] = b;
      if (p) bones[p].add(b);
    }
    this.bones = bones;
    const root = new THREE.Group();
    const mesh = new THREE.SkinnedMesh(md.geom, matFor('figure'));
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
    const face = new THREE.Mesh(facePatch(mouthOf(sp)), this.faceMat);
    face.position.y = md.m.hc;
    face.scale.set(md.m.R * SLIM, md.m.R, md.m.R);
    face.renderOrder = 1;
    face.receiveShadow = true;
    bones.head.add(face);
    for (const w of md.wraps) {
      const m = new THREE.Mesh(w.geom, printTexture(w.kind, w.color, w.edge));
      m.position.y = -md.m.legLen;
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
    blob.scale.set(md.m.rx * 5.2, 1, md.m.rx * 4.4);
    blob.position.y = 0.062;
    root.add(blob);
    this.blob = blob;
    this.height = md.m.H + (hairBulk(sp.hairStyle) - 1) * md.m.R;
    this.headY = md.m.headY + md.m.hc;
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
      this.blink = BLINK;
      this.blinkT = 2 + Math.random() * 3.6;
    }
    if (this.blink > 0) this.blink -= dt;
    // the lids swing down and back up
    const shut = Math.sin(Math.max(0, Math.min(1, this.blink / BLINK)) * Math.PI) ** 0.5;
    // cheering squeezes the eyes a little
    this.bones.lidL.rotation.x = this.bones.lidR.rotation.x = Math.max(
      shut * this.model.lid,
      this.mode === 'cheer' ? 0.25 : 0,
    );
    const talks =
      this.mode === 'cheer' ||
      ((this.talking || this.mode === 'talk') && Math.sin(this.t * 17) + Math.sin(this.t * 11.3) > 0.1);
    const map = talks ? talkFace(this.faces) : this.faces.open;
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
    const p = { aLz: 0.36, aRz: 0.36, eL: 0.2, eR: 0.2, lz: 0.075 };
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
    p.aLz = p.aRz = 0.33 + br * 0.025;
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
