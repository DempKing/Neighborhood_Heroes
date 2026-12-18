// Game day, played for real: the person controls a kid on the field (move,
// sprint, pass, shoot, tackle...) while the rules in src/game/play/ run both
// teams. This file connects that to the screen: sprites, ball, camera, HUD,
// keyboard / touch / controller input, the pause menu and "sim the rest".
import { simGame } from '../game/league.js';
import { RULES, createLive, resultOf, step } from '../game/play/index.js';
import * as THREE from '../world2d/three2d.js';
import { crowdCheer, sfx } from './audio.js';
import { $, btn, h, modal, modalOpen } from './dom.js';

const STEP = 1 / 60;

/**
 * Plays a match live. Resolves with a result shaped like the simulator's
 * ({ score, events, mvp, winner, lineups }) so standings, stats and money work as before.
 */
export function playLive(game, { g, week, sport, sides, playerSide, ball, sbNames, seed }) {
  const s = game.state;
  const e = game.engine;
  const f = game.desc.fieldInfo;
  const rules = RULES[sport];
  const m = createLive({ sport, f, sides, playerSide, userSide: playerSide, seed, rules });
  game.livePlay = true;

  // HUD
  const homeScore = h('b', {}, '0');
  const awayScore = h('b', {}, '0');
  const clockEl = h('span', { class: 'play-clock' }, '');
  const periodEl = h('span', { class: 'play-period' }, '');
  const scoreboard = h(
    'div',
    { class: 'play-score' },
    h('span', { class: `team ${playerSide === 'home' ? 'mine' : ''}` }, sbNames[0]),
    homeScore,
    h('span', { class: 'dash' }, '-'),
    awayScore,
    h('span', { class: `team ${playerSide === 'away' ? 'mine' : ''}` }, sbNames[1]),
    h('span', { class: 'play-time' }, clockEl, periodEl),
  );
  const pauseBtn = btn('⏸ Pause', () => openPause(), 'small white');
  const simBtn = btn('Sim the rest ⏭', () => simRest(), 'small red');
  const top = h('div', { class: 'play-hud' }, scoreboard, h('div', { class: 'btn-row' }, pauseBtn, simBtn));
  const bannerEl = h('div', { class: 'play-banner' });
  const meterFill = h('i');
  const meterZone = h('u');
  const meterEl = h('div', { class: 'play-meter hidden' }, meterZone, meterFill);
  const staminaFill = h('i');
  const stamina = h('div', { class: 'play-stamina', title: 'Stamina (sprinting uses it up)' }, staminaFill);
  const who = h('span', { class: 'play-who' }, '');
  const hintEl = h('div', { class: 'play-hint' }, '');
  const lineEl = h('div', { class: 'play-line' }, 'Get ready...');
  const bottom = h(
    'div',
    { class: 'play-bottom card' },
    h('div', { class: 'play-row' }, who, stamina),
    hintEl,
    lineEl,
  );
  // touch buttons (shown only with touch controls)
  const touchKey = (code, label, cls) => {
    const b = h('button', { class: `play-tbtn ${cls}` }, label);
    b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      b.classList.add('down');
      if (code === 'ShiftLeft') e.keys.add('ShiftLeft');
      else queue(code === 'KeyE' ? 'pass' : 'shoot');
    });
    const up = () => {
      b.classList.remove('down');
      if (code === 'ShiftLeft') e.keys.delete('ShiftLeft');
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
    return b;
  };
  const passLbl = h('span', {}, 'PASS');
  const shootLbl = h('span', {}, 'SHOOT');
  const touchPad = h(
    'div',
    { class: 'play-touch' },
    touchKey('ShiftLeft', 'SPRINT', 'sprint'),
    (() => {
      const b = touchKey('KeyE', '', 'pass');
      b.append(passLbl);
      return b;
    })(),
    (() => {
      const b = touchKey('Space', '', 'shoot');
      b.append(shootLbl);
      return b;
    })(),
  );
  const help = h(
    'div',
    { class: 'play-help card' },
    h('b', {}, 'How to play'),
    h('div', {}, 'Move: WASD / arrows / left stick. Sprint: Shift (RT).'),
    h('div', {}, 'E (A button): pass / switch player. Space (X button): shoot / tackle / swing.'),
    h('div', {}, 'Esc (B button): pause.'),
  );
  $('#app').append(top, bannerEl, meterEl, bottom, touchPad, help);
  setTimeout(() => help.remove(), 7000);
  $('#hud').style.display = 'none';

  // Input
  const queue = (act) => {
    if (paused || modalOpen()) return;
    m.actions.push(act);
  };
  let paused = false;
  const onKey = (ev) => {
    if (ev.target && /input|textarea|select/i.test(ev.target.tagName)) return;
    if (ev.code === 'Escape') {
      if (!paused && !modalOpen()) openPause();
      return;
    }
    if (ev.repeat) return;
    if (ev.code === 'Space' || ev.code === 'KeyK') {
      ev.preventDefault();
      queue('shoot');
    } else if (ev.code === 'KeyE' || ev.code === 'KeyJ' || ev.code === 'KeyQ') queue('pass');
  };
  window.addEventListener('keydown', onKey);
  const readInput = () => {
    let mx = 0;
    let mz = 0;
    const k = e.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) mz -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) mz += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
    let sprint = k.has('ShiftLeft') || k.has('ShiftRight');
    const a = e.analog;
    if (!mx && !mz && a && Math.hypot(a.x, a.y) > 0.18) {
      mx = a.x;
      mz = a.y;
      sprint = sprint || !!a.run || (a.autoRun && Math.hypot(a.x, a.y) > 0.92);
    }
    m.input = { mx, mz, sprint };
  };

  // Events: ticker, scoreboard, crowd
  let lastScore = '0-0';
  m.onEvent = (ev) => {
    if (ev.text) lineEl.textContent = ev.text;
    if (ev.points && ev.type !== 'xp') {
      crowdCheer(ev.side === 'home');
      sfx(ev.side === playerSide ? 'cheer' : 'boo');
    } else if (['half', 'end', 'start', 'quarter', 'foul', 'offside', 'change'].includes(ev.type))
      sfx('whistle');
    else if (['save', 'tackle', 'steal', 'strikeout', 'pick', 'stop', 'block'].includes(ev.type)) sfx('kick');
  };

  // Rendering: copy the match onto the sprites each frame
  const camAt = new THREE.Vector3(f.cx, 0, f.cz);
  const radius = sport === 'basketball' ? 10 : sport === 'baseball' ? 12 : 10.5;
  e.cinematic({ x: f.cx, z: f.cz }, radius, { height: radius * 0.6, spin: 0 });
  let acc = 0;
  let lastOwner = null;
  let done = false;
  let resolveFn;
  const syncSprites = () => {
    for (const a of m.actors) {
      const n = e.npc(a.nid);
      if (!n) continue;
      const r = n.char.root;
      r.position.set(a.x, a.y, a.z);
      r.rotation.y = a.rot;
      n.animOverride = a.anim === 'stand' ? 'stand' : a.anim;
      n.alwaysVisible = true;
      const mark = m.tags.get(a);
      const isUser = a === m.user;
      if (!n.baseTag) n.baseTag = n.tag;
      n.tag = mark ? `${mark} ${a.name}` : isUser ? `▼ ${a.name}` : n.baseTag;
      n.tagColor = isUser ? '#ffd23f' : undefined;
      n.showTag = isUser || !!mark;
    }
    const b = m.ball;
    ball.position.set(b.x, b.y, b.z);
    if (!b.owner && Math.hypot(b.vx, b.vz) > 0.5) ball.rotation.x += 0.3;
    if (lastOwner && !b.owner && Math.hypot(b.vx, b.vy, b.vz) > 4) sfx('kick');
    lastOwner = b.owner;
    // ring under the kid you control
    if (m.user) e.moveMarker = { x: m.user.x, z: m.user.z, t: m.t };
    else e.moveMarker = null;
  };
  const updater = (dt) => {
    if (done) return;
    if (!paused && !modalOpen()) {
      readInput();
      acc = Math.min(acc + dt, STEP * 5);
      while (acc >= STEP && !m.over) {
        step(m, STEP);
        acc -= STEP;
      }
    }
    syncSprites();
    // camera: follow the play, leaning toward the kid you control
    if (e.cine) {
      const b = m.ball;
      let fx = b.x;
      let fz = b.z;
      if (m.user) {
        fx = b.x * 0.65 + m.user.x * 0.35;
        fz = b.z * 0.65 + m.user.z * 0.35;
      }
      if (sport === 'baseball') {
        // stay on the diamond, sliding out toward the ball
        const { u, v } = m.frame;
        const dx = fx - f.home.x;
        const dz = fz - f.home.z;
        const along = Math.max(4.5, Math.min(14, dx * u.x + dz * u.z));
        const side = (dx * v.x + dz * v.z) * 0.6;
        fx = f.home.x + u.x * along + v.x * side;
        fz = f.home.z + u.z * along + v.z * side;
      } else {
        const mx = Math.max(0, f.L / 2 - radius * 0.75);
        const mz = Math.max(0, f.W / 2 - radius * 0.35);
        fx = Math.max(f.cx - mx, Math.min(f.cx + mx, fx));
        fz = Math.max(f.cz - mz, Math.min(f.cz + mz, fz));
      }
      camAt.lerp(new THREE.Vector3(fx, 0, fz), Math.min(1, dt * 3));
      e.cine.center.copy(camAt);
      e.cine.look.set(camAt.x, 0.6, camAt.z);
    }
    // HUD
    homeScore.textContent = m.score[0];
    awayScore.textContent = m.score[1];
    clockEl.textContent = m.clock;
    periodEl.textContent = m.period;
    const sc = m.score.join('-');
    if (sc !== lastScore) {
      lastScore = sc;
      if (game.desc.setScore) game.desc.setScore(m.score[0], m.score[1], m.clock, sbNames);
    }
    hintEl.textContent = m.hint;
    who.textContent = m.user ? `You: ${m.user.name}` : '';
    staminaFill.style.width = `${Math.round((m.user ? m.user.stamina : 1) * 100)}%`;
    const holding = m.user && m.ball.owner === m.user;
    passLbl.textContent = sport === 'baseball' ? '' : holding ? 'PASS' : 'SWITCH';
    shootLbl.textContent =
      sport === 'baseball'
        ? m.s.def === playerSide
          ? 'PITCH'
          : 'SWING'
        : holding
          ? 'SHOOT'
          : sport === 'football'
            ? 'FLAG'
            : sport === 'basketball'
              ? 'STEAL'
              : 'TACKLE';
    if (sport === 'football' && holding) shootLbl.textContent = 'JUKE';
    if (m.meter) {
      meterEl.classList.remove('hidden');
      meterFill.style.width = `${Math.round(m.meter.v * 100)}%`;
      meterZone.style.left = `${m.meter.zone[0] * 100}%`;
      meterZone.style.width = `${(m.meter.zone[1] - m.meter.zone[0]) * 100}%`;
    } else meterEl.classList.add('hidden');
    if (m.banner) {
      bannerEl.textContent = m.banner.text;
      bannerEl.classList.add('show');
    } else bannerEl.classList.remove('show');
    if (m.over) end(resultOf(m));
  };
  e.extraUpdaters.add(updater);

  function openPause() {
    paused = true;
    modal({
      title: '⏸ Paused',
      body: `${sbNames[0]} ${m.score[0]} - ${m.score[1]} ${sbNames[1]} (${m.clock})\n\nMove: WASD / arrows / stick · Sprint: Shift\nE: pass / switch player · Space: shoot / tackle / swing`,
      buttons: [
        { label: 'Resume', cls: 'green' },
        { label: 'Sim the rest ⏭', cls: 'red', onClick: () => simRest() },
      ],
      onClose: () => {
        paused = false;
      },
    });
  }

  /** Finish the match with the simulator from where things stand. */
  function simRest() {
    if (done) return;
    const frac = rules.progress(m);
    const sim = simGame(s, g, week);
    const evs = sim.events.filter((ev) => !['start', 'end', 'half'].includes(ev.type));
    const from = Math.round(evs.length * frac);
    for (const ev of evs.slice(from)) {
      if (ev.points) m.addScore(ev.side, ev.points);
      m.events.push({ ...ev, score: [...m.score], simmed: true });
    }
    m.events.push({
      t: 'FINAL',
      side: null,
      type: 'end',
      text: 'The rest of the game was simulated.',
      score: [...m.score],
    });
    end(resultOf(m));
  }

  function end(res) {
    if (done) return;
    done = true;
    paused = false;
    e.extraUpdaters.delete(updater);
    window.removeEventListener('keydown', onKey);
    e.moveMarker = null;
    e.keys.delete('ShiftLeft');
    for (const a of m.actors) {
      const n = e.npc(a.nid);
      if (n) {
        n.showTag = false;
        if (n.baseTag) n.tag = n.baseTag;
        n.animOverride = null;
      }
    }
    for (const el of [top, bannerEl, meterEl, bottom, touchPad, help]) el.remove();
    game.livePlay = false;
    resolveFn(res);
  }

  return new Promise((res) => {
    resolveFn = res;
  });
}
