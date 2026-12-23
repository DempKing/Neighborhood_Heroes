// The "Neighborhood Heroes" title logo: chunky 3D-looking letters drawn as SVG.
// NEIGHBORHOOD arches over HEROES, with a soccer ball and a basketball tucked
// in at the sides. Everything scales cleanly, so it stays sharp at any size.
const NS = 'http://www.w3.org/2000/svg';
const INK = '#23305c';

/** Creates an SVG element. */
function el(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}

/** Each letter of a word on an arch: lifted and tilted by how far it is from the middle. */
function placed(widths, gap, cx, bow, tilt) {
  const total = widths.reduce((a, w) => a + w, 0) + gap * (widths.length - 1);
  let x = cx - total / 2;
  return widths.map((w) => {
    const mid = x + w / 2;
    x += w + gap;
    const u = (mid - cx) / (total / 2);
    return { x: mid, dy: bow * u * u, rot: tilt * u };
  });
}

/**
 * A word with a solid side below each letter: the same letters stacked downward
 * in the side color, then a face with a soft gradient and a light top edge.
 */
function word(text, { widths, size, cx, y, gap, bow, tilt, depth, side, face, rim, stroke }) {
  const at = placed(widths, gap, cx, bow, tilt);
  const layer = (dy, attrs) =>
    el(
      'g',
      attrs,
      ...[...text].map((ch, i) => {
        const p = at[i];
        const t = el('text', {
          transform: `translate(${p.x.toFixed(1)} ${(y + p.dy + dy).toFixed(1)}) rotate(${p.rot.toFixed(2)})`,
          'font-size': size,
          'text-anchor': 'middle',
          'font-family': "'Lilita One', 'Fredoka', 'Arial Black', sans-serif",
        });
        t.textContent = ch;
        return t;
      }),
    );
  const g = el('g', { 'stroke-linejoin': 'round' });
  const outline = { fill: INK, stroke: INK, 'stroke-width': stroke * 2 };
  g.append(layer(depth, outline), layer(0, outline));
  for (let k = depth; k > 0; k -= 2)
    g.append(layer(k, { fill: side, stroke: side, 'stroke-width': stroke * 0.5 }));
  g.append(
    layer(0, { fill: rim, stroke: rim, 'stroke-width': stroke * 0.5 }),
    layer(size * 0.018, { fill: `url(#${face})` }),
  );
  return g;
}

/** Vertical gradient. */
function gradient(id, stops) {
  return el(
    'linearGradient',
    { id, x1: 0, y1: 0, x2: 0, y2: 1 },
    ...stops.map(([o, c]) => el('stop', { offset: o, 'stop-color': c })),
  );
}

/** Round shading for the balls: a highlight at the top left. */
function shine(id, stops) {
  return el(
    'radialGradient',
    { id, cx: 0.35, cy: 0.28, r: 0.8 },
    ...stops.map(([o, c]) => el('stop', { offset: o, 'stop-color': c })),
  );
}

function basketball(x, y, r) {
  const line = { fill: 'none', stroke: '#5a2310', 'stroke-width': r * 0.085 };
  return el(
    'g',
    { transform: `translate(${x} ${y}) rotate(-18)` },
    el('circle', { r: r + 7, fill: INK }),
    el('circle', { r, fill: 'url(#lg-orange)' }),
    el('path', { d: `M0 ${-r}V${r}M${-r} 0H${r}`, ...line }),
    el('path', {
      d: `M${-r * 0.72} ${-r * 0.69}Q${-r * 0.12} 0 ${-r * 0.72} ${r * 0.69}M${r * 0.72} ${-r * 0.69}Q${r * 0.12} 0 ${r * 0.72} ${r * 0.69}`,
      ...line,
    }),
  );
}

function soccerBall(x, y, r) {
  const at = (a, d) => [Math.sin(a) * d, -Math.cos(a) * d];
  const poly = (pts) => pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
  const g = el(
    'g',
    { transform: `translate(${x} ${y}) rotate(12)` },
    el('circle', { r: r + 7, fill: INK }),
    el('circle', { r, fill: 'url(#lg-white)' }),
  );
  const fifth = (Math.PI * 2) / 5;
  const ring = [0, 1, 2, 3, 4].map((k) => k * fifth);
  g.append(el('polygon', { points: poly(ring.map((a) => at(a, r * 0.36))), fill: '#2b3350' }));
  for (const a of ring) {
    const [x1, y1] = at(a, r * 0.36);
    const [x2, y2] = at(a, r * 0.7);
    g.append(
      el('path', { d: `M${x1} ${y1}L${x2} ${y2}`, stroke: '#2b3350', 'stroke-width': r * 0.06 }),
      el('polygon', {
        points: poly([
          at(a, r * 0.68),
          at(a + 0.3, r * 0.8),
          at(a + 0.24, r * 0.985),
          at(a - 0.24, r * 0.985),
          at(a - 0.3, r * 0.8),
        ]),
        fill: '#2b3350',
      }),
    );
    const [x3, y3] = at(a + 0.3, r * 0.8);
    const [x4, y4] = at(a + fifth - 0.3, r * 0.8);
    g.append(el('path', { d: `M${x3} ${y3}L${x4} ${y4}`, stroke: '#2b3350', 'stroke-width': r * 0.06 }));
  }
  return g;
}

/** The title logo element. */
export function buildLogo() {
  const wrap = document.createElement('div');
  wrap.className = 'logo-art';
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', 'Neighborhood Heroes');
  const svg = el('svg', { viewBox: '0 0 1000 430', 'aria-hidden': 'true' });
  svg.append(
    el(
      'defs',
      {},
      gradient('lg-cream', [
        [0, '#ffffff'],
        [1, '#ffe9bd'],
      ]),
      gradient('lg-gold', [
        [0, '#ffe45c'],
        [0.55, '#ffb91f'],
        [1, '#ff8a1c'],
      ]),
      shine('lg-orange', [
        [0, '#ffc07a'],
        [0.45, '#f58634'],
        [1, '#c4531a'],
      ]),
      shine('lg-white', [
        [0, '#ffffff'],
        [0.6, '#eef2fb'],
        [1, '#b9c4dc'],
      ]),
    ),
    word('NEIGHBORHOOD', {
      widths: [66, 53, 33, 65, 67, 61, 67, 61, 67, 67, 67, 62],
      size: 112,
      cx: 500,
      y: 122,
      gap: 2,
      bow: 34,
      tilt: 9,
      depth: 12,
      side: '#2f8fd8',
      face: 'lg-cream',
      rim: '#ffffff',
      stroke: 9,
    }),
    word('HEROES', {
      widths: [136, 110, 128, 136, 110, 116],
      size: 236,
      cx: 500,
      y: 358,
      gap: -4,
      bow: 12,
      tilt: 4,
      depth: 24,
      side: '#d8432b',
      face: 'lg-gold',
      rim: '#fff3b0',
      stroke: 12,
    }),
    soccerBall(76, 300, 62),
    basketball(926, 300, 62),
  );
  wrap.appendChild(svg);
  return wrap;
}
