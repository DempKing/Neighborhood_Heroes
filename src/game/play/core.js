// Live, playable matches: the shared part of every sport. Kids are "actors" that
// move with a little acceleration and stamina; the ball has simple 3D physics.
// Each sport (soccer.js, basketball.js, football.js, baseball.js) adds its own
// rules and AI on top. Nothing here touches the screen: the UI copies actor and
// ball positions onto the sprites every frame, so a whole match can also be run
// headless (tests, or "sim the rest").
import { fieldSizes, scaleOf } from '../../data/fieldSizes.js';
import { clamp, mulberry32 } from '../rng.js';

export const other = (side) => (side === 'home' ? 'away' : 'home');
export const dirOf = (side) => (side === 'home' ? 1 : -1);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const stat = (a, k) => (a && a.stats && a.stats[k] != null ? a.stats[k] : 50);

/**
 * Creates a live match.
 * opts: { sport, f (field info), sides: {home, away} from matchSide(), playerSide,
 *         userSide ('home' | 'away' | null for an all-AI game), seed, rules (sport module) }
 */
export function createLive(opts) {
  const rng = mulberry32((opts.seed || 1) >>> 0);
  // Bigger fields: distances grow by k, and kids and the ball move faster by v = sqrt(k)
  // (so a run takes a bit longer, a ball's arc keeps its shape, and gravity stays honest).
  // Reaching distances (tackles, catches, steals) don't grow: the kids are the same size.
  const k = scaleOf(opts.f);
  const v = Math.sqrt(k);
  const m = {
    k,
    v,
    size: fieldSizes(opts.sport, opts.f.L),
    sport: opts.sport,
    f: opts.f,
    rng,
    t: 0,
    score: [0, 0],
    events: [],
    actors: [],
    names: { home: opts.sides.home.name, away: opts.sides.away.name },
    bonus: { home: opts.sides.home.bonus || 0, away: opts.sides.away.bonus || 0 },
    userSide: opts.userSide || null,
    playerSide: opts.playerSide || null,
    user: null, // the person's own character (never anybody else), or null when it isn't playing
    call: 0, // you're calling for the ball until this time (see callFor)
    // stick, sprint, and whether the shoot / pass buttons are held down right now
    input: { mx: 0, mz: 0, sprint: false, shoot: false, pass: false },
    actions: [], // button presses since the last step: 'shoot', 'pass', 'switch', 'throw:2', and 'shoot-up' on release
    early: new Map(), // presses that came a moment too soon -> when they expire (see keepPress)
    over: false,
    clock: '',
    period: '',
    hint: '',
    meter: null, // { v: 0..1, zone: [a, b] } for timing meters
    banner: null, // { text, ttl }
    tags: new Map(), // actor -> extra tag text (pass targets etc.)
    ball: {
      x: opts.f.cx,
      y: 0.15,
      z: opts.f.cz,
      vx: 0,
      vy: 0,
      vz: 0,
      r: 0.15,
      owner: null,
      last: null, // last actor to touch it
      g: 9.8,
      bounce: 0.45,
      friction: 1.1,
    },
    onEvent: null,
  };
  for (const side of ['home', 'away']) {
    for (const p of opts.sides[side].lineup) {
      if (!p.id) continue;
      const spd = p.stats.SPD ?? 50;
      m.actors.push({
        id: p.id,
        nid: `M-${side}-${p.id}`,
        side,
        pos: p.pos,
        name: p.name,
        stats: p.stats || {},
        rating: p.rating || 50,
        isPlayer: !!p.isPlayer,
        x: opts.f.cx,
        z: opts.f.cz,
        y: 0,
        vy: 0,
        vx: 0,
        vz: 0,
        dvx: 0,
        dvz: 0,
        rot: side === 'home' ? Math.PI / 2 : -Math.PI / 2,
        anim: 'stand',
        speed: (3.1 + (spd / 100) * 1.7) * v,
        stamina: 1,
        sprint: false,
        stun: 0,
        noTouch: 0,
        cool: 0,
        ai: {},
      });
    }
  }
  m.team = (side) => m.actors.filter((a) => a.side === side);
  m.emit = (ev) => {
    const e = { t: m.clock, ...ev, score: [...m.score] };
    m.events.push(e);
    if (m.onEvent) m.onEvent(e);
    return e;
  };
  m.addScore = (side, n) => {
    m.score[side === 'home' ? 0 : 1] += n;
  };
  m.say = (text, ttl = 1.6) => {
    m.banner = { text, ttl };
  };
  m.rules = opts.rules;
  // You play your own character for the whole match; teammates think for themselves.
  // Not in the lineup today? Then both teams play by themselves and you watch.
  if (m.userSide) m.user = m.team(m.userSide).find((a) => a.isPlayer) || null;
  if (!m.user) m.userSide = null;
  m.rules.init(m);
  return m;
}

/** Is this the kid the person is steering? */
export const isUser = (m, a) => !!a && a === m.user;

/** You want the ball: a teammate who has it looks for you first for a moment. */
export function callFor(m, seconds = 2.5) {
  m.call = m.t + seconds;
}
/** Is the person calling for the ball right now? */
export const calling = (m) => !!m.user && m.t < m.call;

/** Remembers a button pressed a moment too early (mid-stumble, ball on its way) and tries it again. */
export function keepPress(m, act, ttl = 0.3) {
  m.early.set(act, m.tried.get(act) ?? m.t + ttl);
}

/** The direction being held, as a unit vector, or null when the stick is neutral. */
export function stickOf(m) {
  const len = Math.hypot(m.input.mx, m.input.mz);
  return len > 0.3 ? { x: m.input.mx / len, z: m.input.mz / len } : null;
}

/** Where a pass goes: the way you're holding, or the way you're facing. */
export const aimOf = (m, a) => stickOf(m) || { x: Math.sin(a.rot), z: Math.cos(a.rot) };

/**
 * A teammate just passed to you. You run onto the ball by yourself until you push
 * the stick somewhere new.
 */
export function passToUser(m, t) {
  if (!isUser(m, t)) return;
  m.assist = { who: t, stick: stickOf(m) };
  m.call = 0;
}

/** Are you still running onto the pass by yourself? */
export function assisted(m, a) {
  const as = m.assist;
  if (!as || as.who !== a) return false;
  const now = stickOf(m);
  if (!now) {
    as.stick = null;
    return true;
  }
  if (as.stick && now.x * as.stick.x + now.z * as.stick.z > 0.6) return true;
  m.assist = null; // steering for real
  return false;
}

export function nearest(list, x, z, skip = null) {
  let best = null;
  let bd = Infinity;
  for (const a of list) {
    if (a === skip) continue;
    const d = Math.hypot(a.x - x, a.z - z);
    if (d < bd) {
      bd = d;
      best = a;
    }
  }
  return best;
}

/** Steer an actor toward a spot. `urgency` 0..1 scales speed; 1.3+ means sprint. */
export function go(a, x, z, urgency = 1) {
  const dx = x - a.x;
  const dz = z - a.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.08) {
    a.dvx = 0;
    a.dvz = 0;
    return d;
  }
  const sprint = urgency > 1.15;
  const sp = Math.min(1, urgency) * Math.min(1, d / 0.6 + 0.15);
  a.sprint = sprint;
  a.dvx = (dx / d) * sp;
  a.dvz = (dz / d) * sp;
  return d;
}
export function stop(a) {
  a.dvx = 0;
  a.dvz = 0;
  a.sprint = false;
}
export function face(a, x, z) {
  a.rot = Math.atan2(x - a.x, z - a.z);
}

/** Moves the user's kid from the stick / keys. */
export function steerUser(m, a, speedK = 1) {
  const { mx, mz, sprint } = m.input;
  const len = Math.hypot(mx, mz);
  if (len < 0.15) {
    stop(a);
    return false;
  }
  const k = Math.min(1, len) * speedK;
  a.dvx = (mx / len) * k;
  a.dvz = (mz / len) * k;
  a.sprint = sprint;
  return true;
}

/** Integrates every actor: acceleration, stamina, bumping, jumping, animation. */
export function moveActors(m, dt, bounds) {
  for (const a of m.actors) {
    a.stun = Math.max(0, a.stun - dt);
    a.noTouch = Math.max(0, a.noTouch - dt);
    a.cool = Math.max(0, a.cool - dt);
    let sp = a.speed * (a.slow || 1);
    if (a.sprint && a.stamina > 0.04 && (a.dvx || a.dvz)) {
      sp *= 1.38;
      a.stamina = Math.max(0, a.stamina - (dt / m.v) * (0.22 - stat(a, 'STA') / 1000));
    } else a.stamina = Math.min(1, a.stamina + dt * (0.07 + stat(a, 'STA') / 1500));
    if (a.stun > 0) sp *= 0.15;
    const tx = a.dvx * sp;
    const tz = a.dvz * sp;
    // the kid you control starts, stops and turns much faster, so the stick feels direct
    const acc = m.v * (16 + stat(a, 'AGI') / 6) * (a === m.user && m.userSide ? 2.4 : 1);
    const ddx = tx - a.vx;
    const ddz = tz - a.vz;
    const dd = Math.hypot(ddx, ddz);
    const step = acc * dt;
    if (dd <= step) {
      a.vx = tx;
      a.vz = tz;
    } else {
      a.vx += (ddx / dd) * step;
      a.vz += (ddz / dd) * step;
    }
    a.x += a.vx * dt;
    a.z += a.vz * dt;
    if (bounds && !a.free) {
      a.x = clamp(a.x, bounds.minX, bounds.maxX);
      a.z = clamp(a.z, bounds.minZ, bounds.maxZ);
    }
    const v = Math.hypot(a.vx, a.vz);
    if (v > 0.25 && !a.lockRot) a.rot = Math.atan2(a.vx, a.vz);
    if (a.y > 0 || a.vy > 0) {
      a.vy -= 14 * dt;
      a.y = Math.max(0, a.y + a.vy * dt);
      if (a.y === 0) a.vy = 0;
    }
    a.anim = a.pose || (v > 4.2 * m.v ? 'run' : v > 0.35 ? 'walk' : 'stand');
  }
  // kids don't stand inside each other
  const n = m.actors.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const a = m.actors[i];
      const b = m.actors[j];
      if (a.ghost || b.ghost) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d > 0 && d < 0.5) {
        const push = (0.5 - d) / 2;
        // somebody planted (a keeper with the ball, a kid taking a throw-in) can't be shoved
        const wa = a.firm ? 0 : b.firm ? 2 : 1;
        const wb = b.firm ? 0 : a.firm ? 2 : 1;
        a.x -= (dx / d) * push * wa;
        a.z -= (dz / d) * push * wa;
        b.x += (dx / d) * push * wb;
        b.z += (dz / d) * push * wb;
      }
    }
}

/** Loose-ball physics. Returns 'bounce' on the frame it hits the ground hard. */
export function moveBall(m, dt) {
  const b = m.ball;
  if (b.owner || b.held) return null;
  b.vy -= b.g * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  let hit = null;
  if (b.y <= b.r) {
    b.y = b.r;
    if (b.vy < -1.2) {
      b.vy = -b.vy * b.bounce;
      hit = 'bounce';
    } else b.vy = 0;
  }
  if (b.y <= b.r + 0.02) {
    const k = Math.exp(-b.friction * dt);
    b.vx *= k;
    b.vz *= k;
  }
  return hit;
}

/** Kicks / throws the ball from where it is to (x, z), landing after `time` seconds (lob height from vy). */
export function launch(m, x, z, speed, vy = 0) {
  const b = m.ball;
  const dx = x - b.x;
  const dz = z - b.z;
  const d = Math.hypot(dx, dz) || 1;
  b.vx = (dx / d) * speed;
  b.vz = (dz / d) * speed;
  b.vy = vy;
  b.owner = null;
  b.held = false;
}

/** Throws in an arc that lands on (x, y, z) after `time` seconds. */
export function lob(m, x, y, z, time) {
  const b = m.ball;
  b.owner = null;
  b.held = false;
  b.vx = (x - b.x) / time;
  b.vz = (z - b.z) / time;
  b.vy = (y - b.y + 0.5 * b.g * time * time) / time;
}

/** Gives the ball to an actor. */
export function give(m, a) {
  const b = m.ball;
  b.owner = a;
  b.last = a;
  b.held = false;
  b.vx = b.vy = b.vz = 0;
}

/** Keeps the ball at an owner's feet / hands. */
export function carry(m, dt, { foot = 0.42, hands = false, dribble = false } = {}) {
  const b = m.ball;
  const a = b.owner;
  if (!a) return;
  const fx = Math.sin(a.rot);
  const fz = Math.cos(a.rot);
  m.bounceT = (m.bounceT || 0) + dt * 8;
  b.x = a.x + fx * foot;
  b.z = a.z + fz * foot + (hands ? 0.05 : 0);
  b.y = dribble ? 0.25 + Math.abs(Math.sin(m.bounceT)) * 0.55 : hands ? 0.9 + a.y : 0.15;
}

/** Where a moving actor will be in `t` seconds. */
export function lead(a, t) {
  return { x: a.x + a.vx * t, z: a.z + a.vz * t };
}

/** How open an actor is: distance to the nearest opponent. */
export function openness(m, a) {
  const o = nearest(m.team(other(a.side)), a.x, a.z);
  return o ? dist(a, o) : 99;
}

/** Picks a pass target: the teammate most in the stick's direction, or the best open option. */
export function passTarget(m, a, wantDir = null, filter = () => true) {
  const mates = m.team(a.side).filter((t) => t !== a && filter(t));
  let best = null;
  let bs = -Infinity;
  const d = dirOf(a.side);
  for (const t of mates) {
    const dx = t.x - a.x;
    const dz = t.z - a.z;
    const dd = Math.hypot(dx, dz);
    if (dd < 1) continue;
    let s;
    if (wantDir) {
      const cos = (dx * wantDir.x + dz * wantDir.z) / dd;
      s = cos * 3 - dd / (12 * m.k);
    } else {
      s = Math.min(4, openness(m, t)) + ((dx * d) / dd) * 0.8 - dd / (10 * m.k);
      if (isUser(m, t)) s += calling(m) ? 4 : 0.6; // teammates look for you
    }
    if (s > bs) {
      bs = s;
      best = t;
    }
  }
  return best;
}

/**
 * The teammate it's safest to give the ball to: nobody near them and nobody in the
 * way. Used by keepers and restarts, where losing the ball means a goal.
 */
export function safeTarget(m, a, filter = () => true) {
  let best = null;
  let bs = -Infinity;
  for (const t of m.team(a.side)) {
    if (t === a || !filter(t)) continue;
    const d = dist(a, t);
    if (d < 1.5) continue;
    const s =
      Math.min(6, openness(m, t)) -
      (laneBlocked(m, a, t, a.side, 1.1) ? 3 : 0) -
      Math.max(0, d / m.k - 9) * 0.5 +
      (isUser(m, t) ? (calling(m) ? 3 : 0.5) : 0);
    if (s > bs) {
      bs = s;
      best = t;
    }
  }
  return best;
}

/** Is the defending player between the passer and target? (for interceptions) */
export function laneBlocked(m, from, to, side, radius = 0.6) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const L2 = dx * dx + dz * dz || 1;
  for (const o of m.team(other(side))) {
    const t = clamp(((o.x - from.x) * dx + (o.z - from.z) * dz) / L2, 0, 1);
    if (t < 0.15 || t > 0.95) continue;
    const px = from.x + dx * t;
    const pz = from.z + dz * t;
    if (Math.hypot(o.x - px, o.z - pz) < radius) return o;
  }
  return null;
}

/** One frame: rules first (AI, input), then physics. */
export function step(m, dt) {
  if (m.over) return;
  m.t += dt;
  if (m.banner) {
    m.banner.ttl -= dt;
    if (m.banner.ttl <= 0) m.banner = null;
  }
  const fresh = m.actions;
  m.actions = [];
  // presses that came too early get another go, unless the same button was pressed again
  m.tried = m.early;
  m.early = new Map();
  for (const [act, until] of m.tried) if (until < m.t || fresh.includes(act)) m.tried.delete(act);
  const acts = [...m.tried.keys(), ...fresh];
  m.rules.update(m, dt, acts);
}

/** The match MVP: most points (same as the sim). */
export function mvpOf(m) {
  const tally = new Map();
  for (const e of m.events)
    if (e.actor && e.points && e.type !== 'xp') tally.set(e.actor, (tally.get(e.actor) || 0) + e.points);
  let best = null;
  for (const [id, n] of tally) if (!best || n > best.n) best = { id, n };
  return best ? best.id : null;
}

/** The result in the same shape the simulator returns, so league tables, stats and money all work. */
export function resultOf(m) {
  const [h, a] = m.score;
  return {
    events: m.events,
    score: [...m.score],
    winner: h > a ? 'home' : a > h ? 'away' : 'tie',
    clutchAt: null,
    clutchN: null,
    mvp: mvpOf(m),
    lineups: {
      home: m.team('home').map((x) => x.id),
      away: m.team('away').map((x) => x.id),
    },
    live: true,
  };
}

/** Runs a whole match with no person at the controls (tests, quick checks). */
export function runHeadless(m, maxSeconds = 1800, dt = 1 / 30) {
  let t = 0;
  while (!m.over && t < maxSeconds) {
    step(m, dt);
    t += dt;
  }
  return resultOf(m);
}

/** Small helpers for sport rules. */
export const fmtClock = (sec) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export { clamp };
