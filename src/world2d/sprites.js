// Characters as hand-built pixel sprites (see pixel/character.js): front,
// back and side views, a walk cycle with a one-pixel bob, jumping cheers and
// sitting. Each character keeps a scene node (root) so game code can move,
// turn, hide or attach things to it.
import { ADULT_CAST, adultSpec } from '../../art/charstyle/adults.js';
import { kidSpec, lookSpec } from '../../art/charstyle/figure.js';
import { CLOTH } from '../../art/charstyle/palette.js';
import { KID_BY_ID } from '../data/kids.js';
import { hashString } from '../game/rng.js';
import { PY } from './project.js';
import {
  drawCharacter,
  figureHeight,
  hipRow,
  portraitBox,
  SPR_FOOT,
  SPR_H,
  SPR_W,
  SPRITE_PPM,
} from './pixel/character.js';
import { mixRgb, ramp } from './pixel/pix.js';
import * as THREE from './three2d.js';

function pal(hex) {
  const c = new THREE.Color(hex);
  const d = c.clone().multiplyScalar(0.78);
  return [`#${c.getHexString()}`, `#${d.getHexString()}`];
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
    };
  }
  return sp;
}

const imgCache = new Map();
const specKeys = new WeakMap();
/** A cache key covering everything that changes how a spec looks (skin, hair, clothes, shoes, build...). */
function specKey(sp) {
  let k = specKeys.get(sp);
  if (k == null) {
    try {
      k = JSON.stringify(sp);
    } catch {
      k = `${sp.id}|${sp.top}|${sp.main && sp.main[0]}|${sp.number}|${sp.grade}`;
    }
    specKeys.set(sp, k);
  }
  return k;
}
/** The hand-built pixel frame for a spec, view ('front' | 'back' | 'side') and walk step, cached. */
export function frameImage(sp, view, step) {
  const key = `${specKey(sp)}|${view}|${step}`;
  let cv = imgCache.get(key);
  if (!cv) {
    cv = drawCharacter(sp, view, step);
    imgCache.set(key, cv);
    if (imgCache.size > 900) imgCache.delete(imgCache.keys().next().value);
  }
  return cv;
}

/**
 * Draws a native pixel sprite with its feet at screen-meter (X, Y). At the world's
 * usual zoom one sprite pixel is one art pixel; closer views scale it by whole
 * numbers so the pixels stay square and crisp. clipRows keeps only the top rows.
 */
export function drawSprite(ctx, cv, X, Y, mirror = false, clipRows = 0) {
  const T = ctx.getTransform();
  const r = T.a / SPRITE_PPM;
  let s = r >= 1.5 ? Math.round(r) : r >= 0.75 ? 1 : r;
  let img = cv;
  if (s < 1) {
    // zoomed far out: a smaller pixel copy (hard edges, no blur)
    img = shrunk(cv, Math.max(4, Math.round(SPR_W * s)));
    s = img.width / SPR_W;
  }
  const dx = Math.round(X * T.a + T.e - (SPR_W / 2) * s);
  const dy = Math.round(Y * T.d + T.f - (SPR_FOOT + 1) * s);
  const rows = Math.round((clipRows || SPR_H) * (img.height / SPR_H));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (mirror) {
    ctx.translate(dx * 2 + SPR_W * s, 0);
    ctx.scale(-1, 1);
  }
  const k = s * (SPR_W / img.width);
  ctx.drawImage(img, 0, 0, img.width, rows, dx, dy, img.width * k, rows * k);
  ctx.restore();
}

const shrinkCache = new WeakMap();
/** A sprite shrunk to w pixels wide by area averaging, with its alpha made hard again. */
function shrunk(cv, w) {
  let m = shrinkCache.get(cv);
  if (!m) shrinkCache.set(cv, (m = new Map()));
  let out = m.get(w);
  if (out) return out;
  const h = Math.round((w * SPR_H) / SPR_W);
  out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const c = out.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(cv, 0, 0, w, h);
  const im = c.getImageData(0, 0, w, h);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] >= 110 ? 255 : 0;
  c.putImageData(im, 0, 0);
  m.set(w, out);
  return out;
}

/**
 * A pixel-art portrait (head and shoulders) of a look on a canvas `px` sprite pixels
 * per art pixel, over a banded backdrop in `bg`. Shown with image-rendering: pixelated.
 */
export function pixelPortrait(look, bg = '#bde0fe', px = 4) {
  const sp = specForLook(look);
  const box = portraitBox(sp);
  const cv = document.createElement('canvas');
  cv.width = cv.height = box.size * px;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  // backdrop: two bands of the color and a soft disc behind the head, all on the pixel grid
  const r = ramp(bg);
  const light = mixRgb(r.hl, '#ffffff', 0.08);
  const rgbStr = (v) => `rgb(${v[0]},${v[1]},${v[2]})`;
  c.fillStyle = rgbStr(light);
  c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = rgbStr(mixRgb(r.hl, '#ffffff', 0.5));
  for (let y = 0; y < box.size; y++)
    for (let x = 0; x < box.size; x++) {
      const dx = x + 0.5 - box.size / 2;
      const dy = y + 0.5 - box.size * 0.45;
      if (dx * dx + dy * dy < (box.size * 0.42) ** 2) c.fillRect(x * px, y * px, px, px);
    }
  c.fillStyle = rgbStr(r.b);
  c.fillRect(0, Math.round(box.size * 0.78) * px, cv.width, cv.height);
  c.drawImage(frameImage(sp, 'front', 0), box.x, box.y, box.size, box.size, 0, 0, cv.width, cv.height);
  cv.classList.add('pixel-art');
  return cv;
}

/** The whole figure as a pixel canvas (front view), px canvas pixels per art pixel. */
export function pixelFigure(look, px = 4, opts = {}) {
  const sp = opts.spec || specForLook(look);
  const cv = document.createElement('canvas');
  cv.width = SPR_W * px;
  cv.height = SPR_H * px;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.drawImage(frameImage(sp, 'front', 0), 0, 0, cv.width, cv.height);
  cv.classList.add('pixel-art');
  return cv;
}

/** A pixel-art ground shadow: a flat ellipse with hard edges. */
function shadow(ctx, X, Y) {
  ctx.fillStyle = 'rgba(40,24,10,0.28)';
  ctx.beginPath();
  ctx.ellipse(X, Y, 0.34, 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
}

export class Character {
  constructor(look, opts = {}) {
    this.look = look;
    this.spec = specForLook(look, opts);
    this.root = new THREE.Group();
    this.root.userData.character = this;
    this.height = figureHeight(this.spec) / SPRITE_PPM / PY;
    this.anim = 'idle';
    this.phase = Math.random() * 10;
    this.t = 0;
    // every character (kids, the player, grown-ups) is a hand-built pixel sprite
    this.hasRender = false;
    for (const v of ['front', 'back']) frameImage(this.spec, v, 0);
  }

  setUniform(uniform, number) {
    this.spec = specForLook(this.look, { uniform, number });
    this.height = figureHeight(this.spec) / SPRITE_PPM / PY;
  }

  update(dt, anim = 'idle', speed = 1) {
    if (anim !== this.anim) {
      this.anim = anim;
      this.t = 0;
    }
    this.t += dt;
    const rate = anim === 'run' ? 11 : anim === 'walk' ? 7.5 * speed : 0;
    this.phase += dt * rate;
  }

  /** Draw at screen-meter position (X, Y) of the feet. */
  draw(ctx, px, X, Y, alpha = 1) {
    const r = this.root;
    const rot = r.rotation.y;
    const s = Math.sin(rot);
    const c = Math.cos(rot);
    // facing the viewer (+z), away (-z) or across the screen (side view, mirrored for left)
    const view = Math.abs(s) > 0.72 ? 'side' : c < 0 ? 'back' : 'front';
    const moving = this.anim === 'walk' || this.anim === 'run';
    const ph = Math.sin(this.phase);
    const step = moving ? (ph > 0.35 ? 1 : ph < -0.35 ? -1 : 0) : 0;
    const cv = frameImage(this.spec, view, step);
    let lift = (r.position.y || 0) * PY;
    // the classic one-pixel bob on the passing frames
    if (moving && step === 0) lift += 1 / SPRITE_PPM;
    if (this.anim === 'cheer') lift += Math.round(Math.abs(Math.sin(this.t * 7)) * 8) / SPRITE_PPM;
    if (this.anim === 'talk') lift += Math.sin(this.t * 9) > 0.6 ? 1 / SPRITE_PPM : 0;
    const sit = this.anim === 'sit';
    ctx.globalAlpha = alpha;
    shadow(ctx, X, Y);
    // seated: the upper body only (the legs are under the desk/bench), sunk to seat height
    const hip = hipRow(this.spec);
    const seatDrop = sit ? (SPR_FOOT + 1 - hip) / SPRITE_PPM - 0.42 : 0;
    drawSprite(ctx, cv, X, Y - lift + seatDrop, view === 'side' && s < 0, sit ? hip : 0);
    ctx.globalAlpha = 1;
  }

  /** Screen-meter box (for picking and occlusion). */
  box(X, Y) {
    const H = this.height * PY;
    return { x0: X - 0.4, x1: X + 0.4, y0: Y - H - 0.1, y1: Y + 0.12 };
  }

  dispose() {}
}

export function buildCharacter(look, opts = {}) {
  return new Character(look, opts);
}
