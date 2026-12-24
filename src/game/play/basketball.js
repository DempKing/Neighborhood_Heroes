// Playable basketball: dribble, pass, jump shots with a release meter, threes,
// steals, blocks, rebounds, inbounds after scores and out of bounds, reach-in
// fouls, a shot clock and four quarters.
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
  fmtClock,
  give,
  go,
  isUser,
  keepPress,
  laneBlocked,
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
  stop,
} from './core.js';

const QUARTER = 75; // real seconds per quarter
const SHOT_CLOCK = 20;
const SHOT_TIME = 0.8; // the shot meter, in seconds
const SWEET = 0.5; // the perfect moment to let go, near the top of the jump
const SPOTS = { PG: [6.2, 0], SG: [4.8, -3.3], SF: [4.8, 3.3], PF: [2.4, -2.3], C: [1.4, 1.7] };

const rimX = (m, side) => m.f.cx + dirOf(side) * (m.f.L / 2 - m.size.rimIn);

export const basketballRules = {
  /** What the two action buttons do right now (null hides a button). */
  labels(m) {
    const S = m.s;
    const u = m.user;
    if (!u) return { pass: null, shoot: null };
    if (S.phase === 'inbound' && S.inbound && S.inbound.taker === u) return { pass: 'PASS', shoot: null };
    if (m.ball.owner === u) return { pass: 'PASS', shoot: u.ai.shot ? 'LET GO' : 'SHOOT' };
    if (incoming(m, u)) return { pass: 'PASS', shoot: 'SHOOT' };
    if (canCall(m)) return { pass: 'CALL', shoot: null };
    const c = m.ball.owner;
    const near = c && c.side !== u.side && !c.ai.shot && dist(u, c) <= 1.15;
    return { pass: null, shoot: near ? 'STEAL' : 'JUMP' };
  },
  progress: (m) => Math.min(1, ((Math.min(4, m.s.q) - 1) * QUARTER + m.s.clock) / (4 * QUARTER)),
  init(m) {
    const { f } = m;
    m.ball.bounce = 0.72;
    m.ball.friction = 0.9 / m.v;
    m.ball.r = 0.13;
    m.s = {
      phase: 'tip',
      q: 1,
      clock: 0,
      shotClock: SHOT_CLOCK,
      off: null,
      flight: null,
      lastPass: null,
      wait: 0,
    };
    for (const side of ['home', 'away']) {
      const team = m.team(side);
      team.forEach((a, i) => {
        a.spot = (SPOTS[a.pos] || [3 + i, (i % 2 ? 1 : -1) * 2]).map((x) => x * m.k);
        a.mark = null;
      });
    }
    for (const side of ['home', 'away']) {
      const mine = m.team(side);
      const theirs = m.team(other(side));
      mine.forEach((a, i) => {
        a.mark = theirs[i] || theirs[0] || null;
      });
    }
    m.bounds = {
      minX: f.cx - f.L / 2 - 0.8,
      maxX: f.cx + f.L / 2 + 0.8,
      minZ: f.cz - f.W / 2 - 0.8,
      maxZ: f.cz + f.W / 2 + 0.8,
    };
    tipOff(m, true);
  },
  update(m, dt, acts) {
    const S = m.s;
    const live = S.phase === 'live' || S.phase === 'inbound';
    if (live) {
      S.clock += dt;
      if (S.phase === 'live' && S.off && !S.flight) S.shotClock -= dt;
    }
    m.clock = `Q${S.q} ${fmtClock(QUARTER - S.clock)}`;
    m.period = `Quarter ${S.q}`;
    if (live && S.clock >= QUARTER && !S.flight) {
      endQuarter(m);
      return;
    }
    if (S.phase === 'score' || S.phase === 'break' || S.phase === 'over') {
      S.wait -= dt;
      for (const a of m.actors) if (!a.pose) stop(a);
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
    if (S.phase === 'live' && S.shotClock <= 0 && m.ball.owner) {
      const side = m.ball.owner.side;
      m.emit({
        side: other(side),
        type: 'violation',
        text: `Shot clock violation on the ${m.names[side]}!`,
        minor: true,
      });
      m.say('SHOT CLOCK!', 1.3);
      sideOut(m, other(side), m.ball.x);
      return;
    }
    // whoever throws it in stands their ground
    for (const a of m.actors) a.firm = S.phase === 'inbound' && a === S.inbound.taker;
    handleUser(m, dt, acts);
    ai(m, dt);
    shots(m, dt);
    moveActors(m, dt, m.bounds);
    const b = m.ball;
    if (b.owner) {
      const o = b.owner;
      if (o.ai.shot) carry(m, dt, { hands: true, foot: 0.2 });
      else if (S.phase === 'inbound') carry(m, dt, { hands: true });
      else carry(m, dt, { foot: 0.38, dribble: true });
    } else moveBall(m, dt);
    if (S.phase === 'inbound') inboundTick(m, dt);
    else {
      flight(m);
      pickups(m);
      keepInBounds(m);
      checkOut(m);
    }
    m.hint = hintFor(m);
  },
};

function endQuarter(m) {
  const S = m.s;
  if (S.q >= 4 && m.score[0] !== m.score[1]) {
    m.emit({ side: null, type: 'end', t: 'FINAL', text: "That's the buzzer! Game over!" });
    m.say('FINAL', 2);
    S.phase = 'over';
    S.wait = 2;
    S.after = () => {
      m.over = true;
    };
    return;
  }
  if (S.q >= 5) {
    m.emit({ side: null, type: 'end', t: 'FINAL', text: "That's the buzzer! It ends in a tie." });
    S.phase = 'over';
    S.wait = 2;
    S.after = () => {
      m.over = true;
    };
    return;
  }
  const next = S.q + 1;
  m.emit({
    side: null,
    type: next === 3 ? 'half' : 'quarter',
    t: next === 3 ? 'HT' : `Q${S.q}`,
    text:
      next === 3
        ? "That's halftime! Juice boxes all around."
        : next === 5
          ? 'Tied up! We go to overtime!'
          : `End of the ${['', '1st', '2nd', '3rd'][S.q]} quarter.`,
    minor: next !== 3,
  });
  m.say(next === 3 ? 'HALFTIME' : next === 5 ? 'OVERTIME!' : `END OF Q${S.q}`, 1.8);
  S.phase = 'break';
  S.wait = 2.2;
  S.after = () => {
    S.q = next;
    S.clock = next === 5 ? QUARTER / 2 : 0;
    sideOut(m, next % 2 === 0 ? 'away' : 'home', m.f.cx);
  };
}

// Restarts
function tipOff(m, first) {
  const { f } = m;
  const S = m.s;
  for (const a of m.actors) {
    const d = dirOf(a.side);
    a.x = f.cx - d * (a.pos === 'C' ? 0.45 : 1.6 + (a.spot[0] / 6) * 1.5);
    a.z = f.cz + (a.pos === 'C' ? 0 : a.spot[1] * 0.7);
    a.vx = a.vz = 0;
  }
  const b = m.ball;
  b.owner = null;
  b.x = f.cx;
  b.z = f.cz;
  b.y = 2.0;
  b.vx = (m.rng() - 0.5) * 2.5;
  b.vz = (m.rng() - 0.5) * 2;
  b.vy = 3.2;
  S.phase = 'live';
  S.off = null;
  S.shotClock = SHOT_CLOCK;
  if (first)
    m.emit({
      side: null,
      type: 'start',
      t: 'Q1',
      text: `Tip-off! ${m.names.home} vs ${m.names.away}.`,
      minor: true,
    });
  m.say('TIP-OFF!', 1.2);
}

/** Inbound pass from the sideline (or baseline) for `side`. */
function sideOut(m, side, x, baseline = false) {
  const { f } = m;
  const S = m.s;
  let ix;
  let iz;
  if (baseline) {
    const end = Math.sign(x - f.cx) || 1;
    ix = f.cx + end * (f.L / 2 + 0.35);
    iz = f.cz + 1.4;
  } else {
    ix = clamp(x, f.cx - f.L / 2 + 1.5, f.cx + f.L / 2 - 1.5);
    iz = f.cz + f.W / 2 + 0.35;
  }
  // a teammate throws it in, so you're free to get open for it
  const mates = m.team(side).filter((a) => !isUser(m, a) || m.team(side).length === 1);
  const taker = mates.find((a) => a.pos === 'PG' && baseline === false) || nearest(mates, ix, iz);
  S.phase = 'inbound';
  S.inbound = { side, x: ix, z: iz, taker, timer: 0 };
  S.off = side;
  S.flight = null;
  S.shotClock = SHOT_CLOCK;
  m.tags.clear();
  for (const a of m.actors) a.ai.shot = null;
  if (taker) give(m, taker);
}

function inboundTick(m, dt) {
  const S = m.s;
  const I = S.inbound;
  const t = I.taker;
  I.timer += dt;
  const dd = go(t, I.x, I.z, 1.3);
  t.free = true;
  if (dd < 0.2) {
    stop(t);
    face(t, m.f.cx, m.f.cz);
  }
  const ready = dd < 0.3 && I.timer > 0.8;
  if (!ready) return;
  const userTakes = isUser(m, t);
  if ((userTakes && I.timer < 5) || (!userTakes && I.timer < 1.3)) {
    I.ready = true;
    return;
  }
  inboundPass(m, t, null);
}

function inboundPass(m, t, wantDir) {
  const S = m.s;
  const target =
    (wantDir ? passTarget(m, t, wantDir) : safeTarget(m, t)) || m.team(t.side).find((a) => a !== t);
  t.free = false;
  S.phase = 'live';
  S.inbound = null;
  if (target) pass(m, t, target, true);
}

// Actions
/** `safe`: a throw-in, which the other team lets through. */
function pass(m, a, t, safe = false) {
  const S = m.s;
  const b = m.ball;
  const d = dist(a, t);
  const time = clamp(d / (11 * m.v), 0.18, 0.8 * m.v);
  const p = lead(t, time * 0.9);
  const err = ((100 - stat(a, 'ACC')) / 100) * 0.5;
  p.x += (m.rng() - 0.5) * err;
  p.z += (m.rng() - 0.5) * err;
  p.x = clamp(p.x, m.f.cx - m.f.L / 2 + 0.6, m.f.cx + m.f.L / 2 - 0.6);
  p.z = clamp(p.z, m.f.cz - m.f.W / 2 + 0.6, m.f.cz + m.f.W / 2 - 0.6);
  b.x = a.x + Math.sin(a.rot) * 0.3;
  b.z = a.z + Math.cos(a.rot) * 0.3;
  // (a throw-in starts right on the line, not behind it)
  b.x = clamp(b.x, m.f.cx - m.f.L / 2, m.f.cx + m.f.L / 2);
  b.z = clamp(b.z, m.f.cz - m.f.W / 2, m.f.cz + m.f.W / 2);
  b.y = 1.1;
  b.g = 9.8;
  lob(m, p.x, 1.0, p.z, time);
  b.last = a;
  a.noTouch = 0.3;
  face(a, p.x, p.z);
  S.pass = { from: a, to: t, side: a.side, safe, x: p.x, z: p.z, land: m.t + time };
  t.ai.receive = time + 0.4;
  passToUser(m, t);
}

/** Runs to where the pass comes down, then after the ball if it got away. */
function meetPass(m, a) {
  const b = m.ball;
  const P = m.s.pass;
  if (P && P.to === a && m.t < P.land) go(a, P.x, P.z, 1.3);
  else go(a, b.x + b.vx * 0.15, b.z + b.vz * 0.15, 1.2);
}

/** Starts a jump shot. You let go of the button near the top (after a quick tap: press again). */
function startShot(m, a, user = false) {
  if (a.ai.shot || a.y > 0) return;
  a.ai.shot = {
    t: 0,
    user,
    release: user ? null : SWEET - 0.06 + (m.rng() - 0.5) * (0.5 - stat(a, 'IQ') / 300),
  };
  a.vy = 5.2;
  a.y = 0.01;
  stop(a);
  face(a, rimX(m, a.side), m.f.cz);
  // defenders nearby jump to contest
  for (const o of m.team(other(a.side))) {
    if (isUser(m, o)) continue;
    if (dist(o, a) < 1.5 && o.y === 0 && m.rng() < 0.3) {
      o.vy = 3.6 + stat(o, 'HGT') / 60;
      o.y = 0.01;
    }
  }
}

function shots(m, dt) {
  for (const a of m.actors) {
    const sh = a.ai.shot;
    if (!sh) continue;
    sh.t += dt;
    if (m.ball.owner !== a) {
      a.ai.shot = null;
      continue;
    }
    m.meter = isUser(m, a)
      ? { v: Math.min(1, sh.t / SHOT_TIME), zone: [(SWEET - 0.09) / SHOT_TIME, (SWEET + 0.09) / SHOT_TIME] }
      : m.meter;
    if (sh.release != null && sh.t >= sh.release) release(m, a);
    else if (sh.t >= SHOT_TIME) release(m, a);
  }
  if (!m.user?.ai.shot) m.meter = null;
}

function release(m, a) {
  const S = m.s;
  const { f } = m;
  const sh = a.ai.shot;
  a.ai.shot = null;
  m.meter = null;
  const rx = rimX(m, a.side);
  const dRim = Math.hypot(rx - a.x, f.cz - a.z);
  const three = dRim > m.size.threeR || (Math.abs(a.z - f.cz) >= m.size.threeCorner && dRim > 3.5 * m.k);
  const r = dRim / m.k; // how far out, on this size of court
  let base = dRim < 1.3 ? 0.74 : r < 3 ? 0.5 : r < 4.6 ? 0.42 : r < 6.5 ? 0.32 : 0.1;
  const skill = 0.72 + ((stat(a, 'ACC') + stat(a, 'CLU') * 0.5) / 150) * 0.56;
  // anywhere in the green is a good release; layups are forgiving
  const off = Math.max(0, Math.abs(sh.t - SWEET) - (sh.user ? 0.05 : 0));
  const q = Math.max(clamp(1 - off / 0.34, 0, 1), dRim < 1.3 ? 0.7 : 0);
  if (sh.user && dRim >= 1.3) {
    const early = sh.t < SWEET;
    m.say(off < 0.05 ? 'PERFECT!' : off < 0.13 ? 'GOOD' : early ? 'TOO EARLY' : 'TOO LATE', 0.6);
  }
  base *= skill * (0.45 + 0.65 * q);
  // contested?
  const def = nearest(m.team(other(a.side)), a.x, a.z);
  const dd = def ? dist(def, a) : 9;
  if (def && dd < 1.0 && def.y > 0.25) {
    const pBlock = clamp(
      0.22 + (stat(def, 'HGT') - stat(a, 'HGT')) / 200 + (stat(def, 'AGI') - 50) / 300,
      0.08,
      0.45,
    );
    if (m.rng() < pBlock) {
      const b = m.ball;
      b.owner = null;
      b.y = 2.0;
      b.vx = -dirOf(a.side) * (2 + m.rng() * 2);
      b.vz = (m.rng() - 0.5) * 5;
      b.vy = 1;
      b.last = def;
      a.noTouch = 0.5;
      m.emit({
        side: def.side,
        type: 'block',
        actor: def.id,
        victim: a.id,
        text: `REJECTED! ${def.name} blocks ${a.name}!`,
      });
      m.say('BLOCKED!', 1.2);
      S.shotClock = SHOT_CLOCK;
      return;
    }
  }
  if (dd < 1.0) base *= 0.65;
  else if (dd < 1.6) base *= 0.85;
  const made = m.rng() < clamp(base, 0.03, 0.95);
  const b = m.ball;
  b.owner = null;
  b.x = a.x + Math.sin(a.rot) * 0.2;
  b.z = a.z + Math.cos(a.rot) * 0.2;
  b.y = 1.5 + a.y;
  const time = 0.55 + (dRim / m.v) * 0.07;
  // aim a touch short / long / wide on a miss
  const miss = made ? 0 : 0.28 + m.rng() * 0.2;
  const ang = m.rng() * Math.PI * 2;
  lob(m, rx + Math.cos(ang) * miss, m.size.rimY + 0.05, f.cz + Math.sin(ang) * miss, time);
  b.last = a;
  a.noTouch = 0.4;
  const assist =
    S.lastPass && S.lastPass.side === a.side && m.t - S.lastPass.t < 5 && S.lastPass.actor !== a
      ? S.lastPass.actor
      : null;
  S.flight = { shooter: a, side: a.side, made, three, land: m.t + time, assist };
  S.shotClock = SHOT_CLOCK;
}

/** The ball arriving at the rim. */
function flight(m) {
  const S = m.s;
  const fl = S.flight;
  if (!fl || m.t < fl.land) return;
  S.flight = null;
  const b = m.ball;
  const a = fl.shooter;
  if (fl.made) {
    const pts = fl.three ? 3 : 2;
    m.addScore(fl.side, pts);
    b.x = rimX(m, fl.side);
    b.z = m.f.cz;
    b.y = m.size.rimY - 0.1;
    b.vx = b.vz = 0;
    b.vy = -1.5;
    m.emit({
      side: fl.side,
      type: fl.three ? 'three' : 'bucket',
      actor: a.id,
      assist: fl.assist ? fl.assist.id : null,
      points: pts,
      text: fl.three
        ? `${a.name} from DOWNTOWN... BANG! Three points!`
        : `${a.name} scores!${fl.assist ? ` Nice dish by ${fl.assist.name}.` : ''}`,
    });
    m.say(fl.three ? '3 POINTS!' : '2 POINTS', 1.3);
    S.phase = 'score';
    S.wait = 1.3;
    S.lastPass = null;
    S.after = () => sideOut(m, other(fl.side), rimX(m, fl.side), true);
  } else {
    // clank: off the rim for a rebound
    const d = dirOf(fl.side);
    b.vx = -d * (1.2 + m.rng() * 2.6) * m.v;
    b.vz = (m.rng() - 0.5) * 5 * m.v;
    b.vy = 1.8 + m.rng() * 2;
    if (a.isPlayer || m.rng() < 0.4)
      m.emit({
        side: fl.side,
        type: 'brick',
        actor: a.id,
        text: `${a.name} shoots... no good. Rebound!`,
        minor: true,
      });
    S.rebound = true;
  }
}

function steal(m, a, c) {
  a.cool = 0.8;
  if (!c || dist(a, c) > 1.1 || c.ai.shot) {
    a.stun = 0.3;
    return;
  }
  const S = m.s;
  if (m.rng() < 0.2) {
    m.emit({
      side: c.side,
      type: 'foul',
      actor: a.id,
      text: `Reach-in foul on ${a.name}. ${m.names[c.side]} ball.`,
      minor: true,
    });
    m.say('FOUL!', 1.1);
    sideOut(m, c.side, c.x);
    S.shotClock = Math.max(S.shotClock, 10);
    return;
  }
  const p = clamp(0.2 + (stat(a, 'AGI') + stat(a, 'HND') - stat(c, 'BCL') * 2) / 220, 0.08, 0.45);
  if (m.rng() < p) {
    const b = m.ball;
    b.owner = null;
    b.y = 0.5;
    b.vx = Math.sin(a.rot) * -2 + (a.x - c.x) * 2;
    b.vz = (a.z - c.z) * 2;
    b.vy = 1.5;
    b.last = a;
    c.noTouch = 0.6;
    m.emit({
      side: a.side,
      type: 'steal',
      actor: a.id,
      victim: c.id,
      text: `${a.name} picks ${c.name}'s pocket! Steal!`,
      minor: !a.isPlayer,
    });
    m.say('STEAL!', 1);
  } else a.stun = 0.35;
}

/** Is a teammate's pass on its way to this kid? */
const incoming = (m, a) => !m.ball.owner && !!m.s.pass && m.s.pass.to === a;
/** Who your pass would go to right now. */
const passMate = (m, u) => passTarget(m, u, aimOf(m, u));

/** Can you ask for the ball? */
function canCall(m) {
  const c = m.ball.owner;
  return !!c && c !== m.user && c.side === m.userSide;
}

function handleUser(m, dt, acts) {
  const u = m.user;
  if (!u) return;
  const S = m.s;
  const b = m.ball;
  for (const act of acts) {
    if (act === 'shoot-up') {
      // letting go shoots; after a quick tap you get to press again instead
      if (b.owner === u && u.ai.shot && u.ai.shot.t > 0.18) release(m, u);
    } else if (S.phase === 'inbound' && S.inbound.taker === u) {
      if (act === 'pass') {
        if (S.inbound.ready) inboundPass(m, u, aimOf(m, u));
        else keepPress(m, act, 1.5);
      }
    } else if (b.owner === u) {
      if (u.ai.shot) {
        if (act === 'shoot' && u.ai.shot.t > 0.08) release(m, u);
      } else if (act === 'pass') {
        const t = passMate(m, u);
        if (t) pass(m, u, t);
      } else if (act === 'shoot') {
        if (u.y > 0) keepPress(m, act);
        else startShot(m, u, true);
      }
    } else if (incoming(m, u) && (act === 'pass' || act === 'shoot')) {
      keepPress(m, act, 0.8); // catch and shoot, or a quick touch pass
    } else if (act === 'pass') {
      if (canCall(m)) callFor(m);
    } else if (act === 'shoot' && S.phase !== 'inbound' && !canCall(m)) defend(m, u);
  }
  m.tags.clear();
  if (b.owner === u && !u.ai.shot) {
    const t = passMate(m, u);
    if (t) m.tags.set(t, '🎯');
  } else if (calling(m)) m.tags.set(u, '✋');
  if (S.phase === 'inbound' && S.inbound.taker === u) return;
  if (u.ai.shot || u.stun > 0) return;
  if (incoming(m, u) && assisted(m, u)) {
    meetPass(m, u);
    return;
  }
  steerUser(m, u, b.owner === u ? 0.9 : 1);
}

/** Without the ball: reach in when you're right on the dribbler, otherwise jump (block, rebound). */
function defend(m, u) {
  if (u.stun > 0 || u.y > 0) {
    keepPress(m, 'shoot');
    return;
  }
  const c = m.ball.owner;
  if (c && c.side !== u.side && !c.ai.shot && dist(u, c) <= 1.15) {
    if (u.cool > 0) keepPress(m, 'shoot');
    else steal(m, u, c);
    return;
  }
  u.vy = 3.8 + stat(u, 'HGT') / 60;
  u.y = 0.01;
}

/** Nobody dribbles over the line by accident: only you, sprinting, can carry the ball out. */
function keepInBounds(m) {
  const a = m.ball.owner;
  if (!a || (isUser(m, a) && a.sprint)) return;
  const { f } = m;
  a.x = clamp(a.x, f.cx - f.L / 2 + 0.1, f.cx + f.L / 2 - 0.1);
  a.z = clamp(a.z, f.cz - f.W / 2 + 0.1, f.cz + f.W / 2 - 0.1);
}

// AI
function ai(m, dt) {
  const { f } = m;
  const S = m.s;
  const b = m.ball;
  const owner = b.owner;
  const off = owner ? owner.side : S.off;
  // loose ball: the two nearest on each team go get it
  const chasers = new Set();
  if (!owner && !(S.flight && S.flight.made)) {
    for (const side of ['home', 'away']) {
      const sorted = m
        .team(side)
        .filter((a) => !isUser(m, a)) // you decide for yourself
        .sort((x, y) => dist(x, b) - dist(y, b));
      chasers.add(sorted[0]);
      if (dist(sorted[1] || sorted[0], b) < 4 * m.k) chasers.add(sorted[1]);
    }
  }
  // left your man alone with the ball? the closest teammate steps over
  let helper = null;
  if (owner && m.user && owner.side !== m.userSide && dist(m.user, owner) > 2.5) {
    const guard = m.team(m.userSide).find((a) => !isUser(m, a) && a.mark === owner);
    if (!guard) helper = nearest(m.team(m.userSide), owner.x, owner.z, m.user);
  }
  for (const a of m.actors) {
    if (isUser(m, a)) continue;
    if (S.phase === 'inbound' && S.inbound && S.inbound.taker === a) continue;
    if (a.ai.shot) continue;
    a.ai.receive = Math.max(0, (a.ai.receive || 0) - dt);
    const rx = rimX(m, a.side);
    const ownRim = rimX(m, other(a.side));
    const d = dirOf(a.side);
    if (owner === a) {
      carrierAI(m, a, dt);
      continue;
    }
    if (a.ai.receive > 0 && !owner) {
      meetPass(m, a);
      continue;
    }
    if (chasers.has(a) && !owner) {
      const t = Math.min(0.4, dist(a, b) / (8 * m.v));
      go(a, b.x + b.vx * t, b.z + b.vz * t, 1.3);
      continue;
    }
    if (off === a.side) {
      // run the offense: spread to your spot, cut to the rim now and then
      a.ai.cut = (a.ai.cut || 0) - dt;
      if (a.ai.cut < -4 && m.rng() < dt * 0.4) a.ai.cut = 1.2;
      const sx = a.ai.cut > 0 ? 1.2 : a.spot[0];
      const sz = a.ai.cut > 0 ? a.spot[1] * 0.3 : a.spot[1];
      go(a, rx - d * sx, f.cz + sz, a.ai.cut > 0 ? 1.2 : Math.abs(a.x - rx) > 8 * m.k ? 1.25 : 0.8);
    } else {
      // man-to-man: between your man and the rim
      const man =
        a === helper
          ? owner
          : a.mark && m.actors.includes(a.mark)
            ? a.mark
            : nearest(m.team(other(a.side)), a.x, a.z);
      if (!man) continue;
      const gap = S.phase === 'inbound' ? 2.2 : owner === man ? 0.85 : 1.3;
      const vx = ownRim - man.x;
      const vz = f.cz - man.z;
      const vl = Math.hypot(vx, vz) || 1;
      go(a, man.x + (vx / vl) * gap, man.z + (vz / vl) * gap, Math.abs(a.x - man.x) > 4 * m.k ? 1.25 : 1);
      if (owner === man && a.cool <= 0 && dist(a, man) < 0.95) {
        const rate = 0.14 + (stat(a, 'AGI') + stat(a, 'HND') - 100) / 400;
        if (m.rng() < dt * rate) steal(m, a, man);
        else a.cool = 0.2;
      }
    }
  }
}

function carrierAI(m, a, dt) {
  const { f } = m;
  const S = m.s;
  const rx = rimX(m, a.side);
  const d = dirOf(a.side);
  const dRim = Math.hypot(rx - a.x, f.cz - a.z);
  const def = nearest(m.team(other(a.side)), a.x, a.z);
  const open = def ? dist(def, a) : 9;
  if (calling(m) && a.side === m.userSide && a.y === 0 && dist(a, m.user) > 1.2) {
    // you called for it: as soon as there's a lane, or after a moment anyway
    if (!laneBlocked(m, a, m.user, a.side, 0.6) || m.call - m.t < 1.5) {
      pass(m, a, m.user);
      return;
    }
  }
  a.ai.t = (a.ai.t || 0) - dt;
  if (a.ai.t <= 0 && a.y === 0) {
    a.ai.t = 0.35 + m.rng() * 0.35;
    const inRange = dRim < 6.2 * m.k && (a.x - rx) * d < 0.6;
    if (
      inRange &&
      (dRim < 1.4 || (open > 1.6 && m.rng() < 0.35 + stat(a, 'CLU') / 400) || S.shotClock < 3.5)
    ) {
      startShot(m, a);
      return;
    }
    if (m.rng() < (open < 1.2 ? 0.5 : 0.25)) {
      const t = passTarget(m, a, null);
      if (t && dist(t, a) > 1.5 && !laneBlocked(m, a, t, a.side, 0.55)) {
        pass(m, a, t);
        return;
      }
    }
  }
  // drive to the hoop, going around the defender
  let tz = f.cz;
  if (def && open < 1.8 && (def.x - a.x) * d > 0) tz = a.z + (a.z >= def.z ? 1.5 : -1.5);
  const far = Math.abs(a.x - rx) > 8 * m.k;
  go(
    a,
    rx - d * (far ? 4.5 * m.k : 0.9),
    clamp(tz, f.cz - f.W / 2 + 0.5, f.cz + f.W / 2 - 0.5),
    far && a.stamina > 0.4 ? 1.3 : 0.85,
  );
}

function pickups(m) {
  const S = m.s;
  const b = m.ball;
  if (b.owner || (S.flight && m.t < S.flight.land)) return;
  let best = null;
  let bd = Infinity;
  for (const a of m.actors) {
    if (a.noTouch > 0 || a.stun > 0) continue;
    // teammates leave a pass to the kid it's meant for
    if (S.pass && S.pass.side === a.side && S.pass.to !== a && m.t < S.pass.land + 0.4) continue;
    const r = S.pass && S.pass.to === a ? 0.7 : 0.5;
    const dd = Math.hypot(b.x - a.x, b.z - a.z);
    if (dd < r && b.y < 2.0 + a.y && dd < bd) {
      // a pass going by: one try to snag it
      if (S.pass && S.pass.side !== a.side) {
        if (S.pass.safe && m.t < S.pass.land + 0.3) continue;
        if (m.rng() > 0.12 + (stat(a, 'HND') - 50) / 250) {
          a.noTouch = 0.35;
          continue;
        }
      }
      best = a;
      bd = dd;
    }
  }
  if (!best) return;
  const a = best;
  const p = S.pass;
  if (p && p.side === a.side && p.from !== a) S.lastPass = { actor: p.from, side: a.side, t: m.t };
  else if (p && p.side !== a.side) {
    m.emit({
      side: a.side,
      type: 'steal',
      actor: a.id,
      victim: p.from.id,
      text: `Picked off! ${a.name} jumps the passing lane.`,
      minor: !a.isPlayer,
    });
    S.lastPass = null;
  } else S.lastPass = null;
  if (S.rebound) {
    S.rebound = false;
    if (a.isPlayer)
      m.emit({
        side: a.side,
        type: 'rebound',
        actor: a.id,
        text: `${a.name} grabs the rebound!`,
        minor: true,
      });
  }
  S.pass = null;
  if (S.off !== a.side) S.shotClock = SHOT_CLOCK;
  S.off = a.side;
  give(m, a);
  a.ai.receive = 0;
}

function checkOut(m) {
  const { f } = m;
  const b = m.ball;
  const x = b.owner ? b.owner.x : b.x;
  const z = b.owner ? b.owner.z : b.z;
  const outX = Math.abs(x - f.cx) > f.L / 2 + 0.05;
  const outZ = Math.abs(z - f.cz) > f.W / 2 + 0.05;
  if (!outX && !outZ) return;
  if (!b.owner && b.y > 2.6) return; // still in the air
  const last = b.owner || b.last;
  const side = last ? other(last.side) : 'home';
  m.say('OUT OF BOUNDS', 1);
  m.emit({ side, type: 'out', text: `Out of bounds. ${m.names[side]} ball.`, minor: true });
  sideOut(m, side, x, outX && !outZ);
}

function hintFor(m) {
  const S = m.s;
  const u = m.user;
  if (!u) return '';
  if (S.phase === 'inbound' && S.inbound && S.inbound.taker === u)
    return 'Inbound: aim with {move}, {pass} to pass to 🎯';
  if (m.ball.owner === u) {
    if (u.ai.shot) return 'Let go in the green!';
    return 'Hold {shoot}, let go in the green to shoot · {pass} pass to 🎯 · {sprint} sprint';
  }
  if (incoming(m, u)) return 'Here it comes! Press {shoot} or {pass} now to catch and shoot, or pass it on';
  if (canCall(m)) return 'Get open and press {pass} to call for the ball · {sprint} sprint';
  return '{shoot} steal / jump to block or rebound · {sprint} sprint';
}
