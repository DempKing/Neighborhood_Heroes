// Hand-built pixel-art characters. Every kid, the player and every grown-up is
// drawn pixel by pixel from their character spec (skin, hair style and color,
// eyes, build, height, top, bottom, shoes, accessories, uniform), in three
// views (front, back, side) with a walk cycle. Parts are layered like a
// pixel artist would: hair behind, legs and shoes, torso and arms, head and
// face, hair in front, hats and glasses; then the raster cel-shades every part
// from the top-left light and outlines it with a darker shade of its own color.
//
// Characters are chibi: a big head (about 17 px) with real eyes (a lash line,
// a colored iris and a shine), brows, a nose, cheeks and a mouth that shows the
// mood, so each kid can be told apart by face, hair shape and clothes.
import { DIGITS, mixRgb } from './pix.js';
import { hexRgb, ramp, Raster } from './raster.js';

export const SPR_W = 48;
export const SPR_H = 72;
const CL = SPR_W / 2; // first column right of the center line
export const SPR_FOOT = SPR_H - 2;
const FOOT = SPR_FOOT; // bottom row of the soles (one row left for the outline)
/** Art pixels per meter the sprites are drawn for (matches the world's default zoom). */
export const SPRITE_PPM = 24;

const EYE_DARK = '#24160f';
const MOUTH = '#7a2f2a';
const TONGUE = '#d9686a';
const WHITE = '#fbf6ea';
const METAL = '#b8c2cc';

const c0 = (pair, fb = '#888888') => (Array.isArray(pair) ? pair[0] : pair) || fb;
const has = (sp, a) => (sp.acc || []).some((x) => x.startsWith(a));
const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
const shadeOf = (rp) => ramp(hex(rp.sh));
const flat = (rp) => ({ ...rp, hl: rp.b, sh: rp.b, dk: rp.sh });

const LONG = new Set(['long straight', 'long wavy', 'box braids', 'locs']);
const LONG_SIDE = new Set(['long straight', 'long wavy', 'box braids', 'locs', 'bob', 'shaggy']);
const SLEEVE_LONG = new Set([
  'longsleeve',
  'hoodie',
  'dino',
  'cardigan',
  'labcoat',
  'suit',
  'tie',
  'windbreaker',
  'track',
]);
const PANTS = new Set(['jeans', 'track', 'slacks', 'scrubs', 'overall', 'leggings']);

/** Body measurements in pixels for a spec. */
function body(sp) {
  const adult = sp.band === 'adult' || (sp.heads || 4.5) >= 5.8;
  const hd = sp.heads || 4.5;
  const f = sp.f || 1;
  const kind = sp.buildKind || '';
  const legAdj = kind === 'lanky' || kind === 'tall-for-age' ? 2 : kind === 'stocky' ? -1 : 0;
  const torsoH = Math.max(9, Math.round((10 + (hd - 4.5) * 3.6) * f));
  const legH = Math.max(8, Math.round((9 + (hd - 4.5) * 5) * f) + legAdj);
  const w = (sp.build && sp.build.w) || 1;
  // half width of the torso: slim 5, average 6, sturdy 7, stocky/round 8
  let hw = w < 0.97 ? 5 : w < 1.04 ? 6 : 7;
  if (kind === 'stocky') hw += 1;
  if (adult) hw += 1;
  const shape = sp.build && sp.build.belly ? 'belly' : kind === 'wiry' ? 'v' : '';
  const headH = adult ? 16 : 17;
  const headHW = adult ? 7 : 8; // half width of the head
  const lw = Math.max(3, hw - 2); // leg width
  const aw = adult || hw >= 7 ? 3 : 3; // arm width
  const legTop = FOOT - 2 - legH;
  const torsoTop = legTop - torsoH;
  const headTop = torsoTop - 1 - headH;
  return { adult, torsoH, legH, hw, headH, headHW, lw, aw, legTop, torsoTop, headTop, shape };
}

/** Row half-widths of the head: a round top, full cheeks, a soft chin. */
function headRows(H, HW) {
  const rows = [];
  for (let i = 0; i < H; i++) {
    let w = HW;
    if (i === 0) w = HW - 3;
    else if (i === 1) w = HW - 1;
    else if (i === H - 1) w = HW - 3;
    else if (i === H - 2) w = HW - 1;
    rows.push(w);
  }
  return rows;
}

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
  const dye = sp.dye ? ramp(c0(sp.dye.color || sp.dye, '#ff7eb6')) : null;
  const ctx = { sp, g, B, skin, hair, top, second, bottom, shoe, sole, accent, dye, view, step };
  ctx.bob = step === 0 ? 0 : 1; // the body dips a pixel on strides
  if (view === 'side') drawSide(ctx);
  else drawFrontBack(ctx, view === 'back');
  return g.toCanvas({ flat: new Set(['eye', 'mouth']) });
}

// ------------------------------------------------------------------ front/back
function drawFrontBack(ctx, back) {
  const { sp, g, B, skin } = ctx;
  const style = sp.hairStyle || 'short';
  const yb = ctx.bob;
  const hT = B.headTop + yb;
  const tT = B.torsoTop + yb;
  // 1. capes and long hair hang behind everything
  if (has(sp, 'superhero cape')) cape(ctx, tT, back);
  hairBehind(ctx, style, hT, tT, back);
  if (!back && has(sp, 'giant backpack')) {
    // the pack peeks out past both shoulders
    g.rect(CL - B.hw - 2, tT + 1, B.hw * 2 + 4, Math.min(B.torsoH + 1, 12), 'pack', ctx.accent);
  }
  // 2. legs, bottoms and shoes
  legs(ctx, back);
  // 3. torso and arms
  torso(ctx, tT, back);
  // 4. neck and head
  g.rect(CL - 2, tT - 1, 4, 2, 'neck', flat(shadeOf(skin)));
  const rows = headRows(B.headH, B.headHW);
  for (let i = 0; i < B.headH; i++) g.rect(CL - rows[i], hT + i, rows[i] * 2, 1, 'skin', skin);
  const ey = hT + eyeRow(B);
  // ears
  for (const x of [CL - B.headHW - 1, CL + B.headHW]) {
    g.rect(x, ey - 1, 1, 3, 'ear', skin);
    if (!back) g.dot(x, ey, hex(skin.sh), 'ear');
  }
  if (!back) face(ctx, hT, ey);
  // 5. hair
  hairFront(ctx, style, hT, back, rows);
  // 6. headwear, glasses, ear things
  headwear(ctx, hT, ey, back, rows);
  if (back && has(sp, 'giant backpack')) backpack(ctx, tT);
  if (has(sp, 'scarf')) scarf(ctx, tT, back);
}

const eyeRow = (B) => Math.round(B.headH * 0.56);

function cape(ctx, tT, back) {
  const { g, B, accent } = ctx;
  const bottom = B.legTop + ctx.bob + Math.floor(B.legH * 0.7);
  for (let y = tT; y <= bottom; y++) {
    const spread = B.hw + 2 + Math.floor((y - tT) / 3);
    g.rect(CL - spread, y, spread * 2, 1, 'cape', accent);
  }
  if (back) {
    // a big star on the back of the cape
    emblem(g, 'star', CL - 2, tT + 4, ramp('#ffd23f'));
  }
}

function backpack(ctx, tT) {
  const { g, B, accent } = ctx;
  const h = Math.min(B.torsoH + 2, 13);
  g.rect(CL - B.hw - 1, tT, B.hw * 2 + 2, h, 'pack', accent);
  g.rect(
    CL - B.hw + 1,
    tT + Math.floor(h / 2),
    B.hw * 2 - 2,
    Math.ceil(h / 2) - 1,
    'pocket',
    shadeOf(accent),
  );
  g.dot(CL - 1, tT + Math.floor(h / 2), METAL);
  g.dot(CL, tT + Math.floor(h / 2), METAL);
}

function scarf(ctx, tT, back) {
  const { g, accent } = ctx;
  g.rect(CL - 5, tT - 1, 10, 2, 'scarf', accent);
  for (let x = CL - 5; x < CL + 5; x += 2) g.dot(x, tT, hex(accent.sh), 'scarf');
  // the tail hangs down one side
  const tx = back ? CL + 1 : CL - 4;
  g.rect(tx, tT + 1, 3, 5, 'scarf', accent);
  g.dot(tx, tT + 6, hex(accent.b), 'scarf');
  g.dot(tx + 2, tT + 6, hex(accent.b), 'scarf');
}

// ------------------------------------------------------------------ legs
function legs(ctx, back) {
  const { sp, g, B, skin, bottom, step } = ctx;
  const bt = sp.bottom || 'shorts';
  const lw = B.lw;
  const legL = CL - 1 - lw;
  const legR = CL + 1;
  const sockless = ['shorts', 'cargo', 'bball', 'skirt'].includes(bt);
  const legColor = bt === 'leggings' ? ramp(c0(sp.leggings, '#3a3a44')) : bottom;
  // stride: one foot lifts and the knee bends in a little
  const lifts = { [legL]: step === 1 ? 2 : 0, [legR]: step === -1 ? 2 : 0 };
  const top = B.legTop + ctx.bob;
  for (const x of [legL, legR]) {
    const lift = lifts[x];
    const bot = FOOT - 3 - lift;
    g.rect(x, top, lw, bot - top + 1, 'leg', skin);
    if (B.legH > 9)
      g.dot(x === legL ? x + 1 : x + lw - 2, top + Math.round(B.legH * 0.55), hex(skin.sh), 'leg');
    // trousers or shorts
    let cover = 0;
    if (PANTS.has(bt)) cover = bot - top + 1;
    else if (bt === 'bball') cover = Math.ceil(B.legH * 0.62);
    else if (bt === 'cargo') cover = Math.ceil(B.legH * 0.55);
    else if (bt === 'shorts') cover = Math.ceil(B.legH * 0.45);
    cover = Math.min(cover, bot - top + 1);
    const outer = x === legL ? x : x + lw - 1;
    const inner = x === legL ? x + lw - 1 : x;
    if (cover) {
      // shorts flare a pixel wider than the leg
      const flare = PANTS.has(bt) ? 0 : 1;
      g.rect(x - (x === legL ? flare : 0), top, lw + flare, cover, 'pants', legColor);
    }
    if (bt === 'track' && cover) g.rect(outer, top, 1, cover, 'stripe', ramp('#f7f4ea'));
    if (bt === 'bball' && cover) g.rect(outer, top, 1, cover, 'stripe', ctx.accent);
    if (bt === 'cargo') g.rect(outer - (x === legL ? 1 : -1) * 0, top + 2, 2, 3, 'pocket', shadeOf(bottom));
    if (bt === 'jeans' && cover > 3) {
      // a light outer seam, a turned-up cuff and a knee fade
      for (let y = top + 1; y < top + cover - 1; y += 2) g.dot(outer, y, hex(bottom.hl));
      g.rect(x, top + cover - 2, lw, 2, 'cuff', ramp(hex(bottom.hl)));
      g.dot(x + Math.floor(lw / 2), top + Math.round(cover * 0.5), hex(bottom.hl));
    }
    if (bt === 'slacks' && cover > 3)
      g.rect(x + Math.floor(lw / 2), top + 2, 1, cover - 2, 'crease', shadeOf(bottom));
    if (bt === 'leggings' && cover) g.rect(x, bot - 1, lw, 2, 'ankle', shadeOf(legColor));
    if (!PANTS.has(bt) && cover)
      g.rect(x - (x === legL ? 1 : 0), top + cover - 1, lw + 1, 1, 'hem', shadeOf(legColor));
    void inner;
    // knee pads, band-aids and socks
    const knee = top + Math.round(B.legH * 0.6);
    if (has(sp, 'knee pads')) g.rect(x, knee - 1, lw, 3, 'pad', ramp('#3a3a44'));
    if (has(sp, 'band-aid') && x === legL && !PANTS.has(bt)) {
      g.dot(x + 1, knee, '#f2d0a0');
      g.dot(x + 2, knee, '#f2d0a0');
    }
    if (sockless && sp.shoeKind !== 'sandals') {
      const sock = has(sp, 'lucky socks') ? ctx.accent : ramp('#f7f4ea');
      g.rect(x, bot - 2, lw, 3, 'sock', sock);
      if (has(sp, 'lucky socks')) g.rect(x, bot - 1, lw, 1, 'sockband', ramp('#f7f4ea'));
      else g.rect(x, bot - 2, lw, 1, 'sockband', ramp('#e9e4d6'));
    }
    // shoes: an upper and a sole, a toe that points outward
    const sh = sp.shoe || 'low';
    const tall = sh === 'rain' ? 4 : sh === 'boots' ? 3 : sh === 'high' ? 3 : 2;
    const fx = x === legL ? x - 1 : x;
    shoePixels(ctx, fx, FOOT - lift, lw + 1, tall, sh, x === legL ? -1 : 1, back);
  }
  // hips: the waistband joins the legs
  if (bt === 'skirt') {
    const len = Math.max(4, Math.ceil(B.legH * 0.55));
    for (let i = 0; i < len; i++) {
      const hw = B.hw + Math.floor(i / 2);
      g.rect(CL - hw, top + i, hw * 2, 1, 'skirt', bottom);
    }
    for (let x = CL - B.hw + 1; x < CL + B.hw; x += 3)
      g.rect(x, top + 2, 1, len - 2, 'pleat', shadeOf(bottom));
    g.rect(
      CL - B.hw - Math.floor((len - 1) / 2),
      top + len - 1,
      (B.hw + Math.floor((len - 1) / 2)) * 2,
      1,
      'hem',
      shadeOf(bottom),
    );
  } else {
    g.rect(
      CL - lw - 1,
      top,
      lw * 2 + 2,
      bt === 'shorts' || bt === 'cargo' || bt === 'bball' ? 2 : 2,
      'pants',
      legColor,
    );
    if (bt === 'jeans' && !back) {
      g.dot(CL - 1, top + 1, hex(bottom.sh));
      g.dot(CL - 3, top, hex(bottom.hl));
      g.dot(CL + 2, top, hex(bottom.hl));
    }
    if (back && (bt === 'jeans' || bt === 'slacks')) {
      g.rect(CL - lw, top + 1, 3, 2, 'bpocket', shadeOf(bottom));
      g.rect(CL + lw - 3, top + 1, 3, 2, 'bpocket', shadeOf(bottom));
    }
  }
}

/** One shoe whose sole is at row footY. dir: -1 left foot, 1 right foot. */
function shoePixels(ctx, fx, footY, w, tall, sh, dir, back) {
  const { sp, g, skin, shoe, sole } = ctx;
  const kind = sp.shoeKind;
  const x0 = dir < 0 ? fx - 1 : fx; // the toe sticks out a pixel to the outside
  const W = w + 1;
  if (kind === 'sandals') {
    g.rect(x0, footY - tall, W, tall, 'foot', skin);
    g.rect(x0, footY - 1, W, 1, 'strap', shoe);
    g.rect(x0, footY, W, 1, 'sole', ramp('#8a5a3b'));
    return;
  }
  g.rect(x0, footY - tall, W, tall, 'shoe', shoe);
  if (sh === 'rain' || sh === 'boots') g.rect(x0, footY - tall, W, 1, 'cuff', shadeOf(shoe));
  if (kind === 'cleats') {
    g.rect(x0, footY, W, 1, 'sole', ramp('#2f3040'));
    for (let i = 1; i < W; i += 2) g.dot(x0 + i, footY, '#8a8c99');
    g.dot(x0 + Math.floor(W / 2), footY - 1, hex(ctx.accent.b));
    return;
  }
  g.rect(x0, footY, W, 1, 'sole', sh === 'lightup' ? ctx.accent : sole);
  if (sh === 'lightup') for (let i = 0; i < W; i += 2) g.dot(x0 + i, footY, '#fff27a');
  if (sh === 'slip') for (let i = 0; i < W; i += 2) g.dot(x0 + i, footY - 1, hex(shoe.dk));
  else if (!back && sh !== 'rain' && sh !== 'boots') {
    // laces and a side logo
    g.dot(x0 + Math.floor(W / 2), footY - tall, WHITE);
    if (sh === 'high') g.dot(x0 + Math.floor(W / 2), footY - tall + 1, WHITE);
    g.dot(dir < 0 ? x0 : x0 + W - 1, footY - 1, hex(sole.b));
  }
}

// ------------------------------------------------------------------ torso
function torso(ctx, tT, back) {
  const { sp, g, B, skin, top, second, step } = ctx;
  const tp = sp.top || 'tee';
  const hw = B.hw;
  const H = B.torsoH;
  const widthAt = (y) => {
    let w = y === 0 ? hw - 1 : hw;
    if (B.shape === 'belly' && y >= Math.floor(H / 3) && y < H - 1) w += 1;
    if (B.shape === 'v' && y > 0 && y < Math.ceil(H / 2)) w += 1;
    return w;
  };
  for (let y = 0; y < H; y++) {
    const w = widthAt(y);
    g.rect(CL - w, tT + y, w * 2, 1, 'top', top);
  }
  // arms: 3 px wide, a bit longer than the torso, swinging on strides
  const rolled = has(sp, 'rolled-up sleeves');
  const sleeveRows = {
    tank: 0,
    vest: 3,
    overalls: 3,
    scrubs: 3,
  }[tp];
  const longSleeve = SLEEVE_LONG.has(tp) && !rolled;
  const armLen = H + 2;
  const aw = B.aw;
  for (const side of [-1, 1]) {
    const ao = B.shape ? 1 : 0;
    const ax = side < 0 ? CL - hw - aw - ao : CL + hw + ao;
    const swing = step === 0 ? 0 : step * side;
    const ay = tT + (swing > 0 ? 1 : 0);
    const len = armLen - (swing > 0 ? 1 : 0) + (swing < 0 ? 0 : 0);
    let armRamp = top;
    if (tp === 'raglan' || tp === 'vest') armRamp = second;
    const sl = longSleeve ? len - 3 : (sleeveRows ?? (rolled ? 3 : 4));
    for (let i = 0; i < len; i++) {
      const isHand = i >= len - 3;
      const inSleeve = i < sl && !isHand;
      const x = ax + (swing < 0 && i > len / 2 ? -side : 0); // a forward arm bends in
      if (inSleeve) g.rect(x, ay + i, aw, 1, 'sleeve', armRamp);
      else g.rect(x, ay + i, aw, 1, 'arm', skin);
    }
    // sleeve cuffs and stripes
    if (sl > 0 && sl < len - 3)
      g.rect(ax, ay + sl - 1, aw, 1, 'cuff', tp === 'raglan' ? shadeOf(second) : shadeOf(armRamp));
    if (longSleeve) g.rect(ax, ay + sl - 1, aw, 1, 'cuff', tp === 'track' ? second : shadeOf(armRamp));
    if (tp === 'track' || tp === 'windbreaker')
      g.rect(side < 0 ? ax : ax + aw - 1, ay + 1, 1, sl - 2, 'astripe', second);
    if (has(sp, 'friendship bracelets')) {
      const by = ay + len - 4;
      ['#ff7eb6', '#74c0f2', '#ffd23f'].forEach((c, i) => g.dot(ax + i, by, c));
    }
    if (has(sp, 'cast with') && side > 0) {
      g.rect(ax, ay + len - 7, aw, 5, 'cast', ramp('#f3efe4'));
      g.dot(ax + 1, ay + len - 6, '#e63946');
      g.dot(ax, ay + len - 4, '#3a86ff');
      g.dot(ax + 2, ay + len - 5, '#2a9d8f');
    }
    if (!back && side > 0 && step === 0) handProp(ctx, ax, ay + len - 3);
  }
  // garment details
  const front = !back;
  if (tp === 'overalls' || sp.bottom === 'overall') {
    const ov = ctx.bottom;
    const by = tT + Math.floor(H * 0.35);
    g.rect(CL - hw + 2, by, (hw - 2) * 2, tT + H - by, 'bib', ov);
    g.rect(CL - hw + 1, tT, 2, by - tT + 1, 'strap', ov);
    g.rect(CL + hw - 3, tT, 2, by - tT + 1, 'strap', ov);
    if (front) {
      g.dot(CL - hw + 2, by, '#f4d35e');
      g.dot(CL + hw - 3, by, '#f4d35e');
      g.rect(CL - 2, by + 2, 4, 3, 'bibpocket', shadeOf(ov));
    }
  }
  if (front) {
    // necklines
    if (['tee', 'raglan', 'longsleeve', 'jersey', 'tank', 'dino'].includes(tp) || tp === 'scrubs') {
      g.rect(CL - 2, tT, 4, 1, 'neckline', skin);
      if (tp === 'scrubs') g.dot(CL - 1, tT + 1, hex(skin.b), 'neckline');
      g.rect(CL - 3, tT, 1, 1, 'collarline', shadeOf(top));
      g.rect(CL + 2, tT, 1, 1, 'collarline', shadeOf(top));
    }
    if (tp === 'tank') {
      g.rect(CL - hw + 2, tT, 2, 1, 'strapt', top);
      g.rect(CL - 3, tT, 6, 2, 'neckline', skin);
    }
    if (tp === 'polo' || tp === 'tie' || tp === 'suit') {
      g.rect(CL - 3, tT, 3, 2, 'collar', second);
      g.rect(CL, tT, 3, 2, 'collar', second);
      if (tp === 'polo') {
        g.dot(CL - 1, tT + 2, hex(top.sh));
        g.dot(CL - 1, tT + 4, WHITE);
      }
    }
    if (tp === 'tie' || tp === 'suit') {
      if (has(sp, 'bowtie')) {
        g.rect(CL - 3, tT + 1, 2, 2, 'bow', ctx.accent);
        g.rect(CL + 1, tT + 1, 2, 2, 'bow', ctx.accent);
        g.dot(CL - 1, tT + 1, hex(ctx.accent.dk));
        g.dot(CL, tT + 1, hex(ctx.accent.dk));
      } else {
        g.rect(CL - 1, tT + 1, 2, 1, 'knot', ctx.accent);
        g.rect(CL - 1, tT + 2, 2, Math.min(H - 4, 8), 'tie', ctx.accent);
        g.dot(CL - 1, tT + Math.min(H - 2, 9), hex(ctx.accent.b));
      }
    }
    if (tp === 'suit' || tp === 'cardigan' || tp === 'labcoat' || tp === 'vest') {
      // an open jacket or cardigan with the shirt down the middle
      const inner = tp === 'labcoat' ? ramp(c0(sp.second, '#9aa3ad')) : tp === 'vest' ? second : second;
      const coat = tp === 'labcoat' ? ramp('#f3f1ea') : top;
      const open = tp === 'vest' ? 1 : 2;
      for (let y = 0; y < H; y++) {
        const w = widthAt(y);
        g.rect(CL - w, tT + y, w - open + 1, 1, 'coat', coat);
        g.rect(CL + open - 1, tT + y, w - open + 1, 1, 'coat', coat);
        if (tp === 'vest' && y < 4) g.rect(CL - 3 + y, tT + y, (3 - y) * 2 + 1, 1, 'inner', inner);
        else if (tp !== 'vest') g.rect(CL - open + 1, tT + y, open * 2 - 2, 1, 'inner', inner);
      }
      if (tp === 'cardigan') for (let y = tT + 3; y < tT + H - 1; y += 3) g.dot(CL - 2, y, hex(second.b));
      if (tp === 'suit') {
        g.dot(CL - 3, tT + 2, hex(top.sh));
        g.dot(CL + 2, tT + 2, hex(top.sh));
        g.rect(CL + 3, tT + 3, 2, 1, 'hanky', second);
      }
      if (tp === 'labcoat') {
        g.rect(CL - hw, tT + H, hw - 1, 4, 'coat', coat);
        g.rect(CL + 2, tT + H, hw - 1, 4, 'coat', coat);
        g.rect(CL + 3, tT + 3, 3, 3, 'cpocket', ramp('#dcd8cc'));
        g.dot(CL + 4, tT + 2, '#3a86ff');
      }
      if (tp === 'vest') for (let y = tT + 5; y < tT + H - 1; y += 3) g.dot(CL - 1, y, hex(top.dk));
    }
    if (tp === 'hoodie' || tp === 'dino') {
      g.rect(CL - 4, tT, 8, 2, 'hood', shadeOf(top));
      g.rect(CL - 2, tT, 4, 1, 'neckline', skin);
      g.dot(CL - 2, tT + 2, WHITE);
      g.dot(CL - 2, tT + 3, WHITE);
      g.dot(CL + 1, tT + 2, WHITE);
      g.dot(CL + 1, tT + 3, WHITE);
      g.rect(CL - 4, tT + H - 4, 8, 3, 'pouch', shadeOf(top));
      if (tp === 'dino') g.rect(CL - 3, tT + 4, 6, 3, 'belly', ramp('#f1e6a8'));
    }
    if (tp === 'windbreaker' || tp === 'track') {
      g.rect(CL - 1, tT, 1, H, 'zip', tp === 'track' ? second : shadeOf(top));
      if (tp === 'windbreaker') g.rect(CL - hw, tT + 3, hw * 2, 2, 'band', second);
      g.rect(CL - 2, tT, 3, 1, 'collar', shadeOf(top));
    }
    if (tp === 'jersey') {
      g.rect(CL - 3, tT, 6, 1, 'trim', second);
      g.rect(CL - 2, tT, 4, 1, 'neckline', skin);
      numberAt(g, CL - 4, tT + 3, sp.number || 1, second, false);
    } else if (
      sp.bigEmblem ||
      (sp.emblem && sp.emblem !== 'none' && ['tee', 'raglan', 'longsleeve'].includes(tp))
    ) {
      emblem(g, sp.emblem, sp.bigEmblem ? CL - 3 : CL + 1, tT + 3, ctx.accent);
    }
    if (tp === 'scrubs') g.rect(CL + 2, tT + 3, 3, 3, 'spocket', shadeOf(top));
    if (has(sp, 'fanny pack')) {
      g.rect(CL - 4, tT + H - 3, 8, 3, 'fanny', ctx.accent);
      g.rect(CL - 3, tT + H - 3, 6, 1, 'fzip', shadeOf(ctx.accent));
    }
    if (has(sp, 'giant backpack') || has(sp, 'backpack')) {
      g.rect(CL - hw + 1, tT, 2, Math.min(H, 7), 'bstrap', shadeOf(ctx.accent));
      g.rect(CL + hw - 3, tT, 2, Math.min(H, 7), 'bstrap', shadeOf(ctx.accent));
    }
    if (has(sp, 'bandana') && !sp.bandanaOnHead) {
      for (let i = 0; i < 4; i++) g.rect(CL - 4 + i, tT + i, 8 - i * 2, 1, 'bandana', ctx.accent);
      g.dot(CL - 2, tT + 1, WHITE);
      g.dot(CL + 1, tT + 1, WHITE);
    }
    if (has(sp, 'whistle')) {
      g.dot(CL - 3, tT + 1, '#e9e4d6');
      g.dot(CL - 2, tT + 2, '#e9e4d6');
      g.dot(CL - 1, tT + 3, '#e9e4d6');
      g.rect(CL - 1, tT + 4, 2, 1, 'whistle', ramp('#c0c6cc'));
    }
    if (has(sp, 'stethoscope')) {
      for (let y = 0; y < 5; y++) {
        g.dot(CL - 4, tT + y, '#3a3a44');
        g.dot(CL + 3, tT + y, '#3a3a44');
      }
      g.rect(CL + 2, tT + 5, 2, 2, 'steth', ramp('#c0c6cc'));
    }
    if (has(sp, 'badge')) g.rect(CL - 5, tT + 3, 2, 3, 'badge', ramp('#ffd23f'));
  } else {
    // back details
    if (tp === 'jersey') {
      g.rect(CL - 3, tT, 6, 1, 'trim', second);
      numberAt(g, CL - 4, tT + 2, sp.number || 1, second, false);
    } else if (tp === 'hoodie' || tp === 'dino') {
      g.rect(CL - 5, tT, 10, 4, 'hoodback', shadeOf(top));
      if (tp === 'dino')
        for (let i = 0; i < Math.min(H, 9); i += 2) g.rect(CL - 1, tT + i, 2, 1, 'spike', ramp('#9bd13b'));
    } else if (tp === 'labcoat') {
      g.rect(CL - hw, tT + H, hw * 2, 4, 'coat', ramp('#f3f1ea'));
    }
    if (tp === 'suit' || tp === 'labcoat' || tp === 'cardigan')
      g.rect(
        CL - 1,
        tT + Math.floor(H / 2),
        1,
        Math.ceil(H / 2),
        'seam',
        shadeOf(tp === 'labcoat' ? ramp('#f3f1ea') : top),
      );
  }
  if (tp === 'dino' && !back) {
    // dino spikes poke up behind the shoulders
    g.rect(CL - hw + 1, tT - 1, 2, 1, 'spike', ramp('#9bd13b'));
    g.rect(CL + hw - 3, tT - 1, 2, 1, 'spike', ramp('#9bd13b'));
  }
  pattern(ctx, tT, H);
}

/** Things held in the right hand (teachers' props). */
function handProp(ctx, x, y) {
  const { g, sp } = ctx;
  if (has(sp, 'book')) {
    g.rect(x - 1, y - 1, 4, 5, 'book', ramp('#8338ec'));
    g.rect(x - 1, y - 1, 1, 5, 'spine', ramp('#5a2aa6'));
  } else if (has(sp, 'clipboard')) {
    g.rect(x - 1, y - 2, 4, 6, 'board', ramp('#a0703a'));
    g.rect(x, y - 1, 2, 4, 'paper', ramp('#fbf6ea'));
  } else if (has(sp, 'pointer')) {
    for (let i = 0; i < 5; i++) g.dot(x + 1 + i, y - i, '#8a5a3b');
  } else if (has(sp, 'softball')) {
    g.rect(x, y + 2, 3, 3, 'ball', ramp('#f2f27a'));
  } else if (has(sp, 'lizard')) {
    g.rect(x - 1, y - 2, 4, 2, 'lizard', ramp('#6ab04c'));
    g.dot(x + 3, y - 2, '#24160f');
  } else if (has(sp, 'robot')) {
    g.rect(x - 1, y - 3, 4, 4, 'robot', ramp('#9aa3ad'));
    g.dot(x, y - 2, '#74c0f2');
    g.dot(x + 2, y - 2, '#74c0f2');
  } else if (has(sp, 'red marker')) {
    g.rect(x + 1, y - 2, 1, 4, 'marker', ramp('#e63946'));
  } else if (has(sp, 'note')) {
    g.rect(x - 1, y - 1, 3, 3, 'note', ramp('#ffe066'));
  }
}

/** Stripes, dots, plaid, camo or tie-dye over the shirt pixels. */
function pattern(ctx, tT, H) {
  const { sp, g, B } = ctx;
  const p = sp.pattern;
  if (!p) return;
  const x0 = CL - B.hw - 1;
  for (let y = tT; y < tT + H; y++)
    for (let x = x0; x < CL + B.hw + 1; x++) {
      if (!g.is(x, y, 'top') && !g.is(x, y, 'sleeve')) continue;
      const dy = y - tT;
      const dx = x - x0;
      let col = null;
      if (p === 'stripes' && dy % 3 === 2) col = '#f7f4ea';
      if (p === 'dots' && dy % 3 === 1 && (dx + (dy % 6 === 1 ? 0 : 2)) % 4 === 1) col = '#f7f4ea';
      if (p === 'plaid') {
        const v = dx % 4 === 1;
        const h = dy % 4 === 2;
        if (v || h) col = v && h ? '#1d3557' : '#7d1d26';
      }
      if (p === 'camo' && ((dx * 7 + dy * 5) % 11 < 3 || (dx * 3 + dy * 9) % 13 < 2))
        col = (dx + dy) % 2 ? '#4f6c28' : '#8b5e3c';
      if (p === 'tiedye')
        col = ['#ffd23f', '#74c0f2', '#8e6ce6', '#9bd13b', '#ff7eb6'][
          (Math.abs(dx - B.hw) + Math.abs(dy - 4)) % 5
        ];
      if (col) g.set(x, y, 'top-' + col, ramp(col));
    }
}

const DIG = DIGITS;
function numberAt(g, x, y, n, rp, small) {
  const s = String(n).slice(-2);
  const col = hex(rp.b);
  if (small) {
    const d = DIG[s[s.length - 1]];
    d.forEach((row, j) => [...row].forEach((b, i) => b === '1' && g.dot(x + i + 1, y + j, col)));
    return;
  }
  let cx = s.length === 1 ? x + 3 : x + 1;
  for (const ch of s) {
    DIG[ch].forEach((row, j) => [...row].forEach((b, i) => b === '1' && g.dot(cx + i, y + j, col)));
    cx += 4;
  }
}

const EMB = {
  star: ['00100', '11111', '01110', '01010'],
  heart: ['01010', '11111', '01110', '00100'],
  bolt: ['00110', '01100', '11110', '00110', '01100'],
  dino: ['00011', '00111', '11110', '01010'],
  paw: ['10101', '00000', '01110', '01110'],
  rocket: ['00100', '01110', '01110', '11011'],
};
function emblem(g, kind, x, y, rp) {
  const m = EMB[kind] || EMB.star;
  const col = hex(rp.b);
  m.forEach((row, j) => [...row].forEach((b, i) => b === '1' && g.dot(x + i, y + j, col)));
}

// ------------------------------------------------------------------ face
function face(ctx, hT, ey) {
  const { sp, g, skin } = ctx;
  const irisHex = c0(sp.eyes, '#5a3a22');
  const iris = ramp(irisHex);
  const browCol = hex(ramp(c0(sp.hair, '#4a2e1f')).dk);
  const look = sp.eyeMod === 'up' ? -1 : 0;
  // eyes: a lash line, a colored iris with a shine, a darker lower iris
  const eyeAt = (x) => {
    g.dot(x, ey - 1, EYE_DARK, 'eye');
    g.dot(x + 1, ey - 1, EYE_DARK, 'eye');
    g.dot(x, ey + look, hex(iris.dk), 'eye');
    g.dot(x + 1, ey + look, WHITE, 'eye');
    g.dot(x, ey + 1, hex(iris.b), 'eye');
    g.dot(x + 1, ey + 1, hex(iris.dk), 'eye');
  };
  const lx = CL - 5;
  const rx = CL + 3;
  if (has(sp, 'eye patch')) {
    g.rect(lx - 1, ey - 2, 4, 4, 'patch', ramp('#2b2b30'));
    for (let x = lx - 3; x < lx - 1; x++) g.dot(x, ey - 3 - (lx - 1 - x), '#2b2b30', 'patchband');
    for (let x = lx + 3; x < CL + 6; x++)
      g.dot(x, ey - 4 - Math.floor((x - lx - 3) / 3), '#2b2b30', 'patchband');
  } else eyeAt(lx);
  eyeAt(rx);
  // brows by mood
  const brow = sp.brow || 'soft';
  const by = ey - 3;
  const bdot = (x, y) => g.dot(x, y, browCol, 'eye');
  const browL = [lx - 1, lx, lx + 1];
  const browR = [rx, rx + 1, rx + 2];
  if (brow === 'angry') {
    browL.forEach((x, i) => bdot(x, by + (i === 2 ? 1 : 0)));
    browR.forEach((x, i) => bdot(x, by + (i === 0 ? 1 : 0)));
  } else if (brow === 'worried') {
    browL.forEach((x, i) => bdot(x, by + (i === 0 ? 1 : 0)));
    browR.forEach((x, i) => bdot(x, by + (i === 2 ? 1 : 0)));
  } else if (brow === 'cocked' || brow === 'sly') {
    browL.forEach((x) => bdot(x, by + 1));
    browR.forEach((x, i) => bdot(x, by - (i === 1 ? 1 : 0)));
  } else if (brow === 'high') {
    browL.forEach((x, i) => bdot(x, by - 1 + (i === 1 ? 0 : 1) - 1 + 1));
    browR.forEach((x, i) => bdot(x, by - 1 + (i === 1 ? 0 : 1) - 1 + 1));
  } else if (brow !== 'none') {
    browL.forEach((x, i) => (i < 2 || brow === 'level') && bdot(x, by));
    browR.forEach((x, i) => (i > 0 || brow === 'level') && bdot(x, by));
  }
  // nose: a shadow pixel under the light
  g.dot(CL, ey + 2, hex(skin.sh), 'eye');
  // blush and freckles
  const blush = hex(mixRgb(skin.b, hexRgb('#ff6f7d'), 0.35));
  g.dot(lx - 2, ey + 2, blush, 'eye');
  g.dot(lx - 1, ey + 2, blush, 'eye');
  g.dot(rx + 2, ey + 2, blush, 'eye');
  g.dot(rx + 3, ey + 2, blush, 'eye');
  if (has(sp, 'freckles')) {
    for (const [x, y] of [
      [lx - 1, ey + 1],
      [lx + 1, ey + 2],
      [lx, ey + 3],
      [rx + 2, ey + 1],
      [rx, ey + 2],
      [rx + 1, ey + 3],
    ])
      g.dot(x, y, hex(skin.dk), 'eye');
  }
  mouth(ctx, ey + 4);
  if (has(sp, 'beard')) {
    const B = ctx.B;
    const rows = headRows(B.headH, B.headHW);
    for (let y = ey + 2; y < hT + B.headH; y++) {
      const i = y - hT;
      const w = rows[i];
      g.rect(CL - w, y, w * 2, 1, 'beard', ctx.hair);
    }
    g.rect(CL - 2, ey + 4, 4, 1, 'mouthb', ramp(MOUTH));
    g.rect(CL - 1, ey + 5, 2, 1, 'lip', skin);
  } else if (has(sp, 'mustache')) {
    g.rect(CL - 3, ey + 3, 6, 1, 'stache', ctx.hair);
    g.dot(CL - 4, ey + 4, hex(ctx.hair.b), 'stache');
    g.dot(CL + 3, ey + 4, hex(ctx.hair.b), 'stache');
  }
}

function mouth(ctx, my) {
  const { sp, g } = ctx;
  const d = (x, y, c = MOUTH) => g.dot(x, y, c, 'mouth');
  let m = sp.mouth || 'smile';
  const braces = has(sp, 'braces');
  const gap = has(sp, 'missing front tooth');
  if (braces || gap) m = 'grin';
  if (m === 'grin') {
    // a wide open smile with a row of teeth
    d(CL - 3, my);
    d(CL + 2, my);
    for (let x = CL - 2; x <= CL + 1; x++) d(x, my, WHITE);
    if (gap) d(CL - 1, my, MOUTH);
    if (braces) {
      d(CL - 2, my, METAL);
      d(CL, my, METAL);
    }
    d(CL - 2, my + 1);
    d(CL - 1, my + 1, TONGUE);
    d(CL, my + 1, TONGUE);
    d(CL + 1, my + 1);
  } else if (m === 'open') {
    d(CL - 1, my);
    d(CL, my);
    d(CL - 2, my + 1);
    d(CL - 1, my + 1, TONGUE);
    d(CL, my + 1, TONGUE);
    d(CL + 1, my + 1);
  } else if (m === 'smirk') {
    d(CL - 2, my);
    d(CL - 1, my);
    d(CL, my);
    d(CL + 1, my - 1);
  } else if (m === 'frown') {
    d(CL - 2, my + 1);
    d(CL - 1, my);
    d(CL, my);
    d(CL + 1, my + 1);
  } else if (m === 'small') {
    d(CL - 1, my);
    d(CL, my);
  } else if (m === 'flat') {
    for (let x = CL - 2; x <= CL + 1; x++) d(x, my);
  } else if (m === 'half') {
    d(CL - 2, my);
    d(CL - 1, my + 1);
    d(CL, my + 1);
  } else {
    d(CL - 3, my);
    d(CL - 2, my + 1);
    d(CL - 1, my + 1);
    d(CL, my + 1);
    d(CL + 1, my + 1);
    d(CL + 2, my);
  }
}

// ------------------------------------------------------------------ hair
/** The hair ramp, with dyed tips swapped in for dyed kids. */
const H_ID = 'hair';

/** Hair that hangs behind the head and body (long styles, tails, afros). */
function hairBehind(ctx, style, hT, tT, back) {
  const { g, hair, B } = ctx;
  const HW = B.headHW;
  const fall = (len, wave = false, extra = 1) => {
    for (let y = hT + 5; y < tT + len; y++) {
      const wv = wave && (y >> 1) % 2 ? 1 : 0;
      const taper = y > tT + len - 3 ? 1 : 0;
      g.rect(CL - HW - extra - wv + taper, y, (HW + extra + wv - taper) * 2, 1, H_ID, hair);
    }
  };
  if (style === 'long straight') fall(B.adult ? 9 : 8);
  if (style === 'long wavy') fall(B.adult ? 10 : 9, true);
  if (style === 'box braids' || style === 'locs') {
    fall(B.adult ? 11 : 9, false, 1);
    // separate strands with dark lines
    for (let x = CL - HW; x < CL + HW + 1; x += 2)
      for (let y = hT + B.headH; y < tT + (B.adult ? 11 : 9); y++) g.dot(x, y, hex(hair.dk), H_ID);
  }
  if (style === 'bob' || style === 'shaggy')
    for (let y = hT + 5; y < hT + B.headH + (style === 'shaggy' ? 1 : 0); y++)
      g.rect(CL - HW - 1, y, (HW + 1) * 2, 1, H_ID, hair);
  if (style === 'curly afro') {
    const cy = hT + 6;
    const r = HW + 4;
    for (let y = cy - r; y <= cy + r - 2; y++)
      for (let x = CL - r - 1; x <= CL + r; x++) {
        const dx = x + 0.5 - CL;
        const dy = (y - cy) * 1.1;
        if (dx * dx + dy * dy <= r * r) g.set(x, y, H_ID, hair);
      }
    curlTexture(ctx, CL - r, cy - r, r * 2, r * 2);
  }
  if (back && (style === 'ponytail' || style === 'headband + ponytail')) {
    // the tail hangs down the back
    for (let y = hT + 4; y < tT + 6; y++) {
      const w = y < hT + 8 ? 3 : y > tT + 3 ? 1 : 2;
      g.rect(CL - w, y, w * 2, 1, H_ID, hair);
    }
  }
  if (back && style === 'french braid') braid(ctx, CL - 2, hT + 6, tT + 7);
  if (back && style === 'braids') {
    braid(ctx, CL - HW, hT + 8, tT + 7);
    braid(ctx, CL + HW - 3, hT + 8, tT + 7);
  }
}

/** A plait: alternating three-pixel clusters, with a tie at the end. */
function braid(ctx, x, y0, y1) {
  const { g, hair } = ctx;
  for (let y = y0; y < y1; y++) {
    const o = (y >> 1) % 2;
    g.rect(x + o, y, 3, 1, 'braid', hair);
    if (y % 2 === 0) g.dot(x + 1, y, hex(hair.dk), 'braid');
  }
  g.rect(x, y1, 3, 1, 'tie', ctx.accent);
  g.rect(x, y1 + 1, 3, 1, 'braid', hair);
}

function curlTexture(ctx, x0, y0, w, h) {
  const { g, hair } = ctx;
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      if (!g.is(x, y, H_ID)) continue;
      const k = (x * 5 + y * 3) % 7;
      if (k === 0) g.dot(x, y, hex(hair.dk), H_ID);
      else if (k === 3 && y < y0 + h / 2) g.dot(x, y, hex(hair.hl), H_ID);
    }
}

/** Hair over the head: cap, fringe, sides, tufts, tails and buns, by style. */
function hairFront(ctx, style, hT, back, rows) {
  const { g, hair, B, skin } = ctx;
  const HW = B.headHW;
  const H = B.headH;
  const set = (x, y) => g.set(x, y, H_ID, hair);
  const row = (y, x0, x1) => {
    for (let x = x0; x <= x1; x++) set(x, y);
  };
  /** Covers the top `depth` rows of the head (plus a row of volume above). */
  const cap = (depth, extra = 0, lift = 1) => {
    for (let i = -lift; i < depth; i++) {
      const w = i < 0 ? rows[0] - 1 : (rows[i] ?? HW) + (i > 0 ? extra : 0);
      row(hT + i, CL - w, CL + w - 1);
    }
  };
  const sides = (from, to, w = 1) => {
    for (let y = hT + from; y < hT + to; y++) {
      row(y, CL - HW - (w - 1) - 1, CL - HW + 0);
      row(y, CL + HW - 1, CL + HW + w - 1);
    }
  };
  const shine = (y, x0, len = 3) => {
    for (let i = 0; i < len; i++) if (g.is(x0 + i, y, H_ID)) g.dot(x0 + i, y, hex(hair.hl), H_ID);
  };
  const strands = (y0, y1, step = 3, from = CL - HW, to = CL + HW) => {
    // a few continuous strand lines, starting at staggered heights
    for (let x = from + 1; x < to; x += step)
      for (let y = y0 + 1 + ((x * 5) % 3); y < y1; y++) if (g.is(x, y, H_ID)) g.dot(x, y, hex(hair.sh), H_ID);
  };
  const dyeTips = () => {
    if (!ctx.dye) return;
    if (ctx.sp.dye.kind === 'streak') {
      // one bright streak down the front left
      for (let y = hT - 6; y < hT + H + 12; y++)
        for (const x of [CL - 4, CL - 3]) if (g.is(x, y, H_ID)) g.set(x, y, 'dye', ctx.dye);
      return;
    }
    for (let y = hT - 6; y < hT + H + 12; y++)
      for (let x = 0; x < SPR_W; x++) {
        if (!g.is(x, y, H_ID)) continue;
        const below = g.is(x, y + 1, H_ID);
        if (!below || !g.is(x, y + 2, H_ID)) g.set(x, y, 'dye', ctx.dye);
      }
  };
  const fullBack = (to = H - 3) => {
    cap(Math.min(to, H), 0, 1);
    strands(hT, hT + to, 3);
  };
  if (style === 'bald') {
    g.dot(CL - 4, hT + 1, hex(skin.hl));
    g.dot(CL - 3, hT + 1, hex(skin.hl));
    g.dot(CL - 4, hT + 2, hex(skin.hl));
    if (back) sides(5, 9, 1);
    else sides(6, 9, 1);
    return;
  }
  if (back) {
    switch (style) {
      case 'buzz cut':
        cap(H - 4, 0, 0);
        stipple(ctx, hT, hT + H - 4);
        break;
      case 'mohawk':
        for (let y = hT - 5; y < hT + H - 3; y++) row(y, CL - 2, CL + 1);
        sideStubble(ctx, hT, rows, H);
        break;
      case 'fade':
        cap(H - 6, 0, 1);
        fadeSides(ctx, hT + H - 6, hT + H - 3, rows, hT);
        break;
      case 'cornrows':
        cap(H - 3, 0, 0);
        for (let x = CL - HW + 1; x < CL + HW; x += 2)
          for (let y = hT; y < hT + H - 3; y++) g.dot(x, y, hex(hair.dk), H_ID);
        break;
      default:
        fullBack(LONG_SIDE.has(style) ? H : H - 3);
    }
    if (style === 'spiky' || style === 'faux hawk') spikes(ctx, hT, style === 'faux hawk');
    if (style === 'space buns' || style === 'top bun' || style === 'high puff' || style === 'bun')
      buns(ctx, style, hT, true);
    if (style === 'pigtails') pigtails(ctx, hT);
    if (style === 'ponytail' || style === 'headband + ponytail') {
      g.rect(CL - 2, hT + 3, 4, 2, 'tie', ctx.accent);
      if (style === 'headband + ponytail') row(hT + 2, CL - rows[2], CL + rows[2] - 1);
    }
    if (style === 'headband + ponytail') g.rect(CL - rows[2], hT + 2, rows[2] * 2, 1, 'band', ctx.accent);
    if (style === 'curly top') curlTop(ctx, hT);
    if (style === 'twists' || style === 'locs') twistTop(ctx, hT, style === 'locs');
    if (style === 'cowlick') {
      set(CL + 1, hT - 2);
      set(CL + 2, hT - 3);
    }
    shine(hT, CL - 4, 3);
    dyeTips();
    return;
  }
  switch (style) {
    case 'buzz cut':
      cap(3, 0, 0);
      sides(3, 7);
      stipple(ctx, hT, hT + 3);
      break;
    case 'crew cut':
      cap(4, 0, 1);
      row(hT + 4, CL - HW + 1, CL - 2);
      sides(4, 8);
      // a little flick up at the front
      set(CL - 3, hT - 2);
      set(CL - 2, hT - 2);
      shine(hT, CL - 5, 3);
      break;
    case 'fade':
      cap(4, 0, 1);
      row(hT + 4, CL - HW + 1, CL + HW - 2);
      fadeSides(ctx, hT + 4, hT + 9, rows, hT);
      g.dot(CL - 5, hT + 4, hex(skin.sh)); // a sharp line-up at the temple
      g.dot(CL + 4, hT + 4, hex(skin.sh));
      shine(hT, CL - 4, 4);
      break;
    case 'side part':
    case 'pixie':
      cap(4, 0, 1);
      // a swept fringe, heavier on the left
      row(hT + 4, CL - HW, CL + 1);
      row(hT + 5, CL - HW, CL - 2);
      if (style === 'pixie') {
        set(CL - HW, hT + 6);
        set(CL - HW + 1, hT + 6);
      }
      g.dot(CL + 2, hT, hex(hair.dk), H_ID);
      g.dot(CL + 2, hT + 1, hex(hair.dk), H_ID);
      g.dot(CL + 3, hT + 2, hex(hair.dk), H_ID);
      sides(4, style === 'pixie' ? 10 : 8);
      shine(hT, CL - 5, 4);
      break;
    case 'spiky':
    case 'faux hawk':
      cap(4, 0, 0);
      // a zigzag fringe
      for (let x = CL - HW; x < CL + HW; x++) {
        set(x, hT + 4);
        if ((x - CL + 64) % 3 === 0) set(x, hT + 5);
      }
      sides(4, 8);
      spikes(ctx, hT, style === 'faux hawk');
      shine(hT + 1, CL - 5, 3);
      break;
    case 'mohawk':
      for (let y = hT - 5; y < hT + 4; y++) row(y, CL - 2, CL + 1);
      row(hT - 1, CL - 3, CL + 2);
      set(CL - 1, hT - 6);
      sideStubble(ctx, hT, rows, 6);
      g.dot(CL - 2, hT - 4, hex(hair.hl), H_ID);
      g.dot(CL - 2, hT - 3, hex(hair.hl), H_ID);
      break;
    case 'cowlick':
      cap(4, 0, 1);
      row(hT + 4, CL - HW + 1, CL + HW - 2);
      sides(4, 8);
      // a tuft that won't lie down
      set(CL + 1, hT - 2);
      set(CL + 2, hT - 3);
      set(CL + 3, hT - 3);
      set(CL + 2, hT - 2);
      shine(hT, CL - 5, 3);
      break;
    case 'messy mop':
    case 'shaggy':
      cap(5, 1, 2);
      // bumps on top and a ragged fringe down to the brows
      for (const dx of [-6, -2, 3]) {
        set(CL + dx, hT - 3);
        set(CL + dx + 1, hT - 3);
      }
      for (let x = CL - HW - 1; x < CL + HW + 1; x++) {
        const len = [2, 1, 2, 0, 1][(x + 64) % 5];
        for (let k = 0; k < len; k++) set(x, hT + 5 + k);
      }
      sides(5, style === 'shaggy' ? H : 11, 2);
      strands(hT - 1, hT + 5, 3);
      shine(hT - 1, CL - 5, 3);
      break;
    case 'bowl cut':
      cap(6, 1, 1);
      row(hT + 6, CL - HW - 1, CL + HW);
      sides(6, 10, 2);
      // a perfectly straight cut
      shine(hT, CL - 5, 5);
      shine(hT + 1, CL - 6, 2);
      break;
    case 'curtains':
      cap(4, 0, 1);
      // a middle part, falling away to both sides
      g.clear(CL - 1, hT + 2);
      g.clear(CL, hT + 3);
      row(hT + 4, CL - HW, CL - 3);
      row(hT + 5, CL - HW, CL - 5);
      row(hT + 4, CL + 2, CL + HW - 1);
      row(hT + 5, CL + 4, CL + HW - 1);
      g.dot(CL - 1, hT, hex(hair.dk), H_ID);
      g.dot(CL - 1, hT + 1, hex(hair.dk), H_ID);
      sides(4, 12);
      shine(hT, CL - 5, 3);
      break;
    case 'bob':
      cap(5, 1, 1);
      // straight bangs, then the sides fall to the jaw and curl in
      row(hT + 5, CL - HW, CL + HW - 1);
      sides(5, H - 1, 2);
      set(CL - HW + 1, hT + H - 1);
      set(CL + HW - 2, hT + H - 1);
      strands(hT + 6, hT + H, 2, CL - HW - 2, CL - HW + 1);
      shine(hT, CL - 5, 4);
      break;
    case 'long straight':
    case 'long wavy':
    case 'box braids':
    case 'locs':
      cap(4, 1, 1);
      g.dot(CL - 1, hT, hex(hair.dk), H_ID);
      g.dot(CL - 1, hT + 1, hex(hair.dk), H_ID);
      row(hT + 4, CL - HW, CL - 4);
      row(hT + 4, CL + 3, CL + HW - 1);
      sides(4, H + 2, 2);
      if (style === 'box braids' || style === 'locs')
        for (let y = hT + 4; y < hT + H + 2; y += 2) {
          g.dot(CL - HW - 1, y, hex(hair.dk), H_ID);
          g.dot(CL + HW, y, hex(hair.dk), H_ID);
        }
      if (style === 'locs') twistTop(ctx, hT, true);
      shine(hT, CL - 5, 3);
      break;
    case 'ponytail':
    case 'headband + ponytail':
    case 'french braid':
      // pulled back smooth, with a few loose strands
      cap(4, 0, 1);
      row(hT + 4, CL - HW + 1, CL - 4);
      row(hT + 4, CL + 3, CL + HW - 2);
      sides(4, 8);
      if (style === 'headband + ponytail') g.rect(CL - rows[2], hT + 2, rows[2] * 2, 1, 'band', ctx.accent);
      // the tail peeks out past one side
      if (style !== 'french braid')
        for (let y = hT + 3; y < hT + 11; y++) row(y, CL + HW, CL + HW + (y < hT + 8 ? 2 : 1));
      shine(hT, CL - 5, 4);
      break;
    case 'braids':
      cap(4, 0, 1);
      g.dot(CL - 1, hT, hex(hair.dk), H_ID);
      g.dot(CL - 1, hT + 1, hex(hair.dk), H_ID);
      row(hT + 4, CL - HW + 1, CL - 3);
      row(hT + 4, CL + 2, CL + HW - 2);
      sides(4, 9);
      // two plaits over the shoulders
      braid(ctx, CL - HW - 2, hT + 8, hT + H + 6);
      braid(ctx, CL + HW - 1, hT + 8, hT + H + 6);
      shine(hT, CL - 5, 3);
      break;
    case 'cornrows':
      cap(4, 0, 0);
      for (let x = CL - HW + 2; x < CL + HW - 1; x += 2)
        for (let y = hT; y < hT + 4; y++) g.dot(x, y, hex(hair.dk), H_ID);
      sides(4, 7);
      break;
    case 'pigtails':
      cap(4, 0, 1);
      g.dot(CL - 1, hT, hex(hair.dk), H_ID);
      row(hT + 4, CL - HW + 1, CL + HW - 2);
      sides(4, 8);
      pigtails(ctx, hT);
      shine(hT, CL - 5, 3);
      break;
    case 'space buns':
    case 'top bun':
    case 'high puff':
    case 'bun':
      cap(4, 0, 1);
      sides(4, 8);
      row(hT + 4, CL - HW + 1, CL - 3);
      if (style === 'high puff') g.rect(CL - 3, hT - 1, 6, 1, 'band', ctx.accent);
      buns(ctx, style, hT, false);
      shine(hT, CL - 5, 3);
      break;
    case 'twists':
      cap(4, 1, 1);
      sides(4, 9);
      twistTop(ctx, hT, false);
      break;
    case 'curly top':
    case 'curly afro':
      cap(4, style === 'curly afro' ? 1 : 0, 1);
      sides(4, style === 'curly afro' ? 10 : 8, style === 'curly afro' ? 2 : 1);
      if (style === 'curly top') curlTop(ctx, hT);
      curlTexture(ctx, CL - HW - 2, hT - 4, HW * 2 + 4, 9);
      break;
    default:
      cap(4, 0, 1);
      sides(4, 8);
      row(hT + 4, CL - HW + 1, CL + HW - 2);
      shine(hT, CL - 5, 3);
  }
  dyeTips();
}

function stipple(ctx, y0, y1) {
  const { g, hair } = ctx;
  for (let y = y0; y < y1; y++)
    for (let x = 0; x < SPR_W; x++) if (g.is(x, y, H_ID) && (x + y) % 2) g.dot(x, y, hex(hair.sh), H_ID);
}
function sideStubble(ctx, hT, rows, to) {
  const { g, hair, skin } = ctx;
  const c = hex(mixRgb(skin.b, hair.b, 0.45));
  for (let i = 0; i < to; i++) {
    const w = rows[i] ?? ctx.B.headHW;
    for (let x = CL - w; x < CL + w; x++)
      if (!g.is(x, hT + i, H_ID) && (x + i) % 2 === 0) g.dot(x, hT + i, c, 'skin');
  }
}
function fadeSides(ctx, y0, y1, rows, hT) {
  const { g, hair, skin } = ctx;
  const c = hex(mixRgb(skin.b, hair.b, 0.5));
  for (let y = y0; y < y1; y++) {
    const w = rows[y - hT] ?? ctx.B.headHW;
    for (const x of [CL - w, CL - w + 1, CL + w - 2, CL + w - 1]) g.dot(x, y, c, 'skin');
  }
}
function spikes(ctx, hT, hawk) {
  const { g, hair } = ctx;
  const tips = hawk
    ? [[-1, 5]]
    : [
        [-7, 2],
        [-4, 4],
        [-1, 5],
        [2, 4],
        [5, 3],
      ];
  for (const [dx, h] of tips) {
    for (let i = 0; i < h; i++) {
      const w = Math.max(1, 3 - Math.floor((i * 3) / h));
      for (let k = 0; k < w; k++) g.set(CL + dx + k + (hawk ? 0 : Math.floor(i / 2)), hT - 1 - i, H_ID, hair);
    }
  }
  if (hawk) for (let y = hT - 4; y < hT + 1; y++) g.rect(CL - 2, y, 4, 1, H_ID, hair);
}
function buns(ctx, style, hT, back) {
  const { g, hair, B } = ctx;
  const bun = (cx, cy, r) => {
    for (let y = -r; y <= r; y++)
      for (let x = -r - 1; x <= r; x++)
        if ((x + 0.5) ** 2 + y * y <= r * r + 0.6) g.set(cx + x, cy + y, 'bun', hair);
    g.dot(cx - Math.ceil(r / 2), cy - Math.ceil(r / 2), hex(hair.hl), 'bun');
  };
  if (style === 'space buns') {
    bun(CL - B.headHW + 1, hT, 3);
    bun(CL + B.headHW - 1, hT, 3);
  } else if (style === 'high puff') {
    bun(CL, hT - 4, 5);
    curlTexture(ctx, CL - 6, hT - 9, 12, 10);
  } else if (style === 'bun') bun(CL, back ? hT + 4 : hT - 2, 3);
  else bun(CL, hT - 3, 3);
}
function pigtails(ctx, hT) {
  const { g, hair, B } = ctx;
  for (const side of [-1, 1]) {
    const x = side < 0 ? CL - B.headHW - 4 : CL + B.headHW + 1;
    for (let i = 0; i < 9; i++) {
      const xo = side < 0 ? (i < 3 ? 1 : 0) : i < 3 ? 0 : 1;
      g.rect(x + xo, hT + 5 + i, 3, 1, 'tail', hair);
    }
    g.rect(x + (side < 0 ? 1 : 0), hT + 4, 3, 1, 'tie', ctx.accent);
    g.dot(x + 1, hT + 9, hex(hair.dk), 'tail');
  }
}
function curlTop(ctx, hT) {
  const { g, hair, B } = ctx;
  for (let x = CL - B.headHW; x < CL + B.headHW; x += 3) {
    g.rect(x, hT - 2, 2, 2, H_ID, hair);
    g.dot(x + 1, hT - 1, hex(hair.dk), H_ID);
  }
  for (let x = CL - B.headHW + 1; x < CL + B.headHW - 1; x += 3) g.dot(x, hT + 1, hex(hair.dk), H_ID);
}
function twistTop(ctx, hT, long) {
  const { g, hair, B } = ctx;
  for (let x = CL - B.headHW; x < CL + B.headHW; x += 2) {
    const h = long ? 2 : 3 + ((x * 3) % 2);
    for (let i = 0; i < h; i++) g.set(x, hT - 1 - i, H_ID, hair);
    g.dot(x, hT - 1 - h + 1, hex(hair.hl), H_ID);
    g.dot(x, hT, hex(hair.dk), H_ID);
  }
}

// ------------------------------------------------------------------ hats & glasses
function headwear(ctx, hT, ey, back, rows) {
  const { g, sp, B } = ctx;
  const acc = ctx.accent;
  const HW = B.headHW;
  if (has(sp, 'beanie')) {
    for (let i = -2; i < 5; i++) {
      const w = i < 0 ? HW - 3 + i + 2 : (rows[i] ?? HW) + (i >= 3 ? 1 : 0);
      g.rect(CL - w, hT + i, w * 2, 1, 'beanie', acc);
    }
    for (let x = CL - HW + 1; x < CL + HW; x += 2)
      for (let i = 0; i < 3; i++) g.dot(x, hT + i, hex(acc.sh), 'beanie');
    g.rect(CL - HW - 1, hT + 3, HW * 2 + 2, 2, 'cuff', shadeOf(acc));
    g.rect(CL - 2, hT - 4, 4, 2, 'pom', ramp('#fbf6ea'));
  } else if (has(sp, 'bucket hat')) {
    for (let i = -2; i < 4; i++)
      g.rect(CL - HW + (i < 0 ? 2 : 0), hT + i, (HW - (i < 0 ? 2 : 0)) * 2, 1, 'hat', acc);
    g.rect(CL - HW - 3, hT + 4, HW * 2 + 6, 1, 'brim', shadeOf(acc));
    g.rect(CL - HW, hT + 2, HW * 2, 1, 'hatband', ramp('#2b2b30'));
  } else if (has(sp, 'backwards cap') || has(sp, 'ball cap')) {
    for (let i = -2; i < 4; i++)
      g.rect(CL - HW + (i < 0 ? 2 : 0), hT + i, (HW - (i < 0 ? 2 : 0)) * 2, 1, 'cap', acc);
    g.dot(CL - 1, hT - 2, hex(acc.dk), 'cap');
    g.rect(CL - HW, hT + 3, HW * 2, 1, 'capband', shadeOf(acc));
    const brimFront = has(sp, 'ball cap') ? !back : back;
    if (brimFront) g.rect(CL - HW, hT + 4, HW * 2, 2, 'brim', ramp(hex(acc.dk)));
    else {
      g.rect(CL - 3, hT - 3, 6, 1, 'brim', ramp(hex(acc.dk)));
      g.rect(CL - 2, hT + 3, 4, 1, 'snap', ramp('#e9e4d6'));
    }
    if (has(sp, 'ball cap') && !back && sp.emblem && sp.emblem !== 'none') g.dot(CL - 1, hT, WHITE);
  } else if (has(sp, 'top hat')) {
    g.rect(CL - HW - 2, hT + 1, HW * 2 + 4, 1, 'brim', ramp('#2b2b30'));
    g.rect(CL - HW + 1, hT - 6, HW * 2 - 2, 7, 'tophat', ramp('#2b2b30'));
    g.rect(CL - HW + 1, hT - 1, HW * 2 - 2, 1, 'hband', acc);
  } else if (has(sp, 'viking helmet')) {
    for (let i = -2; i < 4; i++)
      g.rect(
        CL - (rows[Math.max(0, i)] ?? HW) - (i < 0 ? -2 : 0),
        hT + i,
        ((rows[Math.max(0, i)] ?? HW) - (i < 0 ? 2 : 0)) * 2,
        1,
        'helm',
        ramp('#9aa3ad'),
      );
    g.rect(CL - HW, hT + 3, HW * 2, 1, 'helmrim', ramp('#c9a227'));
    for (const s of [-1, 1]) {
      const x = s < 0 ? CL - HW - 2 : CL + HW + 1;
      g.rect(x, hT - 1, 1, 3, 'horn', ramp('#f3efe4'));
      g.dot(x + s, hT - 2, '#f3efe4', 'horn');
      g.dot(x + s, hT - 3, '#f3efe4', 'horn');
    }
  }
  if (has(sp, 'sweatband') || (has(sp, 'bandana') && sp.bandanaOnHead)) {
    g.rect(CL - rows[3], hT + 3, rows[3] * 2, 2, 'band', acc);
    if (has(sp, 'sweatband')) g.dot(CL - 1, hT + 3, WHITE);
  }
  if (has(sp, 'goggles up')) {
    g.rect(CL - HW, hT + 3, HW * 2, 1, 'gstrap', ramp('#3a3a44'));
    if (!back) {
      g.rect(CL - 5, hT + 2, 4, 3, 'gog', ramp('#8fd0f2'));
      g.rect(CL + 1, hT + 2, 4, 3, 'gog', ramp('#8fd0f2'));
      g.dot(CL - 4, hT + 2, WHITE);
      g.dot(CL + 2, hT + 2, WHITE);
    }
  }
  if (has(sp, 'headphones')) {
    for (let x = CL - HW + 1; x < CL + HW - 1; x++) g.set(x, hT - 2, 'phones', ramp('#3a3a44'));
    g.rect(CL - HW - 1, hT - 1, 1, 4, 'phones', ramp('#3a3a44'));
    g.rect(CL + HW, hT - 1, 1, 4, 'phones', ramp('#3a3a44'));
    g.rect(CL - HW - 3, ey - 2, 3, 4, 'cup', acc);
    g.rect(CL + HW, ey - 2, 3, 4, 'cup', acc);
  }
  if (has(sp, 'star earrings')) {
    g.dot(CL - HW - 1, ey + 2, '#ffd23f', 'earring');
    g.dot(CL + HW, ey + 2, '#ffd23f', 'earring');
  }
  if (has(sp, 'hearing aids')) {
    g.dot(CL - HW - 2, ey - 1, '#c9d1d9', 'aid');
    g.dot(CL + HW + 1, ey - 1, '#c9d1d9', 'aid');
  }
  if (back) return;
  if (has(sp, 'sport goggles')) {
    g.rect(CL - HW, ey - 1, HW * 2, 1, 'strap2', acc);
    for (const x of [CL - 6, CL + 2]) {
      g.rect(x, ey - 2, 4, 4, 'gog', ramp('#8fd0f2'));
      g.dot(x + 1, ey - 1, EYE_DARK, 'eye');
      g.dot(x + 2, ey - 1, EYE_DARK, 'eye');
      g.dot(x + 1, ey, hex(ramp(c0(sp.eyes, '#5a3a22')).b), 'eye');
      g.dot(x + 2, ey, WHITE, 'eye');
    }
  } else if (has(sp, 'glasses') || has(sp, 'sunglasses')) {
    const fr = has(sp, 'sunglasses') ? '#1d1a1a' : '#3a2a24';
    for (const x of [CL - 6, CL + 2]) {
      for (let i = 0; i < 4; i++) {
        g.dot(x + i, ey - 2, fr, 'glass');
        g.dot(x + i, ey + 2, fr, 'glass');
      }
      for (let j = -1; j <= 1; j++) {
        g.dot(x, ey + j, fr, 'glass');
        g.dot(x + 3, ey + j, fr, 'glass');
      }
      if (has(sp, 'sunglasses')) g.rectDot(x + 1, ey - 1, 2, 3, '#2b2b30', 'glass');
      else g.dot(x + 2, ey - 1, '#e8f6ff', 'eye');
    }
    g.dot(CL - 2, ey - 1, fr, 'glass');
    g.dot(CL - 1, ey - 1, fr, 'glass');
    g.dot(CL, ey - 1, fr, 'glass');
    g.dot(CL + 1, ey - 1, fr, 'glass');
  }
}

// ------------------------------------------------------------------ side view
function drawSide(ctx) {
  const { sp, g, B, skin, hair, top, bottom, step } = ctx;
  const style = sp.hairStyle || 'short';
  const yb = ctx.bob;
  const hT = B.headTop + yb;
  const tT = B.torsoTop + yb;
  const bt = sp.bottom || 'shorts';
  const tw = Math.max(4, B.hw - 1); // half depth of the torso from the side
  const lw = B.lw;
  const legColor = bt === 'leggings' ? ramp(c0(sp.leggings, '#3a3a44')) : bottom;
  if (has(sp, 'superhero cape'))
    for (let y = tT; y < B.legTop + yb + Math.floor(B.legH * 0.7); y++) {
      const back = Math.floor((y - tT) / 3);
      g.rect(CL - tw - 2 - back, y, 3, 1, 'cape', ctx.accent);
    }
  hairBehindSide(ctx, style, hT, tT);
  // legs: apart on strides (the far leg drawn first, darker)
  const legX = (k) => CL - Math.ceil(lw / 2) + k;
  const pairs =
    step === 0
      ? [[0, 'n']]
      : [
          [-3, 'f'],
          [3, 'n'],
        ];
  for (const [dx, which] of pairs) {
    const x = legX(dx);
    const id = which === 'f' ? 'fleg' : 'leg';
    for (let y = B.legTop + yb; y <= FOOT - 3; y++) {
      const t = (y - B.legTop) / Math.max(1, B.legH);
      const off = Math.round(dx * t * 0.6);
      g.rect(x + off, y, lw, 1, id, which === 'f' ? shadeOf(skin) : skin);
      let cover = 0;
      if (PANTS.has(bt)) cover = 99;
      else if (bt === 'bball') cover = B.legH * 0.62;
      else if (bt === 'cargo' || bt === 'skirt') cover = B.legH * 0.55;
      else if (bt === 'shorts') cover = B.legH * 0.45;
      if (y - (B.legTop + yb) < cover)
        g.rect(x + off, y, lw, 1, id + 'p', which === 'f' ? shadeOf(legColor) : legColor);
      else if (
        y > FOOT - 6 &&
        ['shorts', 'cargo', 'bball', 'skirt'].includes(bt) &&
        sp.shoeKind !== 'sandals'
      )
        g.rect(x + off, y, lw, 1, id + 's', has(sp, 'lucky socks') ? ctx.accent : ramp('#f7f4ea'));
    }
    const off = Math.round(dx * 0.6);
    const sh = sp.shoe || 'low';
    const tall = sh === 'rain' ? 4 : sh === 'boots' || sh === 'high' ? 3 : 2;
    shoePixels(ctx, x + off, FOOT, lw + 1, tall, sh, 1, false);
  }
  // the far arm swings opposite the near arm
  const swing = step * 3;
  const armRows = B.torsoH + 2;
  const longSleeve = SLEEVE_LONG.has(sp.top) && !has(sp, 'rolled-up sleeves');
  const armAt = (s, far) => {
    for (let i = 0; i < armRows; i++) {
      const t = i / armRows;
      const x = CL - 1 + Math.round(s * t);
      const hand = i >= armRows - 3;
      const sl = longSleeve ? !hand : i < 4 && sp.top !== 'tank';
      const rp = sl ? (sp.top === 'raglan' || sp.top === 'vest' ? ctx.second : top) : skin;
      g.rect(x, tT + 1 + i, 3, 1, (far ? 'b' : 'f') + (sl ? 'sleeve' : 'arm'), far ? shadeOf(rp) : rp);
    }
  };
  if (step !== 0) armAt(-swing, true);
  // torso
  for (let y = 0; y < B.torsoH; y++) {
    const bulge = B.shape === 'belly' && y >= B.torsoH / 3 && y < B.torsoH - 1 ? 1 : 0;
    g.rect(CL - tw, tT + y, tw * 2 + bulge, 1, 'top', top);
  }
  if (sp.top === 'overalls' || sp.bottom === 'overall')
    g.rect(CL - tw + 2, tT + 3, tw * 2 - 2, B.torsoH - 3, 'bib', bottom);
  if (sp.top === 'labcoat') g.rect(CL - tw, tT + B.torsoH, tw * 2, 4, 'coat', ramp('#f3f1ea'));
  if (sp.top === 'hoodie' || sp.top === 'dino') g.rect(CL - tw - 1, tT, 4, 3, 'hood', shadeOf(top));
  if (has(sp, 'giant backpack')) {
    g.rect(CL - tw - 5, tT + 1, 5, Math.min(B.torsoH + 2, 12), 'pack', ctx.accent);
    g.rect(CL - tw - 5, tT + 6, 2, 4, 'pocket', shadeOf(ctx.accent));
  }
  if (bt === 'skirt')
    for (let i = 0; i < Math.ceil(B.legH * 0.55); i++)
      g.rect(
        CL - tw - Math.floor(i / 2),
        B.legTop + yb + i,
        tw * 2 + Math.floor(i / 2) * 2,
        1,
        'skirt',
        bottom,
      );
  else g.rect(CL - tw, B.legTop + yb, tw * 2, 2, 'pants', legColor);
  pattern({ ...ctx, B: { ...B, hw: tw } }, tT, B.torsoH);
  if (sp.top === 'jersey') g.rect(CL - tw, tT, tw * 2, 1, 'trim', ctx.second);
  if (has(sp, 'fanny pack')) g.rect(CL + tw - 2, tT + B.torsoH - 3, 3, 3, 'fanny', ctx.accent);
  // neck and head (facing right)
  g.rect(CL - 1, tT - 1, 4, 2, 'neck', flat(shadeOf(skin)));
  const rows = headRows(B.headH, B.headHW);
  for (let i = 0; i < B.headH; i++) g.rect(CL - rows[i] + 1, hT + i, rows[i] * 2 - 1, 1, 'skin', skin);
  const ey = hT + eyeRow(B);
  // a button nose and the chin
  g.set(CL + B.headHW, ey + 1, 'nose', skin);
  g.set(CL + B.headHW, ey + 2, 'nose', skin);
  g.rect(CL - 2, ey - 1, 2, 3, 'ear', skin);
  // face: one eye looking right, a brow, cheek and mouth
  const ex = CL + B.headHW - 4;
  g.dot(ex, ey - 1, EYE_DARK, 'eye');
  g.dot(ex + 1, ey - 1, EYE_DARK, 'eye');
  g.dot(ex, ey, hex(ramp(c0(sp.eyes, '#5a3a22')).dk), 'eye');
  g.dot(ex + 1, ey, WHITE, 'eye');
  g.dot(ex, ey + 1, hex(ramp(c0(sp.eyes, '#5a3a22')).b), 'eye');
  const browCol = hex(hair.dk);
  g.dot(ex - 1, ey - 3 + (sp.brow === 'angry' ? 0 : 0), browCol, 'eye');
  g.dot(ex, ey - 3, browCol, 'eye');
  g.dot(ex + 1, ey - 3 + (sp.brow === 'angry' ? 1 : 0), browCol, 'eye');
  g.dot(ex - 2, ey + 2, hex(mixRgb(skin.b, hexRgb('#ff6f7d'), 0.35)), 'eye');
  const my = ey + 4;
  const m = has(sp, 'braces') || has(sp, 'missing front tooth') ? 'grin' : sp.mouth || 'smile';
  g.dot(CL + B.headHW - 2, my, MOUTH, 'mouth');
  g.dot(
    CL + B.headHW - 1,
    my - (m === 'frown' ? 0 : 1) + (m === 'flat' || m === 'small' ? 1 : 0),
    MOUTH,
    'mouth',
  );
  if (m === 'grin' || m === 'open') g.dot(CL + B.headHW - 1, my, m === 'grin' ? WHITE : TONGUE, 'mouth');
  if (has(sp, 'beard'))
    for (let y = ey + 2; y < hT + B.headH; y++)
      g.rect(CL - 1, y, B.headHW + (y < hT + B.headH - 1 ? 1 : 0), 1, 'beard', hair);
  else if (has(sp, 'mustache')) g.rect(CL + B.headHW - 3, my - 1, 3, 1, 'stache', hair);
  if (has(sp, 'eye patch')) g.rect(CL - 2, ey - 4, B.headHW + 2, 1, 'patchband', ramp('#2b2b30'));
  if (has(sp, 'sport goggles') || has(sp, 'glasses') || has(sp, 'sunglasses')) {
    const fr = has(sp, 'sport goggles') ? '#8fd0f2' : '#3a2a24';
    g.rectDot(ex - 1, ey - 2, 1, 4, fr, 'glass');
    g.rectDot(ex + 2, ey - 2, 1, 4, fr, 'glass');
    g.rectDot(ex - 1, ey - 2, 4, 1, fr, 'glass');
    g.rectDot(ex - 1, ey + 2, 4, 1, fr, 'glass');
    g.rect(
      CL - 1,
      ey - 1,
      ex - CL,
      1,
      'arm2',
      ramp(has(sp, 'sport goggles') ? c0(sp.accent, '#e63946') : '#3a2a24'),
    );
  }
  hairSide(ctx, style, hT, rows);
  headwearSide(ctx, hT, ey, rows);
  // the near arm
  armAt(swing, false);
  if (has(sp, 'scarf')) {
    g.rect(CL - 2, tT - 1, 6, 2, 'scarf', ctx.accent);
    g.rect(CL - 3, tT + 1, 2, 4, 'scarf', ctx.accent);
  }
  if (has(sp, 'bandana') && !sp.bandanaOnHead) g.rect(CL, tT, 3, 2, 'bandana', ctx.accent);
}

function hairBehindSide(ctx, style, hT, tT) {
  const { g, hair, B } = ctx;
  const HW = B.headHW;
  const back = (x0, w, y0, y1) => {
    for (let y = y0; y < y1; y++) g.rect(x0, y, w, 1, H_ID, hair);
  };
  if (LONG.has(style)) back(CL - HW - 1, 6, hT + 4, tT + (B.adult ? 10 : 8));
  if (style === 'bob' || style === 'shaggy') back(CL - HW - 1, 6, hT + 4, hT + B.headH);
  if (style === 'ponytail' || style === 'headband + ponytail') {
    for (let y = hT + 3; y < hT + 13; y++) g.rect(CL - HW - 3 + (y > hT + 8 ? 1 : 0), y, 3, 1, 'tail', hair);
    g.rect(CL - HW - 1, hT + 3, 2, 2, 'tie', ctx.accent);
  }
  if (style === 'french braid') braid(ctx, CL - HW - 1, hT + 6, tT + 6);
  if (style === 'braids') braid(ctx, CL - 2, hT + 8, tT + 6);
  if (style === 'pigtails') {
    for (let i = 0; i < 9; i++) g.rect(CL - HW - 3 + (i < 3 ? 1 : 0), hT + 5 + i, 3, 1, 'tail', hair);
    g.rect(CL - HW - 2, hT + 4, 3, 1, 'tie', ctx.accent);
  }
  if (style === 'curly afro') {
    const r = HW + 4;
    const cy = hT + 6;
    for (let y = cy - r; y <= cy + r - 2; y++)
      for (let x = CL - r - 2; x <= CL + r - 2; x++) {
        const dx = x + 0.5 - (CL - 2);
        const dy = (y - cy) * 1.1;
        if (dx * dx + dy * dy <= r * r) g.set(x, y, H_ID, hair);
      }
    curlTexture(ctx, CL - r - 2, cy - r, r * 2, r * 2);
  }
  if (style === 'bun') {
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++) if (x * x + y * y <= 10) g.set(CL - HW - 1 + x, hT + 4 + y, 'bun', hair);
  }
}
function hairSide(ctx, style, hT, rows) {
  const { g, hair, B } = ctx;
  const HW = B.headHW;
  if (style === 'bald') {
    g.rect(CL - HW + 1, hT + 7, 3, 3, H_ID, hair);
    return;
  }
  const depth = style === 'buzz cut' || style === 'cornrows' ? 3 : 4;
  // the crown, with a little volume above it
  if (!['buzz cut', 'mohawk', 'cornrows'].includes(style))
    g.rect(CL - rows[0] + 2, hT - 1, rows[0] * 2 - 3, 1, H_ID, hair);
  if (style !== 'mohawk')
    for (let i = 0; i < depth; i++) g.rect(CL - rows[i] + 1, hT + i, rows[i] * 2 - 1, 1, H_ID, hair);
  // the back of the head is covered down to the nape
  const nape = ['buzz cut', 'mohawk', 'fade', 'cornrows'].includes(style) ? B.headH - 5 : B.headH - 3;
  if (style !== 'mohawk') for (let y = hT + depth; y < hT + nape; y++) g.rect(CL - HW, y, 5, 1, H_ID, hair);
  if (style === 'fade')
    for (let y = hT + nape - 3; y < hT + nape; y++)
      g.dot(CL - HW + 4, y, hex(mixRgb(ctx.skin.b, hair.b, 0.5)), 'skin');
  // fringe and sideburn in front
  const fringe = {
    'bowl cut': 3,
    'messy mop': 3,
    shaggy: 3,
    bob: 3,
    curtains: 2,
    'side part': 2,
    pixie: 2,
    spiky: 2,
    'long straight': 1,
    'long wavy': 1,
  }[style];
  if (fringe) for (let k = 0; k < fringe; k++) g.rect(CL + HW - 3 - k, hT + depth + k, 3, 1, H_ID, hair);
  g.rect(CL, hT + depth, 1, 2, H_ID, hair);
  if (LONG.has(style) || style === 'bob' || style === 'shaggy')
    for (let y = hT + depth; y < hT + B.headH + (LONG.has(style) ? 3 : 0); y++)
      g.rect(CL - HW, y, 6, 1, H_ID, hair);
  if (style === 'spiky' || style === 'faux hawk') spikes(ctx, hT, style === 'faux hawk');
  if (style === 'mohawk')
    for (let y = hT - 5; y < hT + 5; y++) g.rect(CL - 3, y, 5 - (y < hT - 3 ? 2 : 0), 1, H_ID, hair);
  if (['space buns', 'top bun', 'high puff'].includes(style))
    buns(ctx, style === 'space buns' ? 'top bun' : style, hT, false);
  if (style === 'curly top') curlTop(ctx, hT);
  if (style === 'twists' || style === 'locs') twistTop(ctx, hT, style === 'locs');
  if (style === 'cowlick') {
    g.set(CL - 2, hT - 2, H_ID, hair);
    g.set(CL - 1, hT - 3, H_ID, hair);
  }
  for (let i = 0; i < 3; i++) if (g.is(CL - 2 + i, hT, H_ID)) g.dot(CL - 2 + i, hT, hex(hair.hl), H_ID);
}
function headwearSide(ctx, hT, ey, rows) {
  const { g, sp, B } = ctx;
  const acc = ctx.accent;
  const HW = B.headHW;
  const dome = (id, rp, to = 4) => {
    for (let i = -2; i < to; i++) {
      const w = i < 0 ? rows[0] - 2 : (rows[i] ?? HW);
      g.rect(CL - w + 1, hT + i, w * 2 - 1, 1, id, rp);
    }
  };
  if (has(sp, 'beanie')) {
    dome('beanie', acc, 5);
    g.rect(CL - HW, hT + 3, HW * 2 + 1, 2, 'cuff', shadeOf(acc));
    g.rect(CL - 1, hT - 4, 3, 2, 'pom', ramp('#fbf6ea'));
  } else if (has(sp, 'bucket hat')) {
    dome('hat', acc, 4);
    g.rect(CL - HW - 2, hT + 4, HW * 2 + 5, 1, 'brim', shadeOf(acc));
  } else if (has(sp, 'backwards cap') || has(sp, 'ball cap')) {
    dome('cap', acc, 4);
    if (has(sp, 'ball cap')) g.rect(CL + HW - 1, hT + 3, 4, 1, 'brim', ramp(hex(acc.dk)));
    else g.rect(CL - HW - 3, hT + 3, 4, 1, 'brim', ramp(hex(acc.dk)));
  } else if (has(sp, 'top hat')) {
    g.rect(CL - HW - 1, hT + 1, HW * 2 + 3, 1, 'brim', ramp('#2b2b30'));
    g.rect(CL - HW + 2, hT - 6, HW * 2 - 3, 7, 'tophat', ramp('#2b2b30'));
    g.rect(CL - HW + 2, hT - 1, HW * 2 - 3, 1, 'hband', acc);
  } else if (has(sp, 'viking helmet')) {
    dome('helm', ramp('#9aa3ad'), 4);
    g.rect(CL, hT - 4, 1, 3, 'horn', ramp('#f3efe4'));
    g.dot(CL + 1, hT - 5, '#f3efe4', 'horn');
  }
  if (has(sp, 'sweatband') || has(sp, 'goggles up'))
    g.rect(CL - HW + 1, hT + 3, HW * 2 - 1, 1, 'band', has(sp, 'goggles up') ? ramp('#3a3a44') : acc);
  if (has(sp, 'goggles up')) g.rect(CL + HW - 3, hT + 2, 3, 3, 'gog', ramp('#8fd0f2'));
  if (has(sp, 'headphones')) {
    g.rect(CL - 2, ey - 2, 3, 4, 'cup', acc);
    g.rect(CL - 1, hT - 2, 1, ey - hT, 'phones', ramp('#3a3a44'));
  }
  if (has(sp, 'star earrings')) g.dot(CL - 1, ey + 2, '#ffd23f', 'earring');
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
  const size = 28;
  const y = Math.max(0, Math.min(SPR_H - size, B.headTop - 5));
  return { x: CL - size / 2, y, size };
}
