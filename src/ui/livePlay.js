// Game day, played for real: the person controls a kid on the field (move,
// sprint, pass, shoot, tackle...) while the rules in src/game/play/ run both
// teams. This file connects that to the screen: sprites, ball, camera, HUD,
// keyboard / touch / controller input, the pause menu and "sim the rest".
import { simGame } from '../game/league.js';
import { RULES, createLive, resultOf, step } from '../game/play/index.js';
import * as THREE from '../world2d/three2d.js';
import { crowdCheer, sfx } from './audio.js';
import { $, btn, h, modal, modalOpen } from './dom.js';
import { SPRINT_PUSH, inputMode } from './input.js';
import { createEdgeArrows } from './playEdges.js';
import { fillKeys, howToPlay, seenHowTo } from './playHelp.js';

const STEP = 1 / 60;
/** Only touches the page when the text really changed (this runs every frame). */
const setText = (el, text) => {
  if (el.textContent !== String(text)) el.textContent = text;
};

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
  game.livePlay = m; // truthy while a match is being played (and handy for debugging)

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
  const pauseBtn = btn('⏸ Pause', () => openPause(), 'small white pause');
  const simBtn = btn('Sim the rest ⏭', () => simRest(), 'small red sim');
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
  // Buttons. The keyboard, the controller (which sends key events) and the touch
  // buttons all go through press / release, so holding works the same on each.
  let paused = false;
  let resumedAt = 0;
  const resume = () => {
    paused = false;
    resumedAt = performance.now();
  };
  const held = { shoot: new Set(), pass: new Set() };
  const press = (act, src) => {
    if (paused || modalOpen()) return;
    held[act]?.add(src);
    m.actions.push(act);
  };
  const release = (act, src) => {
    if (!held[act]?.delete(src) || held[act].size) return;
    if (!paused) m.actions.push(`${act}-up`);
  };
  const letGoOfAll = () => {
    held.shoot.clear();
    held.pass.clear();
    sprintBtn.classList.remove('down');
    touchSprint = false;
  };
  let touchSprint = false;
  const touchButton = (cls, label, down, up) => {
    const b = h('button', { class: `play-tbtn ${cls}`, 'aria-label': cls }, label);
    b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      try {
        b.setPointerCapture(ev.pointerId); // a thumb that slides off still counts as holding
      } catch {
        /* synthetic or already-released pointer */
      }
      b.classList.add('down');
      down();
    });
    const off = () => {
      b.classList.remove('down');
      up?.();
    };
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('contextmenu', (ev) => ev.preventDefault());
    return b;
  };
  const passLbl = h('span', {}, 'PASS');
  const shootLbl = h('span', {}, 'SHOOT');
  const sprintBtn = touchButton(
    'sprint',
    'SPRINT',
    () => (touchSprint = true),
    () => (touchSprint = false),
  );
  const passBtn = touchButton(
    'pass',
    passLbl,
    () => press('pass', 'touch'),
    () => release('pass', 'touch'),
  );
  const shootBtn = touchButton(
    'shoot',
    shootLbl,
    () => press('shoot', 'touch'),
    () => release('shoot', 'touch'),
  );
  if (sport === 'baseball') sprintBtn.classList.add('hidden'); // kids always run flat out there
  const touchPad = h('div', { class: 'play-touch' }, sprintBtn, passBtn, shootBtn);
  // football: one button per receiver, tap it to throw to that kid
  const targetsEl = h('div', { class: 'play-targets hidden' });
  let targetsFor = null;
  const drawTargets = () => {
    targetsEl.classList.toggle('hidden', !m.targets);
    if (targetsFor !== m.targets) {
      targetsFor = m.targets;
      targetsEl.replaceChildren(
        ...(m.targets || []).map((t) => {
          const b = h('button', { class: 'play-target' }, h('b', {}, `${t.n}`), h('span', {}, t.a.name));
          b.addEventListener('pointerdown', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            press(`throw:${t.n}`, 'touch');
          });
          return b;
        }),
      );
    }
    (m.targets || []).forEach((t, i) => targetsEl.children[i].classList.toggle('open', t.open));
  };
  const edges = createEdgeArrows();
  $('#app').append(edges.el, top, bannerEl, meterEl, bottom, targetsEl, touchPad);
  $('#hud').style.display = 'none';

  const KEYS = {
    Space: 'shoot',
    KeyK: 'shoot',
    KeyE: 'pass',
    KeyJ: 'pass',
    KeyQ: 'switch',
  };
  const onKey = (ev) => {
    if (ev.target && /input|textarea|select/i.test(ev.target.tagName)) return;
    if (ev.code === 'Escape') {
      // (the Escape that just closed the pause menu gets here too)
      if (!paused && !modalOpen() && performance.now() - resumedAt > 60) openPause();
      return;
    }
    const num = /^(?:Digit|Numpad)([1-9])$/.exec(ev.code);
    const act = KEYS[ev.code] || (num && `throw:${num[1]}`);
    if (!act || modalOpen()) return;
    ev.preventDefault(); // Space would also press whichever button was clicked last
    if (!ev.repeat) press(act, ev.code);
  };
  const onKeyUp = (ev) => {
    const act = KEYS[ev.code];
    if (act) release(act, ev.code);
  };
  // switching apps or answering a call pauses the game
  const onHide = () => {
    if (document.visibilityState === 'hidden' && !paused && !modalOpen()) openPause();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', letGoOfAll);
  document.addEventListener('visibilitychange', onHide);
  const readInput = () => {
    let mx = 0;
    let mz = 0;
    const k = e.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) mz -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) mz += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
    let sprint = touchSprint || k.has('ShiftLeft') || k.has('ShiftRight');
    const a = e.analog;
    if (!mx && !mz && a && Math.hypot(a.x, a.y) > 0.18) {
      mx = a.x;
      mz = a.y;
      // on touch, pushing well past the ring sprints (just reaching the edge is a normal run)
      sprint = sprint || !!a.run || a.push > SPRINT_PUSH;
    }
    m.input = { mx, mz, sprint, shoot: held.shoot.size > 0, pass: held.pass.size > 0 };
  };

  // Events: ticker, scoreboard, crowd
  let lineAt = 0;
  let lastScore = '0-0';
  m.onEvent = (ev) => {
    if (ev.text) {
      lineEl.textContent = ev.text;
      lineAt = m.t;
    }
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
  // The match runs in fixed steps; drawing in between them keeps motion smooth at any frame rate.
  const remember = () => {
    for (const o of [...m.actors, m.ball]) o.was = { x: o.x, y: o.y, z: o.z };
  };
  const drawAt = (o, k) => {
    const w = o.was;
    if (!w || Math.hypot(o.x - w.x, o.z - w.z) > 0.8) return o; // jumped to a new spot
    return { x: w.x + (o.x - w.x) * k, y: w.y + (o.y - w.y) * k, z: w.z + (o.z - w.z) * k };
  };
  const syncSprites = () => {
    const k = Math.min(1, acc / STEP);
    for (const a of m.actors) {
      const n = e.npc(a.nid);
      if (!n) continue;
      const r = n.char.root;
      const at = drawAt(a, k);
      r.position.set(at.x, at.y, at.z);
      r.rotation.y = a.rot;
      n.animOverride = a.anim === 'stand' ? 'stand' : a.anim;
      n.alwaysVisible = true;
      const mark = m.tags.get(a);
      const isUser = a === m.user;
      if (!n.baseTag) n.baseTag = n.tag;
      n.tag = mark ? (m.targets ? mark : `${mark} ${a.name}`) : isUser ? `▼ ${a.name}` : n.baseTag;
      n.tagColor = isUser ? '#ffd23f' : undefined;
      n.showTag = isUser || !!mark;
    }
    const b = m.ball;
    const at = drawAt(b, k);
    ball.position.set(at.x, at.y, at.z);
    if (!b.owner && Math.hypot(b.vx, b.vz) > 0.5) ball.rotation.x += 0.3;
    if (lastOwner && !b.owner && Math.hypot(b.vx, b.vy, b.vz) > 4) sfx('kick');
    lastOwner = b.owner;
    // ring under the kid you control
    if (m.user) e.moveMarker = { ...drawAt(m.user, k), t: m.t };
    else e.moveMarker = null;
  };
  const updater = (dt) => {
    if (done) return;
    if (!paused && !modalOpen()) {
      readInput();
      acc = Math.min(acc + dt, STEP * 5);
      while (acc >= STEP && !m.over) {
        remember();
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
    setText(homeScore, m.score[0]);
    setText(awayScore, m.score[1]);
    setText(clockEl, m.clock);
    setText(periodEl, m.period);
    const sc = m.score.join('-');
    if (sc !== lastScore) {
      lastScore = sc;
      if (game.desc.setScore) game.desc.setScore(m.score[0], m.score[1], m.clock, sbNames);
    }
    const labels = rules.labels(m);
    setText(hintEl, fillKeys(m.hint, inputMode(), labels));
    if (m.t - lineAt > 5) setText(lineEl, ''); // old news
    setText(who, m.user ? `You: ${m.user.name}` : '');
    staminaFill.style.width = `${Math.round((m.user ? m.user.stamina : 1) * 100)}%`;
    setText(passLbl, labels.pass || '');
    setText(shootLbl, labels.shoot || '');
    passBtn.classList.toggle('off', !labels.pass);
    shootBtn.classList.toggle('off', !labels.shoot);
    drawTargets();
    edges.update(m, (p) => e.toScreen(p.x, p.y + 0.6, p.z));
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
    letGoOfAll();
    modal({
      title: '⏸ Paused',
      body: h(
        'div',
        {},
        h('p', {}, `${sbNames[0]} ${m.score[0]} - ${m.score[1]} ${sbNames[1]} (${m.clock})`),
        howToPlay(sport, inputMode()),
      ),
      buttons: [
        { label: 'Resume', cls: 'green' },
        { label: 'Sim the rest ⏭', cls: 'red', onClick: () => simRest() },
      ],
      onClose: resume,
    });
  }

  /** The first time you play a sport, its controls come up before the whistle. */
  function openHowTo() {
    paused = true;
    const mo = modal({
      title: 'How to play',
      body: howToPlay(sport, inputMode()),
      buttons: [{ label: "Got it, let's go!", cls: 'green big' }],
      onClose: resume,
    });
    mo.el.querySelector('button').focus(); // Space or Enter starts the game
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
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', letGoOfAll);
    document.removeEventListener('visibilitychange', onHide);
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
    for (const el of [edges.el, top, bannerEl, meterEl, bottom, targetsEl, touchPad]) el.remove();
    game.livePlay = false;
    resolveFn(res);
  }

  if (!seenHowTo(sport)) openHowTo();
  return new Promise((res) => {
    resolveFn = res;
  });
}
