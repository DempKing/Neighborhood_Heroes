// Pixel-art street props: lamps, mailboxes, benches, picket fences and parked
// cars. Same rules as the rest of the pixel art: one light from the top-left,
// hue-shifted ramps, crisp clusters, colored outlines, ART_PPM px per meter.
import { drawText, textWidth } from './font.js';
import { ART_PPM, DIGITS, Pix, mixRgb, ramp } from './pix.js';

const U = ART_PPM;
const V = ART_PPM * 0.92; // height
const D = ART_PPM * 0.8; // depth (things farther back sit higher on screen)
const METAL = ramp('#3a3d46');
const GLASS = ramp('#5b86a8');

const cache = new Map();
function cached(key, make) {
  let c = cache.get(key);
  if (!c) {
    c = make();
    cache.set(key, c);
  }
  return c;
}

/** A cylinder-ish pole: lit left column, shaded right. */
function pole(P, cx, y0, y1, w, r) {
  const x0 = Math.round(cx - w / 2);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x0 + w; x++) P.px(x, y, x === x0 ? r.hl : x === x0 + w - 1 ? r.sh : r.b);
}

/** An old-fashioned street lamp with a warm lantern. Anchor: the base. */
export function lampArt() {
  return cached('lamp', () => {
    const H = Math.round(4.2 * V);
    const W = 21;
    const P = new Pix(W, H + 14);
    const G = P.h - 1;
    const cx = Math.floor(W / 2);
    // glow around the lantern
    const ly = G - H + 6;
    for (let y = -8; y <= 8; y++)
      for (let x = -9; x <= 9; x++) {
        const d = (x * x) / 81 + (y * y) / 64;
        if (d < 1) P.px(cx + x, ly + y, [255, 226, 150], d < 0.45 ? 70 : 38);
      }
    // base, pole and a decorative collar
    P.rect(cx - 3, G - 3, 7, 4, METAL.b);
    P.rect(cx - 3, G - 3, 7, 1, METAL.hl);
    P.rect(cx + 2, G - 2, 1, 3, METAL.sh);
    P.rect(cx - 2, G - 6, 5, 3, METAL.b);
    P.px(cx - 2, G - 6, METAL.hl);
    pole(P, cx, G - H + 12, G - 6, 3, METAL);
    P.rect(cx - 2, G - H + 12, 5, 2, METAL.b);
    // lantern: a cap, warm glass panes and a little finial
    P.rect(cx - 4, ly - 4, 9, 2, METAL.b);
    P.rect(cx - 3, ly - 5, 7, 1, METAL.hl);
    P.rect(cx - 1, ly - 7, 3, 2, METAL.b);
    P.px(cx, ly - 8, METAL.hl);
    P.rect(cx - 3, ly - 2, 7, 7, [255, 214, 120]);
    P.rect(cx - 2, ly - 1, 2, 4, [255, 246, 210]);
    P.rect(cx, ly - 2, 1, 7, METAL.b);
    P.rect(cx - 3, ly + 5, 7, 2, METAL.b);
    P.rect(cx - 1, ly + 7, 3, 3, METAL.sh);
    P.outline();
    return { img: P.canvas(), ax: cx, ay: P.h };
  });
}

/** A mailbox on a wooden post, with its red flag up and a house-number plate (or a heart for home). */
export function mailboxArt(color = '#2f5d8a', label = '') {
  return cached(`mail|${color}|${label}`, () => {
    const digits = /^\d+$/.test(label) ? label.slice(0, 4) : '';
    const P = new Pix(Math.max(18, digits.length * 4 + 6), Math.round(1.3 * V) + 12);
    const G = P.h - 1;
    const cx = 7;
    const wood = ramp('#6d4c41');
    pole(P, cx, G - Math.round(1.0 * V), G + 1, 3, wood);
    const m = ramp(color);
    // the box: its top (seen from above, running back) and the round-topped front
    const fy = G - Math.round(1.0 * V) - 1; // bottom of the front
    const top = fy - 7 - Math.round(0.5 * D * 0.5);
    for (let y = top; y < fy - 6; y++) P.rect(cx - 4, y, 9, 1, y === top ? m.hl : m.b);
    for (let y = fy - 7; y <= fy; y++) {
      const k = y - (fy - 7);
      const inset = k === 0 ? 2 : k === 1 ? 1 : 0;
      for (let x = cx - 4 + inset; x <= cx + 4 - inset; x++)
        P.px(x, y, x <= cx - 3 + inset ? m.hl : x >= cx + 3 - inset ? m.sh : mixRgb(m.b, m.sh, 0.3));
    }
    P.px(cx, fy - 3, mixRgb(m.hl, '#ffffff', 0.4)); // the latch
    // the number plate hangs on the post under the box
    if (label) {
      const pw = digits ? digits.length * 4 + 1 : 7;
      const px0 = cx + 1 - Math.ceil(pw / 2);
      const py0 = fy + 3;
      P.rect(px0, py0, pw, 7, '#fbf6ea');
      P.rect(px0, py0 + 6, pw, 1, '#d8ccb4');
      if (digits)
        [...digits].forEach((ch, k) =>
          DIGITS[ch].forEach((row, j) =>
            [...row].forEach((b, i) => b === '1' && P.px(px0 + 1 + k * 4 + i, py0 + 1 + j, '#2b1d16')),
          ),
        );
      else
        ['01010', '11111', '11111', '01110', '00100'].forEach((row, j) =>
          [...row].forEach((b, i) => b === '1' && P.px(px0 + 1 + i, py0 + 1 + j, '#e63946')),
        );
    }
    // the flag
    P.rect(cx + 5, top - 2, 1, 7, '#8a8a8a');
    P.rect(cx + 6, top - 2, 3, 3, '#e63946');
    P.px(cx + 6, top - 2, '#ff7b84');
    P.outline();
    return { img: P.canvas(), ax: cx + 1, ay: P.h };
  });
}

/** A park bench seen from the front (backrest behind the seat). */
export function benchArt(color = '#8d5a3b', back = false) {
  return cached(`bench|${color}|${back}`, () => {
    const W = Math.round(1.8 * U);
    const P = new Pix(W + 4, Math.round(0.9 * V) + 10);
    const G = P.h - 1;
    const w = ramp(color);
    const x0 = 2;
    const seatY = G - Math.round(0.45 * V);
    const plank = (y, h) => {
      P.rect(x0, y, W, h, w.b);
      P.rect(x0, y, W, 1, w.hl);
      P.rect(x0, y + h - 1, W, 1, w.sh);
      for (let x = x0 + 9; x < x0 + W - 3; x += 17) P.px(x, y + 1, w.sh); // nail heads / grain
    };
    // backrest (two planks) on posts, behind the seat
    const by = seatY - Math.round(0.25 * D) - Math.round(0.38 * V);
    for (const lx of [x0 + 5, x0 + W - 7]) P.rect(lx, by, 2, seatY - by, METAL.b);
    const drawBack = () => {
      plank(by, 4);
      plank(by + 5, 4);
    };
    const drawSeat = () => {
      // seat: three planks seen from above, then its front edge
      for (let i = 0; i < 3; i++) plank(seatY - 7 + i * 2, 2);
      P.rect(x0, seatY - 1, W, 2, w.sh);
      // cast-iron legs
      for (const lx of [x0 + 4, x0 + W - 8]) {
        P.rect(lx, seatY + 1, 4, G - seatY, METAL.b);
        P.rect(lx, seatY + 1, 1, G - seatY, METAL.hl);
        P.rect(lx + 1, seatY + 4, 2, G - seatY - 6, [0, 0, 0], 0);
      }
      // shadow under the seat
      P.rect(x0 + 2, seatY + 1, W - 4, 2, [30, 24, 40], 60);
    };
    if (back) {
      drawSeat();
      drawBack();
    } else {
      drawBack();
      drawSeat();
    }
    P.outline();
    return { img: P.canvas(), ax: Math.round(W / 2) + 2, ay: P.h };
  });
}

/** A picket fence running across the screen, len meters long. Anchor: its middle at the ground. */
export function fenceArt(len, color = '#f4ead5', h = 1.0) {
  return cached(`fence|${len.toFixed(2)}|${color}|${h}`, () => {
    const W = Math.max(4, Math.round(len * U));
    const H = Math.round(h * V);
    const P = new Pix(W + 4, H + 6);
    const G = P.h - 1;
    const c = ramp(color);
    // rails behind the pickets
    for (const k of [0.28, 0.72]) {
      const y = G - Math.round(H * k);
      P.rect(2, y - 1, W, 2, c.sh);
      P.rect(2, y - 1, W, 1, mixRgb(c.b, c.sh, 0.5));
    }
    // pickets: 3px wide with a pointed top, every 0.3m; posts every 2.4m
    const step = Math.round(0.3 * U);
    for (let x = 2; x < W + 1; x += step) {
      P.rect(x, G - H + 2, 3, H - 2, c.b);
      P.rect(x, G - H + 2, 1, H - 2, c.hl);
      P.rect(x + 2, G - H + 3, 1, H - 3, c.sh);
      P.px(x + 1, G - H, c.hl);
      P.rect(x, G - H + 1, 3, 1, c.b);
      P.px(x + 2, G - H + 1, c.sh);
      P.rect(x, G - 2, 3, 2, mixRgb(c.sh, '#4f7a3a', 0.35)); // grass at the foot
    }
    for (let x = 2; x < W + 1; x += Math.round(2.4 * U)) {
      P.rect(x - 1, G - H - 1, 5, H + 1, c.b);
      P.rect(x - 1, G - H - 1, 1, H + 1, c.hl);
      P.rect(x + 3, G - H, 1, H, c.sh);
      P.rect(x - 1, G - H - 2, 5, 1, c.hl);
    }
    P.outline();
    return { img: P.canvas(), ax: 2 + Math.round(W / 2), ay: P.h };
  });
}

/**
 * A parked car seen from the side and a little from above (we see its hood,
 * roof and trunk tops). Faces +x unless mirrored. Anchor: the middle of its
 * near side, at the ground.
 */
export function carArt(color = '#e63946') {
  return cached(`car|${color}`, () => {
    const L = Math.round(4.1 * U);
    const depth = Math.round(1.85 * D);
    const beltH = Math.round(0.93 * V);
    const roofH = Math.round(1.43 * V);
    const P = new Pix(L + 6, roofH + depth + 6);
    const G = P.h - 2;
    const x0 = 3;
    const x1 = x0 + L;
    const c = ramp(color);
    const near = G; // the near side's ground line
    // tops: hood + trunk (at belt height), drawn first, from the far side to the near side
    const topY0 = near - beltH - depth;
    const topY1 = near - beltH;
    for (let y = topY0; y < topY1; y++) {
      const k = (y - topY0) / depth;
      const inset = y - topY0 < 3 ? 3 - (y - topY0) : 0;
      for (let x = x0 + 2 + inset; x < x1 - 2 - inset; x++)
        P.px(x, y, k < 0.15 ? c.hl : k > 0.85 ? c.sh : c.b);
    }
    // body side panel
    for (let y = topY1; y < near - 4; y++) {
      const k = (y - topY1) / (near - 4 - topY1);
      const inset = y - topY1 < 2 ? 2 - (y - topY1) : 0;
      for (let x = x0 + inset; x < x1 - inset; x++) P.px(x, y, k < 0.2 ? c.hl : k > 0.75 ? c.sh : c.b);
    }
    P.rect(x0 + 1, near - 5, L - 2, 1, c.dk);
    // cabin: near side with windows, roof top above it
    const cx0 = x0 + Math.round(L * 0.22);
    const cx1 = x0 + Math.round(L * 0.72);
    const roofY1 = near - roofH;
    for (let y = roofY1 - depth + 4; y < roofY1; y++) {
      const inset = Math.max(0, 3 - (y - (roofY1 - depth + 4)));
      for (let x = cx0 + 4 + inset; x < cx1 - 4 - inset; x++) P.px(x, y, y < roofY1 - depth + 7 ? c.hl : c.b);
    }
    // windshield and rear window: glass bands sloping down to the hood and trunk
    for (let y = roofY1 - depth + 4; y < topY1; y++) {
      P.rect(cx1 - 4, y, 6, 1, y < roofY1 ? GLASS.b : c.b);
      P.rect(cx0 - 2, y, 6, 1, y < roofY1 ? GLASS.sh : c.b);
    }
    for (let y = roofY1; y < topY1; y++) {
      const k = (y - roofY1) / (topY1 - roofY1);
      const a = Math.round(4 * k);
      for (let x = cx0 - a; x < cx1 + a; x++) P.px(x, y, c.b);
      // side windows with a pillar between them and a glint
      if (y > roofY1 && y < topY1 - 1)
        for (let x = cx0 + 2 - a; x < cx1 - 2 + a; x++) {
          const mid = Math.round((cx0 + cx1) / 2);
          if (Math.abs(x - mid) <= 1) continue;
          let g = k < 0.35 ? GLASS.sh : GLASS.b;
          if ((x + y) % 11 === 0 || (x + y) % 11 === 1) g = GLASS.hl;
          P.px(x, y, g);
        }
    }
    P.rect(cx0 - 3, roofY1, cx1 - cx0 + 6, 1, c.hl);
    // lights and bumpers
    P.rect(x1 - 4, topY1 + 2, 3, 3, '#fff3c4');
    P.rect(x0 + 1, topY1 + 2, 3, 3, '#d62828');
    P.rect(x0, near - 8, 4, 2, '#c9ccd2');
    P.rect(x1 - 4, near - 8, 4, 2, '#c9ccd2');
    // door line and handle
    const dx = Math.round((cx0 + cx1) / 2);
    P.rect(dx, topY1 + 1, 1, near - 6 - topY1, c.sh);
    P.rect(dx + 3, topY1 + 4, 3, 1, c.hl);
    P.rect(dx - 7, topY1 + 4, 3, 1, c.hl);
    // wheels: tire, hubcap, a dark arch over them
    for (const wx of [x0 + Math.round(L * 0.19), x0 + Math.round(L * 0.81)]) {
      const r = Math.round(0.34 * V);
      const wy = near - r + 1;
      for (let y = -r - 2; y <= 0; y++)
        for (let x = -r - 2; x <= r + 2; x++)
          if (x * x + y * y <= (r + 2) * (r + 2)) P.px(wx + x, wy + y, c.dk);
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
          const d = x * x + y * y;
          if (d > r * r) continue;
          let col =
            d > (r - 2) * (r - 2) ? [34, 32, 38] : d > (r - 4) * (r - 4) ? [70, 72, 80] : [196, 200, 208];
          if (d <= (r - 4) * (r - 4) && x + y > 1) col = [150, 154, 165];
          P.px(wx + x, wy + y, col);
        }
    }
    P.outline();
    return { img: P.canvas(), ax: Math.round(P.w / 2), ay: G + 1 };
  });
}

/**
 * A kid's bed seen from above at the foot end: headboard at the back, pillow,
 * a quilt in the given color with a folded-down sheet, and the wooden frame.
 * headNear draws it the other way round (seen from the head end: the headboard
 * in front). len and w in meters. Anchor: its center, at the ground.
 */
export function bedArt(blanket = '#e63946', w = 1.5, len = 2.5, headNear = false) {
  return cached(`bed|${blanket}|${w}|${len}|${headNear}`, () => {
    const W = Math.round(w * U);
    const depth = Math.round(len * D);
    const frameH = Math.round(0.45 * V);
    const headH = Math.round(1.0 * V);
    const P = new Pix(W + 4, depth + headH + 4);
    const G = P.h - 1;
    const x0 = 2;
    const wood = ramp('#8d5a3b');
    const q = ramp(blanket);
    const sheet = ramp('#f4f1ea');
    const topY = G - frameH; // the mattress top's near edge
    const backY = topY - depth; // its far edge
    const headboard = (yb) => {
      for (let y = yb - headH; y < yb; y++)
        for (let x = x0; x < x0 + W; x++) {
          const edge = x < x0 + 3 || x >= x0 + W - 3;
          P.px(x, y, edge ? (x === x0 ? wood.hl : wood.sh) : (x - x0) % 7 === 0 ? wood.sh : wood.b);
        }
      P.rect(x0, yb - headH, W, 1, wood.hl);
      P.rect(x0 + 3, yb - headH + 2, W - 6, 1, wood.hl);
    };
    if (!headNear) headboard(backY + 3 + frameH);
    // mattress top: pillow at the head, a folded sheet, then the quilt
    for (let y = backY + 3; y < topY; y++)
      for (let x = x0 + 1; x < x0 + W - 1; x++) {
        const k0 = (y - backY) / depth;
        const k = headNear ? 1 - k0 : k0; // 0 at the head
        let c;
        if (k < 0.22) c = x < x0 + 4 || x > x0 + W - 5 ? sheet.sh : sheet.b;
        else if (k < 0.3) c = sheet.hl;
        else {
          // quilt: squares with stitched seams, lit on the left
          const qx = (x - x0) % 8;
          const qy = (y - backY) % 8;
          c = qx === 0 || qy === 0 ? q.sh : x < x0 + 3 ? q.hl : q.b;
          if (((Math.floor((x - x0) / 8) + Math.floor((y - backY) / 8)) & 1) === 1 && c === q.b)
            c = mixRgb(q.b, '#ffffff', 0.18);
        }
        P.px(x, y, c);
      }
    // the side of the bed toward us: quilt hanging over (foot end) or the frame
    if (!headNear) {
      P.rect(x0, topY, W, 4, q.sh);
      P.rect(x0, topY, W, 1, q.b);
    }
    for (let y = topY + (headNear ? 0 : 4); y <= G; y++)
      for (let x = x0; x < x0 + W; x++)
        P.px(x, y, y === topY + 4 ? wood.hl : x === x0 ? wood.hl : x === x0 + W - 1 ? wood.sh : wood.b);
    if (headNear) headboard(G + 1);
    P.outline();
    return { img: P.canvas(), ax: x0 + Math.round(W / 2), ay: G + 1 - Math.round(depth / 2) };
  });
}

/**
 * A school bus seen from the front and above: a long yellow roof with hatches,
 * then its front with the SCHOOL BUS board, windshield, lights and bumper.
 * w, len, h in meters. Anchor: the middle of the front, at the ground.
 */
export function busArt(w = 2.6, len = 9, h = 2.6) {
  return cached(`bus|${w}|${len}|${h}`, () => {
    const W = Math.round(w * U);
    const depth = Math.round(len * D);
    const fh = Math.round(h * V);
    const P = new Pix(W + 4, depth + fh + 4);
    const G = P.h - 1;
    const x0 = 2;
    const y = ramp('#ffbe0b');
    const black = ramp('#2b2d42');
    const top = G - fh - depth;
    // roof: lit left edge, shaded right, hatches and a pale center stripe
    for (let r = top; r < G - fh; r++)
      for (let x = x0; x < x0 + W; x++) {
        let c = x < x0 + 2 ? y.hl : x >= x0 + W - 3 ? y.sh : y.b;
        if (x > x0 + W * 0.3 && x < x0 + W * 0.7) c = mixRgb(c, '#ffffff', 0.18);
        if ((r - top) % 24 === 0) c = y.sh; // roof ribs
        P.px(x, r, c);
      }
    for (const k of [0.3, 0.68]) {
      const hy = top + Math.round(depth * k);
      P.rect(x0 + Math.round(W / 2) - 6, hy, 12, 9, '#c9ccd2');
      P.rect(x0 + Math.round(W / 2) - 6, hy, 12, 1, '#eef0f3');
      P.rect(x0 + Math.round(W / 2) - 6, hy + 8, 12, 1, '#8d939c');
    }
    // front face
    const fy = G - fh;
    P.rect(x0, fy, W, fh, y.b);
    P.rect(x0, fy, 2, fh, y.hl);
    P.rect(x0 + W - 3, fy, 3, fh, y.sh);
    // the SCHOOL BUS board with red and amber lights on its corners
    P.rect(x0 + 6, fy + 1, W - 12, 8, '#ffd23f');
    drawBusText(P, x0 + Math.round(W / 2), fy + 3);
    for (const sx of [x0 + 1, x0 + W - 5]) {
      P.rect(sx, fy + 2, 4, 3, '#e63946');
      P.rect(sx, fy + 6, 4, 3, '#ff9f1c');
    }
    // windshield: two panes with a center post and glints
    const wy = fy + 11;
    const wh = Math.round(fh * 0.33);
    P.rect(x0 + 3, wy, W - 6, wh, GLASS.sh);
    P.rect(x0 + 3, wy, W - 6, 2, GLASS.dk);
    P.rect(x0 + Math.round(W / 2) - 1, wy, 2, wh, black.b);
    for (const gx of [x0 + 8, x0 + Math.round(W / 2) + 6]) {
      P.px(gx, wy + 4, GLASS.hl);
      P.px(gx + 1, wy + 3, GLASS.hl);
      P.px(gx + 3, wy + 4, GLASS.hl);
    }
    // black stripes, grille, headlights, bumper
    P.rect(x0, wy + wh + 3, W, 2, black.b);
    const gy = G - Math.round(fh * 0.38);
    P.rect(x0 + Math.round(W / 2) - 8, gy, 16, 10, black.b);
    for (let i = 0; i < 4; i++) P.rect(x0 + Math.round(W / 2) - 7, gy + 1 + i * 2, 14, 1, black.hl);
    for (const sx of [x0 + 4, x0 + W - 10]) {
      P.rect(sx, gy + 2, 6, 5, '#fff3c4');
      P.px(sx + 1, gy + 3, '#ffffff');
    }
    P.rect(x0 - 1, G - 6, W + 2, 4, black.b);
    P.rect(x0 - 1, G - 6, W + 2, 1, black.hl);
    for (const sx of [x0 + 2, x0 + W - 8]) P.rect(sx, G - 2, 6, 3, '#1a1a1a');
    P.outline();
    return { img: P.canvas(), ax: x0 + Math.round(W / 2), ay: P.h };
  });
}
// "SCHOOL BUS" in the pixel font, centered on cx
function drawBusText(P, cx, y) {
  const t = 'SCHOOL BUS';
  drawText(P, t, cx - Math.round(textWidth(t) / 2), y, '#2b2d42');
}

/**
 * A student desk with its chair beside it (seen from the side and above): the
 * desk on the left with a notebook and pencil, the chair on the right facing it.
 * Anchor: the desk's center, at the ground.
 */
export function deskArt(chair = '#2f6fb5', book = '#e63946') {
  return cached(`desk|${chair}|${book}`, () => {
    const P = new Pix(40, 40);
    const G = P.h - 4;
    const wood = ramp('#d9b48a');
    const metal = ramp('#8b939c');
    const ch = ramp(chair);
    const bk = ramp(book);
    const dx0 = 6; // desk left
    const dw = 14; // 0.58m across
    const topH = 13; // 0.82m deep, seen from above
    const legH = Math.round(0.69 * V);
    const ty = G - legH; // desk top's near edge
    // legs (back pair first, lighter), then the book box under the top
    for (const lx of [dx0 + 1, dx0 + dw - 2]) {
      P.rect(lx, ty - topH + 2, 1, legH + topH - 6, metal.sh);
      P.rect(lx, ty, 1, legH + 1, metal.b);
    }
    P.rect(dx0 + 1, ty + 1, dw - 2, 4, ramp('#6f7882').b);
    P.rect(dx0 + 1, ty + 5, dw - 2, 1, ramp('#6f7882').sh);
    // top: wood seen from above with a lit far edge and a metal lip
    P.rect(dx0, ty - topH, dw, topH, wood.b);
    P.rect(dx0, ty - topH, dw, 1, wood.hl);
    P.rect(dx0, ty - topH, 1, topH, wood.hl);
    P.rect(dx0, ty, dw, 2, metal.b);
    P.rect(dx0, ty + 1, dw, 1, metal.sh);
    // a notebook and a pencil
    P.rect(dx0 + 2, ty - topH + 3, 6, 7, bk.b);
    P.rect(dx0 + 2, ty - topH + 3, 6, 1, bk.hl);
    P.rect(dx0 + 7, ty - topH + 3, 1, 7, bk.sh);
    P.rect(dx0 + 3, ty - topH + 5, 4, 1, mixRgb(bk.b, '#ffffff', 0.5));
    P.rect(dx0 + 10, ty - topH + 4, 1, 5, '#ffd23f');
    P.px(dx0 + 10, ty - topH + 9, '#2b1d16');
    // chair: seat (from above), backrest on the right, tube legs
    const cx0 = dx0 + dw + 3;
    const seatY = G - Math.round(0.42 * V);
    for (const lx of [cx0 + 1, cx0 + 8]) P.rect(lx, seatY, 1, G - seatY + 1, metal.b);
    P.rect(cx0, seatY - 8, 10, 8, ch.b);
    P.rect(cx0, seatY - 8, 10, 1, ch.hl);
    P.rect(cx0, seatY, 10, 2, ch.sh);
    P.rect(cx0 + 9, seatY - 8 - Math.round(0.34 * V), 3, Math.round(0.34 * V) + 10, ch.b);
    P.rect(cx0 + 9, seatY - 8 - Math.round(0.34 * V), 1, Math.round(0.34 * V) + 10, ch.hl);
    P.rect(cx0 + 11, seatY - 8 - Math.round(0.34 * V), 1, Math.round(0.34 * V) + 10, ch.sh);
    P.outline();
    return { img: P.canvas(), ax: dx0 + Math.round(dw / 2), ay: G + 1 - Math.round(topH / 2) };
  });
}

/**
 * A student desk seen from the chair side (the class faces the top of the
 * screen): the top from above with a notebook, the book box and legs.
 */
export function deskBackArt(book = '#e63946') {
  return cached(`deskb|${book}`, () => {
    const P = new Pix(28, 34);
    const G = P.h - 3;
    const wood = ramp('#d9b48a');
    const metal = ramp('#8b939c');
    const box = ramp('#6f7882');
    const bk = ramp(book);
    const dw = 20; // 0.82m across
    const x0 = Math.round((P.w - dw) / 2);
    const topH = 11; // 0.58m deep, seen from above
    const legH = Math.round(0.69 * V);
    const ty = G - legH; // near edge of the top
    for (const lx of [x0 + 1, x0 + dw - 2]) {
      P.rect(lx, ty - 3, 1, legH + 3, metal.sh);
      P.rect(lx, ty, 1, legH + 1, metal.b);
    }
    // top
    P.rect(x0, ty - topH, dw, topH, wood.b);
    P.rect(x0, ty - topH, dw, 1, wood.hl);
    P.rect(x0, ty - topH, 1, topH, wood.hl);
    P.rect(x0 + dw - 1, ty - topH + 1, 1, topH - 1, wood.sh);
    // the open book box under the top, facing the chair
    P.rect(x0 + 1, ty, dw - 2, 5, box.b);
    P.rect(x0 + 2, ty + 1, dw - 4, 3, box.dk);
    P.rect(x0 + 3, ty + 2, 3, 2, bk.sh);
    P.rect(x0 + 1, ty + 5, dw - 2, 1, box.sh);
    // a notebook and a pencil on top
    P.rect(x0 + 4, ty - topH + 2, 8, 6, bk.b);
    P.rect(x0 + 4, ty - topH + 2, 8, 1, bk.hl);
    P.rect(x0 + 11, ty - topH + 2, 1, 6, bk.sh);
    P.rect(x0 + 5, ty - topH + 4, 6, 1, mixRgb(bk.b, '#ffffff', 0.5));
    P.rect(x0 + 14, ty - topH + 3, 1, 5, '#ffd23f');
    P.px(x0 + 14, ty - topH + 8, '#2b1d16');
    P.outline();
    return { img: P.canvas(), ax: Math.round(P.w / 2), ay: G + 1 - Math.round(topH / 2) };
  });
}

/** A classroom chair seen from behind: the backrest over the seat and tube legs. */
export function chairBackArt(chair = '#2f6fb5') {
  return cached(`chairb|${chair}`, () => {
    const P = new Pix(16, 26);
    const G = P.h - 3;
    const metal = ramp('#8b939c');
    const ch = ramp(chair);
    const cw = 11;
    const x0 = Math.round((P.w - cw) / 2);
    const seatY = G - Math.round(0.42 * V);
    for (const lx of [x0 + 1, x0 + cw - 2]) P.rect(lx, seatY, 1, G - seatY + 1, metal.b);
    // seat edge, then the backrest above it
    P.rect(x0, seatY - 2, cw, 2, ch.sh);
    const backH = Math.round(0.34 * V);
    const by = seatY - 3 - backH;
    P.rect(x0, by, cw, backH, ch.b);
    P.rect(x0, by, cw, 1, ch.hl);
    P.rect(x0, by, 1, backH, ch.hl);
    P.rect(x0 + cw - 1, by + 1, 1, backH - 1, ch.sh);
    P.rect(x0 + 3, by + backH - 3, cw - 6, 1, ch.dk); // the hand slot
    P.rect(x0 + 1, by + backH, 1, 3, metal.b);
    P.rect(x0 + cw - 2, by + backH, 1, 3, metal.b);
    P.outline();
    return { img: P.canvas(), ax: Math.round(P.w / 2), ay: G + 1 };
  });
}
