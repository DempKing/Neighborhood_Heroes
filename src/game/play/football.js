// Playable flag football (7v7): snap, pass routes, throws with catches, drops and
// interceptions, handoffs, flag pulls, the rush count, out of bounds, downs
// (4 tries to cross midfield, then 4 more to score), touchdowns, extra points,
// safeties and two halves.
import {
  assisted,
  callFor,
  calling,
  clamp,
  dirOf,
  dist,
  face,
  fmtClock,
  give,
  go,
  isUser,
  keepPress,
  lead,
  lob,
  moveActors,
  moveBall,
  nearest,
  other,
  passToUser,
  stat,
  steerUser,
  stickOf,
  stop,
} from './core.js';

const HALF = 100; // seconds of game clock per half (shown as 20:00)
const RUSH_WAIT = 2; // "one Mississippi, two Mississippi"

const ROUTES = {
  go: [[5.8, 0]],
  slant: [
    [1.0, 0],
    [4.2, -2.6],
  ],
  out: [
    [2.6, 0],
    [2.6, 2.6],
  ],
  curl: [
    [3.6, 0],
    [2.9, -0.5],
  ],
  post: [
    [2.4, 0],
    [6.2, -2.6],
  ],
  corner: [
    [2.4, 0],
    [5.6, 2.6],
  ],
};

export const footballRules = {
  init(m) {
    const { f } = m;
    m.ball.g = 9.8;
    m.ball.bounce = 0.35;
    m.ball.friction = 2.5 / m.v;
    m.gl = f.L / 2 - m.size.endZone;
    m.bounds = {
      minX: f.cx - f.L / 2 - 1,
      maxX: f.cx + f.L / 2 + 1,
      minZ: f.cz - f.W / 2 - 1.2,
      maxZ: f.cz + f.W / 2 + 1.2,
    };
    m.s = { phase: 'huddle', half: 1, clock: 0, wait: 0, off: 'home', los: 0, down: 1, gain: 0, play: null };
    m.emit({
      side: null,
      type: 'start',
      t: '20:00',
      text: `Kickoff time! ${m.names.home} vs ${m.names.away}. Flags on!`,
      minor: true,
    });
    newDrive(m, 'home');
  },
  /** What the two action buttons do right now (null hides a button). */
  labels(m) {
    const S = m.s;
    const u = m.user;
    const P = S.play;
    if (S.phase === 'presnap' || S.phase === 'huddle')
      return { pass: null, shoot: userSnaps(m) ? 'HIKE' : null };
    if (!P || !u) return { pass: null, shoot: null };
    if (canThrow(m, u)) return { pass: 'THROW', shoot: canHandOff(m, u) ? 'HAND OFF' : null };
    if (m.ball.owner === u) return { pass: null, shoot: 'JUKE' };
    if (canCall(m)) return { pass: 'CALL', shoot: null };
    const theirs = m.ball.owner ? m.ball.owner.side !== m.userSide : m.userSide !== S.off;
    return { pass: null, shoot: theirs ? 'FLAG' : null };
  },
  progress: (m) => Math.min(1, ((m.s.half - 1) * HALF + Math.min(HALF, m.s.clock)) / (2 * HALF)),
  update(m, dt, acts) {
    const S = m.s;
    if (S.phase === 'live' || S.phase === 'huddle' || S.phase === 'dead') S.clock += dt;
    else if (S.phase === 'presnap') S.clock += dt * 0.5;
    m.clock = fmtClock((HALF - Math.min(HALF, S.clock)) * 12);
    m.period = S.half === 1 ? '1st half' : '2nd half';
    if (S.phase === 'td' || S.phase === 'dead' || S.phase === 'break' || S.phase === 'over') {
      S.wait -= dt;
      for (const a of m.actors) {
        if (a.pose !== 'cheer') stop(a);
      }
      moveActors(m, dt, m.bounds);
      moveBall(m, dt);
      if (S.wait <= 0) {
        for (const a of m.actors) a.pose = null;
        const fn = S.after;
        S.after = null;
        if (fn) fn();
      }
      m.hint = '';
      return;
    }
    if (S.phase === 'huddle' || S.phase === 'presnap') {
      lineUp(m, dt, acts);
      moveActors(m, dt, m.bounds);
      holdBall(m);
      m.hint = hintFor(m);
      return;
    }
    livePlay(m, dt, acts);
    m.hint = hintFor(m);
  },
};

const goalLine = (m, side) => m.f.cx + dirOf(side) * m.gl; // the line `side` scores at
const ydLine = (m, side, x) => Math.round(((x - goalLine(m, other(side))) * dirOf(side)) / m.size.yard); // yards from own goal

function newDrive(m, side, x = null) {
  const S = m.s;
  S.off = side;
  const d = dirOf(side);
  S.los = x != null ? x : goalLine(m, other(side)) + d * 10 * m.size.yard;
  S.down = 1;
  S.gain = (S.los - m.f.cx) * d < -0.01 ? m.f.cx : goalLine(m, side);
  huddle(m);
}

function huddle(m) {
  const S = m.s;
  S.phase = 'huddle';
  S.wait = 1.6;
  S.play = null;
  S.lunge = null;
  m.targets = null;
  m.tags.clear();
  const off = S.off;
  const d = dirOf(off);
  const offense = m.team(off);
  const defense = m.team(other(off));
  // offense spots
  const qb = offense.find((a) => a.pos === 'QB') || offense[0];
  const rb = offense.find((a) => a.pos === 'RB' && a !== qb);
  const rest = offense.filter((a) => a !== qb && a !== rb);
  const center = rest.find((a) => a.pos === 'LB') || rest[rest.length - 1];
  const wide = rest.filter((a) => a !== center);
  const zs = [-4.8, 4.8, -2.6, 2.6, -1.4, 1.4];
  const spot = (a, back, z) => {
    a.ai.spot = { x: S.los - d * back, z: m.f.cz + z * m.k };
    a.ai.role = null;
  };
  spot(qb, 1.3, 0);
  qb.ai.role = 'qb';
  if (rb) {
    spot(rb, 1.8, 0.9);
    rb.ai.role = 'rb';
  }
  if (center) {
    spot(center, 0.15, 0);
    center.ai.role = 'rec';
    center.ai.route = [
      [1.4, 0],
      [1.4, m.rng() < 0.5 ? -1.6 : 1.6],
    ];
  }
  wide.forEach((a, i) => {
    spot(a, a.pos === 'WR' ? 0.15 : 0.4, zs[i] ?? (i - 2) * 1.2);
    a.ai.role = 'rec';
    const names = Object.keys(ROUTES);
    a.ai.route = ROUTES[names[Math.floor(m.rng() * names.length)]];
  });
  if (rb) rb.ai.route = [[0.4, 3 * (m.rng() < 0.5 ? -1 : 1)]];
  // defense: man coverage, one rusher, one safety
  const receivers = [...wide, center, rb].filter(Boolean);
  const pool = defense.slice();
  const take = (pred) => {
    const i = pool.findIndex(pred);
    return i >= 0 ? pool.splice(i, 1)[0] : pool.shift();
  };
  const rusher = take((a) => a.pos === 'LB');
  const safety = pool.length > receivers.length - 1 ? take((a) => a.pos === 'QB') : null;
  for (const a of defense) a.ai.cover = null;
  if (rusher) {
    rusher.ai.role = 'rush';
    rusher.ai.spot = { x: S.los + d * 1.8 * m.k, z: m.f.cz + 0.3 };
  }
  if (safety) {
    safety.ai.role = 'safety';
    safety.ai.spot = { x: S.los + d * 4.6 * m.k, z: m.f.cz };
  }
  for (const r of receivers) {
    if (!pool.length) break;
    const pref = r.pos === 'WR' ? (a) => a.pos === 'DB' : () => true;
    const c = take(pref);
    c.ai.role = 'cover';
    c.ai.cover = r;
    c.ai.spot = { x: r.ai.spot.x + d * 1.4 * m.v, z: r.ai.spot.z };
  }
  for (const a of pool) {
    a.ai.role = 'safety';
    a.ai.spot = { x: S.los + d * 3.4 * m.k, z: m.f.cz + (m.rng() - 0.5) * 4 * m.k };
  }
  // ball to the center
  give(m, center || qb);
  m.ball.owner = null;
  m.ball.held = true;
  // a run play now and then (more of them when you're the running back)
  S.call = !isUser(m, qb) && rb && m.rng() < (isUser(m, rb) ? 0.38 : 0.28) ? 'run' : 'pass';
  S.read = receivers[Math.floor(m.rng() * receivers.length)] || null;
  m.emit({
    side: off,
    type: 'down',
    text: `${ordinal(S.down)} & ${S.gain === m.f.cx ? 'midfield' : 'goal'} for the ${m.names[off]} at their own ${clamp(ydLine(m, off, S.los), 0, 100)}.`,
    minor: true,
  });
}

function holdBall(m) {
  const S = m.s;
  const b = m.ball;
  b.x = S.los;
  b.z = m.f.cz;
  b.y = 0.15;
  b.vx = b.vy = b.vz = 0;
}

/** Do you call the snap? (only as the quarterback) */
const userSnaps = (m) => !!m.user && m.userSide === m.s.off && m.user.ai.role === 'qb';

function lineUp(m, dt, acts) {
  const S = m.s;
  for (const a of m.actors) {
    const sp = a.ai.spot;
    if (!sp) continue;
    if (go(a, sp.x, sp.z, 1) < 0.15) {
      stop(a);
      face(a, a.x + dirOf(a.side) * 5, a.z);
    }
  }
  S.wait -= dt;
  if (S.phase === 'huddle' && S.wait <= 0) {
    S.phase = 'presnap';
    S.wait = 1.0;
  }
  // nobody snaps until both teams are lined up (long walks after a change of sides)
  const set = S.wait < -4 || m.actors.every((a) => !a.ai.spot || dist(a, a.ai.spot) < 0.5);
  if (userSnaps(m)) {
    if (acts.includes('shoot')) {
      if (set) snap(m);
      else keepPress(m, 'shoot', 6); // hiked early: it goes as soon as everybody is ready
    } else if (S.wait < -10) snap(m);
  } else if (S.phase === 'presnap' && S.wait <= 0 && set) snap(m);
}

function snap(m) {
  const S = m.s;
  const off = S.off;
  const offense = m.team(off);
  const qb = offense.find((a) => a.ai.role === 'qb');
  for (const a of m.actors) {
    a.ai.wp = 0;
    a.ai.start = { x: a.x, z: a.z };
    a.ai.react = 0.15 + (100 - stat(a, 'IQ')) / 400;
    a.ai.hold = null;
    a.ai.juke = 0;
  }
  give(m, qb);
  S.phase = 'live';
  S.play = { t: 0, thrown: false, pass: null, carrier: qb, qb, crossed: false, start: S.los };
  m.say('HIKE!', 0.7);
}

// Live play
function livePlay(m, dt, acts) {
  const S = m.s;
  const P = S.play;
  P.t += dt;
  const b = m.ball;
  userInput(m, dt, acts);
  if (S.phase !== 'live') return; // you just pulled the flag
  ai(m, dt);
  moveActors(m, dt, m.bounds);
  if (b.owner) {
    const o = b.owner;
    const fx = Math.sin(o.rot);
    const fz = Math.cos(o.rot);
    b.x = o.x + fx * 0.25;
    b.z = o.z + fz * 0.25 + 0.05;
    b.y = 0.85;
  } else moveBall(m, dt);
  if (P.pass && m.t >= P.pass.land) resolveCatch(m);
  if (b.owner) runnerChecks(m, dt);
  else if (!P.pass && b.y <= b.r + 0.02) {
    // a loose ball on the ground is dead (no fumbles in flag)
    deadBall(m, P.start, 'Incomplete.', true);
  }
}

const canThrow = (m, u) => {
  const P = m.s.play;
  return !!P && !!u && m.ball.owner === u && u === P.qb && !P.crossed && !P.thrown;
};
const backOf = (m, qb) => m.team(qb.side).find((a) => a.ai.role === 'rb');
const canHandOff = (m, qb) => {
  const rb = backOf(m, qb);
  return !!rb && dist(rb, qb) <= 3 * m.k;
};

/** You're out running a route: can the quarterback still throw it to you? */
function canCall(m) {
  const S = m.s;
  const P = S.play;
  const u = m.user;
  return !!P && !!u && m.userSide === S.off && u !== P.qb && m.ball.owner === P.qb && !P.thrown && !P.crossed;
}

function userInput(m, dt, acts) {
  const S = m.s;
  const P = S.play;
  const b = m.ball;
  const u = m.user;
  if (!u) return;
  // your receivers, numbered from the top of the screen to the bottom: press the number (or tap it) to throw
  if (canThrow(m, u)) {
    if (!m.targets)
      m.targets = receiversOf(m, u)
        .sort((p, q) => p.z - q.z)
        .map((a, i) => ({ n: i + 1, a }));
    for (const t of m.targets) t.open = openOf(m, t.a) > 1.3;
  } else m.targets = null;
  const best = m.targets ? pickTarget(m, u, stickOf(m)) : null;
  m.tags.clear();
  for (const t of m.targets || []) m.tags.set(t.a, t.a === best ? `🎯${t.n}` : `${t.n}`);
  if (calling(m) && canCall(m)) m.tags.set(u, '✋');
  // on defense: the kid you're supposed to cover
  if (m.userSide !== S.off && u.ai.role === 'cover' && u.ai.cover && b.owner === P.qb && !P.crossed)
    m.tags.set(u.ai.cover, '👀');
  for (const act of acts) {
    if (canThrow(m, u)) {
      const num = act.startsWith('throw:') ? m.targets?.find((t) => t.n === +act.slice(6)) : null;
      if (num) throwTo(m, u, num.a);
      else if (act === 'pass' && best) throwTo(m, u, best);
      // (a double tap on the snap isn't a handoff)
      else if (act === 'shoot' && P.t > 0.3) handoff(m, u);
    } else if (b.owner === u) {
      if (act !== 'shoot') continue;
      if (u.cool > 0) keepPress(m, act);
      else juke(m, u);
    } else if (m.userSide === S.off && !P.pick) {
      // a teammate has it, or it's on the way to you: a juke pressed early waits for the catch
      if (act === 'shoot' && P.pass) keepPress(m, act);
      else if (act === 'pass' && canCall(m)) callFor(m);
    } else if (act === 'shoot' && b.owner && b.owner.side !== u.side) {
      if (u.cool > 0 || u.stun > 0) keepPress(m, act);
      else if (dist(u, b.owner) <= 1.05 * m.v) pullFlag(m, u, b.owner, true);
      else if (dist(u, b.owner) < 1.7 * m.v) {
        S.lunge = { who: u, t: 0.32 }; // dive for it
        u.cool = 0.6;
      }
      if (S.phase !== 'live') return;
    }
  }
  if (!canThrow(m, u)) m.targets = null;
  const L = S.lunge;
  if (L) {
    const c = b.owner;
    L.t -= dt;
    if (L.who !== u || !c || c.side === u.side) S.lunge = null;
    else {
      const d = dist(u, c) || 1;
      u.vx = ((c.x - u.x) / d) * 7 * m.v;
      u.vz = ((c.z - u.z) / d) * 7 * m.v;
      if (d < 1) {
        S.lunge = null;
        pullFlag(m, u, c, true);
      } else if (L.t <= 0) {
        S.lunge = null;
        u.stun = 0.12;
      }
      return;
    }
  }
  if (u.stun > 0) return;
  if (P.pass && P.pass.to === u && assisted(m, u)) {
    go(u, P.pass.x, P.pass.z, 1.3);
    return;
  }
  // until you steer, you run the route the coach drew up
  if (stickOf(m)) P.steered = true;
  const route = m.userSide === S.off && !P.pick && b.owner === P.qb && u !== P.qb && !P.crossed;
  if (route && !P.steered && u.ai.route) runRoute(m, u);
  else steerUser(m, u, b.owner === u ? 0.95 : 1);
}

const receiversOf = (m, qb) =>
  m.team(qb.side).filter((a) => a !== qb && (a.ai.role === 'rec' || a.ai.role === 'rb'));

function pickTarget(m, qb, stick) {
  const recs = receiversOf(m, qb);
  let best = null;
  let bs = -Infinity;
  for (const r of recs) {
    const dx = r.x - qb.x;
    const dz = r.z - qb.z;
    const dd = Math.hypot(dx, dz) || 1;
    let s;
    if (stick) s = ((dx * stick.x + dz * stick.z) / dd) * 3 - dd / (14 * m.k);
    else {
      const downfield = (r.x - m.s.los) * dirOf(qb.side);
      s = Math.min(3, openOf(m, r)) * 0.8 + clamp(downfield / (2 * m.k), -1.5, 2.5);
      if (r === m.s.read) s += 1.1; // the kid this play was drawn up for
      if (r.ai.role === 'rb') s -= 1; // the safe little pass is the last choice
    }
    if (isUser(m, r) && !isUser(m, qb)) s += calling(m) ? 4 : 0.5; // the quarterback looks for you
    if (m.tags.has(r)) s += 0.4; // don't flicker between two equally good kids
    if (s > bs) {
      bs = s;
      best = r;
    }
  }
  return best;
}

const openOf = (m, a) => {
  const o = nearest(m.team(other(a.side)), a.x, a.z);
  return o ? dist(a, o) : 9;
};

function throwTo(m, qb, r) {
  const S = m.s;
  const P = S.play;
  const d = dist(qb, r);
  const time = clamp(0.3 + d / (12 * m.v), 0.35, 1.3 * m.v);
  const p = lead(r, time);
  const err = 0.15 + ((100 - stat(qb, 'ACC')) / 100) * 0.9 + (openOf(m, qb) < 1 ? 0.4 : 0);
  p.x += (m.rng() - 0.5) * err;
  p.z += (m.rng() - 0.5) * err;
  const b = m.ball;
  b.x = qb.x;
  b.z = qb.z;
  b.y = 1.4;
  lob(m, p.x, 1.0, p.z, time);
  b.last = qb;
  P.thrown = true;
  P.pass = { qb, to: r, land: m.t + time, x: p.x, z: p.z };
  P.carrier = null;
  face(qb, p.x, p.z);
  r.ai.catchSpot = p;
  m.tags.clear();
  passToUser(m, r);
}

function handoff(m, qb) {
  const S = m.s;
  const P = S.play;
  const rb = backOf(m, qb);
  if (!rb || dist(rb, qb) > 3 * m.k || P.crossed) return;
  give(m, rb);
  P.carrier = rb;
  P.thrown = true; // no more passes after a handoff in this game
}

function juke(m, a) {
  a.cool = 1.6;
  a.ai.juke = isUser(m, a) ? 0.45 : 0.22;
  // cut away from the closest defender
  const o = nearest(m.team(other(a.side)), a.x, a.z);
  const sx = Math.cos(a.rot);
  const sz = -Math.sin(a.rot);
  const k = o && (o.x - a.x) * sx + (o.z - a.z) * sz > 0 ? -3.4 * m.v : 3.4 * m.v;
  a.vx += sx * k;
  a.vz += sz * k;
  m.say('JUKE!', 0.6);
}

function resolveCatch(m) {
  const S = m.s;
  const P = S.play;
  const pass = P.pass;
  P.pass = null;
  const b = m.ball;
  const r = pass.to;
  const rd = Math.hypot(r.x - b.x, r.z - b.z);
  const def = nearest(m.team(other(r.side)), b.x, b.z);
  const dd = def ? Math.hypot(def.x - b.x, def.z - b.z) : 9;
  if (def && dd < 0.75 && dd < rd - (isUser(m, r) ? 0.35 : 0.15)) {
    if (m.rng() < 0.32 + (stat(def, 'HND') - 50) / 200) {
      give(m, def);
      P.carrier = def;
      P.pick = def;
      m.emit({
        side: def.side,
        type: 'pick',
        actor: def.id,
        qb: pass.qb.id,
        text: `INTERCEPTED by ${def.name}!`,
      });
      m.say('INTERCEPTION!', 1.6);
      return;
    }
    m.emit({
      side: def.side,
      type: 'breakup',
      actor: def.id,
      text: `Knocked away by ${def.name}! Incomplete.`,
      minor: !def.isPlayer,
    });
    deadBall(m, P.start, 'Incomplete.', true);
    return;
  }
  if (rd < 1.4) {
    const p = clamp(0.8 + (stat(r, 'HND') - 50) / 180 - (dd < 1.1 ? 0.2 : 0), 0.3, 0.96);
    if (m.rng() < p) {
      give(m, r);
      P.carrier = r;
      P.caught = { qb: pass.qb };
      if (r.isPlayer || m.rng() < 0.5)
        m.emit({
          side: r.side,
          type: 'catch',
          actor: r.id,
          text: `${pass.qb.name} finds ${r.name}. Caught!`,
          minor: true,
        });
      return;
    }
    deadBall(m, P.start, `Dropped by ${r.name}! Incomplete.`, true);
    return;
  }
  deadBall(m, P.start, 'Incomplete. Nobody there.', true);
}

function pullFlag(m, a, c, user = false) {
  a.cool = 0.45;
  if (dist(a, c) > (user ? 1.05 * m.v : 0.75 * m.k)) {
    if (user) a.stun = 0.25;
    return false;
  }
  if (c.ai.juke > 0 && m.rng() < 0.75) {
    a.stun = 0.4;
    return false;
  }
  // your teammates pull a little surer, so one slip of yours isn't always a touchdown
  const help = user ? 0.12 : a.side === m.userSide ? 0.2 : 0;
  const p = clamp(0.42 + ((stat(a, 'AGI') + stat(a, 'HND')) / 2 - stat(c, 'AGI')) / 110 + help, 0.2, 0.9);
  if (m.rng() < p) {
    const S = m.s;
    const behind = (c.x - S.los) * dirOf(S.off) < 0 && c === S.play.qb && !S.play.pick;
    m.emit({
      side: a.side,
      type: 'stop',
      actor: a.id,
      victim: c.id,
      text: behind
        ? `SACK! ${a.name} pulls ${c.name}'s flag behind the line!`
        : `${a.name} grabs ${c.name}'s flag!`,
      minor: !a.isPlayer && !behind,
    });
    downAt(m, c.x, c);
    return true;
  }
  a.stun = 0.3;
  return false;
}

function runnerChecks(m, dt) {
  const S = m.s;
  const P = S.play;
  const c = m.ball.owner;
  const { f } = m;
  if (c.ai.juke > 0) c.ai.juke -= dt;
  const d = dirOf(c.side);
  if (c === P.qb && !P.pick && (c.x - S.los) * dirOf(S.off) > 0.05) P.crossed = true;
  // touchdown?
  if ((c.x - goalLine(m, c.side)) * d > 0) {
    touchdown(m, c);
    return;
  }
  if (Math.abs(c.z - f.cz) > f.W / 2 || Math.abs(c.x - f.cx) > f.L / 2) {
    m.emit({ side: c.side, type: 'oob', text: `${c.name} steps out of bounds.`, minor: true });
    downAt(m, c.x, c);
  }
}

function touchdown(m, c) {
  const S = m.s;
  const P = S.play;
  m.addScore(c.side, 6);
  const qb = P.caught ? P.caught.qb : null;
  m.emit({
    side: c.side,
    type: 'td',
    actor: c.id,
    qb: qb ? qb.id : null,
    points: 6,
    text: qb ? `TOUCHDOWN! ${qb.name} to ${c.name}!` : `TOUCHDOWN ${c.name}! Look at those wheels!`,
  });
  m.say('TOUCHDOWN!', 2.4);
  for (const a of m.team(c.side)) a.pose = 'cheer';
  S.phase = 'td';
  S.wait = 2.6;
  S.after = () => {
    // extra point from the 5: the QB's arm decides it
    const q = m.team(c.side).find((a) => a.pos === 'QB') || c;
    if (m.rng() < 0.55 + stat(q, 'ACC') / 300) {
      m.addScore(c.side, 1);
      m.emit({
        side: c.side,
        type: 'xp',
        actor: q.id,
        points: 1,
        text: 'The extra point is good.',
        minor: true,
      });
    } else m.emit({ side: c.side, type: 'xpmiss', text: 'Extra point try... no good.', minor: true });
    afterScore(m, c.side);
  };
}

function afterScore(m, scorer) {
  const S = m.s;
  if (S.clock >= HALF) {
    endHalf(m);
    return;
  }
  newDrive(m, other(scorer));
}

/** The runner is down at x. */
function downAt(m, x, c) {
  const S = m.s;
  const P = S.play;
  const off = c.side;
  const inOwnEndZone = (x - goalLine(m, other(off))) * dirOf(off) < 0;
  if (inOwnEndZone && P.pick) {
    // picked off in your own end zone and downed there: touchback
    S.phase = 'dead';
    S.wait = 1.4;
    m.say('TOUCHBACK', 1.2);
    S.after = () => (S.clock >= HALF ? endHalf(m) : newDrive(m, off));
    return;
  }
  // downed in your own end zone: safety
  if (inOwnEndZone) {
    m.addScore(other(off), 2);
    m.emit({
      side: other(off),
      type: 'safety',
      points: 2,
      text: `SAFETY! Two points for the ${m.names[other(off)]}.`,
    });
    m.say('SAFETY!', 1.8);
    S.phase = 'dead';
    S.wait = 1.8;
    S.after = () => (S.clock >= HALF ? endHalf(m) : newDrive(m, other(off)));
    return;
  }
  if (P.pick || off !== S.off) {
    // interception return: new offense from here
    S.phase = 'dead';
    S.wait = 1.6;
    S.after = () => {
      if (S.clock >= HALF) endHalf(m);
      else newDrive(m, off, x);
    };
    return;
  }
  const gained = Math.round(((x - S.los) * dirOf(off)) / m.size.yard);
  deadBall(m, x, `${c.name} is down. ${gained >= 0 ? `Gain of ${gained}` : `Loss of ${-gained}`}.`);
}

/** End of a play: next down, first down, or turnover on downs. */
function deadBall(m, x, text, incomplete = false) {
  const S = m.s;
  const off = S.off;
  const d = dirOf(off);
  S.phase = 'dead';
  S.wait = 1.4;
  m.ball.owner = null;
  m.ball.vx = m.ball.vz = 0;
  m.say(incomplete ? 'INCOMPLETE' : 'DOWN', 0.9);
  m.emit({ side: off, type: incomplete ? 'incomplete' : 'dead', text, minor: true });
  const spot = incomplete ? S.los : clamp(x, m.f.cx - m.gl + 0.2, m.f.cx + m.gl - 0.2);
  S.after = () => {
    if (S.clock >= HALF) {
      endHalf(m);
      return;
    }
    S.los = spot;
    if ((spot - S.gain) * d >= 0) {
      S.down = 1;
      S.gain = goalLine(m, off);
      m.say('FIRST DOWN!', 1.2);
      m.emit({
        side: off,
        type: 'first',
        text: `First down ${m.names[off]}! Now 4 downs to score.`,
        minor: true,
      });
      huddle(m);
      return;
    }
    S.down += 1;
    if (S.down > 4) {
      m.emit({
        side: other(off),
        type: 'downs',
        text: `Turnover on downs! ${m.names[other(off)]} take over.`,
        minor: true,
      });
      m.say('TURNOVER ON DOWNS', 1.5);
      newDrive(m, other(off), spot);
      return;
    }
    huddle(m);
  };
}

function endHalf(m) {
  const S = m.s;
  if (S.half === 1) {
    S.half = 2;
    S.clock = 0;
    m.emit({ side: null, type: 'half', t: 'HT', text: 'Halftime! Orange slices and flag repairs.' });
    m.say('HALFTIME', 2);
    S.phase = 'break';
    S.wait = 2.2;
    S.after = () => newDrive(m, 'away');
    return;
  }
  m.emit({ side: null, type: 'end', t: 'FINAL', text: "That's the game!" });
  m.say('FINAL', 2);
  S.phase = 'over';
  S.wait = 2;
  S.after = () => {
    m.over = true;
  };
}

// AI
function ai(m, dt) {
  const S = m.s;
  const P = S.play;
  const b = m.ball;
  const carrier = b.owner;
  const off = S.off;
  for (const a of m.actors) {
    if (isUser(m, a)) continue;
    const d = dirOf(a.side);
    if (carrier === a) {
      if (a === P.qb && !P.thrown && !P.crossed && !P.pick) qbAI(m, a, dt);
      else runnerAI(m, a);
      continue;
    }
    // the ball's in the air: receivers and defenders go get it
    if (P.pass) {
      if (a === P.pass.to) {
        go(a, P.pass.x, P.pass.z, 1.3);
        continue;
      }
      if (a.side !== off && (a.ai.cover === P.pass.to || dist(a, { x: P.pass.x, z: P.pass.z }) < 3 * m.k)) {
        if (P.t > a.ai.react) go(a, P.pass.x, P.pass.z, 1.3);
        continue;
      }
    }
    if (carrier && carrier.side !== a.side) {
      // chase the runner (with a little lead) and pull the flag
      const runs = carrier !== P.qb || P.crossed || P.pick || a.ai.role === 'rush';
      if (runs || P.t > RUSH_WAIT) {
        const t = clamp(dist(a, carrier) / (9 * m.v), 0, 0.5);
        const lp = lead(carrier, t);
        if (a.ai.role === 'rush' && P.t < RUSH_WAIT && carrier === P.qb && !P.crossed) {
          go(a, a.ai.spot.x, a.ai.spot.z, 0.5); // counting...
        } else if (a.ai.role === 'cover' && !P.crossed && carrier === P.qb && a.ai.cover) {
          cover(m, a, a.ai.cover);
        } else go(a, lp.x, lp.z, 1.3);
        if (
          a.cool <= 0 &&
          dist(a, carrier) < 0.75 * m.k &&
          !(a.ai.role === 'rush' && P.t < RUSH_WAIT && carrier === P.qb)
        ) {
          if (m.rng() < 0.4) pullFlag(m, a, carrier);
          else a.cool = 0.25;
          if (S.phase !== 'live') return;
        }
        continue;
      }
    }
    if (a.side === off) {
      if (carrier && carrier !== P.qb && carrier.side === a.side) {
        // after the catch: get in the way of the nearest chaser (no blocking with hands in flag!)
        const chaser = nearest(m.team(other(a.side)), carrier.x, carrier.z);
        if (chaser) go(a, (chaser.x + carrier.x) / 2, (chaser.z + carrier.z) / 2, 1);
        continue;
      }
      if (a.ai.role === 'rec' || a.ai.role === 'rb') runRoute(m, a);
      continue;
    }
    // defense before the throw
    if (a.ai.role === 'cover' && a.ai.cover) cover(m, a, a.ai.cover);
    else if (a.ai.role === 'rush') {
      if (P.t < RUSH_WAIT) go(a, a.ai.spot.x, a.ai.spot.z, 0.5);
      else if (carrier) go(a, carrier.x, carrier.z, 1.3);
    } else {
      // safety: stay deep, drift toward the ball
      const deep1 = S.los - d * 4.2 * m.k;
      const deep2 = b.x - d * 3 * m.k;
      go(a, deep1 * d < deep2 * d ? deep1 : deep2, m.f.cz + (b.z - m.f.cz) * 0.5, 0.8);
    }
  }
}

function cover(m, a, r) {
  const d = dirOf(a.side);
  const lag = a.ai.react;
  const t = lag * 0.6;
  go(a, r.x + r.vx * t - d * 0.7, r.z + r.vz * t, 0.95 + stat(a, 'SPD') / 500);
}

function runRoute(m, a) {
  const route = a.ai.route || [[4, 0]];
  const st = a.ai.start || { x: a.x, z: a.z };
  const d = dirOf(a.side);
  const inward = -Math.sign(st.z - m.f.cz || 1);
  const i = Math.min(a.ai.wp || 0, route.length - 1);
  const [dx, dz] = route[i];
  const tx = st.x + d * dx * m.k;
  // dz < 0 means "toward the middle", dz > 0 "toward the sideline"
  const tz2 = clamp(
    st.z + (dz < 0 ? inward * -dz : -inward * dz) * m.k,
    m.f.cz - m.f.W / 2 + 0.5,
    m.f.cz + m.f.W / 2 - 0.5,
  );
  const dd = go(a, tx, tz2, 1.3);
  if (dd < 0.35 && (a.ai.wp || 0) < route.length) a.ai.wp = (a.ai.wp || 0) + 1;
  if ((a.ai.wp || 0) >= route.length) {
    // route done: settle and wave for the ball
    const def = nearest(m.team(other(a.side)), a.x, a.z);
    if (def && dist(def, a) < 1.2) go(a, a.x + (a.x - def.x), a.z + (a.z - def.z), 0.8);
    else stop(a);
  }
}

function qbAI(m, a, dt) {
  const S = m.s;
  const P = S.play;
  const d = dirOf(a.side);
  a.ai.hold = (a.ai.hold ?? 1.2 + m.rng() * 1.3) - dt;
  // drop back a step
  go(a, S.los - d * 1.6 * m.k, a.z, 0.5);
  if (S.call === 'run' && P.t > 0.3) {
    handoff(m, a);
    return;
  }
  const rush = nearest(m.team(other(a.side)), a.x, a.z);
  const pressured = rush && dist(rush, a) < 1.6;
  a.ai.look = (a.ai.look || 0) - dt;
  if (a.ai.look > 0) return;
  a.ai.look = 0.25;
  const t = pickTarget(m, a, null);
  const open = t ? openOf(m, t) : 0;
  const wanted = isUser(m, t) && calling(m) && open > (P.t > 2.4 ? 0.7 : 1.2);
  if (
    t &&
    (wanted || open > 1.5 + (a.ai.hold > 0 ? 0.6 : 0) || a.ai.hold < -0.6 || (pressured && open > 0.9))
  ) {
    a.ai.hold = null;
    throwTo(m, a, t);
  } else if (pressured && a.ai.hold < 0) {
    // scramble!
    P.scramble = true;
    go(a, S.los + d * 3, a.z + (a.z > m.f.cz ? 2 : -2), 1.3);
  }
}

function runnerAI(m, a) {
  const { f } = m;
  const d = dirOf(a.side);
  const gx = goalLine(m, a.side) + d * 0.6;
  let tz = a.z;
  const def = nearest(
    m.team(other(a.side)).filter((o) => (o.x - a.x) * d > -0.3),
    a.x + d * 1.5,
    a.z,
  );
  if (def && dist(def, a) < 3) tz = a.z + (a.z >= def.z ? 2.2 : -2.2);
  go(a, gx, clamp(tz, f.cz - f.W / 2 + 0.7, f.cz + f.W / 2 - 0.7), 1.3);
  if (def && dist(def, a) < 1.2 && a.cool <= 0 && m.rng() < 0.03 + stat(a, 'AGI') / 2500) juke(m, a);
}

function hintFor(m) {
  const S = m.s;
  const u = m.user;
  if (!u || !m.userSide) return '';
  if (S.phase === 'presnap' || S.phase === 'huddle') {
    if (userSnaps(m))
      return S.phase === 'presnap' ? '{shoot} to snap the ball!' : 'Lining up... {shoot} to hurry up';
    if (S.off === m.userSide)
      return u.ai.role === 'rb'
        ? 'Get ready: the quarterback may hand you the ball, or throw it to you'
        : 'Get ready to run your route and catch a pass';
    if (u.ai.role === 'rush') return 'Defense! Count to two, then rush the quarterback';
    if (u.ai.role === 'cover' && u.ai.cover) return `Defense! Stay with ${u.ai.cover.name}`;
    return "Defense! You're deep: don't let anybody get behind you";
  }
  const P = S.play;
  if (!P) return '';
  if (canThrow(m, u))
    return `{throw} throw to that kid · {pass} throw to 🎯${canHandOff(m, u) ? ' · {shoot} hand off' : ''} · or run past the line`;
  if (m.ball.owner === u) return 'Run! {shoot} juke · {sprint} sprint';
  if (m.ball.owner && m.ball.owner.side !== u.side)
    return m.userSide !== S.off && m.ball.owner === P.qb && !P.crossed && u.ai.role === 'cover'
      ? 'Stay with 👀 · {shoot} pull the flag of whoever has the ball · {sprint} sprint'
      : 'Catch the runner! {shoot} pull the flag · {sprint} sprint';
  if (P.pass && P.pass.to === u) return 'You run to the ball by yourself. Get ready to sprint!';
  if (canCall(m)) return 'Get open! {pass} call for the ball · {move} to change your route · {sprint} sprint';
  return m.userSide === S.off ? 'Get in front of the runner to help' : 'Get to the ball! {sprint} sprint';
}

function ordinal(n) {
  return ['', '1st', '2nd', '3rd', '4th'][n] || `${n}th`;
}
