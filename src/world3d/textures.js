// Procedural detail textures (painted at startup, no image files). They are
// mostly light/neutral so per-vertex colors can tint them: one brick texture
// becomes red brick, tan brick, painted brick...
import { mulberry32 } from '../game/rng.js';
import * as THREE from 'three';

const cache = new Map();

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

function finish(c, opts = {}) {
  const t = new THREE.CanvasTexture(c);
  t.userData.shared = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Big soft patches of light and dark, wrapped at the edges so the texture tiles. */
function patches(ctx, s, rng, n, rMin, rMax, dark = 0.05, light = 0.05) {
  for (let i = 0; i < n; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const r = rMin + rng() * (rMax - rMin);
    const c = rng() < 0.5 ? `0,0,0` : `255,255,255`;
    const a = c === '0,0,0' ? dark : light;
    for (const dx of [-s, 0, s])
      for (const dy of [-s, 0, s]) {
        if (x + dx + r < 0 || x + dx - r > s || y + dy + r < 0 || y + dy - r > s) continue;
        const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        g.addColorStop(0, `rgba(${c},${a})`);
        g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
  }
}

function fill(ctx, s, v) {
  ctx.fillStyle = `rgb(${v},${v},${v})`;
  ctx.fillRect(0, 0, s, s);
}

/** A block with a lit top edge and a shaded bottom edge (bricks, planks, tiles). */
function block(ctx, x, y, w, h, r, v, bevel = 2) {
  const rr = (dx, dy, ww, hh) => {
    ctx.beginPath();
    ctx.roundRect(x + dx, y + dy, ww, hh, r);
    ctx.fill();
  };
  ctx.fillStyle = `rgb(${v - 34},${v - 34},${v - 30})`;
  rr(0, 0, w, h);
  ctx.fillStyle = `rgb(${Math.min(255, v + 16)},${Math.min(255, v + 16)},${Math.min(255, v + 14)})`;
  rr(0, 0, w, h - bevel);
  ctx.fillStyle = `rgb(${v},${v},${v})`;
  rr(0, bevel, w, h - bevel * 2);
}

/** Rows of blocks with a running-bond offset, drawn so they tile. */
function courses(ctx, s, rng, rows, cols, gap, o = {}) {
  const bh = s / rows;
  const bw = s / cols;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? (o.offset ?? 0.5) * bw : 0;
    const tones = Array.from(
      { length: cols },
      () => (o.tone ?? 232) + Math.round((rng() - 0.5) * (o.vary ?? 22)),
    );
    for (let k = -1; k < cols; k++)
      block(
        ctx,
        k * bw + off + gap / 2,
        r * bh + gap / 2,
        bw - gap,
        bh - gap,
        o.r ?? 3,
        tones[(k + cols) % cols],
        o.bevel ?? 2,
      );
  }
}

// Clean, chunky, low-noise patterns: the lighting does the work, the texture
// only says what the surface is made of.
const PAINTERS = {
  brick(ctx, s, rng) {
    fill(ctx, s, 206);
    courses(ctx, s, rng, 8, 4, 5, { vary: 34, r: 4, bevel: 3 });
  },
  siding(ctx, s) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const y = (i * s) / n;
      const h = s / n;
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#c9c9cc');
      g.addColorStop(0.1, '#efefef');
      g.addColorStop(0.75, '#fafafa');
      g.addColorStop(0.95, '#ffffff');
      g.addColorStop(1, '#d6d6da');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, s, h + 1);
    }
  },
  shingle(ctx, s, rng) {
    fill(ctx, s, 150);
    const rows = 6;
    const cols = 6;
    const bh = s / rows;
    const bw = s / cols;
    for (let r = rows; r >= -1; r--)
      for (let k = -1; k <= cols; k++) {
        const v = 214 + (((k + cols) * 7 + ((r + rows) % rows) * 13) % 5) * 8;
        const x = k * bw + (r % 2 ? bw / 2 : 0);
        ctx.fillStyle = `rgb(${v - 60},${v - 60},${v - 56})`;
        ctx.beginPath();
        ctx.roundRect(x + 1, r * bh, bw - 2, bh * 1.32 + 4, [0, 0, 12, 12]);
        ctx.fill();
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.beginPath();
        ctx.roundRect(x + 1, r * bh, bw - 2, bh * 1.32, [0, 0, 12, 12]);
        ctx.fill();
      }
  },
  wood(ctx, s, rng) {
    const n = 5;
    const h = s / n;
    for (let i = 0; i < n; i++) {
      const v = 226 + Math.round(rng() * 22);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, i * h, s, h);
      ctx.strokeStyle = 'rgba(70,40,20,0.10)';
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        const y = i * h + h * (0.25 + k * 0.25);
        const a = 2 + rng() * 3;
        ctx.beginPath();
        for (let x = 0; x <= s; x += 8) ctx.lineTo(x, y + Math.sin((x / s) * Math.PI * 2 + k * 2 + i) * a);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(60,35,20,0.32)';
      ctx.fillRect(0, i * h, s, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, i * h + 2.5, s, 2);
      const jx = Math.floor(rng() * s);
      ctx.fillStyle = 'rgba(60,35,20,0.28)';
      ctx.fillRect(jx, i * h, 2.5, h);
    }
  },
  paving(ctx, s, rng) {
    fill(ctx, s, 196);
    courses(ctx, s, rng, 4, 2, 6, { vary: 16, r: 9, bevel: 3, tone: 238 });
  },
  tile(ctx, s) {
    fill(ctx, s, 214);
    for (let r = 0; r < 2; r++)
      for (let k = 0; k < 2; k++)
        block(ctx, (k * s) / 2 + 2, (r * s) / 2 + 2, s / 2 - 4, s / 2 - 4, 6, (r + k) % 2 ? 244 : 238, 2);
  },
  checker(ctx, s) {
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) {
        const v = (r + k) % 2 ? 250 : 190;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect((k * s) / 4, (r * s) / 4, s / 4, s / 4);
      }
  },
  carpet(ctx, s, rng) {
    fill(ctx, s, 236);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(rng() * s, rng() * s, 2 + rng() * 3, 0, 7);
      ctx.fill();
    }
  },
  grass(ctx, s, rng) {
    fill(ctx, s, 240);
    patches(ctx, s, rng, 26, s * 0.12, s * 0.3, 0.07, 0.1);
    for (let i = 0; i < 60; i++) {
      const x = rng() * s;
      const y = rng() * s;
      ctx.strokeStyle = rng() < 0.4 ? 'rgba(20,60,10,0.06)' : 'rgba(255,255,220,0.16)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 5, y - 7 - rng() * 5);
      ctx.stroke();
    }
  },
  dirt(ctx, s, rng) {
    fill(ctx, s, 236);
    patches(ctx, s, rng, 24, 20, 70, 0.08, 0.08);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(60,40,20,0.12)' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(rng() * s, rng() * s, 2 + rng() * 4, 2 + rng() * 2, rng() * 3, 0, 7);
      ctx.fill();
    }
  },
  asphalt(ctx, s, rng) {
    fill(ctx, s, 236);
    patches(ctx, s, rng, 16, 40, 110, 0.06, 0.07);
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.1)';
      ctx.beginPath();
      ctx.arc(rng() * s, rng() * s, 1 + rng() * 1.4, 0, 7);
      ctx.fill();
    }
  },
  concrete(ctx, s, rng) {
    fill(ctx, s, 243);
    patches(ctx, s, rng, 14, 40, 110, 0.04, 0.05);
    ctx.strokeStyle = 'rgba(40,40,60,0.16)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, s, s);
  },
  stucco(ctx, s, rng) {
    fill(ctx, s, 246);
    patches(ctx, s, rng, 30, 12, 46, 0.035, 0.06);
  },
  lockers(ctx, s) {
    const n = 2;
    for (let i = 0; i < n; i++) {
      const w = s / n;
      block(ctx, i * w + 2, 2, w - 4, s - 4, 6, 238, 4);
      ctx.fillStyle = 'rgba(20,20,40,0.35)';
      for (let k = 0; k < 4; k++) ctx.fillRect(i * w + w * 0.28, 26 + k * 11, w * 0.44, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(i * w + w * 0.76, s * 0.46, 7, 26);
    }
  },
  water(ctx, s, rng) {
    fill(ctx, s, 232);
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const w = 20 + rng() * 46;
      ctx.strokeStyle = i % 3 ? 'rgba(255,255,255,0.75)' : 'rgba(0,40,90,0.16)';
      ctx.lineWidth = 4;
      for (const dx of [-s, 0, s]) {
        ctx.beginPath();
        ctx.moveTo(x + dx - w / 2, y);
        ctx.quadraticCurveTo(x + dx, y - 7, x + dx + w / 2, y);
        ctx.stroke();
      }
    }
  },
};

/** How many meters one repeat of each texture covers. */
export const TEX_SIZE = {
  brick: 1.6,
  siding: 1.5,
  shingle: 2.0,
  wood: 1.5,
  paving: 1.8,
  tile: 1.6,
  checker: 2.4,
  carpet: 2,
  grass: 5,
  dirt: 4,
  asphalt: 5,
  concrete: 2.4,
  stucco: 3,
  lockers: 0.8,
  water: 4,
};

export function texture(kind) {
  if (!PAINTERS[kind]) return null;
  if (cache.has(kind)) return cache.get(kind);
  const [c, ctx] = canvas(256);
  PAINTERS[kind](ctx, 256, mulberry32(kind.length * 977 + kind.charCodeAt(0)));
  const t = finish(c);
  cache.set(kind, t);
  return t;
}

/** A tileable net/grid with transparency (soccer nets, fences, backstops). */
export function netTexture() {
  if (cache.has('net')) return cache.get('net');
  const [c, ctx] = canvas(128);
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  const t = finish(c);
  cache.set('net', t);
  return t;
}

export function chainTexture() {
  if (cache.has('chain')) return cache.get('chain');
  const [c, ctx] = canvas(128);
  ctx.strokeStyle = 'rgba(200,205,210,1)';
  ctx.lineWidth = 2.5;
  for (let i = -128; i <= 256; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 128);
    ctx.lineTo(i + 128, 0);
    ctx.stroke();
  }
  const t = finish(c);
  cache.set('chain', t);
  return t;
}

/** Soft round shadow / glow sprite. */
export function softDot(color = '0,0,0') {
  const key = `dot${color}`;
  if (cache.has(key)) return cache.get(key);
  const [c, ctx] = canvas(64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${color},1)`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.userData.shared = true;
  cache.set(key, t);
  return t;
}

/** Posters, artwork, whiteboard doodles: a random kid-drawing canvas. */
/** Green chalkboard with chalk lessons for a subject. */
export function chalkboardTexture(subject = 'Math') {
  const key = `chalk${subject}`;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 160);
  g.addColorStop(0, '#2f5a43');
  g.addColorStop(1, '#264c38');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 160);
  const rng = mulberry32(subject.length * 131);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.02 + rng() * 0.05})`;
    ctx.beginPath();
    ctx.ellipse(rng() * 512, rng() * 160, 20 + rng() * 60, 6 + rng() * 14, rng(), 0, Math.PI * 2);
    ctx.fill();
  }
  const lessons = {
    Math: ['Today: Multiplication!', '12 x 3 = 36', '7 x 8 = 56', 'HW: p. 42 #1-15'],
    'Language Arts': [
      'Nouns, Verbs & Adjectives',
      'The quick brown fox...',
      'Book report due FRI',
      'Spelling: because',
    ],
    Science: ['The Water Cycle', 'Evaporation -> Clouds', '-> Rain -> Repeat!', 'Lab safety first!'],
    History: ['The Pilgrims, 1620', 'Mayflower -> Plymouth', 'Map quiz: 50 states', 'Read ch. 4'],
  }[subject] || ['Welcome back!'];
  ctx.fillStyle = 'rgba(245,245,240,0.92)';
  ctx.font = 'bold 30px "Comic Sans MS", "Chalkboard SE", cursive';
  ctx.fillText(lessons[0], 20, 40);
  ctx.font = '24px "Comic Sans MS", "Chalkboard SE", cursive';
  for (let i = 1; i < lessons.length; i++) ctx.fillText(lessons[i], 30 + (i % 2) * 6, 40 + i * 36);
  ctx.strokeStyle = 'rgba(245,245,240,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 50);
  ctx.lineTo(20 + ctx.measureText(lessons[0]).width * 1.2, 50);
  ctx.stroke();
  ctx.fillStyle = '#ffd6e0';
  ctx.font = '22px "Comic Sans MS", cursive';
  ctx.fillText(':)', 470, 140);
  const t = finish(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, t);
  return t;
}

/** A classroom wall poster for a subject (number line, map, planets, alphabet...). */
export function subjectPoster(subject, i = 0) {
  const key = `sp${subject}${i}`;
  if (cache.has(key)) return cache.get(key);
  const [c, ctx] = canvas(256);
  const pal = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c'];
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = pal[i % pal.length];
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2a1e1a';
  if (subject === 'Math') {
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(i % 2 ? 'TIMES TABLES' : '+  -  x  ÷', 128, 60);
    ctx.font = 'bold 22px monospace';
    for (let r = 0; r < 5; r++)
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = pal[(r + k) % pal.length];
        ctx.fillText(String((r + 2) * (k + 2)), 50 + k * 52, 100 + r * 30);
      }
  } else if (subject === 'Science') {
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(i % 2 ? 'THE PLANETS' : 'LIFE CYCLE', 128, 52);
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = pal[k];
      ctx.beginPath();
      ctx.arc(30 + k * 40, 140 + Math.sin(k) * 20, 10 + (k % 3) * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (subject === 'History') {
    ctx.fillStyle = '#9bd5ff';
    ctx.fillRect(20, 60, 216, 170);
    ctx.fillStyle = '#7bc96f';
    ctx.beginPath();
    ctx.moveTo(40, 110);
    ctx.bezierCurveTo(90, 70, 150, 90, 200, 80);
    ctx.lineTo(215, 160);
    ctx.bezierCurveTo(160, 200, 120, 210, 60, 190);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a1e1a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(i % 2 ? 'TIMELINE' : 'OUR NATION', 128, 46);
  } else {
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(i % 2 ? 'READ EVERY DAY' : 'Aa Bb Cc', 128, 60);
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = pal[k];
      ctx.fillRect(40 + k * 36, 110 + (k % 2) * 8, 26, 110);
    }
  }
  const t = finish(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, t);
  return t;
}

export function posterTexture(seed, kind = 'poster') {
  const key = `${kind}${seed}`;
  if (cache.has(key)) return cache.get(key);
  const [c, ctx] = canvas(256);
  const rng = mulberry32(seed);
  const pal = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c', '#52a675'];
  if (kind === 'board') {
    ctx.fillStyle = '#fbfbf8';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 3;
    ctx.font = 'bold 28px "Comic Sans MS", cursive';
    ctx.fillStyle = '#1d4ed8';
    const lines = [
      '3 x 4 = 12',
      'Spelling: because',
      'Quiz FRIDAY!',
      '7 + 8 = 15',
      'Homework p.42',
      'Plants need sun',
    ];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = pal[i % 4];
      ctx.fillText(lines[Math.floor(rng() * lines.length)], 12, 40 + i * 52);
    }
  } else if (kind === 'art') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#9bd5ff';
    ctx.fillRect(0, 0, 256, 150);
    ctx.fillStyle = '#7bc96f';
    ctx.fillRect(0, 150, 256, 106);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(200, 50, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal[Math.floor(rng() * pal.length)];
    ctx.fillRect(60, 100, 80, 70);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(50, 100);
    ctx.lineTo(100, 60);
    ctx.lineTo(150, 100);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2a1e1a';
    ctx.beginPath();
    ctx.arc(190, 190, 14, 0, Math.PI * 2);
    ctx.moveTo(190, 204);
    ctx.lineTo(190, 240);
    ctx.stroke();
  } else {
    ctx.fillStyle = pal[Math.floor(rng() * pal.length)];
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(16, 16, 224, 224);
    ctx.fillStyle = pal[Math.floor(rng() * pal.length)];
    ctx.font = 'bold 40px "Lilita One", sans-serif';
    ctx.textAlign = 'center';
    const words = ['READ!', 'BE KIND', 'TEAM!', 'GO!', 'WOW', 'SCIENCE', 'MATH', 'DREAM BIG'];
    ctx.fillText(words[Math.floor(rng() * words.length)], 128, 90);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = pal[Math.floor(rng() * pal.length)];
      ctx.beginPath();
      ctx.arc(40 + rng() * 176, 130 + rng() * 90, 10 + rng() * 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const t = finish(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, t);
  return t;
}
