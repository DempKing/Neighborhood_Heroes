// A tiny 3x5 pixel font and pixel-art signs. Signs are drawn at ART_PPM pixels
// per meter so they land 1:1 on the low-res canvas: crisp letters instead of
// a big smooth font shrunk to mush.
import { ART_PPM, DIGITS, Pix, mixRgb, ramp } from './pix.js';

const G = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['110', '101', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '110', '011'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '.': ['0', '0', '0', '0', '1'],
  ',': ['00', '00', '00', '01', '10'],
  ':': ['0', '1', '0', '1', '0'],
  '!': ['1', '1', '1', '0', '1'],
  '?': ['111', '001', '010', '000', '010'],
  "'": ['1', '1', '0', '0', '0'],
  '-': ['000', '000', '111', '000', '000'],
  '>': ['100', '010', '001', '010', '100'],
  '<': ['001', '010', '100', '010', '001'],
  '&': ['010', '101', '010', '101', '011'],
  '/': ['001', '001', '010', '100', '100'],
  '#': ['101', '111', '101', '111', '101'],
  '·': ['0', '0', '1', '0', '0'],
  '¢': ['010', '111', '100', '111', '010'],
  $: ['011', '110', '010', '011', '110'],
  '+': ['000', '010', '111', '010', '000'],
  '(': ['01', '10', '10', '10', '01'],
  ')': ['10', '01', '01', '01', '10'],
  ' ': ['00', '00', '00', '00', '00'],
};
for (const [k, v] of Object.entries(DIGITS)) G[k] = v;

const glyph = (ch) => G[ch] || G[ch.toUpperCase()] || null;
/** Width in font pixels (before scaling) of a line of text, with 1px letter spacing. */
export function textWidth(text) {
  let w = 0;
  for (const ch of text) {
    const g = glyph(ch);
    if (g) w += g[0].length + 1;
  }
  return Math.max(0, w - 1);
}
/** Can the whole text be drawn with this font? */
export function canSpell(text) {
  return [...text].every((ch) => glyph(ch));
}
/** Draws text into a Pix at (x, y) (top-left), k pixels per font pixel. */
export function drawText(P, text, x, y, color, k = 1, shadow = null) {
  let cx = x;
  for (const ch of text) {
    const g = glyph(ch);
    if (!g) continue;
    g.forEach((row, j) =>
      [...row].forEach((b, i) => {
        if (b !== '1') return;
        if (shadow) P.rect(cx + i * k + 1, y + j * k + 1, k, k, shadow);
        P.rect(cx + i * k, y + j * k, k, k, color);
      }),
    );
    cx += (g[0].length + 1) * k;
  }
}

/** Splits text into lines that fit `max` font pixels. */
function wrap(text, max) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (textWidth(t) <= max || !cur) cur = t;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * A pixel-art sign board `width` meters wide: a colored board with a lit top,
 * a dark rim and outline, and the text in the pixel font, as big as fits.
 * Returns null when the text can't be spelled with the font.
 */
export function pixelSign(text, width, opts = {}) {
  const t = String(text).toUpperCase();
  if (!canSpell(t)) return null;
  const W = Math.max(12, Math.round(width * ART_PPM));
  const inner = W - 6;
  let k = 3;
  while (k > 1 && textWidth(t) * k > inner) k--;
  const lines = textWidth(t) * k > inner ? wrap(t, inner) : [t];
  if (lines.some((l) => textWidth(l) * k > inner)) return null;
  const lineH = 5 * k + 2;
  const H = lines.length * lineH + 6;
  const P = new Pix(W, H);
  const bg = ramp(opts.bg || '#fff8e7');
  const fg = opts.color || '#2a1e1a';
  // board: base, lit top edge, shaded bottom, a rim
  P.rect(0, 0, W, H, bg.b);
  P.rect(1, 1, W - 2, 1, bg.hl);
  P.rect(1, H - 2, W - 2, 1, bg.sh);
  P.rect(0, 0, 1, H, bg.sh);
  P.rect(W - 1, 0, 1, H, bg.sh);
  P.rect(0, 0, W, 1, bg.sh);
  P.rect(0, H - 1, W, 1, bg.dk);
  const shadow = opts.stroke ? opts.stroke : mixRgb(bg.sh, bg.dk, 0.5);
  lines.forEach((l, i) => {
    const x = Math.round((W - textWidth(l) * k) / 2);
    drawText(P, l, x, 3 + i * lineH + 1, fg, k, k > 1 ? shadow : null);
  });
  const cv = P.canvas();
  cv.pixelArt = true;
  return cv;
}
