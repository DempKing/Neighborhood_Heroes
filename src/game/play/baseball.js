// Playable baseball: pitch with a timing meter, swing with timing (early pulls,
// late goes the other way, the stick lofts or chops), balls and strikes, walks,
// strikeouts, fouls, fly outs, grounders thrown to a base, force outs, base
// running, home runs over the fence, the 5-run rule and 3 innings.
import {
  clamp,
  dist,
  face,
  give,
  go,
  isUser,
  keepPress,
  lob,
  moveActors,
  moveBall,
  nearest,
  other,
  stat,
  steerUser,
  stickOf,
  stop,
} from './core.js';

const INNINGS = 3;
const RUN_RULE = 5; // a half-inning ends after 5 runs (kid league rule)
const ZONE = 0.36; // half-width of the strike zone, in meters
const DEG = Math.PI / 180;

export const baseballRules = {
  init(m) {
    const { f } = m;
    m.ball.g = 9.8;
    m.ball.bounce = 0.42;
    m.ball.friction = 1.3 / m.v;
    m.ball.r = 0.08;
    m.fence = f.fenceR || m.size.fenceR;
    // The diamond can be turned any way (the backyard is): u points from home to
    // second base, v toward first base.
    const sec = f.bases[1];
    const len = Math.hypot(sec.x - f.home.x, sec.z - f.home.z) || 1;
    const u = { x: (sec.x - f.home.x) / len, z: (sec.z - f.home.z) / len };
    let v = { x: -u.z, z: u.x };
    if ((f.bases[0].x - f.home.x) * v.x + (f.bases[0].z - f.home.z) * v.z < 0) v = { x: -v.x, z: -v.z };
    m.frame = { u, v };
    const R = m.fence + 1;
    m.bounds = { minX: f.home.x - R, maxX: f.home.x + R, minZ: f.home.z - R, maxZ: f.home.z + R };
    m.s = {
      phase: 'between',
      inning: 1,
      top: true,
      outs: 0,
      balls: 0,
      strikes: 0,
      runs: 0,
      order: { home: 0, away: 0 },
      wait: 1.2,
      runners: [null, null, null, null],
    };
    m.emit({
      side: null,
      type: 'start',
      t: 'Top 1',
      text: `Play ball! ${m.names.away} bat first.`,
      minor: true,
    });
    for (const side of ['home', 'away']) {
      const team = m.team(side);
      // you bat first for your team, so you're up right away
      const me = team.findIndex((a) => isUser(m, a));
      if (me > 0) m.s.order[side] = me;
      let ifn = 0;
      let ofn = 0;
      for (const a of team) {
        if (a.pos === 'IF') a.slot = ['1B', '2B', 'SS', '3B'][ifn++] || 'SS';
        else if (a.pos === 'OF') a.slot = ['LF', 'CF', 'RF'][ofn++] || 'CF';
        else a.slot = a.pos;
      }
    }
    startHalf(m);
  },
  /** What the two action buttons do right now (null hides a button). */
  labels(m) {
    const S = m.s;
    const u = m.user;
    if (S.phase === 'pitch') {
      if (isUser(m, S.batter)) return { pass: null, shoot: 'SWING' };
      const st = S.pitch.state;
      if (isUser(m, S.pitcher))
        return { pass: null, shoot: st === 'ready' ? 'PITCH' : st === 'windup' ? 'LET GO' : null };
    }
    if (S.phase === 'inplay' && u) {
      if (m.userSide === S.def) return { pass: null, shoot: 'THROW' };
      if (running(m)) return { pass: 'RUN', shoot: 'BACK' };
    }
    return { pass: null, shoot: baseballRules.waiting(m) ? 'SPEED UP' : null };
  },
  /** Nothing for you to do right now: your team is batting and you're not up or on base. */
  waiting(m) {
    const S = m.s;
    if (!m.user) return true;
    if (m.userSide !== S.off || S.phase === 'over' || S.phase === 'between') return false;
    return !isUser(m, S.batter) && !S.runners.includes(m.user) && !running(m);
  },
  progress: (m) => Math.min(1, ((m.s.inning - 1) * 2 + (m.s.top ? 0 : 1) + m.s.outs / 3) / (INNINGS * 2)),
  update(m, dt, acts) {
    const S = m.s;
    m.clock = `${S.top ? 'Top' : 'Bot'} ${S.inning}`;
    m.period = `${S.outs} out${S.outs === 1 ? '' : 's'} · ${S.balls}-${S.strikes}`;
    if (S.phase === 'between' || S.phase === 'dead' || S.phase === 'over') {
      S.wait -= dt;
      positions(m, dt);
      moveActors(m, dt, m.bounds);
      moveBall(m, dt);
      if (S.wait <= 0) {
        for (const a of m.actors) a.pose = null;
        const fn = S.after;
        S.after = null;
        if (fn) fn();
        else if (S.phase !== 'over') newPitch(m);
      }
      m.hint = '';
      return;
    }
    if (S.phase === 'pitch') pitchTick(m, dt, acts);
    else if (S.phase === 'inplay') playTick(m, dt, acts);
    m.hint = hintFor(m);
  },
};

/** Are you running the bases on this play? */
const running = (m) => {
  const st = m.s.phase === 'inplay' && m.user ? m.s.runState.get(m.user) : null;
  return !!st && !st.out && st.at < 4;
};

// Geometry
const basePos = (m, i) => (i % 4 === 0 ? m.f.home : m.f.bases[i - 1]);
/** World point from diamond coordinates: `along` toward second base, `side` toward first. */
const W = (m, along, side) => ({
  x: m.f.home.x + m.frame.u.x * along + m.frame.v.x * side,
  z: m.f.home.z + m.frame.u.z * along + m.frame.v.z * side,
});
/** Diamond coordinates of a world point. */
const local = (m, p) => {
  const dx = p.x - m.f.home.x;
  const dz = p.z - m.f.home.z;
  return { a: dx * m.frame.u.x + dz * m.frame.u.z, s: dx * m.frame.v.x + dz * m.frame.v.z };
};
/** A velocity in diamond directions. */
const vel = (m, along, side) => ({
  x: m.frame.u.x * along + m.frame.v.x * side,
  z: m.frame.u.z * along + m.frame.v.z * side,
});
const batterSpot = (m) => W(m, -0.2, -0.6);
const angleOf = (m, x, z) => {
  const l = local(m, { x, z });
  return Math.atan2(l.s, l.a);
};
const fair = (m, x, z) => Math.abs(angleOf(m, x, z)) <= 45 * DEG + 0.01;
const fromHome = (m, p) => Math.hypot(p.x - m.f.home.x, p.z - m.f.home.z);

function fieldSpot(m, a) {
  const { f } = m;
  const polar = (deg, r) => W(m, Math.cos(deg * DEG) * r * m.k, Math.sin(deg * DEG) * r * m.k);
  const deep = m.fence / m.k;
  switch (a.slot) {
    case 'P':
      return { x: f.mound.x, z: f.mound.z };
    case 'C':
      return W(m, -0.9, 0);
    case '1B':
      return polar(38, 6.9);
    case '2B':
      return polar(16, 8.6);
    case 'SS':
      return polar(-16, 8.6);
    case '3B':
      return polar(-38, 6.9);
    case 'LF':
      return polar(-28, Math.min(14.5, deep - 3.5));
    case 'CF':
      return polar(0, Math.min(15.5, deep - 3));
    case 'RF':
      return polar(28, Math.min(14.5, deep - 3.5));
    default:
      return polar(0, 10);
  }
}
const coverOf = (m, base) => {
  const fielders = m.team(m.s.def);
  const want = { 1: '1B', 2: '2B', 3: '3B', 0: 'C', 4: 'C' }[base];
  return fielders.find((a) => a.slot === want) || nearest(fielders, basePos(m, base).x, basePos(m, base).z);
};

/** Batting team waits in a line along a foul line (home team on the first-base side). */
function benchSpot(m, i) {
  const sd = m.s.off === 'home' ? 1 : -1;
  const t = -0.5 + i * 0.75;
  return W(m, t, sd * (t + 3 * m.k));
}

// Flow
function startHalf(m) {
  const S = m.s;
  S.off = S.top ? 'away' : 'home';
  S.def = other(S.off);
  S.outs = 0;
  S.runs = 0;
  S.balls = 0;
  S.strikes = 0;
  S.runners = [null, null, null, null];
  S.phase = 'between';
  S.wait = 1.6;
  S.after = () => nextBatter(m);
  for (const a of m.team(S.def)) {
    const p = fieldSpot(m, a);
    a.x = p.x;
    a.z = p.z;
  }
  m.team(S.off).forEach((a, i) => {
    const p = benchSpot(m, i);
    a.x = p.x;
    a.z = p.z;
  });
  m.say(`${S.top ? 'TOP' : 'BOTTOM'} OF THE ${['', '1ST', '2ND', '3RD'][S.inning] || `${S.inning}TH`}`, 1.6);
  m.emit({
    side: S.off,
    type: 'side',
    t: m.clock,
    text: `${S.top ? 'Top' : 'Bottom'} ${S.inning}: the ${m.names[S.off]} come up to bat.`,
    minor: true,
  });
}

function nextBatter(m) {
  const S = m.s;
  const lineup = m.team(S.off);
  const onBase = new Set(S.runners.filter(Boolean));
  let tries = 0;
  let b;
  do {
    b = lineup[S.order[S.off] % lineup.length];
    S.order[S.off] += 1;
    tries++;
  } while (onBase.has(b) && tries <= lineup.length);
  S.batter = b;
  S.pitcher = m.team(S.def).find((a) => a.slot === 'P') || m.team(S.def)[0];
  S.balls = 0;
  S.strikes = 0;
  newPitch(m);
}

function newPitch(m) {
  const S = m.s;
  S.phase = 'pitch';
  S.pitch = { state: 'ready', t: 0, meter: 0, swing: null };
  m.ball.owner = null;
  give(m, S.pitcher);
  m.ball.held = false;
}

function positions(m) {
  const S = m.s;
  if (!S.off) return;
  for (const a of m.team(S.def)) {
    const p = fieldSpot(m, a);
    if (go(a, p.x, p.z, 0.9) < 0.15) {
      stop(a);
      face(a, m.f.home.x, m.f.home.z);
    }
  }
  const onBase = S.runners;
  let bench = 0;
  for (const a of m.team(S.off)) {
    const bi = onBase.indexOf(a);
    let p;
    if (bi > 0) p = { x: basePos(m, bi).x, z: basePos(m, bi).z + 0.35 };
    else if (a === S.batter && S.phase !== 'between') p = batterSpot(m);
    else p = benchSpot(m, bench++);
    if (go(a, p.x, p.z, 0.9) < 0.12) {
      stop(a);
      face(a, a === S.batter ? m.f.mound.x : m.f.home.x, a === S.batter ? m.f.mound.z : m.f.home.z);
    }
  }
}

// Pitching and hitting
function pitchTick(m, dt, acts) {
  const S = m.s;
  const P = S.pitch;
  const pitcher = S.pitcher;
  const batter = S.batter;
  const b = m.ball;
  positions(m, dt);
  moveActors(m, dt, m.bounds);
  const userPitches = isUser(m, pitcher);
  const userBats = isUser(m, batter);
  P.t += dt;
  if (P.state === 'ready') {
    carryBall(m, pitcher);
    const settled = dist(batter, batterSpot(m)) < 0.4;
    if (!settled && P.t < 4) return;
    if (userPitches) {
      // a button already held while the batter walked up counts too
      if (acts.includes('shoot') || m.input.shoot || P.t > 10) {
        P.state = 'windup';
        P.t = 0;
      }
    } else if (P.t > 0.7) {
      P.state = 'windup';
      P.t = 0;
    }
    m.meter = null;
    return;
  }
  if (P.state === 'windup') {
    carryBall(m, pitcher);
    P.meter = Math.min(1, P.t / 0.95);
    if (userPitches) {
      m.meter = { v: P.meter, zone: [0.68, 0.86] };
      // hold and let go in the green, or tap once to wind up and again to throw
      const letGo = acts.includes('shoot-up') && P.t > 0.25;
      if (acts.includes('shoot') || letGo || P.meter >= 1) throwPitch(m, P.meter);
    } else if (P.t >= 0.55 + m.rng() * 0.3) {
      const acc = stat(pitcher, 'ACC');
      throwPitch(m, clamp(0.77 + (m.rng() - 0.5) * (0.5 - acc / 250), 0, 1));
    }
    return;
  }
  // the ball is on its way
  const tNow = m.t;
  // timing bar for the batter: the ball's trip to the plate, with the moment to swing in green
  // (it's the same for strikes and balls, so you still have to watch where the pitch is going)
  m.meter = null;
  if (userBats && !P.swing) {
    const whole = P.dur * 1.15;
    const mid = P.arrive - P.start;
    const w = swingWindow(batter, true) * 0.7;
    m.meter = { v: clamp((tNow - P.start) / whole, 0, 1), zone: [(mid - w) / whole, (mid + w) / whole] };
  }
  if (userBats && !P.swing && acts.includes('shoot')) {
    const st = stickOf(m);
    P.swing = { at: tNow, loft: st ? -st.z : 0 };
    batter.pose = null;
  }
  if (!userBats && !P.swing && P.aiSwing && tNow >= P.aiSwing.at) P.swing = P.aiSwing;
  const k = clamp((tNow - P.start) / P.dur, 0, 1.3);
  b.x = P.from.x + (P.to.x - P.from.x) * k;
  b.z = P.from.z + (P.to.z - P.from.z) * k;
  b.y = 1.3 + (0.75 - 1.3) * k + Math.sin(Math.min(1, k) * Math.PI) * 0.25;
  if (P.swing && !P.swingDone) {
    P.swingDone = true;
    const off = P.swing.at - P.arrive;
    const inZone = Math.abs(P.zoff) <= ZONE;
    const win = swingWindow(batter, inZone);
    if (Math.abs(off) <= win) {
      contact(m, off, win, P.swing.loft ?? null);
      return;
    }
    // whiff
    S.strikes += 1;
    // tell the batter what went wrong
    const why =
      Math.abs(off) <= swingWindow(batter, true) ? 'OUTSIDE PITCH!' : off < 0 ? 'TOO EARLY!' : 'TOO LATE!';
    m.say(userBats ? why : 'SWING AND A MISS!', 1);
    if (S.strikes >= 3) return strikeout(m, true);
  }
  if (k >= 1.15) {
    // reached the catcher
    const inZone = Math.abs(P.zoff) <= ZONE;
    if (!P.swing) {
      if (inZone) {
        S.strikes += 1;
        m.say('STRIKE!', 0.9);
        if (S.strikes >= 3) return strikeout(m, false);
      } else {
        S.balls += 1;
        m.say(`BALL ${S.balls}`, 0.9);
        if (S.balls >= 4) return walk(m);
      }
    }
    S.phase = 'dead';
    S.wait = 0.7;
    S.after = null;
  }
}

/** How early or late a swing can be and still touch the ball, in seconds. */
const swingWindow = (batter, inZone) => (inZone ? 0.15 : 0.08) * (0.85 + stat(batter, 'EYE') / 300);

function carryBall(m, a) {
  const b = m.ball;
  b.owner = null;
  b.held = true;
  b.x = a.x + Math.sin(a.rot) * 0.2;
  b.z = a.z + Math.cos(a.rot) * 0.2;
  b.y = 1.1;
}

function throwPitch(m, meter) {
  const S = m.s;
  const P = S.pitch;
  const pitcher = S.pitcher;
  const q = clamp(1 - Math.max(0, Math.abs(meter - 0.77) - 0.09) / 0.35, 0, 1);
  let aim = 0;
  const st = stickOf(m);
  // aim along the plate, whichever way this diamond is turned
  if (isUser(m, pitcher)) {
    const side = st ? st.x * m.frame.v.x + st.z * m.frame.v.z : 0;
    if (Math.abs(side) > 0.3) aim = Math.sign(side) * 0.22;
  } else aim = (m.rng() - 0.5) * 0.5;
  const err = (1 - q) * 0.55 + ((100 - stat(pitcher, 'ACC')) / 100) * 0.25;
  const zoff = aim + (m.rng() - 0.5) * 2 * err;
  const speed = (5.2 + stat(pitcher, 'ARM') / 40 + q * 0.8) * m.k; // same time to react at any distance
  const pl = local(m, pitcher);
  const from = W(m, pl.a - 0.3, pl.s);
  const to = W(m, -0.6, zoff);
  const dPlate = Math.max(1, pl.a - 0.3);
  P.state = 'flight';
  P.from = from;
  P.to = to;
  P.zoff = zoff;
  P.start = m.t;
  P.dur = (dPlate + 0.6) / speed;
  P.arrive = m.t + dPlate / speed;
  P.quality = q;
  pitcher.pose = null;
  m.ball.held = false;
  // AI batter's choice, made as the ball leaves the hand
  if (!isUser(m, S.batter)) {
    const batter = S.batter;
    const inZone = Math.abs(zoff) <= ZONE;
    const eye = stat(batter, 'EYE');
    const pSwing = inZone ? 0.72 + (S.strikes === 2 ? 0.15 : 0) : 0.32 - eye / 400;
    if (m.rng() < pSwing) {
      const spread = 0.2 - eye / 700 + q * 0.06;
      P.aiSwing = { at: P.arrive + (m.rng() - 0.5) * 2 * spread, loft: null };
    } else P.aiSwing = null;
  } else P.aiSwing = null;
}

function contact(m, off, win, loft) {
  const S = m.s;
  const batter = S.batter;
  const cq = 1 - Math.abs(off) / win; // 1 = sweet spot
  if (cq < 0.3 || m.rng() < 0.18) {
    // foul tip / foul ball
    const b = m.ball;
    b.held = false;
    b.x = m.f.home.x;
    b.z = m.f.home.z;
    b.y = 1;
    const fv = vel(m, -2 - m.rng() * 3, (m.rng() < 0.5 ? -1 : 1) * (4 + m.rng() * 4));
    b.vx = fv.x;
    b.vz = fv.z;
    b.vy = 3 + m.rng() * 4;
    if (S.strikes < 2) S.strikes += 1;
    m.say('FOUL BALL', 0.9);
    S.phase = 'dead';
    S.wait = 1.1;
    S.after = null;
    return;
  }
  const str = stat(batter, 'STR');
  const v = (6 + str / 16 + cq * 6.8) * m.v;
  let la;
  if (loft == null || Math.abs(loft) < 0.3) {
    const r = m.rng();
    la = r < 0.45 ? -6 + m.rng() * 14 : r < 0.75 ? 10 + m.rng() * 12 : 22 + m.rng() * 18;
  } else la = loft > 0 ? 24 + m.rng() * 16 : -6 + m.rng() * 10;
  la += (m.rng() - 0.5) * 10 * (1 - cq);
  const spray = clamp((off / win) * 40 + (m.rng() - 0.5) * 36, -55, 55); // late = +z (right side)
  const b = m.ball;
  b.held = false;
  b.owner = null;
  const start = W(m, 0.2, 0);
  b.x = start.x;
  b.z = start.z;
  b.y = 0.9;
  const h = v * Math.cos(la * DEG);
  const hv = vel(m, h * Math.cos(spray * DEG), h * Math.sin(spray * DEG));
  b.vx = hv.x;
  b.vz = hv.z;
  b.vy = v * Math.sin(la * DEG);
  b.last = batter;
  S.phase = 'inplay';
  S.play = {
    t: 0,
    bounced: false,
    fly: la > 20,
    fielder: null,
    holder: null,
    throwing: null,
    outs: [],
    scored: [],
    batterBase: 0,
    landed: false,
  };
  // runners: the batter heads to first; forced runners go, others read the ball
  const R = S.runners;
  S.play.before = R.slice();
  R[0] = batter;
  batter.stun = 0.12; // drop the bat
  S.runState = new Map();
  for (let i = 0; i < 4; i++) if (R[i]) S.runState.set(R[i], { from: i, at: i, target: i, safe: true });
  let forced = true;
  for (let i = 0; i < 4; i++) {
    if (!R[i]) forced = false;
    const st = R[i] && S.runState.get(R[i]);
    if (st && (forced || i === 0)) {
      st.target = i + 1;
      st.forced = true;
    } else if (st) st.forced = false;
  }
  for (const st of S.runState.values()) if (!st.forced && !S.play.fly) st.target = st.at + 1; // run on the ground ball
  m.say(cq > 0.85 ? 'CRACK!' : 'CONTACT!', 0.8);
  chooseFielder(m);
}

function strikeout(m, swinging) {
  const S = m.s;
  const k = S.batter;
  m.emit({
    side: S.def,
    type: 'strikeout',
    actor: S.pitcher.id,
    batter: k.id,
    pitcher: S.pitcher.id,
    text: `${S.pitcher.name} strikes out ${k.name}${swinging ? ' swinging' : ' looking'}!`,
    minor: !k.isPlayer && !S.pitcher.isPlayer,
  });
  m.say('STRIKE THREE!', 1.3);
  addOut(m, () => nextBatter(m));
}

function walk(m) {
  const S = m.s;
  const R = S.runners;
  const batter = S.batter;
  // forced runners move up one
  const scored = [];
  if (R[1]) {
    if (R[2]) {
      if (R[3]) scored.push(R[3]);
      R[3] = R[2];
    }
    R[2] = R[1];
  }
  R[1] = batter;
  R[0] = null;
  const pts = scored.length;
  if (pts) addRuns(m, pts);
  m.emit({
    side: S.off,
    type: 'walk',
    actor: batter.id,
    batter: batter.id,
    pitcher: S.pitcher.id,
    points: pts,
    text: `Ball four. ${batter.name} walks${pts ? ' and a run scores!' : '.'}`,
    minor: !pts,
  });
  m.say('WALK', 1);
  afterPlay(m, 1.2);
}

function addRuns(m, n) {
  const S = m.s;
  m.addScore(S.off, n);
  S.runs += n;
}

function addOut(m, then) {
  const S = m.s;
  S.outs += 1;
  if (S.outs >= 3) {
    endHalf(m);
    return;
  }
  S.phase = 'dead';
  S.wait = 1.2;
  S.after = then;
}

function afterPlay(m, wait = 1.4) {
  const S = m.s;
  if (walkOff(m)) return;
  if (S.runs >= RUN_RULE) {
    m.emit({
      side: S.off,
      type: 'runrule',
      text: `That's ${RUN_RULE} runs! The 5-run rule ends the inning.`,
      minor: true,
    });
    m.say('5-RUN RULE', 1.4);
    endHalf(m);
    return;
  }
  S.phase = 'dead';
  S.wait = wait;
  S.after = () => nextBatter(m);
}

function walkOff(m) {
  const S = m.s;
  if (!S.top && S.inning >= INNINGS && m.score[0] > m.score[1]) {
    m.emit({ side: 'home', type: 'end', t: 'FINAL', text: `WALK-OFF! The ${m.names.home} win it!` });
    m.say('WALK-OFF!', 2.2);
    finish(m);
    return true;
  }
  return false;
}

function endHalf(m) {
  const S = m.s;
  const P = S.phase === 'inplay' ? S.play : null;
  if (P && P.scored.length && !P.reported) {
    P.reported = true;
    const n = P.scored.length;
    m.emit({
      side: S.off,
      type: 'runs',
      points: n,
      text: `${n} run${n > 1 ? 's' : ''} scored before the third out.`,
      minor: true,
    });
  }
  S.phase = 'between';
  S.wait = 1.6;
  if (S.top) {
    if (S.inning >= INNINGS && m.score[0] > m.score[1]) {
      m.emit({
        side: null,
        type: 'end',
        t: 'FINAL',
        text: "The home team's ahead: no need for the bottom half. Ballgame!",
      });
      finish(m);
      return;
    }
    S.top = false;
    m.emit({ side: null, type: 'change', text: 'Three outs. Switch sides!', minor: true });
    S.after = () => startHalf(m);
    return;
  }
  if (S.inning >= INNINGS) {
    m.emit({ side: null, type: 'end', t: 'FINAL', text: "That's the ballgame!" });
    finish(m);
    return;
  }
  S.inning += 1;
  S.top = true;
  m.emit({
    side: null,
    type: S.inning === 2 ? 'half' : 'change',
    t: 'Mid',
    text: 'Switch sides! Grab your gloves.',
    minor: S.inning !== 2,
  });
  S.after = () => startHalf(m);
}

function finish(m) {
  const S = m.s;
  S.phase = 'over';
  S.wait = 2.2;
  S.after = () => {
    m.over = true;
  };
}

// Ball in play
function chooseFielder(m) {
  const S = m.s;
  const b = m.ball;
  // where can each fielder meet the ball? sample its path
  const path = [];
  const sim = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz };
  let bounced = false;
  for (let t = 0; t <= 4 * m.v; t += 0.05) {
    path.push({ t, x: sim.x, y: sim.y, z: sim.z, air: !bounced });
    sim.vy -= 9.8 * 0.05;
    sim.x += sim.vx * 0.05;
    sim.y += sim.vy * 0.05;
    sim.z += sim.vz * 0.05;
    if (sim.y <= 0.08) {
      sim.y = 0.08;
      if (sim.vy < -1.2) sim.vy = -sim.vy * 0.42;
      else sim.vy = 0;
      bounced = true;
    }
    if (sim.y <= 0.1) {
      const k = Math.exp(-b.friction * 0.05);
      sim.vx *= k;
      sim.vz *= k;
    }
    if (fromHome(m, sim) > m.fence) break;
  }
  let best = null;
  for (const a of m.team(S.def)) {
    const sp = a.speed * 1.15;
    for (const p of path) {
      if (p.y > 2.1) continue;
      const need = Math.max(0, dist(a, p) - 0.4) / sp + (a.slot === 'P' ? 0.45 : 0.3); // reaction time
      if (need <= p.t) {
        if (!best || p.t < best.p.t) best = { a, p };
        break;
      }
    }
  }
  if (!best) {
    const last = path[path.length - 1];
    best = { a: nearest(m.team(S.def), last.x, last.z), p: last };
  }
  S.play.fielder = best.a;
  S.play.spot = best.p;
}

function playTick(m, dt, acts) {
  const S = m.s;
  const P = S.play;
  const b = m.ball;
  P.t += dt;
  if (m.userSide === S.def) fieldInput(m, acts);
  else if (m.user) runInput(m, acts);
  fieldersAI(m);
  runnersAI(m);
  moveActors(m, dt, m.bounds);
  if (b.owner) {
    b.x = b.owner.x + Math.sin(b.owner.rot) * 0.25;
    b.z = b.owner.z + Math.cos(b.owner.rot) * 0.25;
    b.y = 1.0;
  } else {
    const hit = moveBall(m, dt);
    if (hit === 'bounce' || (b.y <= b.r + 0.01 && !P.bounced)) {
      if (!P.bounced) {
        P.bounced = true;
        if (!fair(m, b.x, b.z) && fromHome(m, b) < m.fence) return foul(m);
        runOnLanding(m);
      }
    }
    // over the fence?
    if (fromHome(m, b) >= m.fence) {
      if (!P.bounced && b.y > 1.0 && fair(m, b.x, b.z)) return homeRun(m);
      if (!fair(m, b.x, b.z)) return foul(m);
      // off the wall
      const ang = angleOf(m, b.x, b.z);
      const back = vel(m, -Math.cos(ang) * 2, -Math.sin(ang) * 2);
      b.vx = back.x;
      b.vz = back.z;
      const wall = W(m, Math.cos(ang) * (m.fence - 0.1), Math.sin(ang) * (m.fence - 0.1));
      b.x = wall.x;
      b.z = wall.z;
    }
    if (P.throwing) throwArrive(m);
    else catchOrField(m);
  }
  if (b.owner && !P.throwing && P.holder === b.owner) decideThrow(m, dt);
  if (S.phase === 'inplay') checkPlayOver(m);
}

function runOnLanding(m) {
  const S = m.s;
  for (const st of S.runState.values()) if (st.target === st.at && !st.out) st.target = st.at + 1;
}

function foul(m) {
  const S = m.s;
  const P = S.play;
  // undo the running
  S.runners = P.before.slice();
  S.runners[0] = null;
  if (P.scored.length) {
    m.addScore(S.off, -P.scored.length);
    S.runs -= P.scored.length;
  }
  if (S.strikes < 2) S.strikes += 1;
  m.say('FOUL BALL', 1);
  S.phase = 'dead';
  S.wait = 1.1;
  S.after = () => newPitch(m);
}

function homeRun(m) {
  const S = m.s;
  const batter = S.batter;
  const left = S.runners.filter(Boolean).length;
  S.runners = [null, null, null, null];
  addRuns(m, left);
  const scored = left + S.play.scored.length;
  S.play.reported = true;
  m.emit({
    side: S.off,
    type: 'homer',
    actor: batter.id,
    batter: batter.id,
    pitcher: S.pitcher.id,
    points: scored,
    text:
      scored > 1
        ? `${batter.name} launches one... GONE! A ${scored}-run homer!`
        : `${batter.name} launches one... GONE! Home run!`,
  });
  m.say('HOME RUN!', 2.4);
  for (const a of m.team(S.off)) a.pose = 'cheer';
  afterPlay(m, 2.6);
}

function fieldersAI(m) {
  const S = m.s;
  const P = S.play;
  const b = m.ball;
  // you're steering (leave the stick alone and you play your position by yourself)
  const steering = m.userSide === S.def && b.owner !== m.user && !!stickOf(m);
  // in case you run somewhere else, the closest teammate goes for the ball too
  const backup = steering && P.fielder === m.user ? nearest(m.team(S.def), b.x, b.z, m.user) : null;
  for (const a of m.team(S.def)) {
    if (steering && isUser(m, a)) {
      steerUser(m, a);
      a.sprint = true;
      continue;
    }
    if (b.owner === a) {
      if (!P.selfTag) stop(a);
      continue;
    }
    if ((a === P.fielder || a === backup) && !b.owner && !P.throwing) {
      // chase: to the meeting point, then straight at the ball
      const target =
        P.bounced || dist(a, P.spot) < 0.5 ? { x: b.x + b.vx * 0.15, z: b.z + b.vz * 0.15 } : P.spot;
      go(a, target.x, target.z, 1.4);
      continue;
    }
    // cover a base, back up, or hold
    const cov = [1, 2, 3, 0].find((i) => coverOf(m, i) === a);
    if (cov != null) {
      const bp = basePos(m, cov);
      go(a, bp.x, bp.z, 1.3);
    } else go(a, a.x, a.z, 0);
  }
  // if the chaser lost the ball, the nearest takes over
  if (!b.owner && !P.throwing && P.bounced && P.fielder && dist(P.fielder, b) > 4 * m.k) {
    const n = nearest(m.team(S.def), b.x, b.z);
    if (n) P.fielder = n;
  }
}

function catchOrField(m) {
  const S = m.s;
  const P = S.play;
  const b = m.ball;
  for (const a of m.team(S.def)) {
    if (a.noTouch > 0) continue;
    const reach = a === P.fielder || isUser(m, a) ? 0.65 : 0.45;
    if (Math.hypot(a.x - b.x, a.z - b.z) > reach || b.y > 2.1) continue;
    if (!P.bounced && fair(m, b.x, b.z) !== null) {
      // a fly ball: catch it for an out (or drop it)
      const sp = Math.hypot(b.vx, b.vy, b.vz);
      if (m.rng() < (0.8 + (stat(a, 'HND') - 50) / 300) * clamp(1.6 - sp / (10 * m.v), 0.2, 1)) {
        give(m, a);
        P.holder = a;
        const batter = S.batter;
        m.emit({
          side: S.def,
          type: 'out',
          how: 'fly',
          actor: a.id,
          batter: batter.id,
          text: `${batter.name} hits it in the air... caught by ${a.name}!`,
          minor: !batter.isPlayer && !a.isPlayer,
        });
        m.say('CAUGHT!', 1.2);
        // runners go back to their bases (no tagging up here)
        S.runners[0] = null;
        S.runState.delete(batter);
        for (const st of S.runState.values()) st.target = st.from;
        P.flyOut = true;
        S.outs += 1;
        if (S.outs >= 3) {
          endHalf(m);
          return;
        }
        return;
      }
      // dropped!
      b.vx *= -0.2;
      b.vz *= -0.2;
      b.vy = 1;
      a.noTouch = 0.5;
      P.bounced = true;
      m.say('DROPPED IT!', 1);
      runOnLanding(m);
      return;
    }
    if (b.y < 1.2) {
      const sp = Math.hypot(b.vx, b.vz);
      if (sp > 8 * m.v && m.rng() > 0.6 + (stat(a, 'HND') - 50) / 200) {
        // bobbled it
        b.vx *= 0.25;
        b.vz *= 0.25;
        a.noTouch = 0.4;
        return;
      }
      give(m, a);
      P.holder = a;
      P.fielded = true;
      return;
    }
  }
}

function decideThrow(m, dt) {
  const S = m.s;
  const P = S.play;
  const f = P.holder;
  P.holdT = (P.holdT || 0) + dt;
  // you have it: hold toward a base and you wait a beat for the button; otherwise it goes to the best one right away
  const mine = isUser(m, f);
  if (P.holdT < (mine && P.wantBase == null && !P.selfTag && stickOf(m) ? 0.45 : 0.15)) return;
  const throwSp = (10 + stat(f, 'ARM') / 12) * m.v;
  let best = null;
  for (const [r, st] of S.runState) {
    if (st.out || st.at === st.target) continue;
    const base = st.target;
    if (base > 4) continue;
    const bp = basePos(m, base);
    const runT = dist(r, bp) / (r.speed * 1.3);
    const throwT = dist(f, bp) / throwSp + 0.2;
    const margin = runT - throwT;
    const lead = base * 2 + (st.forced ? 1 : 0);
    if (margin > -0.1 && (!best || lead > best.lead)) best = { r, base, bp, margin, lead };
  }
  if (mine && P.wantBase > 0) {
    const base = P.wantBase;
    const r = [...S.runState].find(([, st]) => !st.out && st.at !== st.target && st.target === base);
    best = { r: r ? r[0] : null, base, bp: basePos(m, base) };
  }
  if (best) {
    const cov = coverOf(m, best.base);
    if (cov === f) {
      // step on the bag yourself
      P.selfTag = best;
      go(f, best.bp.x, best.bp.z, 1.4);
      if (dist(f, best.bp) < 0.35) {
        P.wantBase = null;
        if (best.r) outOn(m, best.r, f, best.base);
        else P.selfTag = null;
      }
      return;
    }
    const time = dist(f, best.bp) / throwSp + 0.05;
    m.ball.x = f.x;
    m.ball.z = f.z;
    m.ball.y = 1.3;
    lob(m, best.bp.x, 1.1, best.bp.z, time);
    P.throwing = { to: cov, base: best.base, r: best.r, land: m.t + time, from: f };
    P.holder = null;
    P.wantBase = null;
    face(f, best.bp.x, best.bp.z);
    return;
  }
  // nothing doing: get the ball back in to the pitcher
  if (P.holdT > 0.6 && f.slot !== 'P') {
    const p = S.pitcher;
    const time = Math.max(0.35, dist(f, p) / throwSp);
    m.ball.y = 1.3;
    lob(m, p.x, 1.1, p.z, time);
    P.throwing = { to: p, base: null, land: m.t + time, from: f };
    P.holder = null;
  } else if (f.slot === 'P') P.dead = true;
}

function throwArrive(m) {
  const S = m.s;
  const P = S.play;
  const T = P.throwing;
  if (m.t < T.land) return;
  P.throwing = null;
  give(m, T.to);
  P.holder = T.to;
  P.holdT = 0;
  if (T.base == null) {
    P.dead = true;
    return;
  }
  // (whoever is running to that base when the ball gets there)
  const r = T.r || [...S.runState].find(([, x]) => !x.out && x.at !== x.target && x.target === T.base)?.[0];
  const st = S.runState.get(r);
  if (st && !st.out && st.at !== T.base && dist(T.to, basePos(m, T.base)) < 1.2) outOn(m, r, T.to, T.base);
}

function outOn(m, r, fielder, base) {
  const S = m.s;
  const P = S.play;
  const st = S.runState.get(r);
  st.out = true;
  P.selfTag = null;
  const bi = S.runners.indexOf(r);
  if (bi >= 0) S.runners[bi] = null;
  P.outs.push(r);
  m.emit({
    side: S.def,
    type: 'out',
    how: 'force',
    actor: fielder.id,
    batter: r === S.batter ? r.id : null,
    text: `${r.name} is OUT at ${['home', 'first', 'second', 'third', 'home'][base]}!`,
    minor: !r.isPlayer && !fielder.isPlayer,
  });
  m.say(`OUT AT ${['HOME', '1ST', '2ND', '3RD', 'HOME'][base]}!`, 1.1);
  S.outs += 1;
  if (S.outs >= 3) endHalf(m);
}

/** In the field: the throw button throws (hold toward a base to pick it). */
function fieldInput(m, acts) {
  const S = m.s;
  const P = S.play;
  const b = m.ball;
  const mine = b.owner === m.user && P.holder === m.user;
  for (const act of acts) {
    if (act !== 'shoot') continue;
    if (mine)
      P.wantBase = m.tried.has(act) ? 0 : pickBase(m); // pressed early: the best base
    else if (!b.owner) keepPress(m, act, 0.5); // throw the moment you've got it
  }
  m.tags.clear();
  const base = mine && stickOf(m) ? pickBase(m) : 0;
  if (base) m.tags.set(coverOf(m, base), '🎯');
}

/** The base you're holding toward, seen from the middle of the diamond (0 = let them choose). */
function pickBase(m) {
  const st = stickOf(m);
  if (!st) return 0;
  const mid = { x: (m.f.home.x + m.f.bases[1].x) / 2, z: (m.f.home.z + m.f.bases[1].z) / 2 };
  let best = 0;
  let bs = -Infinity;
  for (const i of [1, 2, 3, 4]) {
    const p = basePos(m, i);
    const s = ((p.x - mid.x) * st.x + (p.z - mid.z) * st.z) / (dist(p, mid) || 1);
    if (s > bs) {
      bs = s;
      best = i;
    }
  }
  return best;
}

/** On the bases you run for yourself: one more base, or back to the last one. */
function runInput(m, acts) {
  const S = m.s;
  const P = S.play;
  const st = S.runState.get(m.user);
  if (P.flyOut || !st || st.out || st.at > 3) return;
  const others = [...S.runState.values()].filter((o) => o !== st && !o.out && o.at < 4);
  for (const act of acts) {
    if (act === 'pass') {
      P.order = 'go';
      m.say('GO GO GO!', 0.6);
      const taken = others.some((o) => o.at === st.at + 1 && o.target === o.at);
      if (st.target !== st.at)
        st.extra = true; // on the way already: one more after that
      else if (!taken) st.target = st.at + 1;
    } else if (act === 'shoot') {
      P.order = 'back';
      m.say('HOLD UP!', 0.6);
      st.extra = false;
      // a forced runner has to keep going; otherwise turn around if your base is still free
      if (st.at < 1 || st.target === st.at || st.forced) continue;
      const behind = others.some((o) => o.target === st.at);
      if (!behind && dist(m.user, basePos(m, st.at)) < dist(m.user, basePos(m, st.target))) st.target = st.at;
    }
  }
}

function runnersAI(m) {
  const S = m.s;
  const P = S.play;
  const b = m.ball;
  for (const [r, st] of S.runState) {
    if (st.out) {
      // jog off to the dugout
      const bs = benchSpot(m, 0);
      go(r, bs.x, bs.z, 0.6);
      continue;
    }
    if (st.at === 4) continue;
    const tp = basePos(m, st.target);
    const d = go(r, tp.x, tp.z, st.target !== st.at ? 1.25 : 0.6);
    if (d < 0.3 && st.target !== st.at) {
      // safe at the base
      const prev = st.at;
      st.at = st.target;
      st.forced = false;
      if (S.runners[prev] === r) S.runners[prev] = null;
      if (st.at === 4) {
        P.scored.push(r);
        addRuns(m, 1);
        m.say('RUN SCORES!', 1);
        continue;
      }
      S.runners[st.at] = r;
      // take an extra base? only if the ball is loose far away
      const next = basePos(m, st.at + 1);
      const ballFar =
        !b.owner && !P.throwing && Math.hypot(b.x - next.x, b.z - next.z) > 8 * m.k && P.bounced;
      const ahead = [...S.runState.values()].some((o) => o !== st && !o.out && o.target === st.at + 1);
      const wants = isUser(m, r) && P.order ? st.extra : ballFar; // P.order: you called it yourself
      st.extra = false;
      if (wants && !ahead && st.at < 4 && !P.flyOut) st.target = st.at + 1;
    }
    // runner going back to a base (fly ball caught)
    if (st.target < st.at) st.at = st.target;
  }
}

function checkPlayOver(m) {
  const S = m.s;
  const P = S.play;
  const b = m.ball;
  const moving = [...S.runState.values()].some((st) => !st.out && st.at !== st.target && st.at !== 4);
  const held = b.owner && !P.throwing;
  if (!(held && !moving && (P.dead || P.flyOut || P.holdT > 0.8)) && !(P.t > 14 * m.v)) return;
  // tidy runners into bases
  const R = [null, null, null, null];
  for (const [r, st] of S.runState) if (!st.out && st.at > 0 && st.at < 4) R[st.at] = r;
  S.runners = R;
  const batter = S.batter;
  const bst = S.runState.get(batter);
  const pts = P.scored.length;
  P.reported = true;
  if (P.flyOut) {
    if (pts)
      m.emit({
        side: S.off,
        type: 'sac',
        batter: batter.id,
        points: pts,
        text: `A run scores on the play.`,
        minor: true,
      });
    afterPlay(m);
    return;
  }
  if (bst && !bst.out && bst.at >= 1) {
    const reached = bst.at;
    const fc = P.outs.length > 0;
    const type = fc ? 'fc' : ['', 'hit', 'double', 'triple', 'homer'][reached];
    m.emit({
      side: S.off,
      type,
      actor: batter.id,
      batter: fc ? null : batter.id,
      pitcher: S.pitcher.id,
      points: pts,
      text: fc
        ? `${batter.name} reaches on a fielder's choice.${pts ? ` ${pts} run${pts > 1 ? 's' : ''} in.` : ''}`
        : `${batter.name} with a ${['', 'single', 'double', 'triple', 'inside-the-park homer'][reached]}!${pts ? ` ${pts} run${pts > 1 ? 's' : ''} score!` : ''}`,
      minor: false,
    });
    if (fc && pts) S.lastRbi = batter;
    if (type === 'triple' || type === 'homer') m.say(type === 'homer' ? 'HOME RUN!' : 'TRIPLE!', 1.4);
  } else if (pts) {
    m.emit({
      side: S.off,
      type: 'rbi',
      batter: batter.id,
      points: pts,
      text: `${pts} run${pts > 1 ? 's' : ''} score on the play.`,
      minor: true,
    });
  }
  afterPlay(m);
}

function hintFor(m) {
  const S = m.s;
  const u = m.user;
  if (!u) return '';
  if (baseballRules.waiting(m)) {
    const lineup = m.team(S.off);
    const ahead = (lineup.indexOf(u) - (S.order[S.off] % lineup.length) + lineup.length) % lineup.length;
    return `${ahead === 0 ? "You're up next!" : `${ahead + 1} batters until your turn.`} Hold {shoot} to speed up`;
  }
  if (S.phase === 'pitch') {
    const P = S.pitch;
    if (isUser(m, S.batter))
      return '{shoot} to swing when the bar hits the green! Hold up = fly ball, down = grounder';
    if (isUser(m, S.pitcher)) {
      if (P.state === 'ready') return 'Your pitch! Aim with up / down, then hold {shoot} to wind up';
      if (P.state === 'windup') return 'Let go in the green to throw a strike!';
      return 'Here it comes...';
    }
    if (m.userSide === S.def) return 'Get ready! If the ball comes your way, run it down';
    return "You're on base. Get ready to run!";
  }
  if (S.phase === 'inplay') {
    if (m.userSide === S.off) return running(m) ? '{pass} go for the next base · {shoot} hold up' : '';
    if (m.ball.owner === u) return 'Hold {move} toward a base and press {shoot} to throw there';
    return '{move} to chase the ball · {shoot} throw as soon as you have it';
  }
  return '';
}
