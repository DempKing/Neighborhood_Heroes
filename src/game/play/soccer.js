// Playable soccer: dribble, pass, shoot, sprint and tackle. Goals, saves, throw-ins,
// goal kicks, corners, fouls (free kicks), offsides, kickoffs and two halves.
import {
  aimOf,
  assisted,
  callFor,
  calling,
  carry,
  clamp,
  dirOf,
  dist,
  face,
  give,
  go,
  isUser,
  keepPress,
  laneBlocked,
  launch,
  lead,
  lob,
  moveActors,
  moveBall,
  nearest,
  other,
  passTarget,
  passToUser,
  safeTarget,
  stat,
  steerUser,
  stickOf,
  stop,
} from './core.js';

const HALF = 150; // real seconds per half
const CHARGE = 0.65; // seconds holding shoot to reach full power
const SHAPE = { GK: [-0.46, 0], DEF: [-0.27, 0.5], MID: [-0.06, 0.62], FWD: [0.14, 0.5] };

export const soccerRules = {
  init(m) {
    const { f } = m;
    m.ball.friction = 1.0 / m.v;
    m.ball.bounce = 0.4;
    m.s = {
      phase: 'kickoff',
      half: 1,
      clock: 0,
      wait: 0,
      restart: null,
      pass: null,
      lastPass: null,
      shot: null,
      build: null, // a keeper playing the ball out: the other team stays back (see buildUp)
    };
    for (const side of ['home', 'away']) {
      const team = m.team(side);
      const counts = {};
      for (const a of team) {
        const n = (counts[a.pos] = (counts[a.pos] || 0) + 1);
        const tot = team.filter((x) => x.pos === a.pos).length;
        const sh = SHAPE[a.pos] || [0, 0.5];
        const zz = tot <= 1 ? 0 : ((n - (tot + 1) / 2) / ((tot - 1) / 2 || 1)) * sh[1];
        a.home = { x: sh[0] * f.L, z: (zz * f.W) / 2 };
      }
    }
    m.bounds = {
      minX: f.cx - f.L / 2 - 1.2,
      maxX: f.cx + f.L / 2 + 1.2,
      minZ: f.cz - f.W / 2 - 1,
      maxZ: f.cz + f.W / 2 + 1,
    };
    kickoff(m, 'home', true);
  },
  /** What the two action buttons do right now (null hides a button). */
  labels(m) {
    const S = m.s;
    const u = m.user;
    if (!u) return { pass: null, shoot: null };
    const R = S.phase === 'restart' ? S.restart : null;
    const keeper = u.pos === 'GK';
    if (R && R.taker === u)
      return {
        pass: R.type === 'throw' ? 'THROW' : 'PASS',
        shoot: R.type === 'goalkick' ? 'BIG KICK' : canShootFrom(R) ? 'SHOOT' : null,
      };
    if (m.ball.owner === u) return { pass: 'PASS', shoot: keeper ? 'BIG KICK' : 'SHOOT' };
    if (incoming(m, u)) return { pass: 'PASS', shoot: keeper ? null : 'SHOOT' };
    if (canCall(m)) return { pass: 'CALL', shoot: null };
    return { pass: null, shoot: R ? null : keeper ? 'DIVE' : 'TACKLE' };
  },
  /** How much of the match is done, 0..1. */
  progress: (m) => Math.min(1, ((m.s.half - 1) * HALF + m.s.clock) / (2 * HALF)),
  update(m, dt, acts) {
    const S = m.s;
    if (S.phase === 'live' || S.phase === 'restart') S.clock += dt;
    const elapsed = S.clock;
    const minute = Math.min(40, Math.floor((((S.half - 1) * HALF + elapsed) / HALF) * 20) + 1);
    m.clock = `${minute}'`;
    m.period = S.half === 1 ? '1st half' : '2nd half';
    if ((S.phase === 'live' || S.phase === 'restart') && elapsed >= HALF && !S.restart?.kickoff) {
      if (S.half === 1) {
        S.half = 2;
        S.clock = 0;
        m.emit({ side: null, type: 'half', t: 'HT', text: "That's halftime. Orange slices for everyone!" });
        m.say('HALFTIME');
        S.phase = 'break';
        S.wait = 2.5;
        S.after = () => kickoff(m, 'away');
      } else {
        m.emit({ side: null, type: 'end', t: 'FT', text: "That's the final whistle!" });
        m.say('FULL TIME');
        S.phase = 'over';
        S.wait = 2;
        S.after = () => {
          m.over = true;
        };
      }
    }
    if (S.phase === 'break' || S.phase === 'goal' || S.phase === 'over') {
      S.wait -= dt;
      for (const a of m.actors) {
        if (S.phase === 'goal' && a.side === S.scorer) {
          stop(a);
          a.pose = 'cheer';
        } else go(a, m.f.cx + a.home.x * dirOf(a.side) * 0.6, m.f.cz + a.home.z * 0.8, 0.5);
      }
      moveActors(m, dt, m.bounds);
      moveBall(m, dt);
      if (S.wait <= 0) {
        for (const a of m.actors) a.pose = null;
        const fn = S.after;
        S.after = null;
        if (fn) fn();
      }
      return;
    }
    const holding = keeperHolding(m);
    for (const a of m.actors) a.firm = a === holding || (S.phase === 'restart' && a === S.restart.taker);
    handleUser(m, acts, dt);
    ai(m, dt);
    moveActors(m, dt, m.bounds);
    const b = m.ball;
    if (b.owner) carry(m, dt, { foot: 0.42 });
    else moveBall(m, dt);
    if (S.phase === 'restart') restartTick(m, dt);
    else {
      keeperSave(m);
      pickups(m);
      keepInBounds(m);
      checkOut(m);
    }
    m.hint = hintFor(m);
  },
};

/** The keeper with the ball in their hands, if there is one. */
const keeperHolding = (m) => (m.ball.owner && m.ball.owner.pos === 'GK' ? m.ball.owner : null);

// Setup / restarts
function kickoff(m, side, first = false) {
  const { f } = m;
  const S = m.s;
  for (const a of m.actors) {
    const d = dirOf(a.side);
    a.x = f.cx + Math.min(-0.8, a.home.x) * d;
    a.z = f.cz + a.home.z;
    a.vx = a.vz = 0;
    a.pose = null;
    a.stun = 0;
  }
  const taker =
    m.team(side).find((a) => a.pos === 'FWD' && isUser(m, a)) ||
    m.team(side).find((a) => a.pos === 'FWD') ||
    m.team(side).find((a) => a.pos !== 'GK');
  m.ball.x = f.cx;
  m.ball.z = f.cz;
  m.ball.y = 0.15;
  m.ball.vx = m.ball.vy = m.ball.vz = 0;
  m.ball.owner = null;
  if (taker) {
    taker.x = f.cx - dirOf(side) * 0.45;
    taker.z = f.cz;
  }
  S.pass = null;
  S.shot = null;
  S.save = null;
  setRestart(m, 'kickoff', side, f.cx, f.cz, taker);
  S.restart.kickoff = true;
  if (first)
    m.emit({
      side: null,
      type: 'start',
      t: "0'",
      text: `Kickoff! ${m.names.home} vs ${m.names.away}.`,
      minor: true,
    });
}

function setRestart(m, type, side, x, z, taker = null) {
  const S = m.s;
  const b = m.ball;
  b.owner = null;
  b.vx = b.vy = b.vz = 0;
  b.x = x;
  b.z = z;
  b.y = type === 'throw' ? 1.5 : 0.15;
  b.held = type === 'throw';
  S.phase = 'restart';
  S.charge = null;
  S.lunge = null;
  m.meter = null;
  m.tags.clear();
  S.pass = null;
  S.shot = null;
  S.save = null;
  S.build = type === 'goalkick' ? { side, until: Infinity } : null;
  const mates = m.team(side).filter((a) => (type === 'goalkick' ? a.pos === 'GK' : a.pos !== 'GK'));
  const t = taker || nearest(mates.length ? mates : m.team(side), x, z);
  S.restart = { type, side, x, z, taker: t, timer: 0 };
}

function restartTick(m, dt) {
  const S = m.s;
  const R = S.restart;
  const b = m.ball;
  const t = R.taker;
  R.timer += dt;
  if (!t) {
    S.phase = 'live';
    return;
  }
  // The taker stands behind the ball, facing the field.
  const toward = { x: m.f.cx - R.x, z: m.f.cz - R.z };
  const tl = Math.hypot(toward.x, toward.z) || 1;
  let sx = R.x - (toward.x / tl) * 0.45;
  let sz = R.z - (toward.z / tl) * 0.45;
  if (R.kickoff) {
    sx = R.x - dirOf(R.side) * 0.45;
    sz = R.z;
  }
  const dTaker = go(t, sx, sz, 1.2);
  b.x = R.x;
  b.z = R.z;
  if (R.type === 'throw') {
    b.x = t.x;
    b.z = t.z;
    b.y = 1.5;
  }
  if (dTaker < 0.25) {
    stop(t);
    face(t, m.f.cx + dirOf(R.side) * 4, m.f.cz);
  }
  // nobody takes a goal kick until the other team has backed off
  const crowded =
    R.type === 'goalkick' &&
    R.timer < 5 &&
    m.team(other(R.side)).some((o) => !isUser(m, o) && upfield(m, R.side, o.x) < backOff(m) - 1.5);
  const ready = dTaker < 0.3 && R.timer > 0.9 && !crowded;
  if (!ready) return;
  if (isUser(m, t)) {
    R.userReady = true;
    if (R.timer > 10) restartPass(m, t, null); // don't hold it forever
    return;
  }
  if (R.timer < 1.4) return;
  // AI: shoot a free kick when close, cross corners, otherwise pass.
  const goalX = m.f.cx + (dirOf(R.side) * m.f.L) / 2;
  if (R.type === 'free' && Math.abs(goalX - R.x) < 9 * m.k && m.rng() < 0.6) {
    S.phase = 'live';
    shoot(m, t, null);
  } else restartPass(m, t, null);
}

function restartPass(m, t, wantDir) {
  const S = m.s;
  const R = S.restart;
  const field = (x) => x.pos !== 'GK';
  // corners go into the box; everything else goes to somebody open
  let target = wantDir || R.type === 'corner' ? passTarget(m, t, wantDir, field) : safeTarget(m, t, field);
  if (R.kickoff && !wantDir) {
    const mates = m.team(t.side).filter((x) => x !== t && x.pos !== 'GK');
    target = mates.sort((a, b) => dist(a, t) - dist(b, t))[0] || target;
  }
  S.phase = 'live';
  m.ball.held = false;
  if (R.type === 'throw') m.ball.y = 1.4;
  const high = R.type === 'corner' || (R.type === 'goalkick' && needsLob(m, t, target));
  if (R.type === 'goalkick') buildUp(m, t.side);
  if (target) pass(m, t, target, { high, noOffside: R.type !== 'free' && !R.kickoff });
  else launch(m, m.f.cx, m.f.cz, 8 * m.v, 1);
  S.restart = null;
}

/** How far somebody is from the goal line `side` defends. */
const upfield = (m, side, x) => (x - (m.f.cx - (dirOf(side) * m.f.L) / 2)) * dirOf(side);
/** How far out the other team waits while a keeper plays the ball out. */
const backOff = (m) => m.f.L * 0.38;
/** The keeper let the ball go: the other team stays back until a teammate has it. */
function buildUp(m, side) {
  m.s.build = { side, until: m.t + 2.5 };
}
/** Over the top when it's far or somebody is in the way, along the ground otherwise. */
const needsLob = (m, a, t) => !!t && (dist(a, t) > 8 * m.k || !!laneBlocked(m, a, t, a.side, 0.9));

/** A spot kept inside the lines, so passes don't run out of play by themselves. */
function inside(m, p, edge = 0.8) {
  const { f } = m;
  p.x = clamp(p.x, f.cx - f.L / 2 + edge, f.cx + f.L / 2 - edge);
  p.z = clamp(p.z, f.cz - f.W / 2 + edge, f.cz + f.W / 2 - edge);
  return p;
}

// Actions
function pass(m, a, t, { high = false, noOffside = false } = {}) {
  const S = m.s;
  const b = m.ball;
  const d = dist(a, t);
  const speed = clamp((d / m.k) * 1.3 + 4.5, 7, 15) * m.v;
  const time = high ? clamp(d / (8.5 * m.v), 0.6, 1.6) : (d / speed) * 0.8;
  const p = lead(t, time);
  const err = (100 - stat(a, 'ACC')) / 100;
  p.x += (m.rng() - 0.5) * err * 1.2;
  p.z += (m.rng() - 0.5) * err * 1.2;
  inside(m, p);
  face(a, p.x, p.z);
  b.x = a.x + Math.sin(a.rot) * 0.4;
  b.z = a.z + Math.cos(a.rot) * 0.4;
  inside(m, b, 0); // (a throw-in starts right on the line, not behind it)
  if (high) lob(m, p.x, 0.4, p.z, time);
  else launch(m, p.x, p.z, speed, 0.4);
  b.last = a;
  a.noTouch = 0.35;
  S.pass = {
    side: a.side,
    from: a,
    to: t,
    spot: high ? p : null, // where a high ball comes down, and when
    land: m.t + time,
    offside: noOffside ? new Set() : offsideSet(m, a),
  };
  t.ai.receive = high ? time + 0.8 : 1.4;
  passToUser(m, t);
}

/** Runs onto a pass: to where a high ball comes down, or straight at one on the ground. */
function meetPass(m, a) {
  const b = m.ball;
  const P = m.s.pass;
  if (P && P.spot && P.to === a && m.t < P.land) {
    go(a, P.spot.x, P.spot.z, 1.25);
    return;
  }
  const t = Math.min(0.6, dist(a, b) / (8 * m.v));
  go(a, b.x + b.vx * t, b.z + b.vz * t, 1.25);
}

/** The keeper boots it far upfield, toward the way you hold. */
function bigKick(m, a, dir) {
  const S = m.s;
  const d = dirOf(a.side);
  const p = inside(
    m,
    {
      x: a.x + d * m.f.L * 0.55,
      z: a.z * 0.5 + m.f.cz * 0.5 + (dir ? dir.z * m.f.W * 0.35 : 0),
    },
    2,
  );
  if (S.phase === 'restart') {
    S.phase = 'live';
    S.restart = null;
  }
  buildUp(m, a.side);
  face(a, p.x, p.z);
  m.ball.x = a.x + Math.sin(a.rot) * 0.4;
  m.ball.z = a.z + Math.cos(a.rot) * 0.4;
  lob(m, p.x, 0.4, p.z, 1.3 * m.v);
  m.ball.last = a;
  a.noTouch = 0.35;
  S.pass = null;
}

/** Teammates in an offside position when the ball is played. */
function offsideSet(m, passer) {
  const d = dirOf(passer.side);
  const { cx } = m.f;
  const defs = m
    .team(other(passer.side))
    .map((o) => o.x * d)
    .sort((x, y) => y - x);
  const second = defs[1] ?? -Infinity;
  const out = new Set();
  for (const t of m.team(passer.side)) {
    if (t === passer) continue;
    const ax = t.x * d;
    if (ax > cx * d + 0.2 && ax > m.ball.x * d + 0.2 && ax > second + 0.2) out.add(t);
  }
  return out;
}

/** `power` 0..1: harder shots are tougher to save but can fly over the bar. */
function shoot(m, a, aimZ, power = 0.55) {
  const S = m.s;
  const { f } = m;
  const d = dirOf(a.side);
  const goalX = f.cx + (d * f.L) / 2;
  const gk = m.team(other(a.side)).find((x) => x.pos === 'GK');
  let z = aimZ;
  if (z == null) z = f.cz + (gk && gk.z > f.cz ? -1 : 1) * (0.38 + m.rng() * 0.43) * m.size.goalHalf;
  const range = Math.abs(goalX - a.x);
  const pressure = nearestOpp(m, a);
  const err =
    0.2 +
    ((100 - stat(a, 'ACC')) / 100) * 1.3 +
    (a.sprint ? 0.3 : 0) +
    (pressure < 1 ? 0.35 : 0) +
    range / m.k / 30 +
    Math.max(0, power - 0.8) * 1.2;
  z += (m.rng() - 0.5) * 2 * err * m.v;
  const speed = (9.5 + power * 4.5 + stat(a, 'STR') / 14 + (a.isPlayer ? 1 : 0)) * m.v;
  const b = m.ball;
  b.x = a.x + Math.sin(a.rot) * 0.4;
  b.z = a.z + Math.cos(a.rot) * 0.4;
  const tt = range / speed;
  // aim under the bar: launch so the ball is about knee to head high at the line
  const yAt = 0.3 + m.rng() * (0.9 + err * 0.4) + Math.max(0, power - 0.85) * 5 * m.rng();
  const vy = (yAt - 0.15 + 0.5 * 9.8 * tt * tt) / tt;
  launch(m, goalX + d * 0.5, z, speed, vy);
  b.last = a;
  a.noTouch = 0.4;
  face(a, goalX, z);
  S.shot = { side: a.side, shooter: a };
  S.save = null;
  S.pass = null;
}

function tackle(m, a, victim, aiFoulRate = 0.05) {
  const S = m.s;
  a.cool = 0.9;
  if (!victim || dist(a, victim) > 1.15) {
    a.stun = 0.45; // whiffed slide
    return;
  }
  const att = (stat(a, 'STR') + stat(a, 'AGI') + stat(a, 'IQ')) / 3;
  const dfn = (stat(victim, 'BCL') + stat(victim, 'AGI') + stat(victim, 'STR')) / 3;
  const p = clamp(0.5 + (att - dfn) / 120, 0.2, 0.82);
  m.s.lunge = null;
  // From behind? That's usually a foul.
  const ang = Math.atan2(a.x - victim.x, a.z - victim.z);
  let diff = Math.abs(ang - victim.rot) % (Math.PI * 2);
  if (diff > Math.PI) diff = Math.PI * 2 - diff;
  const behind = diff > (Math.PI * 2) / 3;
  if (m.rng() < (behind ? aiFoulRate * 2 + 0.06 : aiFoulRate)) {
    victim.stun = 0.5;
    m.emit({
      side: victim.side,
      type: 'foul',
      actor: a.id,
      text: `Foul by ${a.name}! Free kick to the ${m.names[victim.side]}.`,
      minor: true,
    });
    m.say('FOUL!', 1.2);
    setRestart(
      m,
      'free',
      victim.side,
      clamp(victim.x, m.f.cx - m.f.L / 2 + 1, m.f.cx + m.f.L / 2 - 1),
      victim.z,
    );
    return;
  }
  if (m.rng() < p) {
    const b = m.ball;
    b.owner = null;
    launch(m, b.x + Math.sin(a.rot) * 2, b.z + Math.cos(a.rot) * 2, 3.5, 0.5);
    b.last = a;
    victim.stun = 0.7;
    victim.noTouch = 0.6;
    m.emit({
      side: a.side,
      type: 'tackle',
      actor: a.id,
      victim: victim.id,
      text: `${a.name} wins the ball from ${victim.name}!`,
      minor: !a.isPlayer && !victim.isPlayer,
    });
    S.pass = null;
  } else {
    a.stun = 0.6;
  }
}

const canShootFrom = (R) => R.type !== 'throw' && R.type !== 'goalkick' && !R.kickoff;
/** Is a teammate's pass on its way to this kid? */
const incoming = (m, a) => !m.ball.owner && !!m.s.pass && m.s.pass.to === a;

/** Can you ask for the ball: does a teammate have it, or are they about to restart? */
function canCall(m) {
  const S = m.s;
  const u = m.user;
  if (S.phase === 'restart') return S.restart.side === u.side && S.restart.taker !== u && !S.restart.kickoff;
  const c = m.ball.owner;
  return !!c && c !== u && c.side === u.side;
}

function handleUser(m, acts, dt) {
  const u = m.user;
  if (!u) return;
  const S = m.s;
  const b = m.ball;
  const R = S.phase === 'restart' ? S.restart : null;
  const taking = R && R.taker === u;
  const keeper = u.pos === 'GK';
  if (S.charge && !(b.owner === u || taking)) S.charge = null;
  for (const act of acts) {
    if (act === 'shoot-up') {
      if (S.charge) kick(m, u);
    } else if (taking) {
      if (!R.userReady) keepPress(m, act, 1.5);
      else if (act === 'pass') {
        restartPass(m, u, aimOf(m, u)); // the 🎯 kid
        return;
      } else if (act === 'shoot' && R.type === 'goalkick') {
        bigKick(m, u, stickOf(m));
        return;
      } else if (act === 'shoot' && canShootFrom(R)) S.charge = { t: 0 };
    } else if (b.owner === u) {
      if (act === 'pass') {
        const t = passMate(m, u);
        if (t) {
          if (keeper) buildUp(m, u.side);
          pass(m, u, t, { high: keeper && needsLob(m, u, t), noOffside: keeper });
        }
      } else if (act === 'shoot') {
        if (keeper) bigKick(m, u, stickOf(m));
        else S.charge = { t: 0 };
      }
    } else if (incoming(m, u) && (act === 'pass' || (act === 'shoot' && !keeper))) {
      keepPress(m, act, 0.6); // first-time pass or shot, the moment it arrives
    } else if (act === 'pass') {
      if (canCall(m)) callFor(m);
    } else if (act === 'shoot' && !R && !canCall(m)) {
      if (u.cool > 0 || u.stun > 0) keepPress(m, act);
      else if (keeper) dive(m, u);
      else challenge(m, u);
    }
    if ((S.phase === 'restart' ? S.restart : null) !== R) return; // kick taken, or a foul
  }
  if (S.charge) {
    S.charge.t += dt;
    m.meter = { v: Math.min(1, S.charge.t / CHARGE), zone: [0.45, 0.85] };
    // let go (or a tap that never reported being held): shoot
    if (!m.input.shoot || S.charge.t > CHARGE + 0.5) kick(m, u);
  } else m.meter = null;
  lungeTick(m, dt);
  m.tags.clear();
  if (b.owner === u || (taking && S.phase === 'restart')) {
    const t = passMate(m, u);
    if (t) m.tags.set(t, '🎯');
  } else if (calling(m)) m.tags.set(u, '✋');
  if (S.phase === 'restart' && S.restart && S.restart.taker === u) return; // the taker waits at the ball
  if (u.stun > 0 || S.lunge) return;
  if (incoming(m, u) && assisted(m, u)) {
    meetPass(m, u);
    return;
  }
  if (keeper) {
    // leave the stick alone and you mind the goal by yourself
    if (stickOf(m)) {
      if (S.save) S.save.manual = true;
      steerUser(m, u, b.owner === u ? 0.6 : 1);
    } else if (b.owner !== u) mindGoal(m, u, dt);
    else stop(u);
    if (b.owner === u) {
      u.ai.hold = (u.ai.hold || 0) + dt;
      if (u.ai.hold > 6) bigKick(m, u, null); // six seconds, like the real rule
    }
    return;
  }
  steerUser(m, u, b.owner === u ? 0.92 : 1);
}

/** You're the keeper: throw yourself across the goal, the way you hold (or at the ball). */
function dive(m, u) {
  const st = stickOf(m);
  const dz = st && Math.abs(st.z) > 0.2 ? st.z : m.ball.z - u.z;
  m.s.lunge = { t: 0.32, dive: Math.sign(dz) || 1 };
  if (m.s.save) m.s.save.manual = true;
  u.cool = 0.9;
}

/** Who your pass would go to right now. */
const passMate = (m, u) => passTarget(m, u, aimOf(m, u), (x) => x.pos !== 'GK' || dist(x, u) < 9 * m.k);

/** Lets the charged shot go. */
function kick(m, u) {
  const S = m.s;
  // a quick tap is a firm, placed shot; holding adds power
  const power = clamp(0.45 + (S.charge.t / CHARGE) * 0.55, 0, 1);
  S.charge = null;
  m.meter = null;
  if (S.phase === 'restart') {
    S.phase = 'live';
    S.restart = null;
  }
  shoot(m, u, aimFrom(m), power);
}

/** Tackle: right away when you're close enough, otherwise a short lunge that reaches for the ball. */
function challenge(m, u) {
  const b = m.ball;
  const c = b.owner && b.owner.side !== u.side && b.owner.pos !== 'GK' ? b.owner : null;
  if (c && dist(u, c) <= 1.15) {
    tackle(m, u, c, 0.08);
    return;
  }
  const to = c || b;
  if ((c || !b.owner) && dist(u, to) < 2.4) {
    m.s.lunge = { t: 0.3 };
    u.cool = 0.7;
  }
  // too far away to reach anything: nothing happens, and you keep running
}

function lungeTick(m, dt) {
  const L = m.s.lunge;
  if (!L) return;
  const b = m.ball;
  const u = m.user;
  L.t -= dt;
  const c = b.owner;
  if (L.dive && m.s.phase !== 'restart' && c !== u) {
    u.vx = 0;
    u.vz = L.dive * 6.5 * m.v;
    if (L.t <= 0) {
      m.s.lunge = null;
      u.stun = 0.35; // getting back up
    }
    return;
  }
  if ((c && c.side === u.side) || m.s.phase === 'restart') {
    m.s.lunge = null;
    return;
  }
  const to = c || b;
  const d = dist(u, to) || 1;
  u.vx = ((to.x - u.x) / d) * 6 * m.v;
  u.vz = ((to.z - u.z) / d) * 6 * m.v;
  if (c && c.pos !== 'GK' && d < 1) tackle(m, u, c, 0.08);
  else if (L.t <= 0) {
    m.s.lunge = null;
    if (c) u.stun = 0.25; // missed
  }
}

/** Aim across the goal: straight ahead is the middle, up / down picks a side. */
function aimFrom(m) {
  const { f } = m;
  const stick = stickOf(m);
  if (!stick || Math.abs(stick.z) < 0.2) return f.cz + (m.rng() - 0.5) * 0.75 * m.size.goalHalf;
  return f.cz + clamp(stick.z * 1.7, -1, 1) * 0.75 * m.size.goalHalf;
}

/**
 * Nobody dribbles over the line by accident, and a keeper can't be shoved over it:
 * only you, sprinting, can carry the ball out.
 */
function keepInBounds(m) {
  const a = m.ball.owner;
  if (!a || (isUser(m, a) && a.sprint && a.pos !== 'GK')) return;
  const { f } = m;
  a.x = clamp(a.x, f.cx - f.L / 2 + 0.45, f.cx + f.L / 2 - 0.45);
  a.z = clamp(a.z, f.cz - f.W / 2 + 0.45, f.cz + f.W / 2 - 0.45);
  m.ball.x = clamp(m.ball.x, f.cx - f.L / 2 + 0.2, f.cx + f.L / 2 - 0.2);
  m.ball.z = clamp(m.ball.z, f.cz - f.W / 2 + 0.05, f.cz + f.W / 2 - 0.05);
}

// AI
function nearestOpp(m, a) {
  const o = nearest(m.team(other(a.side)), a.x, a.z);
  return o ? dist(a, o) : 99;
}

function ai(m, dt) {
  const { f } = m;
  const S = m.s;
  const b = m.ball;
  const owner = b.owner;
  const poss = owner ? owner.side : b.last ? b.last.side : null;
  const restart = S.phase === 'restart' ? S.restart : null;
  if (S.build && m.t > S.build.until) S.build = null;
  const held = keeperHolding(m);
  // the team that has to back off while a keeper plays it out
  const back = held ? other(held.side) : S.build ? other(S.build.side) : null;
  // Who chases a loose ball / presses the carrier, per team.
  const chaser = {};
  const cover = {};
  for (const side of ['home', 'away']) {
    // (you decide for yourself, so a teammate always goes too)
    const outfield = m.team(side).filter((a) => a.pos !== 'GK' && a.stun <= 0 && !isUser(m, a));
    if (restart || side === back) continue;
    if (!owner || owner.side !== side) {
      const target = owner ? owner : b;
      const sorted = outfield.slice().sort((x, y) => dist(x, target) - dist(y, target));
      chaser[side] = sorted[0];
      cover[side] = owner ? sorted[1] : null;
    }
  }
  for (const a of m.actors) {
    if (isUser(m, a)) continue;
    if (restart && a === restart.taker) continue;
    a.ai.receive = Math.max(0, (a.ai.receive || 0) - dt);
    const d = dirOf(a.side);
    if (a.pos === 'GK') {
      mindGoal(m, a, dt);
      continue;
    }
    if (owner === a) {
      carrierAI(m, a, dt);
      continue;
    }
    if (a.ai.receive > 0 && !owner) {
      // run onto the pass
      meetPass(m, a);
      continue;
    }
    if (chaser[a.side] === a) {
      const tgt = owner || b;
      const t = owner ? 0.15 : Math.min(0.5, dist(a, b) / (9 * m.v));
      go(a, tgt.x + (tgt.vx || 0) * t, tgt.z + (tgt.vz || 0) * t, 1.25);
      // AI tackles when close
      if (owner && owner.side !== a.side && owner.pos !== 'GK' && a.cool <= 0 && dist(a, owner) < 0.95) {
        const rate = 0.9 + (stat(a, 'STR') + stat(a, 'IQ') - 100) / 200;
        if (m.rng() < dt * rate * 1.6) tackle(m, a, owner);
        else a.cool = 0.25;
      }
      continue;
    }
    if (cover[a.side] === a && owner) {
      const ownGoalX = f.cx - (d * f.L) / 2;
      go(a, (owner.x + ownGoalX) / 2, (owner.z + f.cz) / 2, 1);
      continue;
    }
    // shape: home spot slid with the ball, pushed up when attacking
    const attacking = poss === a.side;
    let x = f.cx + a.home.x * d + (b.x - f.cx) * 0.5 + (attacking ? 2.4 : -1.2) * m.k * d;
    let z = f.cz + a.home.z * 0.85 + (b.z - f.cz) * 0.28;
    if (restart && restart.type === 'corner' && restart.side === a.side && a.pos !== 'DEF') {
      // attackers wait for a corner in front of the goal
      const i = m
        .team(a.side)
        .filter((q) => q.pos === 'MID' || q.pos === 'FWD')
        .indexOf(a);
      const [ix, iz] = [
        [4.6, 1.6],
        [5.2, -1.8],
        [2.6, -0.9],
        [3, 1.1],
      ][i % 4];
      x = f.cx + d * (f.L / 2 - ix * m.k);
      z = f.cz + iz * m.k;
    }
    if (restart && restart.side !== a.side && Math.hypot(x - b.x, z - b.z) < 3) x -= d * 3;
    if (restart && restart.kickoff) x = f.cx + Math.min(-0.8, a.home.x) * d;
    // smart forwards stay onside (most of the time)
    if (attacking && a.pos === 'FWD' && stat(a, 'IQ') > 35) {
      const defs = m
        .team(other(a.side))
        .map((o) => o.x * d)
        .sort((p, q) => q - p);
      const line = Math.max(defs[1] ?? 0, b.x * d);
      if (x * d > line - 0.2 && !(a.ai.lazy > 0)) x = (line - 0.3) * d;
    }
    a.ai.lazy = (a.ai.lazy || 0) - dt;
    if (a.ai.lazy < -6 && m.rng() < 0.002) a.ai.lazy = 2; // drifts offside now and then
    if (a.side === back) {
      // let their keeper play it out: drop to a line well away from the goal
      const their = f.cx + (d * f.L) / 2;
      if ((their - x) * d < backOff(m)) x = their - d * backOff(m);
      if (Math.abs(a.x - x) > 1.5) {
        go(a, x, clamp(z, f.cz - f.W / 2 + 0.5, f.cz + f.W / 2 - 0.5), 1.2);
        continue;
      }
    }
    x = clamp(x, f.cx - f.L / 2 + 0.5, f.cx + f.L / 2 - 0.5);
    go(a, x, clamp(z, f.cz - f.W / 2 + 0.5, f.cz + f.W / 2 - 0.5), attacking ? 0.9 : 0.85);
  }
}

function carrierAI(m, a, dt) {
  const { f } = m;
  const d = dirOf(a.side);
  const goalX = f.cx + (d * f.L) / 2;
  const toGoal = Math.hypot(goalX - a.x, f.cz - a.z);
  const pressure = nearestOpp(m, a);
  if (calling(m) && a.side === m.userSide && dist(a, m.user) > 1.5 && !offsideSet(m, a).has(m.user)) {
    // you called for it: along the ground if there's a lane, over the top after a moment
    const blocked = laneBlocked(m, a, m.user, a.side, 0.7);
    if (!blocked || m.call - m.t < 1.8) {
      pass(m, a, m.user, { high: !!blocked });
      return;
    }
  }
  a.ai.t = (a.ai.t || 0) - dt;
  if (a.ai.t <= 0) {
    a.ai.t = 0.3 + m.rng() * 0.3;
    const angleOk = Math.abs(a.z - f.cz) < toGoal * 0.8;
    if (angleOk && (toGoal < 5 * m.k || (toGoal < 9 * m.k && m.rng() < 0.35 + stat(a, 'CLU') / 300))) {
      shoot(m, a, null);
      return;
    }
    const passChance = pressure < 1.4 ? 0.45 + stat(a, 'IQ') / 250 : 0.08;
    if (m.rng() < passChance) {
      const off = m.user && a.side === m.userSide ? offsideSet(m, a) : null;
      const t = passTarget(m, a, null, (x) => x.pos !== 'GK' && !(isUser(m, x) && off.has(x)));
      if (t && !laneBlocked(m, a, t, a.side, 0.55) && openness(m, t) > 1.2) {
        pass(m, a, t);
        return;
      }
    }
  }
  // dribble toward goal, stepping around whoever is in the way
  let tz = f.cz + (a.z - f.cz) * 0.55;
  const opp = nearest(m.team(other(a.side)), a.x + d * 1.5, a.z);
  if (opp && dist(opp, a) < 2.2 && (opp.x - a.x) * d > 0) tz = a.z + (a.z >= opp.z ? 1.8 : -1.8);
  go(
    a,
    goalX - d * 1.5,
    clamp(tz, f.cz - f.W / 2 + 0.6, f.cz + f.W / 2 - 0.6),
    pressure > 3 && a.stamina > 0.4 ? 1.3 : 0.88,
  );
}

function openness(m, a) {
  return nearestOpp(m, a);
}

function mindGoal(m, a, dt) {
  const { f } = m;
  const S = m.s;
  const b = m.ball;
  const d = dirOf(a.side);
  const lineX = f.cx - (d * f.L) / 2;
  if (b.owner === a) {
    // face the field with the ball safely in front, and wait for somebody to be free
    a.ai.hold = (a.ai.hold || 0) + dt;
    stop(a);
    a.vx = a.vz = 0;
    a.rot = (d * Math.PI) / 2;
    b.held = false;
    if (a.ai.hold < 1.1) return;
    const t = safeTarget(m, a, (x) => x.pos !== 'GK');
    const free = t && nearestOpp(m, t) > 3 && (needsLob(m, a, t) || nearestOpp(m, a) > 1.5);
    if (!free && a.ai.hold < 3.5) return;
    a.ai.hold = 0;
    buildUp(m, a.side);
    if (t) pass(m, a, t, { high: needsLob(m, a, t), noOffside: true });
    else bigKick(m, a, null);
    return;
  }
  if (S.save && S.save.gk === a) {
    go(a, lineX + d * 0.6, S.save.zc, 1.6);
    a.pose = null;
    return;
  }
  // loose ball close to goal: come out and claim it
  const inBox = Math.abs(b.x - lineX) < 3.2 * m.k && Math.abs(b.z - f.cz) < 3 * m.k;
  if (!b.owner && inBox && Math.hypot(b.vx, b.vz) < 7 * m.v) {
    go(a, b.x, b.z, 1.3);
    return;
  }
  const z = f.cz + clamp((b.z - f.cz) * 0.45, -m.size.goalHalf + 0.2, m.size.goalHalf - 0.2);
  const out = clamp(Math.abs(b.x - lineX) / 10, 0.4, 1.4 * m.k);
  go(a, lineX + d * out, z, 0.9);
}

/** Decides whether the keeper gets to a shot in time. */
function keeperSave(m) {
  const S = m.s;
  const b = m.ball;
  const { f } = m;
  if (b.owner) return;
  if (S.save) {
    const sv = S.save;
    const gk = sv.gk;
    const passed = (b.x - gk.x) * -dirOf(gk.side) >= -0.1;
    if (passed) {
      S.save = null;
      // steering yourself, it's all about getting there
      const gap = Math.abs(b.z - gk.z);
      const ok = sv.manual ? gap < (S.lunge?.dive ? 1.5 : 0.95) : sv.ok;
      if (ok && b.y < m.size.bar + 0.3) {
        const shooter = S.shot ? S.shot.shooter : b.last;
        m.emit({
          side: shooter ? shooter.side : other(gk.side),
          type: 'save',
          actor: shooter ? shooter.id : null,
          gk: gk.id,
          text: `${shooter ? shooter.name : 'The shot'}... SAVED by ${gk.name}!`,
        });
        m.say('SAVE!', 1.2);
        S.shot = null;
        if (Math.hypot(b.vx, b.vz) < 13 * m.v && m.rng() < 0.55 + stat(gk, 'HND') / 300) {
          give(m, gk);
          b.y = 0.9;
          gk.ai.hold = 0;
        } else {
          if (m.rng() < 0.45) {
            // tipped over the bar for a corner
            b.vx *= 0.4;
            b.vz = (b.z >= gk.z ? 1 : -1) * 3;
            b.y = m.size.bar + 0.3;
            b.vy = 2.5;
          } else {
            b.vx = -b.vx * 0.3;
            b.vz = (m.rng() - 0.5) * 7;
            b.vy = 2.5;
          }
          b.last = gk;
          gk.noTouch = 0.4;
        }
      }
    }
    return;
  }
  const GW = m.size.goalHalf;
  const sp = Math.hypot(b.vx, b.vz) / m.v;
  if (sp < 5) return;
  for (const gk of m.team('home').concat(m.team('away'))) {
    if (gk.pos !== 'GK') continue;
    const d = dirOf(gk.side);
    const lineX = f.cx - (d * f.L) / 2;
    if (Math.sign(b.vx) !== -d) continue;
    const tLine = (lineX - b.x) / b.vx;
    if (tLine <= 0 || tLine > 1.2 * m.v) continue;
    const zc = b.z + b.vz * tLine;
    if (Math.abs(zc - f.cz) > GW + 0.4) continue;
    if (S.decided === m.t) continue;
    const reach = 0.55 + tLine * (2.4 + stat(gk, 'AGI') / 40) + 0.7 * m.v;
    const gap = Math.abs(zc - gk.z);
    const corner = Math.abs(zc - f.cz) > GW * 0.65 ? 0.15 : 0;
    const p =
      gap <= reach
        ? clamp(
            0.32 + (gk.rating - 50) / 110 + (tLine / m.v - 0.3) * 0.55 - corner - (sp - 13) / 30,
            0.08,
            0.9,
          )
        : 0;
    S.save = { gk, ok: m.rng() < p, zc: clamp(zc, f.cz - GW, f.cz + GW) };
    S.decided = m.t;
  }
}

function pickups(m) {
  const S = m.s;
  const b = m.ball;
  if (b.owner) return;
  const { f } = m;
  let best = null;
  let bd = Infinity;
  for (const a of m.actors) {
    if (a.noTouch > 0 || a.stun > 0) continue;
    // teammates leave a pass to the kid it's meant for
    if (S.pass && S.pass.side === a.side && S.pass.to !== a && m.t < S.pass.land + 0.3) continue;
    const d = dirOf(a.side);
    const lineX = f.cx - (d * f.L) / 2;
    const hands = a.pos === 'GK' && Math.abs(b.x - lineX) < 3.5 * m.k && Math.abs(b.z - f.cz) < 3.5 * m.k;
    const r = hands ? 0.85 : 0.55;
    const maxY = hands ? 1.9 : 0.75;
    const dd = Math.hypot(b.x - a.x, b.z - a.z);
    if (dd < r && b.y < maxY && dd < bd) {
      best = a;
      bd = dd;
    }
  }
  if (!best) return;
  const a = best;
  const sp = Math.hypot(b.vx, b.vz);
  if (sp > 12 * m.v && a.pos !== 'GK' && m.rng() < 0.5) {
    // a hard ball just deflects off you
    b.vx *= -0.3;
    b.vz = b.vz * 0.3 + (m.rng() - 0.5) * 4;
    b.last = a;
    a.noTouch = 0.3;
    return;
  }
  if (S.pass && S.pass.side === a.side && S.pass.offside.has(a)) {
    m.emit({
      side: other(a.side),
      type: 'offside',
      actor: a.id,
      text: `Flag's up! ${a.name} was offside.`,
      minor: true,
    });
    m.say('OFFSIDE!', 1.4);
    setRestart(m, 'free', other(a.side), a.x, clamp(a.z, f.cz - f.W / 2 + 0.5, f.cz + f.W / 2 - 0.5));
    return;
  }
  if (S.pass && S.pass.side === a.side && S.pass.from !== a)
    S.lastPass = { actor: S.pass.from, side: a.side, t: m.t };
  else if (!S.lastPass || S.lastPass.side !== a.side) S.lastPass = null;
  S.pass = null;
  S.build = null;
  if (S.shot && S.shot.side !== a.side) S.shot = null;
  give(m, a);
  a.ai.receive = 0;
  if (a.pos === 'GK') a.ai.hold = 0;
}

/** Goals, and the ball (or the kid with it) leaving the field. */
function checkOut(m) {
  const S = m.s;
  const b = m.ball;
  const { f } = m;
  const half = f.L / 2;
  if (Math.abs(b.x - f.cx) > half) {
    const attacking = b.x > f.cx ? 'home' : 'away'; // the side shooting at this end
    const defending = other(attacking);
    if (!b.owner && Math.abs(b.z - f.cz) < m.size.goalHalf && b.y < m.size.bar) {
      goal(m, attacking);
      return;
    }
    if (S.shot) {
      const sh = S.shot.shooter;
      m.emit({
        side: sh.side,
        type: 'miss',
        actor: sh.id,
        text: `${sh.name} shoots... wide!`,
        minor: !sh.isPlayer,
      });
      S.shot = null;
    }
    const last = b.last ? b.last.side : defending;
    const endX = f.cx + Math.sign(b.x - f.cx) * (half - 0.2);
    if (last === attacking) {
      m.say('GOAL KICK', 1);
      setRestart(
        m,
        'goalkick',
        defending,
        f.cx + Math.sign(b.x - f.cx) * (half - 1.6 * m.k),
        f.cz + (b.z > f.cz ? 1.4 : -1.4),
      );
    } else {
      m.say('CORNER!', 1.2);
      setRestart(m, 'corner', attacking, endX, f.cz + Math.sign(b.z - f.cz || 1) * (f.W / 2 - 0.2));
    }
    return;
  }
  if (Math.abs(b.z - f.cz) > f.W / 2 + 0.05) {
    const side = b.last ? other(b.last.side) : 'home';
    if (S.shot) S.shot = null;
    m.say('THROW-IN', 1);
    setRestart(
      m,
      'throw',
      side,
      clamp(b.x, f.cx - half + 0.5, f.cx + half - 0.5),
      f.cz + Math.sign(b.z - f.cz) * (f.W / 2 + 0.3),
    );
  }
}

function goal(m, side) {
  const S = m.s;
  const b = m.ball;
  const scorer = b.last && b.last.side === side ? b.last : null;
  const assist =
    S.lastPass && S.lastPass.side === side && m.t - S.lastPass.t < 8 && scorer && S.lastPass.actor !== scorer
      ? S.lastPass.actor
      : null;
  m.addScore(side, 1);
  const gk = m.team(other(side)).find((a) => a.pos === 'GK');
  m.emit({
    side,
    type: 'goal',
    actor: scorer ? scorer.id : null,
    assist: assist ? assist.id : null,
    gk: gk ? gk.id : null,
    points: 1,
    text: scorer
      ? `GOOOAL! ${scorer.name} scores for the ${m.names[side]}!${assist ? ` (assist: ${assist.name})` : ''}`
      : `Own goal! That one counts for the ${m.names[side]}.`,
  });
  m.say('GOAL!', 2.4);
  b.vx *= 0.2;
  b.vz *= 0.2;
  S.phase = 'goal';
  S.scorer = side;
  S.wait = 2.6;
  S.shot = null;
  S.save = null;
  S.lastPass = null;
  S.after = () => kickoff(m, other(side));
}

function hintFor(m) {
  const S = m.s;
  const u = m.user;
  if (!u) return '';
  const keeper = u.pos === 'GK';
  if (S.phase === 'restart' && S.restart && S.restart.taker === u) {
    const type = S.restart.type;
    const name = {
      throw: 'Throw-in',
      corner: 'Corner kick',
      goalkick: 'Goal kick',
      free: 'Free kick',
      kickoff: 'Kickoff',
    }[type];
    if (type === 'goalkick') return 'Goal kick: aim with {move}, {pass} to a teammate or {shoot} it far';
    return `${name}: aim with {move}, {pass} to ${type === 'throw' ? 'throw' : 'pass'}${canShootFrom(S.restart) ? ', hold {shoot} to shoot' : ''}`;
  }
  if (S.charge) return 'Let go to shoot. Up / down picks the corner';
  if (m.ball.owner === u)
    return keeper
      ? '{pass} pass to 🎯 · {shoot} kick it far'
      : 'Hold {shoot} for power, let go to shoot · {pass} pass to 🎯 · {sprint} sprint';
  if (incoming(m, u)) return 'Here it comes! {pass} or {shoot} right away, or run with it';
  if (canCall(m)) {
    if (S.phase === 'live' && m.ball.owner.pos !== 'GK' && offsideSet(m, m.ball.owner).has(u))
      return "You're offside! Run back until a defender is closer to their goal than you";
    return 'Get open and press {pass} to call for the ball · {sprint} sprint';
  }
  if (S.phase === 'restart') return S.restart.side === u.side ? '' : 'Get back and cover somebody!';
  if (keeper) return 'You mind the goal by yourself. Move to take over · {shoot} dive';
  return '{shoot} tackle when you get close · {sprint} sprint';
}
