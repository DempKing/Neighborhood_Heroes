// The shape of the head, and the soft painted parts of a face (mouth, cheeks,
// freckles) on a thin patch over the front of it. Eyes, lids, brows and ears
// are sculpted in figureHead.js. Each face has a resting and a talking version.
import * as THREE from 'three';
import { mix, shade } from './build.js';

const bell = (x, s) => Math.exp(-(x * x) / (2 * s * s));
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Where things sit on the head: azimuth and elevation in radians from its middle. */
export const SPOT = { eyeA: 0.45, eyeE: -0.17, noseE: -0.42, mouthE: -0.74 };

/** Mouths: half width, how high the left and right corners sit, and how far it opens (all in radians). */
const MOUTHS = {
  smile: [0.38, 0.13, 0.13, 0],
  smirk: [0.36, 0.05, 0.14, 0],
  small: [0.29, 0.08, 0.08, 0],
  flat: [0.31, 0.015, 0.015, 0],
  frown: [0.3, -0.07, -0.07, 0],
  half: [0.35, 0.08, 0.12, 0],
  open: [0.32, 0.12, 0.12, 0.17],
  grin: [0.35, 0.12, 0.12, 0.19],
  talk: [0.24, 0.05, 0.05, 0.19],
};
/** Which of the mouths a character has when it isn't talking. */
export function mouthOf(sp) {
  const toothy = sp.acc.includes('braces') || sp.acc.includes('missing front tooth');
  if (toothy && sp.mouth !== 'open' && sp.mouth !== 'grin') return 'open';
  return MOUTHS[sp.mouth] ? sp.mouth : 'half';
}

/** The little forms of a face, as how far the skin stands out (in head sizes). */
function features(a, e, mouth) {
  const m = Math.abs(a);
  let r = 0;
  // brow bone, eye sockets, the apples of the cheeks
  r += 0.022 * bell(m - 0.42, 0.24) * bell(e - 0.2, 0.1);
  r -= 0.075 * bell(m - SPOT.eyeA, 0.21) * bell(e - SPOT.eyeE - 0.02, 0.17);
  r += 0.05 * bell(m - 0.72, 0.28) * bell(e + 0.55, 0.22);
  // nose: hardly any bridge, a round button that tucks under, two small wings
  const ne = e - SPOT.noseE;
  const na = a / Math.max(0.3, Math.cos(e));
  r += 0.018 * bell(a, 0.08) * bell(e + 0.2, 0.12);
  r += 0.16 * Math.exp(-(((na * na) / 0.0135 + (ne * ne) / (ne > 0 ? 0.0115 : 0.0078)) ** 1.35) * 0.62);
  r += 0.042 * bell(m - 0.13, 0.038) * bell(ne + 0.022, 0.042);
  r -= 0.012 * bell(m - 0.205, 0.03) * bell(ne + 0.02, 0.05);
  // mouth: it follows the smile, with a fuller lower lip and tucked-in corners
  const [w, left, right, gape] = MOUTHS[mouth];
  const lips = gape ? 0.25 : 1; // teeth lie flat
  const t = a / w;
  const d = e - SPOT.mouthE - (a < 0 ? left : right) * t * t;
  const near = smooth(1.2, 0.55, Math.abs(t));
  r += 0.018 * bell(a, 0.34) * bell(e - SPOT.mouthE, 0.17);
  r += lips * 0.012 * bell(d - 0.045, 0.028) * near * (1 - 0.3 * bell(a, 0.035));
  r += lips * 0.02 * bell(d + 0.05, 0.032) * smooth(0.95, 0.2, Math.abs(t));
  r -= lips * 0.024 * bell(d, 0.02) * near;
  r -= 0.03 * bell(Math.abs(t) - 1.12, 0.14) * bell(d, 0.05);
  // the groove above the lip, the dip below it, and the chin
  r -= 0.012 * bell(a, 0.035) * bell(e - SPOT.mouthE - 0.15, 0.045);
  r -= 0.022 * bell(a, 0.2) * bell(e - SPOT.mouthE + 0.17, 0.045);
  r += 0.03 * bell(a, 0.28) * bell(e + 1.06, 0.13);
  return r;
}

/**
 * A point of the unit head, k times out from its surface: a = azimuth (0 = front,
 * + = +x), e = elevation. Above the eyes it is a plain egg (hair and hats rely on
 * that); below it are the features of a face with the given mouth.
 */
export function headAt(a, e, k = 1, mouth = 'half') {
  const ce = Math.cos(e);
  const front = Math.max(0, Math.cos(a));
  let x = Math.sin(a) * ce;
  let y = Math.sin(e) * 0.97;
  let z = Math.cos(a) * ce * 0.96;
  const r = 1 + (Math.abs(a) < 1.6 && e < 0.6 ? features(a, e, mouth) : 0);
  x *= r;
  y *= r;
  z *= r;
  if (e < 0) {
    const t = Math.min(1, -e / 1.35);
    x *= 1 + 0.075 * Math.sin(t * Math.PI) - 0.1 * t * t;
    z *= z > 0 ? 1 + 0.1 * smooth(0.2, 0.75, t) * front : 1 - 0.24 * smooth(0, 0.8, t);
    y *= 1 + 0.07 * t;
  }
  return [x * k, y * k, z * k];
}

const S = 512;
/** The part of the head the patch covers (radians). */
const ARC = { a: 0.98, top: -0.12, bottom: -1.12 };
const shapes = new Map();
/** The patch for a mouth, as a unit geometry. */
export function facePatch(mouth) {
  if (shapes.has(mouth)) return shapes.get(mouth);
  const nu = 40;
  const nv = 34;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const q = (i / nu) * 2 - 1;
      const a = (0.55 * q + 0.45 * q * q * q) * ARC.a; // finer around the nose and lips
      const e = ARC.bottom + (j / nv) * (ARC.top - ARC.bottom);
      pos.push(...headAt(a, e, 1.008, mouth));
      uv.push(a / ARC.a / 2 + 0.5, j / nv);
      if (i < nu && j < nv) {
        const n = j * (nu + 1) + i;
        idx.push(n, n + 1, n + nu + 1, n + 1, n + nu + 2, n + nu + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData.shared = true;
  shapes.set(mouth, g);
  return g;
}

function paint(sp, variant) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d');
  // 100 units = 1 radian, origin on the mouth, y down
  const kx = S / (ARC.a * 200);
  const ky = S / ((ARC.top - ARC.bottom) * 100);
  c.setTransform(kx, 0, 0, ky, S / 2, (ARC.top - SPOT.mouthE) * 100 * ky);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const skin = sp.skin[0];
  const blush = sp.skin[2];
  const dark = mix(sp.skin[1], '#3a0f12', 0.55);
  const lip = mix(skin, mix(blush, '#a03038', 0.3), 0.42);
  const curve = (p, color, w) => {
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  };
  const glow = (x, y, rx, ry, color, alpha) => {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    const hex = (q) =>
      color +
      Math.round(q * 255)
        .toString(16)
        .padStart(2, '0');
    g.addColorStop(0, hex(alpha));
    g.addColorStop(0.5, hex(alpha * 0.55));
    g.addColorStop(1, hex(0));
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  };
  for (const sd of [-1, 1]) {
    glow(sd * 60, -24, 30, 21, blush, 0.42);
    if (sp.acc.includes('freckles'))
      for (const [x, y, r] of [
        [38, -33, 1.5],
        [46, -27, 1.8],
        [54, -34, 1.4],
        [61, -26, 1.8],
        [68, -33, 1.4],
        [50, -19, 1.3],
        [30, -28, 1.2],
      ]) {
        c.beginPath();
        c.arc(sd * x, y, r, 0, 7);
        c.fillStyle = shade(sp.skin[1], 0.9);
        c.globalAlpha = 0.75;
        c.fill();
        c.globalAlpha = 1;
      }
  }
  // under the nose: a soft shadow and two nostrils
  const deep = mix(sp.skin[1], '#2a0c0c', 0.6);
  glow(0, -18, 20, 6, sp.skin[1], 0.55);
  for (const sd of [-1, 1]) {
    glow(sd * 6.6, -21, 4.4, 2.2, deep, 0.7);
    glow(sd * 20, -27, 4.5, 8, sp.skin[1], 0.4); // behind the wing of the nose
  }
  const braces = sp.acc.includes('braces');
  const gap = sp.acc.includes('missing front tooth');
  const m = variant === 'talk' ? 'talk' : mouthOf(sp);
  if (m === 'open' || m === 'grin' || m === 'talk') {
    const [w, , corner, deepness] = MOUTHS[m].map((v) => v * 100);
    const d = deepness;
    const y = -3;
    const rise = corner - 3;
    glow(0, y + d + 7, w * 0.9, 6, sp.skin[1], 0.55);
    c.beginPath();
    c.moveTo(-w, y - rise);
    c.quadraticCurveTo(0, y + rise * 0.7, w, y - rise);
    c.bezierCurveTo(w * 0.94, y + d * 0.75, w * 0.5, y + d, 0, y + d);
    c.bezierCurveTo(-w * 0.5, y + d, -w * 0.94, y + d * 0.75, -w, y - rise);
    c.closePath();
    c.save();
    const g = c.createLinearGradient(0, y - rise, 0, y + d);
    g.addColorStop(0, '#3d0d14');
    g.addColorStop(1, '#7d2430');
    c.fillStyle = g;
    c.fill();
    c.clip();
    c.beginPath();
    c.ellipse(0, y + d + 1, w * 0.6, d * 0.46, 0, 0, 7);
    c.fillStyle = '#dd6a70';
    c.fill();
    // upper teeth follow the lip
    const th = m === 'talk' ? 5 : 7;
    c.beginPath();
    c.moveTo(-w, y - rise - 2);
    c.quadraticCurveTo(0, y + rise * 0.7 - 2, w, y - rise - 2);
    c.lineTo(w * 0.86, y - rise * 0.4 + th * 0.6);
    c.quadraticCurveTo(0, y + rise * 0.7 + th * 1.35, -w * 0.86, y - rise * 0.4 + th * 0.6);
    c.closePath();
    c.fillStyle = '#fffaf0';
    c.fill();
    if (gap) {
      c.fillStyle = '#4a1119';
      c.fillRect(1, y - 5, 6.5, 16);
    }
    if (braces) {
      const wire = y + rise * 0.35 + th * 0.35;
      curve([-w, wire - rise, -w * 0.4, wire + 1.5, w * 0.4, wire + 1.5, w, wire - rise], '#8fa0b3', 1.2);
      c.fillStyle = '#aab8c6';
      for (let i = -3; i <= 3; i++) {
        const x = i * w * 0.24;
        c.fillRect(x - 1.4, wire - 1.6 - rise * (x / w) ** 2, 2.8, 3);
      }
    }
    c.restore();
    c.strokeStyle = dark;
    c.lineWidth = 1.3;
    c.stroke();
    curve([-w * 0.6, y + d + 2.2, -w * 0.3, y + d + 4.4, w * 0.3, y + d + 4.4, w * 0.6, y + d + 2.2], lip, 3);
    for (const sd of [-1, 1]) glow(sd * (w + 1), y - rise, 5, 5, dark, 0.7);
  } else {
    // a closed mouth: a line that swells in the middle, two soft lips and tucked-in corners
    const [w, left, right] = MOUTHS[m].map((v) => v * 100);
    const at = (t) => -(t < 0 ? left : right) * t * t;
    const lipShape = (up, low, color, alpha, reach) => {
      c.beginPath();
      for (let i = 0; i <= 24; i++) {
        const t = (i / 12 - 1) * reach;
        c.lineTo(t * w, at(t) + up(t / reach));
      }
      for (let i = 24; i >= 0; i--) {
        const t = (i / 12 - 1) * reach;
        c.lineTo(t * w, at(t) + low(t / reach));
      }
      c.closePath();
      c.globalAlpha = alpha;
      c.fillStyle = color;
      c.fill();
      c.globalAlpha = 1;
    };
    const arch = (t) => Math.sqrt(Math.max(0, 1 - t * t));
    c.save();
    c.filter = 'blur(2px)';
    // upper lip with a small dip in the middle, then the lower lip
    lipShape(
      (t) => -2.8 * arch(t) + 0.8 * Math.exp(-t * t * 90),
      () => 0,
      lip,
      0.75,
      0.94,
    );
    lipShape(
      () => 0,
      (t) => 5 * arch(t),
      lip,
      0.7,
      0.7,
    );
    c.filter = 'none';
    c.restore();
    glow(0, 4.2, w * 0.36, 2.2, '#ffffff', 0.26); // light on the lower lip
    glow(0, 13, w * 0.6, 4.5, sp.skin[1], 0.7);
    lipShape(
      (t) => -0.9 * arch(t) ** 0.7,
      (t) => 1.1 * arch(t) ** 0.7,
      dark,
      0.95,
      1,
    );
    for (const [sd, l] of [
      [-1, left],
      [1, right],
    ]) {
      glow(sd * (w + 1), -l - 0.5, 4, 4, dark, 0.6);
      glow(sd * (w + 6), -l - 3, 5, 9, sp.skin[1], 0.4);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.shared = true;
  return t;
}

const cache = new Map();
const keyOf = (sp) => [sp.skin[0], sp.mouth, sp.acc.join(',')].join('|');

/** The face pictures of a spec: { open, talk } (talk is painted when it's first needed). */
export function faceFor(sp) {
  const key = keyOf(sp);
  let f = cache.get(key);
  if (!f) {
    f = { sp, open: paint(sp, 'open'), talk: null, refs: 0 };
    cache.set(key, f);
    if (cache.size > 160)
      for (const [k, v] of cache)
        if (v.refs <= 0 && k !== key) {
          for (const t of [v.open, v.talk]) if (t) t.dispose();
          cache.delete(k);
          break;
        }
  }
  return f;
}
export function talkFace(f) {
  if (!f.talk) f.talk = paint(f.sp, 'talk');
  return f.talk;
}
