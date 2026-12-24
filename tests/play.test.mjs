// Playable matches: every sport runs a full game to the final whistle, with or
// without a person at the controls, and its result works like a simulated one.
import assert from 'node:assert/strict';
import test from 'node:test';
import { FIELD_SIZE, fieldSizes } from '../src/data/fieldSizes.js';
import { KIDS } from '../src/data/kids.js';
import { SPORT_IDS } from '../src/data/world.js';
import { matchSide } from '../src/game/league.js';
import { eventCredits } from '../src/game/leagueStats.js';
import { RULES, createLive, resultOf, runHeadless, step } from '../src/game/play/index.js';
import { bestLineup } from '../src/game/team.js';
import { newGame, statsOf } from '../src/game/state.js';
import { edgePoint } from '../src/ui/playEdges.js';
import { opts } from './helpers.mjs';

/** The size the 2D fields were drawn at before the full-size ones. */
const SMALL = {
  soccer: { L: 26, W: 16 },
  basketball: { L: 18, W: 10 },
  baseball: { L: 26, W: 26 },
  football: { L: 30, W: 13 },
};
/** Field info like the one the venue builds (diamond laid out like buildDiamond). */
function fieldFor(sport, sizes = FIELD_SIZE) {
  const f = { sport, cx: 0, cz: 0, ...sizes[sport] };
  if (sport === 'baseball') {
    const d = fieldSizes(sport, f.L);
    const hx = d.homeX;
    const bd = d.basePath;
    const at = (deg, r) => ({
      x: hx + Math.cos((deg * Math.PI) / 180) * r,
      z: Math.sin((deg * Math.PI) / 180) * r,
    });
    f.home = { x: hx, z: 0 };
    f.bases = [at(45, bd), at(0, bd * Math.SQRT2), at(-45, bd)];
    f.mound = { x: hx + d.mound, z: 0 };
    f.fenceR = d.fenceR;
  }
  return f;
}

function sidesFor(sport) {
  const s = newGame(opts(sport));
  const pool = KIDS.filter((k) => k.grade_at_start === 3);
  s.team.roster = ['PLAYER', ...pool.slice(0, 11).map((k) => k.id)];
  const home = matchSide(s, s.team.name, { home: true });
  const awayIds = pool.slice(11, 23).map((k) => k.id);
  const away = {
    name: 'Rivals',
    lineup: bestLineup(s, awayIds).lineup.map((x) => ({
      ...x,
      name: 'R',
      stats: statsOf(s, x.id),
      isPlayer: false,
    })),
    bonus: 0,
  };
  return { home, away };
}

function checkResult(sport, res) {
  assert.equal(res.score.length, 2);
  for (const n of res.score) assert.ok(Number.isInteger(n) && n >= 0, `${sport} score ${res.score}`);
  const total = [0, 0];
  for (const e of res.events) if (e.points && e.side) total[e.side === 'home' ? 0 : 1] += e.points;
  assert.deepEqual(total, res.score, `${sport}: scoring events add up to the score`);
  assert.equal(res.events.at(-1).type, 'end');
  assert.ok(res.lineups.home.length && res.lineups.away.length);
  for (const e of res.events) for (const [id] of eventCredits(sport, e)) assert.ok(typeof id === 'string');
}

test('live play: every sport finishes a full AI game with a sane result', () => {
  for (const sport of SPORT_IDS) {
    for (let seed = 1; seed <= 4; seed++) {
      const m = createLive({
        sport,
        f: fieldFor(sport, seed > 2 ? SMALL : FIELD_SIZE),
        sides: sidesFor(sport),
        playerSide: 'home',
        seed,
        rules: RULES[sport],
      });
      const res = runHeadless(m, 1200);
      assert.ok(m.over, `${sport} game ${seed} ended`);
      checkResult(sport, res);
    }
  }
});

test('live play: a person mashing buttons on either side never breaks a game', () => {
  for (const sport of SPORT_IDS) {
    for (const side of ['home', 'away']) {
      const m = userMatch(sport, side, fieldFor(sport), 7);
      assert.ok(m.user, `${sport}: someone to control`);
      let t = 0;
      let k = 0;
      while (!m.over && t < 1200) {
        const u = m.user;
        const b = m.ball;
        const dx = b.x - u.x;
        const dz = b.z - u.z;
        const d = Math.hypot(dx, dz) || 1;
        m.input = { mx: dx / d, mz: dz / d, sprint: k % 3 === 0 };
        if (++k % 25 === 0) m.actions.push(k % 50 ? 'shoot' : 'pass');
        step(m, 1 / 60);
        t += 1 / 60;
      }
      assert.ok(m.over, `${sport} (${side}) ended`);
      checkResult(sport, resultOf(m));
    }
  }
});

test('live play: your own kid starts as the one you control', () => {
  for (const sport of SPORT_IDS) {
    const sides = sidesFor(sport);
    const m = createLive({
      sport,
      f: fieldFor(sport),
      sides,
      playerSide: 'home',
      userSide: 'home',
      seed: 3,
      rules: RULES[sport],
    });
    const me = m.team('home').find((a) => a.isPlayer);
    if (me && sport !== 'soccer' && sport !== 'football' && sport !== 'baseball') assert.equal(m.user, me);
    assert.ok(m.user && m.user.side === 'home', `${sport}: you control one of your own kids`);
  }
});

// Controls: what a button press does, on both sides of a turned diamond too.
const DT = 1 / 60;
const START = { soccer: 'FWD', basketball: 'SF', football: 'QB', baseball: 'P' };
/** A match with your character at `pos` (by default where the ball comes to them most). */
function userMatch(sport, side = 'home', f = fieldFor(sport), seed = 5, pos = START[sport]) {
  const sides = sidesFor(sport);
  const { lineup } = sides.home;
  const me = lineup.findIndex((a) => a.isPlayer);
  const to = lineup.findIndex((a) => a.pos === pos);
  if (lineup[me].pos !== pos) {
    [lineup[me].pos, lineup[to].pos] = [pos, lineup[me].pos];
    [lineup[me], lineup[to]] = [lineup[to], lineup[me]];
  }
  if (side === 'away') [sides.home, sides.away] = [sides.away, sides.home];
  return createLive({
    sport,
    f,
    sides,
    playerSide: side,
    userSide: side,
    seed,
    rules: RULES[sport],
  });
}
/** Steps until `done(m)` or the time runs out; returns whether it happened. */
function runUntil(m, done, seconds = 30, each = () => {}) {
  for (let t = 0; t < seconds && !m.over; t += DT) {
    each(m);
    step(m, DT);
    if (done(m)) return true;
  }
  return false;
}
/** Open play with the ball at your kid's feet and the other team parked far away. */
function withBall(sport) {
  const m = userMatch(sport);
  m.s.phase = 'live';
  m.s.restart = null;
  const u = m.user;
  m.ball.owner = m.ball.last = u;
  Object.assign(u, { x: m.f.cx + 2, z: m.f.cz, rot: Math.PI / 2 });
  for (const a of m.team('away'))
    if (a.pos !== 'GK') Object.assign(a, { x: m.f.cx - m.f.L / 2 + 1, stun: 99 });
  return m;
}
const press = (m, act) => {
  m.input[act] = true;
  m.actions.push(act);
};
const letGo = (m, act) => {
  m.input[act] = false;
  m.actions.push(`${act}-up`);
};

test('controls: the kid you steer gets going and turns around quickly', () => {
  for (const sport of ['soccer', 'basketball']) {
    const m = withBall(sport);
    m.input.mx = 1;
    for (let i = 0; i < 9; i++) step(m, DT); // 0.15 s
    assert.ok(m.user.vx > 0.8 * 0.9 * m.user.speed, `${sport}: near full speed, ${m.user.vx}`);
    m.input.mx = -1;
    for (let i = 0; i < 12; i++) step(m, DT);
    assert.ok(m.user.vx < -1.5, `${sport}: turned around, ${m.user.vx}`);
  }
});

test('controls: you are your own character from start to finish, in every sport and spot', () => {
  const spots = {
    soccer: ['GK', 'DEF', 'FWD'],
    basketball: ['PG', 'C'],
    football: ['QB', 'RB', 'WR', 'DB', 'LB'],
    baseball: ['P', 'C', 'OF'],
  };
  for (const sport of SPORT_IDS)
    for (const pos of spots[sport]) {
      const m = userMatch(sport, 'home', undefined, 7, pos);
      assert.ok(m.user.isPlayer && m.user.pos === pos, `${sport} ${pos}`);
      const me = m.user;
      let i = 0;
      runUntil(
        m,
        () => {
          assert.equal(m.user, me, `${sport} ${pos}: control never moves to somebody else`);
          return false;
        },
        120,
        () => {
          i++;
          m.input.mx = Math.sin(i / 90);
          m.input.mz = Math.cos(i / 70);
          if (i % 25 === 0) m.actions.push(i % 50 ? 'pass' : 'shoot');
        },
      );
    }
});

test('controls: with your character on the bench, both teams play by themselves', () => {
  const sides = sidesFor('soccer');
  for (const a of sides.home.lineup) a.isPlayer = false;
  const m = createLive({
    sport: 'soccer',
    f: fieldFor('soccer'),
    sides,
    playerSide: 'home',
    userSide: 'home',
    seed: 2,
    rules: RULES.soccer,
  });
  assert.equal(m.user, null);
  assert.equal(runHeadless(m, 1600).events.at(-1).type, 'end');
});

test('controls: you pass to the kid you aim at, and call for the ball to get it back', () => {
  for (const sport of ['soccer', 'basketball']) {
    const m = withBall(sport);
    m.input.mx = -1;
    m.actions.push('pass');
    step(m, DT);
    m.input.mx = 0;
    // (somebody back in front of their goal, so you're onside)
    if (sport === 'soccer')
      for (const a of m.team('away').slice(-2)) Object.assign(a, { x: m.f.cx + 15, z: 9 });
    const to = m.s.pass.to;
    assert.ok(!to.isPlayer);
    assert.ok(
      runUntil(m, () => m.ball.owner === to, 4),
      `${sport}: they got it`,
    );
    assert.equal(RULES[sport].labels(m).pass, 'CALL');
    m.actions.push('pass');
    assert.ok(
      runUntil(m, () => m.s.pass?.to === m.user, 3),
      `${sport}: they pass it to you when you call`,
    );
    assert.ok(
      runUntil(m, () => m.ball.owner === m.user, 4),
      `${sport}: you run onto it by yourself`,
    );
  }
});

test('soccer: keepers keep hold of the ball, and goal kicks reach a teammate', () => {
  let kicks = 0;
  let kept = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const m = createLive({
      sport: 'soccer',
      f: fieldFor('soccer'),
      sides: sidesFor('soccer'),
      seed,
      rules: RULES.soccer,
    });
    let kick = null;
    while (!m.over && m.t < 400) {
      const holder = m.ball.owner;
      const R = m.s.restart;
      step(m, DT);
      if (holder?.pos === 'GK') assert.notEqual(m.s.restart?.type, 'corner', 'keeper went over the line');
      if (R?.type === 'goalkick' && !m.s.restart) kick = R.side;
      if (kick && (m.ball.owner || m.s.phase !== 'live')) {
        kicks++;
        if (m.ball.owner?.side === kick) kept++;
        kick = null;
      }
    }
  }
  assert.ok(kicks > 10, `${kicks} goal kicks`);
  assert.ok(kept / kicks > 0.85, `kept ${kept} of ${kicks}`);
});

test('soccer: nobody can shove a keeper who has the ball', () => {
  const m = userMatch('soccer');
  const gk = m.team('home').find((a) => a.pos === 'GK');
  m.s.phase = 'live';
  m.s.restart = null;
  Object.assign(gk, { x: m.f.cx - m.f.L / 2 + 0.6, z: m.f.cz });
  m.ball.owner = m.ball.last = gk;
  const at = { x: gk.x, z: gk.z };
  for (const a of m.team('away')) Object.assign(a, { x: gk.x + 0.3, z: gk.z + 0.1 });
  for (let i = 0; i < 50; i++) step(m, DT);
  assert.equal(m.ball.owner, gk);
  assert.ok(Math.hypot(gk.x - at.x, gk.z - at.z) < 0.05);
});

test('basketball: throw-ins reach a teammate', () => {
  let n = 0;
  let kept = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const m = createLive({
      sport: 'basketball',
      f: fieldFor('basketball'),
      sides: sidesFor('basketball'),
      seed,
      rules: RULES.basketball,
    });
    let side = null;
    while (!m.over && m.t < 400) {
      const I = m.s.inbound;
      step(m, DT);
      if (I && !m.s.inbound) side = I.side;
      if (side && (m.ball.owner || m.s.phase !== 'live')) {
        n++;
        if (m.ball.owner?.side === side && m.s.phase === 'live') kept++;
        side = null;
      }
    }
  }
  assert.ok(kept / n > 0.9, `kept ${kept} of ${n}`);
});

test('controls: soccer shots charge while held and go when you let go', () => {
  const speed = (hold) => {
    const m = withBall('soccer');
    press(m, 'shoot');
    for (let i = 0; i < hold; i++) step(m, DT);
    if (hold > 1) assert.equal(m.ball.owner, m.user, 'still has it while charging');
    letGo(m, 'shoot');
    step(m, DT);
    assert.equal(m.ball.owner, null, 'shot on release');
    return Math.hypot(m.ball.vx, m.ball.vz);
  };
  assert.ok(speed(36) > speed(1) + 1.5, 'a held shot is harder than a tap');
});

test('controls: letting go in the green beats a rushed basketball shot', () => {
  const makes = (hold) => {
    let made = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const m = withBall('basketball');
      for (let i = 0; i < seed; i++) m.rng();
      m.user.x = m.f.cx + m.f.L / 2 - 4;
      press(m, 'shoot');
      for (let i = 0; i < hold; i++) step(m, DT);
      letGo(m, 'shoot');
      step(m, DT);
      if (m.s.flight?.made) made++;
    }
    return made;
  };
  assert.ok(makes(30) > makes(13) * 1.2);
});

test('controls: a button pressed a moment too early still counts', () => {
  const m = userMatch('soccer');
  m.actions.push('pass'); // before the kickoff is ready
  assert.ok(
    runUntil(m, () => m.s.phase === 'live', 1.6),
    'kicked off',
  );
  const b = withBall('basketball');
  b.ball.owner = b.team('home').find((a) => a !== b.user);
  b.actions.push('pass'); // call for it
  runUntil(b, () => b.s.pass?.to === b.user, 3);
  press(b, 'shoot'); // ball still in the air
  assert.ok(
    runUntil(b, () => b.user.ai.shot, 1.5),
    'catch and shoot',
  );
});

test('controls: the football numbers throw to that receiver, and the snap waits for the line-up', () => {
  const m = userMatch('football');
  m.actions.push('shoot');
  assert.ok(
    runUntil(m, () => m.targets, 12),
    'snapped',
  );
  assert.ok(m.actors.every((a) => !a.ai.spot || Math.hypot(a.x - a.ai.spot.x, a.z - a.ai.spot.z) < 0.8));
  const t = m.targets[2];
  m.actions.push(`throw:${t.n}`);
  step(m, DT);
  assert.equal(m.s.play.pass.to, t.a);
  assert.ok(m.user.isPlayer, 'you are still the quarterback');
});

test('controls: baseball fielders can be steered and throw to the base you hold toward', () => {
  // the backyard diamond is turned around: right on the stick is still right on the screen
  const flip = (f) => {
    const r = (p) => ({ x: -p.x, z: -p.z });
    return { ...f, home: r(f.home), bases: f.bases.map(r), mound: r(f.mound) };
  };
  for (const f of [fieldFor('baseball'), flip(fieldFor('baseball'))]) {
    let steered = false;
    const thrown = new Set();
    for (let seed = 1; seed < 150 && thrown.size < 3; seed++) {
      const m = userMatch('baseball', 'home', f, seed);
      const want = 1 + (seed % 3);
      const mid = { x: (f.home.x + f.bases[1].x) / 2, z: (f.home.z + f.bases[1].z) / 2 };
      const base = f.bases[want - 1];
      let asked = false;
      runUntil(
        m,
        () => m.s.phase === 'inplay' && m.s.play.throwing && asked,
        60,
        () => {
          const S = m.s;
          m.input.mx = m.input.mz = 0;
          asked = false;
          if (S.phase === 'pitch' && S.pitch.state === 'ready') m.actions.push('shoot');
          else if (S.phase === 'pitch' && S.pitch.state === 'windup' && S.pitch.meter > 0.75)
            m.actions.push('shoot');
          else if (S.phase === 'inplay' && m.ball.owner === m.user && S.play.holder === m.user) {
            m.input.mx = base.x - mid.x;
            m.input.mz = base.z - mid.z;
            m.actions.push('shoot');
            asked = true;
          } else if (S.phase === 'inplay' && !m.ball.owner && !S.play.throwing) {
            steered = true;
          }
        },
      );
      if (asked && m.s.play?.throwing) {
        const to = m.s.play.throwing;
        if (to.base != null) {
          assert.equal(to.base, want);
          thrown.add(want);
        }
      }
    }
    assert.ok(steered);
    assert.equal(thrown.size, 3, `threw to ${[...thrown]}`);
  }
});

test('controls: sending the runners takes an extra base, holding stops them', () => {
  const bases = (act) => {
    let total = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const m = userMatch('baseball', 'away', undefined, seed);
      let sent = false;
      const hit = runUntil(
        m,
        () => m.s.phase === 'inplay',
        60,
        () => {
          const P = m.s.pitch;
          if (m.s.phase === 'pitch' && P.state === 'flight' && !P.swing && m.t >= P.arrive - DT)
            m.actions.push('shoot');
        },
      );
      if (!hit) continue;
      const st = m.s.runState.get(m.s.batter);
      let tried = 0;
      runUntil(
        m,
        () => m.s.phase !== 'inplay',
        20,
        () => {
          if (!sent) m.actions.push(act);
          sent = true;
          tried = Math.max(tried, st.target);
        },
      );
      total += tried;
    }
    return total;
  };
  const [sent, heldUp] = [bases('pass'), bases('shoot')];
  assert.ok(sent > heldUp, `sent ${sent}, held ${heldUp}`);
});

test('controls: every sport says what its two buttons do in every situation', () => {
  for (const sport of SPORT_IDS) {
    const m = userMatch(sport);
    runUntil(
      m,
      () => {
        const l = RULES[sport].labels(m);
        for (const k of ['pass', 'shoot'])
          assert.ok(l[k] === null || /^[A-Z ]+$/.test(l[k]), `${sport} ${k}`);
        assert.doesNotMatch(m.hint, /\b(Space|Shift|E) /, 'hints use {shoot} style names, not fixed keys');
        return false;
      },
      90,
    );
  }
});

test('fields: rules scale with the field, and small fields play as they were tuned', () => {
  for (const sport of SPORT_IDS) {
    const make = (sizes) => userMatch(sport, 'home', fieldFor(sport, sizes));
    assert.ok(Math.abs(make(SMALL).k - 1) < 1e-9, sport);
    const m = make(FIELD_SIZE);
    assert.ok(m.k > 1.35 && m.k < 1.6, `${sport} ${m.k}`);
    const { minX, maxX, minZ, maxZ } = m.bounds;
    for (const a of m.actors) {
      assert.ok(a.x >= minX && a.x <= maxX && a.z >= minZ && a.z <= maxZ, `${sport} ${a.pos} on the field`);
    }
  }
});

test('edge pins: hidden in view, on the edge and pointing the right way otherwise', () => {
  const box = { left: 0, top: 0, right: 200, bottom: 100 };
  assert.equal(edgePoint({ x: 50, y: 50, visible: true }, box), null);
  const right = edgePoint({ x: 900, y: 50, visible: true }, box);
  assert.deepEqual([right.x, right.y, right.turn], [200, 50, 0]);
  const up = edgePoint({ x: 100, y: -400, visible: true }, box);
  assert.deepEqual([up.x, up.y], [100, 0]);
  const behind = edgePoint({ x: 110, y: 50, visible: false }, box);
  assert.equal(behind.x, 200, 'behind the camera still goes to the edge');
});

test('controls: a throw button held before the batter is ready still winds up', () => {
  const m = userMatch('baseball', 'home', fieldFor('baseball'), 3);
  runUntil(m, () => m.s.phase === 'pitch' && m.s.pitch.state === 'ready', 20);
  m.actions.push('shoot'); // pressed once, too early, and kept down
  m.input.shoot = true;
  runUntil(m, () => m.s.pitch.state === 'windup' && m.meter?.v > 0.7, 8);
  assert.equal(m.s.pitch.state, 'windup');
  m.input.shoot = false;
  m.actions.push('shoot-up');
  step(m, 1 / 60);
  assert.equal(m.s.pitch.state, 'flight', 'letting go throws it');
});
