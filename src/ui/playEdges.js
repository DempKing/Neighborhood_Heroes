// The match camera stays close to the ball, so teammates are often off screen.
// These pins sit at the edge of the view and point to them: the pass target and
// numbered receivers stand out, the ball and your own kid show up if they leave.
import { h } from './dom.js';

const BALLS = { soccer: '⚽', basketball: '🏀', football: '🏈', baseball: '⚾' };

/**
 * Where a pin goes for something at screen point `p`, or null when it's in view.
 * (`p.visible` is false behind the camera; x and y still lean to the correct side.)
 * `box` is the part of the screen pins may use: { left, top, right, bottom }.
 */
export function edgePoint(p, box) {
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const dx = p.x - cx;
  const dy = p.y - cy;
  const hw = (box.right - box.left) / 2;
  const hh = (box.bottom - box.top) / 2;
  const far = Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh);
  if (far <= 1 && p.visible !== false) return null;
  const s = 1 / (far || 1);
  return { x: cx + dx * s, y: cy + dy * s, turn: Math.atan2(dy, dx) };
}

/** Builds the layer. Call update(match, toScreen) every frame. */
export function createEdgeArrows() {
  const el = h('div', { class: 'play-edges' });
  const pins = [];
  const show = (i, at, label, cls) => {
    if (!pins[i]) {
      const text = h('span', {});
      pins[i] = { text, el: h('div', {}, h('i', {}), text) };
      el.append(pins[i].el);
    }
    const p = pins[i];
    if (p.cls !== cls) p.el.className = p.cls = `play-edge ${cls}`;
    if (p.label !== label) p.text.textContent = p.label = label;
    if (!at) return;
    p.el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
    p.el.style.setProperty('--turn', `${at.turn.toFixed(3)}rad`);
  };
  return {
    el,
    update(m, toScreen) {
      const w = window.innerWidth;
      const ht = window.innerHeight;
      const touch = document.body.classList.contains('input-touch');
      // keep clear of the scoreboard, the info card and the thumbs
      const tall = ht > w;
      const box = {
        left: 28,
        right: w - 28,
        top: touch && !tall ? 110 : 150,
        bottom: ht - (touch ? (tall ? 300 : 110) : 80),
      };
      let n = 0;
      const pin = (o, label, cls) => {
        // pins only for things that are really out of the picture, not just near the edge
        const p = toScreen(o);
        const seen = p.visible !== false && p.x > 0 && p.x < w && p.y > 40 && p.y < ht;
        const at = seen ? null : edgePoint(p, box);
        if (at) show(n++, at, label, cls);
      };
      const mates = m.userSide && m.sport !== 'baseball' ? m.team(m.userSide) : [];
      const attacking = m.ball.owner && m.ball.owner.side === m.userSide;
      for (const a of mates) {
        if (a === m.user || m.tags.has(a) || !attacking) continue;
        pin(a, '', 'mate');
      }
      for (const [a, mark] of m.tags) pin(a, mark, 'mark');
      if (m.user) pin(m.user, '▼', 'you');
      if (m.ball.owner !== m.user) pin(m.ball, BALLS[m.sport], 'ball');
      for (let i = n; i < pins.length; i++) show(i, null, '', 'hidden');
    },
  };
}
