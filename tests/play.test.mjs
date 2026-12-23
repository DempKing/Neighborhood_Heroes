// Playable matches: every sport runs a full game to the final whistle, with or
// without a person at the controls, and its result works like a simulated one.
import assert from 'node:assert/strict';
import test from 'node:test';
import { KIDS } from '../src/data/kids.js';
import { SPORT_IDS } from '../src/data/world.js';
import { matchSide } from '../src/game/league.js';
import { eventCredits } from '../src/game/leagueStats.js';
import { RULES, createLive, resultOf, runHeadless, step } from '../src/game/play/index.js';
import { bestLineup } from '../src/game/team.js';
import { newGame, statsOf } from '../src/game/state.js';
import { FIELD_SIZE } from '../src/world3d/fields.js';
import { opts } from './helpers.mjs';

/** Field info like the one the venue builds (diamond laid out like buildDiamond). */
function fieldFor(sport) {
  const f = { sport, cx: 0, cz: 0, ...FIELD_SIZE[sport] };
  if (sport === 'baseball') {
    const hx = -11.5;
    const bd = 6.4;
    const at = (deg, d) => ({
      x: hx + Math.cos((deg * Math.PI) / 180) * d,
      z: Math.sin((deg * Math.PI) / 180) * d,
    });
    f.home = { x: hx, z: 0 };
    f.bases = [at(45, bd), at(0, bd * Math.SQRT2), at(-45, bd)];
    f.mound = { x: hx + bd * 0.707 * 0.95, z: 0 };
    f.fenceR = 19;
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
    for (let seed = 1; seed <= 3; seed++) {
      const m = createLive({
        sport,
        f: fieldFor(sport),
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
      const m = createLive({
        sport,
        f: fieldFor(sport),
        sides: sidesFor(sport),
        playerSide: side,
        userSide: side,
        seed: 7,
        rules: RULES[sport],
      });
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
