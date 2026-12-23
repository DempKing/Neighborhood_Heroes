// Painted faces: big glossy eyes, brows and a mouth on a curved patch over the
// front of the head. Each face has an open-eyed, a blinking and a talking version.
import * as THREE from 'three';
import { BROW_DARK, HAIR } from '../../art/charstyle/palette.js';
import { mix, shade } from './build.js';

const S = 512;
/** The patch of the head the face is painted on (radians around the front). */
const ARC = { phi: 2.3, top: 0.42, len: 1.95 };
const U = 100 / 1.0; // drawing units per radian

const INK = '#2b1d1a';

const BROWS = {
  soft: [2, -3, 0],
  high: [5, -5, 6],
  level: [0, -1, 0],
  cocked: [0, -1, 0, 7],
  angry: [-6, 0, -3],
  worried: [7, -1, 2],
  sly: [-4, 0, -4, 5],
};

function paint(sp, variant) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d');
  // origin = the middle of the face (eye line), y down, 100 units = 1 radian
  c.setTransform(S / (ARC.phi * U), 0, 0, S / (ARC.len * U), S / 2, ((Math.PI / 2 - ARC.top) / ARC.len) * S);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const adult = sp.band === 'adult';
  const old = adult || sp.band === 'g78';
  const has = (a) => sp.acc.some((x) => x.startsWith(a));
  const skin = sp.skin[0];
  const line = (pts, color, w) => {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    if (pts.length === 4) c.lineTo(pts[2], pts[3]);
    else c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  };
  const oval = (x, y, rx, ry, fill, rot = 0) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  };
  // rosy cheeks
  for (const sd of [-1, 1]) {
    const g = c.createRadialGradient(sd * 57, 27, 1, sd * 57, 27, 19);
    g.addColorStop(0, `${sp.skin[2]}b0`);
    g.addColorStop(1, `${sp.skin[2]}00`);
    c.fillStyle = g;
    c.fillRect(sd * 57 - 20, 6, 40, 42);
    if (sp.acc.includes('freckles'))
      for (const [x, y] of [
        [46, 18],
        [54, 22],
        [62, 17],
        [50, 27],
      ])
        oval(sd * x, y, 1.9, 1.9, shade(sp.skin[1], 0.92));
  }
  // eyes
  const ex = adult ? 34 : 38;
  const rx = adult ? 13 : old ? 16 : 18;
  const ry = adult ? 17 : old ? 22 : 25;
  const patch = has('eye patch');
  const lookX = sp.eyeMod === 'aside' ? -4 : 0;
  const lookY = sp.eyeMod === 'up' ? -4 : 0;
  const dark = mix(sp.eyes, '#140b10', 0.72);
  for (const sd of [-1, 1]) {
    if (patch && sd < 0) continue;
    const x = sd * ex;
    if (variant === 'blink') {
      line([x - rx, 3, x, 11, x + rx, 3], INK, 5);
      continue;
    }
    c.save();
    c.beginPath();
    c.ellipse(x, 0, rx, ry, 0, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = '#fffdf8';
    c.fillRect(x - rx, -ry, rx * 2, ry * 2);
    // a big iris that nearly fills the eye, lit from below
    const ix = x + lookX - sd * 1.5;
    const iy = lookY + 1.5;
    const g = c.createLinearGradient(0, iy - ry, 0, iy + ry);
    g.addColorStop(0, dark);
    g.addColorStop(0.45, mix(sp.eyes, dark, 0.35));
    g.addColorStop(1, mix(sp.eyes, '#ffffff', 0.32));
    oval(ix, iy, rx * 0.84, ry * 0.86, g);
    oval(ix, iy - 1, rx * 0.42, ry * 0.46, '#17090c');
    oval(ix - rx * 0.32, iy - ry * 0.38, rx * 0.3, ry * 0.26, '#ffffff');
    oval(ix + rx * 0.34, iy + ry * 0.4, rx * 0.14, ry * 0.12, 'rgba(255,255,255,0.85)');
    // soft shadow of the upper lid
    c.fillStyle = 'rgba(40,20,40,0.22)';
    c.beginPath();
    c.ellipse(x, -ry * 1.05, rx * 1.3, ry * 0.5, 0, 0, Math.PI * 2);
    c.fill();
    if (sp.eyeMod === 'lids' || sp.brow === 'sly') {
      c.fillStyle = skin;
      c.fillRect(x - rx - 2, -ry - 2, rx * 2 + 4, ry * 0.72);
    }
    c.restore();
    // upper lash line
    const lid = sp.eyeMod === 'lids' || sp.brow === 'sly';
    if (lid) line([x - rx, -ry * 0.34, x + rx, -ry * 0.34], INK, 5);
    else {
      c.beginPath();
      c.ellipse(x, 0.5, rx + 0.5, ry + 0.5, 0, Math.PI * 1.08, Math.PI * 1.92);
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.stroke();
    }
    c.beginPath();
    c.ellipse(x, 0.5, rx + 0.3, ry + 0.3, 0, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(43,29,26,0.45)';
    c.lineWidth = 1.6;
    c.stroke();
  }
  if (patch) {
    line([-100, -40, 90, -8], INK, 5);
    oval(-ex, 2, 20, 21, INK);
    oval(-ex - 5, -6, 6, 4, '#54464c');
  }
  // brows
  const light = ['blonde', 'platinum blonde', 'strawberry blonde', 'white', 'gray'].some(
    (n) => HAIR[n] === sp.hair,
  );
  const browC = light ? mix(sp.hair[1], BROW_DARK, 0.45) : mix(sp.hair[1], INK, 0.15);
  const [inner, arch, up, right] = BROWS[sp.brow] || BROWS.soft;
  for (const sd of [-1, 1]) {
    const y = -ry - 10 - up - (sd > 0 && right ? right : 0);
    line([sd * (ex - 12), y - inner, sd * ex, y + arch - 4, sd * (ex + 14), y + 2], browC, adult ? 6.5 : 6);
  }
  // beard and mustache
  if (sp.acc.includes('beard')) {
    c.beginPath();
    c.moveTo(-98, 0);
    c.quadraticCurveTo(-84, 34, -48, 36);
    c.quadraticCurveTo(0, 22, 48, 36);
    c.quadraticCurveTo(84, 34, 98, 0);
    c.lineTo(112, 130);
    c.lineTo(-112, 130);
    c.closePath();
    c.fillStyle = sp.hair[0];
    c.fill();
  }
  if (sp.acc.includes('beard') || sp.acc.includes('mustache')) {
    c.beginPath();
    c.moveTo(0, 30);
    c.bezierCurveTo(12, 24, 28, 28, 34, 40);
    c.bezierCurveTo(22, 46, 8, 44, 0, 38);
    c.bezierCurveTo(-8, 44, -22, 46, -34, 40);
    c.bezierCurveTo(-28, 28, -12, 24, 0, 30);
    c.fillStyle = sp.hair[1];
    c.fill();
  }
  // mouth
  const my = adult ? 51 : 44;
  const braces = sp.acc.includes('braces');
  const gap = sp.acc.includes('missing front tooth');
  let m = variant === 'talk' ? 'talk' : sp.mouth;
  if ((braces || gap) && !['open', 'grin', 'talk'].includes(m)) m = 'open';
  if (m === 'open' || m === 'grin' || m === 'talk') {
    const w = m === 'grin' ? 24 : m === 'talk' ? 13 : 18;
    const d = m === 'grin' ? 22 : m === 'talk' ? 24 : 19;
    c.beginPath();
    c.moveTo(-w, my - 3);
    c.quadraticCurveTo(0, my + 1, w, my - 3);
    c.bezierCurveTo(w * 0.95, my + d * 0.85, w * 0.45, my + d, 0, my + d);
    c.bezierCurveTo(-w * 0.45, my + d, -w * 0.95, my + d * 0.85, -w, my - 3);
    c.closePath();
    c.save();
    c.fillStyle = '#7a1f2b';
    c.fill();
    c.clip();
    oval(0, my + d, w * 0.62, d * 0.42, '#f2747c');
    c.fillStyle = '#ffffff';
    c.fillRect(-w, my - 6, w * 2, m === 'talk' ? 9 : 12);
    if (gap) {
      c.fillStyle = '#7a1f2b';
      c.fillRect(1, my - 6, 8, 13);
    }
    if (braces) {
      line([-w, my + 1, w, my + 1], '#8fa0b3', 2);
      c.fillStyle = '#b9c6d3';
      for (let x = -w + 5; x < w - 2; x += 7.5) c.fillRect(x, my - 1, 3.6, 4);
    }
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.stroke();
  } else if (m === 'smirk') line([-13, my + 3, 6, my + 11, 18, my - 4], INK, 4.4);
  else if (m === 'small') line([-9, my + 2, 0, my + 8, 9, my + 2], INK, 4.4);
  else if (m === 'flat') line([-12, my + 4, 12, my + 3], INK, 4.4);
  else if (m === 'frown') line([-13, my + 10, 0, my - 3, 13, my + 10], INK, 4.4);
  else if (m === 'half') line([-12, my + 1, 4, my + 11, 14, my], INK, 4.4);
  else line([-18, my - 1, 0, my + 15, 18, my - 1], INK, 4.6);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.shared = true;
  return t;
}

const cache = new Map();
const keyOf = (sp) =>
  [sp.band, sp.skin[0], sp.eyes, sp.hair[0], sp.brow, sp.mouth, sp.eyeMod, sp.acc.join(',')].join('|');

/** The face pictures of a spec: { open, blink, talk } (talk is painted when it's first needed). */
export function faceFor(sp) {
  const key = keyOf(sp);
  let f = cache.get(key);
  if (!f) {
    f = { sp, open: paint(sp, 'open'), blink: paint(sp, 'blink'), talk: null, refs: 0 };
    cache.set(key, f);
    if (cache.size > 160)
      for (const [k, v] of cache)
        if (v.refs <= 0 && k !== key) {
          for (const t of [v.open, v.blink, v.talk]) if (t) t.dispose();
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

/** Shapes a point of the unit head: a round skull, full cheeks and a soft chin. */
export function headShape(v) {
  const e = v.y;
  if (e < 0) {
    v.x *= 1 + 0.12 * Math.sin(Math.min(1, -e * 1.35) * Math.PI) * 0.6;
    v.z *= 1 + 0.03 * Math.sin(Math.min(1, -e) * Math.PI);
    v.y *= 0.93;
  }
  v.y *= 0.97;
  v.z *= 0.96;
  return v;
}

function shaped(g) {
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    headShape(v.fromBufferAttribute(p, i));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
export const HEAD = shaped(new THREE.SphereGeometry(1, 30, 22));
export const FACE = shaped(
  new THREE.SphereGeometry(1.012, 24, 20, Math.PI / 2 - ARC.phi / 2, ARC.phi, ARC.top, ARC.len),
);
FACE.userData.shared = true;
