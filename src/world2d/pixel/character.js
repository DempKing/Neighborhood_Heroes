// Hand-built pixel-art characters. Every kid, the player and every grown-up is
// drawn pixel by pixel from their character spec (skin, hair style and color,
// eyes, build, height, top, bottom, shoes, accessories, uniform), in three
// views (front, back, side) with a walk cycle. Parts are layered like a
// pixel artist would: hair behind, legs and shoes, torso and arms, head and
// face, hair in front, hats and glasses; then the raster cel-shades every part
// from the top-left light and outlines it with a darker shade of its own color.
import { DIGITS } from './pix.js';
import { hexRgb, ramp, Raster } from './raster.js';

export const SPR_W = 36;
export const SPR_H = 54;
const CL = SPR_W / 2; // first column right of the center line
export const SPR_FOOT = SPR_H - 2;
const FOOT = SPR_FOOT; // bottom row of the feet (one row left for the outline)
/** Art pixels per meter the sprites are drawn for (matches the world's default zoom). */
export const SPRITE_PPM = 24;

const EYE_DARK = '#2b1d16';
const MOUTH = '#8a3b33';
const WHITE = '#fbf6ea';

const c0 = (pair, fb = '#888888') => (Array.isArray(pair) ? pair[0] : pair) || fb;
const has = (sp, a) => (sp.acc || []).some((x) => x.startsWith(a));

/** Body measurements in pixels for a spec. */
function body(sp) {
  const adult = sp.band === 'adult' || (sp.heads || 4.5) >= 5.8;
  const hd = sp.heads || 4.5;
  const f = sp.f || 1;
  const torsoH = Math.max(6, Math.round((7 + (hd - 4.5) * 3.1) * f));
  const kind0 = sp.buildKind || '';
  const legAdj = kind0 === 'lanky' || kind0 === 'tall-for-age' ? 1 : kind0 === 'stocky' ? -1 : 0;
  const legH = Math.max(5, Math.round((6 + (hd - 4.5) * 4.6) * f) + legAdj);
  const w = (sp.build && sp.build.w) || 1;
  const kind = sp.buildKind || '';
  // half width: skinny/lanky/wiry 4, average 5, sturdy 6, stocky/round 6-7
  let hw = w < 0.97 ? 4 : w < 1.04 ? 5 : 6;
  if (kind === 'stocky') hw += 1;
  hw += adult ? 1 : 0;
  // torso outline: a belly bulge (round) or a V from the shoulders (wiry)
  const shape = sp.build && sp.build.belly ? 'belly' : kind === 'wiry' ? 'v' : '';
  const headH = adult ? 12 : 12;
  const headHW = 6; // half width of the head
  const lw = Math.max(2, hw - 2); // leg width
  const legTop = FOOT - 1 - legH;
  const torsoTop = legTop - torsoH;
  const headTop = torsoTop - 1 - headH;
  return { adult, torsoH, legH, hw, headH, headHW, lw, legTop, torsoTop, headTop, shape };
}

/** Row half-widths of the head (a rounded box, wider at the cheeks). */
function headRows(H, HW) {
  const rows = [];
  for (let i = 0; i < H; i++) {
    let w = HW;
    if (i === 0 || i === H - 1) w = HW - 2;
    else if (i === 1 || i === H - 2) w = HW - 1;
    rows.push(w);
  }
  return rows;
}

const LONG = new Set(['long straight', 'long wavy', 'box braids', 'braids', 'locs', 'french braid']);
const MEDIUM = new Set(['bob', 'shaggy', 'curtains']);

/**
 * Draws one frame. view: 'front' | 'back' | 'side' (side faces right);
 * step: -1 | 0 | 1 (walk cycle: legs apart one way, together, the other way).
 */
export function drawCharacter(sp, view = 'front', step = 0) {
  const g = new Raster(SPR_W, SPR_H);
  const B = body(sp);
  const skin = ramp(c0(sp.skin, '#c98b5e'));
  const hair = ramp(c0(sp.hair, '#7a4a2a'));
  const top = ramp(c0(sp.main, '#e63946'));
  const second = ramp(c0(sp.second, '#f7f4ea'));
  const bottom = ramp(c0(sp.bottomColor, '#4a6fa5'));
  const shoe = ramp(c0(sp.shoeUpper, '#f7f4ea'));
  const sole = ramp(c0(sp.sole, '#1d3557'));
  const accent = ramp(c0(sp.accent, '#ffd23f'));
  const ctx = { sp, g, B, skin, hair, top, second, bottom, shoe, sole, accent, view, step };
  // walking bob: the body rises a pixel between strides
  const bob = step === 0 ? 0 : 1;
  ctx.bob = bob;
  if (view === 'side') drawSide(ctx);
  else drawFrontBack(ctx, view === 'back');
  return g.toCanvas({ flat: new Set(['eye', 'mouth']) });
}

// ------------------------------------------------------------------ front/back
function drawFrontBack(ctx, back) {
  const { sp, g, B, skin, hair, top, bottom, step } = ctx;
  const style = sp.hairStyle || 'short';
  const yb = ctx.bob; // shift the upper body down on strides
  const hT = B.headTop + yb;
  const tT = B.torsoTop + yb;
  // 1. long hair and capes hang behind everything
  if (has(sp, 'superhero cape')) {
    const cape = ctx.accent;
    for (let y = tT; y <= B.legTop + Math.floor(B.legH / 2); y++) {
      const spread = B.hw + 1 + Math.floor((y - tT) / 3);
      g.rect(CL - spread, y, spread * 2, 1, 'cape', cape);
    }
  }
  if (back && (has(sp, 'giant backpack') || has(sp, 'backpack'))) {
    /* drawn after the torso */
  }
  hairBehind(ctx, style, hT, tT, back);
  // 2. legs, bottoms and shoes
  legs(ctx, back);
  // 3. torso and arms
  torso(ctx, tT, back);
  // 4. head
  const rows = headRows(B.headH, B.headHW);
  for (let i = 0; i < B.headH; i++) g.rect(CL - rows[i], hT + i, rows[i] * 2, 1, 'skin', skin);
  // ears
  g.rect(CL - B.headHW - 1, hT + 6, 1, 2, 'skin', skin);
  g.rect(CL + B.headHW, hT + 6, 1, 2, 'skin', skin);
  // neck
  g.rect(CL - 2, tT - 1, 4, 1, 'neck', { ...skin, b: skin.sh, hl: skin.sh, sh: skin.dk });
  if (!back) face(ctx, hT);
  // 5. hair
  hairFront(ctx, style, hT, back, rows);
  // 6. headwear and glasses
  headwear(ctx, hT, back, rows);
  if (back && has(sp, 'giant backpack')) {
    const bp = ctx.accent;
    g.rect(CL - B.hw - 1, tT + 1, B.hw * 2 + 2, Math.min(B.torsoH + 2, 10), 'pack', bp);
    g.rect(CL - B.hw + 1, tT + 5, B.hw * 2 - 2, 3, 'pocket', ramp('#' + hexToStr(bp.sh)));
  }
  void hair;
  void top;
  void bottom;
  void step;
}

const hexToStr = (rgb) => rgb.map((v) => v.toString(16).padStart(2, '0')).join('');

function legs(ctx, back) {
  const { sp, g, B, skin, bottom, step } = ctx;
  const bt = sp.bottom || 'shorts';
  const lw = B.lw;
  const legL = CL - 1 - lw; // left leg x
  const legR = CL + 1;
  const sockless = ['shorts', 'cargo', 'bball', 'skirt'].includes(bt);
  // stride: one leg lifts a pixel (front/back views)
  const liftL = step === 1 ? 1 : 0;
  const liftR = step === -1 ? 1 : 0;
  const yb = ctx.bob;
  for (const [x, lift] of [
    [legL, liftL],
    [legR, liftR],
  ]) {
    const top = B.legTop + yb;
    const bot = FOOT - 2 - lift;
    for (let y = top; y <= bot; y++) g.rect(x, y, lw, 1, 'leg', skin);
    // trousers
    let cover = 0;
    if (['jeans', 'track', 'slacks', 'scrubs', 'overall', 'leggings'].includes(bt)) cover = bot - top + 1;
    else if (bt === 'bball') cover = Math.ceil(B.legH * 0.6);
    else if (bt === 'cargo') cover = Math.ceil(B.legH * 0.5);
    else if (bt === 'shorts') cover = Math.ceil(B.legH * 0.42);
    const legColor = bt === 'leggings' ? ramp(c0(sp.leggings, '#3a3a44')) : bottom;
    if (cover) g.rect(x, top, lw, Math.min(cover, bot - top + 1), 'pants', legColor);
    if (bt === 'track' && cover)
      g.rect(x === legL ? x : x + lw - 1, top, 1, cover, 'stripe', ramp('#f7f4ea'));
    if (bt === 'cargo')
      g.rect(x === legL ? x : x + lw - 1, top + 2, 1, 2, 'pocket', ramp('#' + hexToStr(bottom.sh)));
    if (bt === 'jeans' && cover > 3) {
      // light outer seam and a turned-up cuff
      for (let y = top + 1; y < top + cover - 1; y += 2)
        g.dot(x === legL ? x : x + lw - 1, y, hexToRgbStr(bottom.hl));
      g.rect(x, top + cover - 1, lw, 1, 'cuff', ramp('#' + hexToStr(bottom.hl)));
    }
    if (bt === 'slacks' && cover > 3 && lw > 2)
      g.rect(x + Math.floor(lw / 2), top + 1, 1, cover - 1, 'crease', ramp('#' + hexToStr(bottom.sh)));
    if (has(sp, 'knee pads')) g.rect(x, top + Math.ceil(B.legH * 0.5), lw, 2, 'pad', ramp('#3a3a44'));
    if (has(sp, 'band-aid') && x === legL) g.dot(x + 1, top + Math.ceil(B.legH * 0.55), '#f2d0a0');
    if (has(sp, 'lucky socks') && sockless) g.rect(x, bot - 1, lw, 2, 'sock', ctx.accent);
    else if (sockless && B.legH > 5 && sp.shoeKind !== 'sandals')
      g.rect(x, bot, lw, 1, 'sock', ramp('#f7f4ea'));
    // shoes: one row of upper and a sole, wider than the leg; tall for boots
    const sh = sp.shoe || 'low';
    const tall = sh === 'rain' ? 3 : sh === 'high' || sh === 'boots' ? 2 : 1;
    const fx = x === legL ? x - 1 : x;
    const footY = FOOT - lift;
    shoePixels(ctx, fx, footY, lw + 1, tall, sh);
  }
  // crotch / waistband row joins the legs
  const top = B.legTop + yb;
  if (bt !== 'skirt') {
    const legColor = bt === 'leggings' ? ramp(c0(sp.leggings, '#3a3a44')) : bottom;
    g.rect(CL - 1, top, 2, bt === 'shorts' || bt === 'cargo' ? 2 : 1, 'pants', legColor);
  } else {
    // a flared skirt
    const len = Math.max(3, Math.ceil(B.legH * 0.55));
    for (let i = 0; i < len; i++) {
      const hw = B.hw + Math.floor(i / 2);
      g.rect(CL - hw, top + i, hw * 2, 1, 'skirt', bottom);
    }
  }
  void back;
}
const hexToRgbStr = (rgb) => `#${hexToStr(rgb)}`;

/** One shoe: upper rows ending at footY - 1 and a sole row at footY. */
function shoePixels(ctx, fx, footY, w, tall, sh) {
  const { sp, g, skin, shoe, sole } = ctx;
  const kind = sp.shoeKind;
  if (kind === 'sandals') {
    // bare foot with a strap across it on a flat sole
    g.rect(fx, footY - tall, w, tall, 'leg', skin);
    for (let i = 0; i < w; i += 2) g.dot(fx + i, footY - 1, hexToRgbStr(shoe.b));
    g.rect(fx, footY, w, 1, 'sole', shoe);
    return;
  }
  g.rect(fx, footY - tall, w, tall, 'shoe', shoe);
  if (kind === 'cleats') {
    // dark studded sole with a colored stripe on the upper
    g.rect(fx, footY, w, 1, 'sole', ramp('#2f3040'));
    for (let i = 1; i < w; i += 2) g.dot(fx + i, footY, '#8a8c99');
    g.dot(fx + Math.floor(w / 2), footY - 1, hexToRgbStr(ctx.accent.b));
    return;
  }
  g.rect(fx, footY, w, 1, 'sole', sh === 'lightup' ? ctx.accent : sole);
  if (sh === 'lightup') g.dot(fx + 1, footY, '#fff27a');
  if (sh === 'slip') {
    // checkerboard slip-ons
    for (let i = 0; i < w; i += 2) g.dot(fx + i, footY - 1, hexToRgbStr(shoe.dk));
  }
}

function torso(ctx, tT, back) {
  const { sp, g, B, skin, top, second, step } = ctx;
  const tp = sp.top || 'tee';
  const hw = B.hw;
  const H = B.torsoH;
  // body
  for (let y = 0; y < H; y++) {
    let w = y === 0 ? hw - 1 : hw;
    if (B.shape === 'belly' && y >= Math.floor(H / 3) && y < H - 1) w += 1;
    if (B.shape === 'v' && y > 0 && y < Math.ceil(H / 2)) w += 1;
    g.rect(CL - w, tT + y, w * 2, 1, 'top', top);
  }
  // arms: 2 px wide, a bit longer than the torso; they swing a pixel when walking
  const sleeve = {
    tee: 2,
    raglan: 2,
    polo: 2,
    jersey: 2,
    tank: 0,
    vest: 2,
    overalls: 2,
    longsleeve: 99,
    hoodie: 99,
    dino: 99,
    cardigan: 99,
    labcoat: 99,
    suit: 99,
    tie: 99,
    windbreaker: 99,
    track: 99,
    scrubs: 2,
  }[tp];
  const armLen = H + 1;
  for (const side of [-1, 1]) {
    const ao = B.shape ? 1 : 0; // arms hang outside a belly or broad shoulders
    const ax = side < 0 ? CL - hw - 2 - ao : CL + hw + ao;
    const swing = step === 0 ? 0 : step * side;
    const ay = tT + 1 + (swing > 0 ? 1 : 0);
    const len = armLen - (swing > 0 ? 1 : 0);
    let armRamp = top;
    if (tp === 'raglan') armRamp = second;
    if (tp === 'vest' || tp === 'overalls') armRamp = tp === 'vest' ? second : top;
    const sl = sleeve == null ? 2 : sleeve;
    for (let i = 0; i < len; i++) {
      const isHand = i >= len - 2;
      const inSleeve = i < sl && !isHand;
      g.rect(ax, ay + i, 2, 1, isHand || !inSleeve ? 'arm' : 'sleeve', isHand || !inSleeve ? skin : armRamp);
    }
    if (has(sp, 'friendship bracelets'))
      g.dot(ax + (side < 0 ? 0 : 1), ay + len - 3, hexToRgbStr(ctx.accent.b));
    if (has(sp, 'cast with') && side > 0) g.rect(ax, ay + len - 5, 2, 3, 'cast', ramp('#f3efe4'));
  }
  // garment details
  if (tp === 'overalls' || sp.bottom === 'overall') {
    const ov = ctx.bottom;
    const by = tT + Math.floor(H * 0.35);
    g.rect(CL - hw + 2, by, (hw - 2) * 2, tT + H - by, 'bib', ov);
    g.rect(CL - hw + 1, tT, 1, by - tT, 'strap', ov);
    g.rect(CL + hw - 2, tT, 1, by - tT, 'strap', ov);
    if (!back) {
      g.dot(CL - hw + 1, by, '#f4d35e');
      g.dot(CL + hw - 2, by, '#f4d35e');
    }
  }
  if (!back) {
    if (tp === 'polo' || tp === 'tie' || tp === 'suit') {
      g.rect(CL - 2, tT, 2, 1, 'collar', second);
      g.rect(CL, tT, 2, 1, 'collar', second);
      g.dot(CL - 1, tT + 2, hexToRgbStr(top.sh));
    }
    if (tp === 'tie' || tp === 'suit') {
      g.rect(CL - 1, tT + 1, 2, Math.min(H - 2, 6), 'tie', ctx.accent);
    }
    if (tp === 'suit' || tp === 'cardigan' || tp === 'labcoat') {
      // open jacket: inner shirt strip down the middle
      const inner = tp === 'labcoat' ? ramp(c0(sp.main, '#9aa3ad')) : second;
      const coat = tp === 'labcoat' ? ramp('#f3f1ea') : top;
      for (let y = 0; y < H; y++) {
        const w = y === 0 ? hw - 1 : hw;
        g.rect(CL - w, tT + y, w - 1, 1, 'coat', coat);
        g.rect(CL + 1, tT + y, w - 1, 1, 'coat', coat);
        g.rect(CL - 1, tT + y, 2, 1, 'inner', inner);
      }
      if (tp === 'labcoat') {
        // the coat hangs past the hips
        g.rect(CL - hw, tT + H, hw - 1, 3, 'coat', coat);
        g.rect(CL + 1, tT + H, hw - 1, 3, 'coat', coat);
      }
    }
    if (tp === 'hoodie' || tp === 'dino') {
      g.rect(CL - 3, tT, 6, 1, 'hood', ramp(hexToRgbStr(top.sh)));
      g.dot(CL - 2, tT + 1, WHITE);
      g.dot(CL + 1, tT + 1, WHITE);
      g.rect(CL - 3, tT + H - 3, 6, 2, 'pouch', ramp(hexToRgbStr(top.sh)));
    }
    if (tp === 'jersey') {
      g.rect(CL - 2, tT, 4, 1, 'trim', second);
      numberAt(g, CL - 2, tT + 2, sp.number || 1, second, true);
    } else if (
      sp.bigEmblem ||
      (sp.emblem && sp.emblem !== 'none' && ['tee', 'raglan', 'longsleeve'].includes(tp))
    ) {
      emblem(g, sp.emblem, CL - (sp.bigEmblem ? 2 : hw - 1), tT + 2, ctx.accent);
    }
    if (tp === 'windbreaker' || tp === 'track') g.rect(CL - 1, tT, 1, H, 'zip', second);
    if (has(sp, 'fanny pack')) g.rect(CL - 3, tT + H - 2, 6, 2, 'fanny', ctx.accent);
    if (has(sp, 'giant backpack') || has(sp, 'backpack')) {
      g.rect(CL - hw + 1, tT, 1, Math.min(H, 5), 'strap', ctx.accent);
      g.rect(CL + hw - 2, tT, 1, Math.min(H, 5), 'strap', ctx.accent);
    }
  } else if (tp === 'jersey') {
    numberAt(g, CL - 3, tT + 2, sp.number || 1, second, false);
  } else if (tp === 'hoodie' || tp === 'dino') {
    g.rect(CL - 4, tT, 8, 3, 'hoodback', ramp(hexToRgbStr(top.sh)));
    if (tp === 'dino') for (let i = 0; i < 4; i++) g.dot(CL - 1, tT + i * 2, '#9bd13b');
  }
  // a pattern over the shirt
  pattern(ctx, tT, H);
  if (has(sp, 'scarf')) g.rect(CL - 4, tT - 1, 8, 2, 'scarf', ctx.accent);
}

/** Stripes, dots, plaid, camo or tie-dye over the shirt pixels. */
function pattern(ctx, tT, H) {
  const { sp, g, B } = ctx;
  const p = sp.pattern;
  if (!p) return;
  const x0 = CL - B.hw;
  for (let y = tT; y < tT + H; y++)
    for (let x = x0; x < CL + B.hw; x++) {
      if (!g.is(x, y, 'top') && !g.is(x, y, 'sleeve')) continue;
      const dy = y - tT;
      const dx = x - x0;
      let col = null;
      if (p === 'stripes' && dy % 3 === 1) col = '#f7f4ea';
      if (p === 'dots' && dy % 3 === 1 && (dx + (dy % 6 === 1 ? 0 : 2)) % 4 === 1) col = '#f7f4ea';
      if (p === 'plaid' && (dx % 4 === 1 || dy % 4 === 2))
        col = dx % 4 === 1 && dy % 4 === 2 ? '#1d3557' : '#a32a33';
      if (p === 'camo' && ((dx * 7 + dy * 5) % 11 < 3 || (dx * 3 + dy * 9) % 13 < 2))
        col = (dx + dy) % 2 ? '#4f6c28' : '#8b5e3c';
      if (p === 'tiedye')
        col = ['#ffd23f', '#74c0f2', '#8e6ce6', '#9bd13b', '#ff7eb6'][
          (Math.abs(dx - B.hw) + Math.abs(dy - 3)) % 5
        ];
      if (col) g.set(x, y, 'top-' + col, ramp(col));
    }
}

const DIG = DIGITS;
function numberAt(g, x, y, n, rp, small) {
  const s = String(n).slice(-2);
  const col = hexToRgbStr(rp.b);
  if (small) {
    // front: one small digit on the chest
    const d = DIG[s[s.length - 1]];
    d.forEach((row, j) => [...row].forEach((b, i) => b === '1' && j < 4 && g.dot(x + i + 1, y + j, col)));
    return;
  }
  let cx = x - (s.length - 1) * 2;
  for (const ch of s) {
    DIG[ch].forEach((row, j) => [...row].forEach((b, i) => b === '1' && g.dot(cx + i, y + j, col)));
    cx += 4;
  }
}

const EMB = {
  star: ['01010', '11111', '01110', '01010'],
  heart: ['01010', '11111', '01110', '00100'],
  bolt: ['00110', '01100', '11110', '00110', '01100'],
  dino: ['00011', '00111', '11110', '01010'],
  paw: ['10101', '00000', '01110', '01110'],
  rocket: ['00100', '01110', '01110', '11011'],
};
function emblem(g, kind, x, y, rp) {
  const m = EMB[kind] || EMB.star;
  const col = hexToRgbStr(rp.b);
  m.forEach((row, j) => [...row].forEach((b, i) => b === '1' && g.dot(x + i, y + j, col)));
}

function face(ctx, hT) {
  const { sp, g, skin } = ctx;
  const ey = hT + 7;
  const eye = sp.eyes || '#5a3a22';
  const browCol = hexToRgbStr(ramp(c0(sp.hair, '#4a2e1f')).dk);
  // eyes: a dark pupil with a colored iris under it and a tiny shine
  for (const x of [CL - 3, CL + 2]) {
    if (x === CL - 3 && has(sp, 'eye patch')) {
      g.rect(x - 1, ey - 1, 3, 2, 'patch', ramp('#2b2b30'));
      continue;
    }
    g.dot(x, ey - 1, EYE_DARK, 'eye');
    g.dot(x, ey, eye, 'eye');
  }
  // brows by mood
  const brow = sp.brow || 'soft';
  const by = ey - 3;
  if (brow === 'angry') {
    g.dot(CL - 4, by, browCol, 'eye');
    g.dot(CL - 3, by + 1, browCol, 'eye');
    g.dot(CL + 3, by, browCol, 'eye');
    g.dot(CL + 2, by + 1, browCol, 'eye');
  } else if (brow === 'worried') {
    g.dot(CL - 4, by + 1, browCol, 'eye');
    g.dot(CL - 3, by, browCol, 'eye');
    g.dot(CL + 3, by + 1, browCol, 'eye');
    g.dot(CL + 2, by, browCol, 'eye');
  } else if (brow === 'cocked' || brow === 'sly') {
    g.rect(CL - 4, by + 1, 2, 1, 'brow', ramp(browCol));
    g.rect(CL + 2, by, 2, 1, 'brow', ramp(browCol));
  } else if (brow !== 'none') {
    g.rect(CL - 4, by, 2, 1, 'brow', ramp(browCol));
    g.rect(CL + 2, by, 2, 1, 'brow', ramp(browCol));
  }
  // blush and freckles
  const blush = (sp.skin && sp.skin[2]) || '#e2876f';
  g.dot(CL - 5, ey + 1, blush, 'eye');
  g.dot(CL + 4, ey + 1, blush, 'eye');
  if (has(sp, 'freckles')) {
    g.dot(CL - 4, ey + 2, hexToRgbStr(skin.sh), 'eye');
    g.dot(CL + 3, ey + 2, hexToRgbStr(skin.sh), 'eye');
  }
  // mouth by mood
  const my = ey + 3;
  let m = sp.mouth || 'smile';
  if (has(sp, 'braces') || has(sp, 'missing front tooth')) m = 'grin';
  if (m === 'grin') {
    g.dot(CL - 2, my, MOUTH, 'mouth');
    g.dot(CL - 1, my + 1, MOUTH, 'mouth');
    g.dot(CL, my + 1, MOUTH, 'mouth');
    g.dot(CL + 1, my, MOUTH, 'mouth');
    g.dot(
      CL - 1,
      my,
      has(sp, 'missing front tooth') ? MOUTH : has(sp, 'braces') ? '#c9d1d9' : WHITE,
      'mouth',
    );
    g.dot(CL, my, has(sp, 'braces') ? '#c9d1d9' : WHITE, 'mouth');
  } else if (m === 'smirk') {
    g.dot(CL - 1, my + 1, MOUTH, 'mouth');
    g.dot(CL, my + 1, MOUTH, 'mouth');
    g.dot(CL + 1, my, MOUTH, 'mouth');
  } else if (m === 'frown') {
    g.dot(CL - 2, my + 1, MOUTH, 'mouth');
    g.dot(CL - 1, my, MOUTH, 'mouth');
    g.dot(CL, my, MOUTH, 'mouth');
    g.dot(CL + 1, my + 1, MOUTH, 'mouth');
  } else if (m === 'small' || m === 'half') {
    g.dot(CL - 1, my, MOUTH, 'mouth');
  } else {
    g.dot(CL - 2, my, MOUTH, 'mouth');
    g.dot(CL - 1, my + 1, MOUTH, 'mouth');
    g.dot(CL, my + 1, MOUTH, 'mouth');
    g.dot(CL + 1, my, MOUTH, 'mouth');
  }
  if (has(sp, 'beard')) {
    for (let y = ey + 2; y < hT + 12; y++)
      g.rect(CL - 5 + Math.max(0, y - (ey + 4)), y, 10 - 2 * Math.max(0, y - (ey + 4)), 1, 'hair', ctx.hair);
    g.dot(CL - 1, my + 1, MOUTH, 'mouth');
    g.dot(CL, my + 1, MOUTH, 'mouth');
  } else if (has(sp, 'mustache')) g.rect(CL - 2, my - 1, 4, 1, 'hair', ctx.hair);
}

// ------------------------------------------------------------------ hair
/** Hair that hangs behind the head and body (long styles, tails seen from behind). */
function hairBehind(ctx, style, hT, tT, back) {
  const { g, hair, B } = ctx;
  const id = 'hair';
  if (LONG.has(style)) {
    const len = style === 'french braid' ? 0 : style === 'long wavy' || style === 'locs' ? 9 : 8;
    if (len) {
      for (let y = hT + 4; y < tT + len; y++) {
        const wave = style === 'long wavy' && (y >> 1) % 2 ? 1 : 0;
        g.rect(CL - B.headHW - 1 - wave, y, (B.headHW + 1 + wave) * 2, 1, id, hair);
      }
      if (style === 'box braids' || style === 'locs' || style === 'braids')
        for (let x = CL - B.headHW; x < CL + B.headHW; x += 2)
          g.dot(x, tT + len - 1, hexToRgbStr(hair.dk), id);
    }
  }
  if (style === 'bob' || style === 'shaggy')
    for (let y = hT + 4; y < hT + B.headH + 1; y++)
      g.rect(CL - B.headHW - 1, y, (B.headHW + 1) * 2, 1, id, hair);
  if (back && (style === 'ponytail' || style === 'headband + ponytail'))
    g.rect(CL - 1, hT + 5, 2, B.headH, id, hair);
  if (back && style === 'french braid')
    for (let y = hT + 6; y < tT + 6; y++) g.rect(CL - 1 + ((y >> 1) % 2), y, 2, 1, id, hair);
  if (style === 'curly afro' || style === 'high puff') {
    if (style === 'curly afro') {
      const cx = CL;
      const cy = hT + 5;
      const r = B.headHW + 3;
      for (let y = cy - r; y <= cy + r; y++)
        for (let x = cx - r - 1; x <= cx + r; x++) {
          const dx = x + 0.5 - cx;
          const dy = (y - cy) * 1.15;
          if (dx * dx + dy * dy <= r * r) g.set(x, y, id, hair);
        }
    }
  }
}

/** Hair over the head: cap, fringe, sides, tufts, tails and buns, by style. */
function hairFront(ctx, style, hT, back, rows) {
  const { g, hair, B, sp } = ctx;
  const id = 'hair';
  const HW = B.headHW;
  const cap = (depth, extra = 0) => {
    for (let i = 0; i < depth; i++) {
      const w = (rows[i] ?? HW) + (i > 0 ? extra : 0);
      g.rect(CL - w, hT + i, w * 2, 1, id, hair);
    }
  };
  const sides = (from, to, w = 1) => {
    for (let y = hT + from; y < hT + to; y++) {
      g.rect(CL - HW - (w - 1), y, w, 1, id, hair);
      g.rect(CL + HW - 1, y, w, 1, id, hair);
    }
  };
  const fullBack = () => {
    // seen from behind, hair covers the head down to the nape
    for (let i = 0; i < B.headH - 2; i++) g.rect(CL - rows[i], hT + i, rows[i] * 2, 1, id, hair);
  };
  if (style === 'bald') {
    g.dot(CL - 3, hT + 1, hexToRgbStr(ctx.skin.hl));
    return;
  }
  if (style === 'buzz cut' || style === 'crew cut' || style === 'fade') {
    const d = style === 'buzz cut' ? 2 : 3;
    if (back) for (let i = 0; i < B.headH - 3; i++) g.rect(CL - rows[i], hT + i, rows[i] * 2, 1, id, hair);
    else {
      cap(d);
      if (style !== 'buzz cut') sides(d, d + 2);
      if (style === 'crew cut') g.rect(CL - 4, hT + d, 8, 1, id, hair);
    }
    return;
  }
  if (back) {
    fullBack();
    if (style === 'mohawk') {
      for (let y = hT - 3; y < hT + B.headH - 2; y++) g.rect(CL - 1, y, 2, 1, 'hair', hair);
    }
    if (style === 'spiky' || style === 'faux hawk') spikes(g, hT, hair, style === 'faux hawk');
    if (style === 'space buns' || style === 'top bun' || style === 'high puff') buns(ctx, style, hT);
    if (style === 'pigtails') pigtails(ctx, hT);
    if (style === 'ponytail' || style === 'headband + ponytail') g.rect(CL - 2, hT + 2, 4, 3, id, hair);
    if (style === 'headband + ponytail') g.rect(CL - rows[3], hT + 3, rows[3] * 2, 1, 'band', ctx.accent);
    if (style === 'curly top' || style === 'curly afro') curls(ctx, hT);
    return;
  }
  switch (style) {
    case 'side part':
    case 'pixie':
      cap(4);
      // a swept fringe, longer on the left
      g.rect(CL - HW, hT + 4, 5, 1, id, hair);
      g.rect(CL - HW, hT + 5, 2, 1, id, hair);
      g.dot(CL + 1, hT + 1, hexToRgbStr(hair.dk), 'part');
      sides(4, style === 'pixie' ? 8 : 6);
      break;
    case 'spiky':
    case 'faux hawk':
      cap(4);
      sides(4, 6);
      g.rect(CL - 4, hT + 4, 2, 1, id, hair);
      g.rect(CL + 1, hT + 4, 2, 1, id, hair);
      spikes(g, hT, hair, style === 'faux hawk');
      break;
    case 'mohawk':
      for (let y = hT - 3; y < hT + 5; y++) g.rect(CL - 1, y, 2, 1, id, hair);
      g.rect(CL - 2, hT - 1, 4, 3, id, hair);
      break;
    case 'cowlick':
      cap(4);
      sides(4, 6);
      g.rect(CL - HW + 1, hT + 4, HW * 2 - 2, 1, id, hair);
      g.dot(CL + 2, hT - 1, hexToRgbStr(hair.b), id);
      g.dot(CL + 3, hT - 2, hexToRgbStr(hair.b), id);
      break;
    case 'messy mop':
    case 'shaggy':
      cap(4, 1);
      for (let x = CL - HW - 1; x < CL + HW + 1; x++) {
        // a ragged fringe that stops above the eyes
        g.rect(x, hT + 4, 1, (x * 7) % 3 === 0 ? 2 : 1, id, hair);
      }
      sides(4, style === 'shaggy' ? 11 : 8, 2);
      // tufts on top
      g.dot(CL - 3, hT - 1, hexToRgbStr(hair.b), id);
      g.dot(CL + 2, hT - 1, hexToRgbStr(hair.b), id);
      break;
    case 'bowl cut':
      cap(5, 1);
      g.rect(CL - HW - 1, hT + 5, HW * 2 + 2, 1, id, hair);
      sides(5, 8, 2);
      break;
    case 'curtains':
      cap(4);
      // middle part, falling to both sides
      g.clear(CL - 1, hT + 3);
      g.rect(CL - HW, hT + 4, 3, 2, id, hair);
      g.rect(CL + HW - 3, hT + 4, 3, 2, id, hair);
      sides(4, 9);
      g.dot(CL - 1, hT + 1, hexToRgbStr(hair.dk), 'part');
      break;
    case 'bob':
      cap(4, 1);
      g.rect(CL - HW, hT + 4, HW * 2, 1, id, hair);
      sides(4, 12, 2);
      break;
    case 'long straight':
    case 'long wavy':
    case 'box braids':
    case 'braids':
    case 'locs':
      cap(4, 1);
      g.dot(CL - 1, hT + 1, hexToRgbStr(hair.dk), 'part');
      g.rect(CL - HW, hT + 4, 2, 2, id, hair);
      g.rect(CL + HW - 2, hT + 4, 2, 2, id, hair);
      sides(4, 13, 2);
      if (style !== 'long straight' && style !== 'long wavy')
        for (let y = hT + 6; y < hT + 13; y += 2) {
          g.dot(CL - HW - 1, y, hexToRgbStr(hair.dk), id);
          g.dot(CL + HW, y, hexToRgbStr(hair.dk), id);
        }
      break;
    case 'ponytail':
    case 'headband + ponytail':
    case 'french braid':
      cap(4);
      g.rect(CL - HW + 1, hT + 4, 3, 1, id, hair);
      g.rect(CL + HW - 4, hT + 4, 3, 1, id, hair);
      sides(4, 6);
      if (style === 'headband + ponytail') g.rect(CL - rows[2], hT + 2, rows[2] * 2, 1, 'band', ctx.accent);
      // the tail peeks out to one side
      if (style !== 'french braid') g.rect(CL + HW, hT + 3, 2, 6, id, hair);
      break;
    case 'pigtails':
      cap(4);
      g.rect(CL - HW + 1, hT + 4, HW * 2 - 2, 1, id, hair);
      sides(4, 6);
      pigtails(ctx, hT);
      break;
    case 'space buns':
    case 'top bun':
    case 'high puff':
      cap(4);
      sides(4, 6);
      g.rect(CL - HW + 1, hT + 4, 4, 1, id, hair);
      buns(ctx, style, hT);
      break;
    case 'twists':
      cap(4, 1);
      for (let x = CL - HW; x < CL + HW; x += 2) g.rect(x, hT - 1, 1, 2, id, hair);
      sides(4, 7);
      break;
    case 'curly top':
    case 'curly afro':
      cap(4, style === 'curly afro' ? 1 : 0);
      sides(4, 7, style === 'curly afro' ? 2 : 1);
      curls(ctx, hT);
      break;
    default:
      cap(4);
      sides(4, 6);
      g.rect(CL - HW + 1, hT + 4, HW * 2 - 2, 1, id, hair);
  }
  void sp;
}
function spikes(g, hT, hair, hawk) {
  const xs = hawk ? [-1, 0] : [-5, -3, -1, 1, 3];
  for (const dx of xs) {
    const h = hawk ? 3 : dx === -1 || dx === 1 ? 3 : 2;
    for (let i = 1; i <= h; i++) g.rect(CL + dx, hT - i, i === h ? 1 : 2, 1, 'hair', hair);
  }
}
function buns(ctx, style, hT) {
  const { g, hair, B } = ctx;
  const bun = (cx, cy, r) => {
    for (let y = -r; y <= r; y++)
      for (let x = -r - 1; x <= r; x++)
        if ((x + 0.5) ** 2 + y * y <= r * r + 0.5) g.set(cx + x, cy + y, 'bun', hair);
  };
  if (style === 'space buns') {
    bun(CL - B.headHW + 1, hT, 2);
    bun(CL + B.headHW - 1, hT, 2);
  } else bun(CL, hT - 2, style === 'high puff' ? 3 : 2);
}
function pigtails(ctx, hT) {
  const { g, hair, B } = ctx;
  for (const side of [-1, 1]) {
    const x = side < 0 ? CL - B.headHW - 3 : CL + B.headHW + 1;
    g.rect(x, hT + 4, 2, 7, 'tail', hair);
    g.rect(x + (side < 0 ? 1 : 0), hT + 3, 1, 1, 'tie', ctx.accent);
  }
}
function curls(ctx, hT) {
  const { g, hair } = ctx;
  for (let x = CL - ctx.B.headHW; x < CL + ctx.B.headHW; x += 3) {
    g.rect(x, hT - 1, 2, 1, 'hair', hair);
    g.dot(x + 1, hT + 1, hexToRgbStr(hair.dk), 'hair');
  }
}

// ------------------------------------------------------------------ hats & glasses
function headwear(ctx, hT, back, rows) {
  const { g, sp, B } = ctx;
  const acc = ctx.accent;
  const HW = B.headHW;
  if (has(sp, 'beanie')) {
    for (let i = -1; i < 4; i++) {
      const w = (rows[Math.max(0, i)] ?? HW) + (i >= 2 ? 1 : 0) - (i < 0 ? 2 : 0);
      g.rect(CL - w, hT + i, w * 2, 1, 'beanie', acc);
    }
    g.rect(CL - HW - 1, hT + 3, HW * 2 + 2, 2, 'cuff', ramp(hexToRgbStr(acc.sh)));
    g.dot(CL - 1, hT - 2, WHITE, 'pom');
    g.dot(CL, hT - 2, WHITE, 'pom');
  } else if (has(sp, 'bucket hat')) {
    for (let i = -1; i < 3; i++)
      g.rect(CL - HW + (i < 0 ? 2 : 0), hT + i, (HW - (i < 0 ? 2 : 0)) * 2, 1, 'hat', acc);
    g.rect(CL - HW - 2, hT + 3, HW * 2 + 4, 1, 'brim', ramp(hexToRgbStr(acc.sh)));
  } else if (has(sp, 'backwards cap') || has(sp, 'ball cap')) {
    for (let i = -1; i < 3; i++)
      g.rect(CL - HW + (i < 0 ? 2 : 0), hT + i, (HW - (i < 0 ? 2 : 0)) * 2, 1, 'cap', acc);
    g.rect(CL - HW, hT + 3, HW * 2, 1, 'capband', ramp(hexToRgbStr(acc.sh)));
    const brimFront = has(sp, 'ball cap') ? !back : back;
    if (brimFront) g.rect(CL - HW + 1, hT + 4, HW * 2 - 2, 1, 'brim', ramp(hexToRgbStr(acc.dk)));
    else g.rect(CL - 2, hT - 2, 4, 1, 'brim', ramp(hexToRgbStr(acc.dk)));
  }
  if (has(sp, 'sweatband') || (has(sp, 'bandana') && sp.bandanaOnHead))
    g.rect(CL - rows[3], hT + 3, rows[3] * 2, 1, 'band', acc);
  if (has(sp, 'headphones')) {
    g.rect(CL - HW, hT - 1, HW * 2, 1, 'phones', ramp('#3a3a44'));
    g.rect(CL - HW - 2, hT + 5, 2, 3, 'cup', acc);
    g.rect(CL + HW, hT + 5, 2, 3, 'cup', acc);
  }
  if (back) return;
  const ey = hT + 7;
  if (has(sp, 'sport goggles')) {
    g.rect(CL - HW, ey - 1, HW * 2, 1, 'strap2', acc);
    g.rectDot(CL - 4, ey - 2, 3, 3, '#8fd0f2', 'gog');
    g.rectDot(CL + 1, ey - 2, 3, 3, '#8fd0f2', 'gog');
    g.dot(CL - 3, ey - 1, EYE_DARK, 'eye');
    g.dot(CL + 2, ey - 1, EYE_DARK, 'eye');
  } else if (has(sp, 'glasses') || has(sp, 'sunglasses')) {
    const fr = has(sp, 'sunglasses') ? '#2b1d16' : '#3a2a24';
    for (const x of [CL - 4, CL + 1]) {
      g.dot(x, ey - 2, fr, 'glass');
      g.dot(x + 1, ey - 2, fr, 'glass');
      g.dot(x + 2, ey - 2, fr, 'glass');
      g.dot(x, ey - 1, fr, 'glass');
      g.dot(x + 2, ey - 1, fr, 'glass');
      g.dot(x, ey, fr, 'glass');
      g.dot(x + 2, ey, fr, 'glass');
      if (has(sp, 'sunglasses')) {
        g.dot(x + 1, ey - 1, fr, 'glass');
        g.dot(x + 1, ey, fr, 'glass');
      }
    }
    g.dot(CL - 1, ey - 1, fr, 'glass');
    g.dot(CL, ey - 1, fr, 'glass');
  }
  if (has(sp, 'star earrings')) {
    g.dot(CL - HW - 1, ey + 1, '#ffd23f', 'ear');
    g.dot(CL + HW, ey + 1, '#ffd23f', 'ear');
  }
  if (has(sp, 'hearing aids')) g.dot(CL + HW, ey - 1, '#c9d1d9', 'ear');
}

// ------------------------------------------------------------------ side view
function drawSide(ctx) {
  const { sp, g, B, skin, hair, top, bottom, step } = ctx;
  const style = sp.hairStyle || 'short';
  const yb = ctx.bob;
  const hT = B.headTop + yb;
  const tT = B.torsoTop + yb;
  const bt = sp.bottom || 'shorts';
  const tw = Math.max(3, B.hw - 1); // half depth of the torso from the side
  const lw = B.lw;
  // legs: apart on strides
  const legX = (k) => CL - Math.ceil(lw / 2) + k;
  const legs =
    step === 0
      ? [[0, 0]]
      : [
          [-2, 0],
          [2, 1],
        ];
  for (const [dx] of legs) {
    const x = legX(dx);
    for (let y = B.legTop + yb; y <= FOOT - 2; y++) {
      // legs lean: shift the lower half by half the stride
      const t = (y - B.legTop) / Math.max(1, B.legH);
      const off = Math.round(dx * t * 0.5);
      g.rect(x + off, y, lw, 1, 'leg', skin);
      let cover = 0;
      if (['jeans', 'track', 'slacks', 'scrubs', 'overall', 'leggings'].includes(bt)) cover = 99;
      else if (bt === 'bball') cover = B.legH * 0.6;
      else if (bt === 'cargo' || bt === 'skirt') cover = B.legH * 0.5;
      else if (bt === 'shorts') cover = B.legH * 0.42;
      if (y - (B.legTop + yb) < cover)
        g.rect(x + off, y, lw, 1, 'pants', bt === 'leggings' ? ramp(c0(sp.leggings, '#3a3a44')) : bottom);
    }
    const off = Math.round(dx * 0.5);
    const sh = sp.shoe || 'low';
    const tall = sh === 'rain' ? 3 : sh === 'high' || sh === 'boots' ? 2 : 1;
    shoePixels(ctx, x + off, FOOT, lw + 2, tall, sh);
  }
  // back arm (behind the body) swings opposite the front arm
  const swing = step * 2;
  const armRows = B.torsoH + 1;
  const armX = (s) => CL - 1 + s;
  const sleeveLong = [
    'longsleeve',
    'hoodie',
    'dino',
    'cardigan',
    'labcoat',
    'suit',
    'tie',
    'windbreaker',
    'track',
  ].includes(sp.top);
  const armAt = (s, id) => {
    for (let i = 0; i < armRows; i++) {
      const t = i / armRows;
      const x = armX(Math.round(s * t));
      const hand = i >= armRows - 2;
      const sl = sleeveLong ? !hand : i < 2 && sp.top !== 'tank';
      g.rect(x, tT + 1 + i, 2, 1, sl ? id + 'sleeve' : id + 'arm', sl ? top : skin);
    }
  };
  if (step !== 0) armAt(-swing, 'b');
  // torso
  if (has(sp, 'superhero cape'))
    for (let y = tT; y < B.legTop + yb + 3; y++) g.rect(CL - tw - 2, y, 2, 1, 'cape', ctx.accent);
  for (let y = 0; y < B.torsoH; y++) g.rect(CL - tw, tT + y, tw * 2, 1, 'top', top);
  if (sp.top === 'overalls' || sp.bottom === 'overall')
    g.rect(CL - tw + 1, tT + 2, tw * 2 - 1, B.torsoH - 2, 'bib', bottom);
  if (has(sp, 'giant backpack'))
    g.rect(CL - tw - 3, tT + 1, 3, Math.min(B.torsoH + 1, 9), 'pack', ctx.accent);
  if (bt === 'skirt')
    for (let i = 0; i < Math.ceil(B.legH * 0.5); i++)
      g.rect(
        CL - tw - Math.floor(i / 2),
        B.legTop + yb + i,
        tw * 2 + Math.floor(i / 2) * 2,
        1,
        'skirt',
        bottom,
      );
  if (sp.top === 'labcoat') g.rect(CL - tw, tT + B.torsoH, tw * 2, 3, 'coat', ramp('#f3f1ea'));
  pattern({ ...ctx, B: { ...B, hw: tw } }, tT, B.torsoH);
  // neck and head (facing right)
  g.rect(CL - 1, tT - 1, 3, 1, 'neck', { ...skin, b: skin.sh, hl: skin.sh, sh: skin.dk });
  const rows = headRows(B.headH, B.headHW);
  hairBehindSide(ctx, style, hT, tT);
  for (let i = 0; i < B.headH; i++) g.rect(CL - rows[i] + 1, hT + i, rows[i] * 2 - 1, 1, 'skin', skin);
  g.dot(CL + B.headHW, hT + 8, hexToRgbStr(skin.b), 'nose');
  g.rect(CL - 2, hT + 6, 1, 2, 'ear', { ...skin, b: skin.sh });
  // face
  const ey = hT + 7;
  if (has(sp, 'sport goggles') || has(sp, 'glasses')) {
    g.rectDot(CL + 2, ey - 2, 3, 3, has(sp, 'sport goggles') ? '#8fd0f2' : '#3a2a24', 'glass');
    g.rect(CL - 1, ey - 1, 3, 1, 'arm2', ramp('#3a2a24'));
  }
  g.dot(CL + 3, ey - 1, EYE_DARK, 'eye');
  g.dot(CL + 3, ey, sp.eyes || '#5a3a22', 'eye');
  g.rect(CL + 2, ey - 3, 2, 1, 'brow', ramp(hexToRgbStr(hair.dk)));
  g.dot(CL + 2, ey + 1, (sp.skin && sp.skin[2]) || '#e2876f', 'eye');
  g.dot(CL + 4, ey + 3, MOUTH, 'mouth');
  g.dot(CL + 3, ey + 3, MOUTH, 'mouth');
  hairSide(ctx, style, hT, rows);
  headwear({ ...ctx }, hT, true, rows);
  // front arm
  armAt(swing, 'f');
  if (has(sp, 'scarf')) g.rect(CL - 2, tT - 1, 5, 2, 'scarf', ctx.accent);
}
function hairBehindSide(ctx, style, hT, tT) {
  const { g, hair, B } = ctx;
  if (LONG.has(style) && style !== 'french braid')
    for (let y = hT + 4; y < tT + 8; y++) g.rect(CL - B.headHW, y, 5, 1, 'hair', hair);
  if (MEDIUM.has(style) || style === 'bob')
    for (let y = hT + 4; y < hT + B.headH; y++) g.rect(CL - B.headHW, y, 4, 1, 'hair', hair);
  if (style === 'ponytail' || style === 'headband + ponytail')
    g.rect(CL - B.headHW - 2, hT + 4, 3, 7, 'hair', hair);
  if (style === 'french braid')
    for (let y = hT + 6; y < tT + 6; y++) g.rect(CL - B.headHW + ((y >> 1) % 2), y, 2, 1, 'hair', hair);
  if (style === 'pigtails') g.rect(CL - B.headHW - 2, hT + 4, 2, 7, 'hair', hair);
  if (style === 'curly afro') {
    const r = B.headHW + 3;
    const cy = hT + 5;
    for (let y = cy - r; y <= cy + r - 2; y++)
      for (let x = CL - r - 1; x <= CL + r - 2; x++) {
        const dx = x + 0.5 - (CL - 1);
        const dy = (y - cy) * 1.15;
        if (dx * dx + dy * dy <= r * r) g.set(x, y, 'hair', hair);
      }
  }
}
function hairSide(ctx, style, hT, rows) {
  const { g, hair, B } = ctx;
  if (style === 'bald') return;
  const depth = style === 'buzz cut' ? 2 : 4;
  for (let i = 0; i < depth; i++) g.rect(CL - rows[i] + 1, hT + i, rows[i] * 2 - 1, 1, 'hair', hair);
  // back of the head is covered down to the nape
  if (style !== 'buzz cut' && style !== 'mohawk')
    for (let y = hT + depth; y < hT + B.headH - 3; y++) g.rect(CL - B.headHW, y, 4, 1, 'hair', hair);
  // fringe in front
  if (['bowl cut', 'messy mop', 'shaggy', 'bob', 'curtains'].includes(style))
    g.rect(CL + 2, hT + 4, 3, 1, 'hair', hair);
  if (style === 'spiky' || style === 'faux hawk') spikes(g, hT, hair, style === 'faux hawk');
  if (style === 'mohawk') for (let y = hT - 3; y < hT + 2; y++) g.rect(CL - 2, y, 4, 1, 'hair', hair);
  if (['space buns', 'top bun', 'high puff'].includes(style))
    buns(ctx, style === 'space buns' ? 'top bun' : style, hT);
  if (style === 'curly top' || style === 'curly afro' || style === 'twists') curls(ctx, hT);
}

/** The pixel height of the drawn figure (top of the head to the soles). */
export function figureHeight(sp) {
  const B = body(sp);
  return FOOT - B.headTop + 1;
}
/** Rows from the top of the frame to the hips (for seated figures). */
export function hipRow(sp) {
  return body(sp).legTop + 1;
}
export { hexRgb };

/** The square (in sprite pixels) that frames a head-and-shoulders portrait. */
export function portraitBox(sp) {
  const B = body(sp);
  const size = 22;
  const y = Math.max(0, Math.min(SPR_H - size, B.headTop - 4));
  return { x: CL - size / 2, y, size };
}
