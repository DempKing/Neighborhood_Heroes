// Characters as 2D sprites drawn from the character-sheet art: front and back
// views, a walk cycle (alternating steps), bobbing, jumping cheers and
// sitting. Each character keeps a scene node (root) so game code can move,
// turn, hide or attach things to it.
import { ADULT_CAST, adultSpec } from '../../art/charstyle/adults.js';
import { kidSpec, lookSpec, renderCharacter } from '../../art/charstyle/figure.js';
import { CLOTH } from '../../art/charstyle/palette.js';
import { KID_BY_ID } from '../data/kids.js';
import { RENDERS } from '../data/renders.js';
import { hashString } from '../game/rng.js';
import { PY } from './project.js';
import * as THREE from './three2d.js';

export const FRAME_M = 2.03; // the 720-unit art frame, in meters
export const CHAR_SCALE = 1.3; // characters read a bit bigger than life, like most 2D games
const FEET = 680 / 720;
const BMP_W = 160;
const BMP_H = 288; // cached raster size per pose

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
function frameImage(sp, view, step) {
  const key = `${specKey(sp)}|${view}|${step}`;
  let e = imgCache.get(key);
  if (!e) {
    const svg = renderCharacter({ ...sp, view, pose: { step } });
    const img = new Image();
    e = { img, ready: false, bmp: null };
    img.onload = () => {
      // rasterize once: drawing an SVG image every frame is slow
      const cv = document.createElement('canvas');
      cv.width = BMP_W;
      cv.height = BMP_H;
      cv.getContext('2d').drawImage(img, 0, 0, BMP_W, BMP_H);
      e.bmp = cv;
      e.ready = true;
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    imgCache.set(key, e);
    if (imgCache.size > 700) imgCache.delete(imgCache.keys().next().value);
  }
  return e;
}

// Pixel sprites: each frame is shrunk to its on-screen size in art pixels, its
// edge is made hard, and it gets a one-pixel dark outline, like hand-made pixel art.
const OUTLINE = [42, 30, 26];
const pixCache = new WeakMap();
/** A crisp, outlined copy of a sprite image at w x h art pixels (plus a 1px border). */
export function pixelSprite(src, w, h) {
  let m = pixCache.get(src);
  if (!m) {
    m = new Map();
    pixCache.set(src, m);
  }
  const key = `${w}x${h}`;
  let cv = m.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = w + 2;
  cv.height = h + 2;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(src, 1, 1, w, h);
  const W = cv.width;
  const H = cv.height;
  const im = c.getImageData(0, 0, W, H);
  const d = im.data;
  const solid = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const a = d[i * 4 + 3];
    if (a >= 100) {
      solid[i] = 1;
      d[i * 4 + 3] = 255;
    } else d[i * 4 + 3] = 0;
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (solid[i]) continue;
      if (
        (x > 0 && solid[i - 1]) ||
        (x < W - 1 && solid[i + 1]) ||
        (y > 0 && solid[i - W]) ||
        (y < H - 1 && solid[i + W])
      ) {
        d[i * 4] = OUTLINE[0];
        d[i * 4 + 1] = OUTLINE[1];
        d[i * 4 + 2] = OUTLINE[2];
        d[i * 4 + 3] = 255;
      }
    }
  c.putImageData(im, 0, 0);
  m.set(key, cv);
  if (m.size > 24) m.delete(m.keys().next().value);
  return cv;
}
/**
 * Draws an image into the world box (x, y, w, h in screen meters) as a pixel sprite
 * snapped to the art-pixel grid. Falls back to a plain draw when the view is too
 * close up for pixel art (big previews).
 */
export function drawPixel(ctx, img, x, y, w, h, mirror = false) {
  const T = ctx.getTransform();
  const pw = Math.round(w * T.a);
  const ph = Math.round(h * T.d);
  if (pw < 2 || ph < 2) return;
  if (ph > 260 || T.b || T.c) {
    if (mirror) {
      ctx.save();
      ctx.translate(x + w / 2, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, -w / 2, y, w, h);
      ctx.restore();
    } else ctx.drawImage(img, x, y, w, h);
    return;
  }
  const spr = pixelSprite(img, pw, ph);
  const dx = Math.round(x * T.a + T.e) - 1;
  const dy = Math.round(y * T.d + T.f) - 1;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (mirror) {
    ctx.translate(dx * 2 + spr.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(spr, dx, dy);
  ctx.restore();
}
/** A pixel-art ground shadow: a flat ellipse with hard edges. */
function shadow(ctx, X, Y) {
  ctx.fillStyle = 'rgba(40,24,10,0.28)';
  ctx.beginPath();
  ctx.ellipse(X, Y, 0.34, 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
}

const renderCache = new Map();
/** A kid's polished 2D render (view = 'front' | 'back'), or null if they don't have one. */
export function renderImage(id, view = 'front') {
  const r = RENDERS[id];
  if (!r) return null;
  const key = `${id}|${view}`;
  let img = renderCache.get(key);
  if (!img) {
    img = new Image();
    img.src = r[view];
    renderCache.set(key, img);
  }
  return img;
}

export class Character {
  constructor(look, opts = {}) {
    this.look = look;
    this.spec = specForLook(look, opts);
    this.root = new THREE.Group();
    this.root.userData.character = this;
    this.height = ((FRAME_M * (this.spec.heads * 100 * this.spec.f)) / 720 + 0.05) * CHAR_SCALE;
    this.anim = 'idle';
    this.phase = Math.random() * 10;
    this.t = 0;
    // kids with a polished render use it (except in team uniforms, which only the sheet art can show)
    this.hasRender = !opts.uniform && !!RENDERS[look.id];
    if (this.hasRender) {
      renderImage(look.id, 'front');
      renderImage(look.id, 'back');
    }
    // warm up the common frames
    for (const v of ['front', 'back']) for (const st of [0, 1, -1]) frameImage(this.spec, v, st);
  }

  setUniform(uniform, number) {
    this.spec = specForLook(this.look, { uniform, number });
    this.hasRender = false;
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
    const back = Math.cos(rot) < -0.35; // facing away from the viewer (toward -z)
    const moving = this.anim === 'walk' || this.anim === 'run';
    const ph = Math.sin(this.phase);
    const step = moving ? (ph > 0.35 ? 1 : ph < -0.35 ? -1 : 0) : 0;
    if (this.hasRender && this.drawRender(ctx, X, Y, alpha, back, moving, ph)) return;
    let e = frameImage(this.spec, back ? 'back' : 'front', step);
    // a new look's art loads in the background: keep showing the last frame until it's ready
    if (!e.ready) e = this.lastFrame;
    else this.lastFrame = e;
    if (!e || !e.ready) return;
    let lift = (r.position.y || 0) * PY;
    if (moving) lift += Math.abs(Math.cos(this.phase)) * 0.05;
    if (this.anim === 'cheer') lift += Math.abs(Math.sin(this.t * 7)) * 0.32;
    if (this.anim === 'talk') lift += Math.abs(Math.sin(this.t * 9)) * 0.015;
    const H = FRAME_M * PY * CHAR_SCALE;
    const Wd = H * (400 / 720);
    const sit = this.anim === 'sit';
    ctx.globalAlpha = alpha;
    shadow(ctx, X, Y);
    const sq = this.anim === 'cheer' ? 1 + Math.sin(this.t * 14) * 0.02 : 1;
    // big on screen (creator close-up): draw the crisp vector art; otherwise the cached bitmap
    const src = H / px > BMP_H * 0.9 ? e.img : e.bmp;
    const top = Y - H * FEET * sq - lift + (sit ? 0.34 : 0);
    if (sit) {
      // seated: draw the upper body only (the legs are under the desk/bench)
      ctx.save();
      ctx.beginPath();
      ctx.rect(X - Wd, top - 1, Wd * 2, H * 0.62 + 1);
      ctx.clip();
      drawPixel(ctx, src, X - Wd / 2, top, Wd, H * sq);
      ctx.restore();
    } else drawPixel(ctx, src, X - Wd / 2, top, Wd, H * sq);
    ctx.globalAlpha = 1;
  }

  /** Draw the polished render (no walk frames, so walking sways and bobs instead). False until it has loaded. */
  drawRender(ctx, X, Y, alpha, back, moving, ph) {
    const img = renderImage(this.look.id, back ? 'back' : 'front');
    if (!img || !img.complete || !img.naturalWidth) return false;
    const r = this.root;
    let lift = (r.position.y || 0) * PY;
    if (moving) lift += Math.abs(Math.cos(this.phase)) * 0.06;
    if (this.anim === 'cheer') lift += Math.abs(Math.sin(this.t * 7)) * 0.32;
    if (this.anim === 'talk') lift += Math.abs(Math.sin(this.t * 9)) * 0.015;
    const H = (this.height - 0.05 * CHAR_SCALE) * PY;
    const Wd = (H * img.naturalWidth) / img.naturalHeight;
    const sit = this.anim === 'sit';
    const sq = this.anim === 'cheer' ? 1 + Math.sin(this.t * 14) * 0.02 : 1;
    ctx.globalAlpha = alpha;
    shadow(ctx, X, Y);
    ctx.save();
    const baseY = Y - lift + (sit ? 0.34 + H * 0.22 : 0); // renders fill their frame, so seated ones sink lower
    if (sit) {
      ctx.beginPath();
      ctx.rect(X - Wd, baseY - H * sq - 1, Wd * 2, H * 0.5 + 1);
      ctx.clip();
    }
    // pixel art doesn't rotate: walking bobs (above) instead of swaying
    drawPixel(ctx, img, X - Wd / 2, baseY - H * sq, Wd, H * sq, Math.sin(r.rotation.y) < -0.3);
    ctx.restore();
    ctx.globalAlpha = 1;
    return true;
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
