// Match controls in the real game: every sport on a keyboard, on a phone-sized touch
// screen (real multi-touch) and with a simulated controller.
// Usage: node tests/e2e-sports.mjs [outDir]   (needs Playwright and a built dist/)
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { drawLess } from './browser.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || path.join(root, 'test-screens');
await mkdir(out, { recursive: true });
const pwPath = process.env.PLAYWRIGHT_PATH || 'playwright';
const { chromium } = await import(pwPath.startsWith('/') ? pathToFileURL(pwPath).href : pwPath);
const url = pathToFileURL(path.join(root, 'dist/index.html')).href;
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const errors = [];
const check = (ok, what) => {
  console.log(ok ? 'ok  ' : 'FAIL', what);
  if (!ok) errors.push(what);
};

/** A page with a game started and the match of `sport` on screen, how-to card still up. */
async function open(options, init) {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  // Software rendering is slow, so test on the lightest graphics setting.
  await page.addInitScript(() => localStorage.setItem('nh-quality', 'low'));
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  if (init) await page.addInitScript(init);
  await page.goto(url);
  await drawLess(page);
  await page.waitForTimeout(1000);
  await page.click('text=New Game');
  await page.waitForSelector('input[placeholder="Your name"]');
  await page.fill('input[placeholder="Your name"]', 'Tess');
  await page.click("text=Let's go!");
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__bl.closeAllModals());
  return page;
}
const start = async (page, sport) => {
  await page.evaluate((s) => {
    localStorage.removeItem('bl-howto');
    window.__bl.match(s, true, { soccer: 5, basketball: 2, football: 0, baseball: 0 }[s]);
  }, sport);
  await page.waitForSelector('.play-howto');
  await page.waitForTimeout(700); // the scene fades in
};
/**
 * Runs until `fn(match)` is true in the page (or gives up after `ms`). A match moves at most
 * 1/12 s a frame, so slow frames count as that much: a slow machine gets the same game time.
 */
const until = (page, fn, what, ms = 15000) =>
  page
    .evaluate(
      ([src, limit]) =>
        new Promise((done, fail) => {
          const test = new Function('m', `return (${src})(m)`);
          let left = limit;
          let last = performance.now();
          const look = (now) => {
            left -= Math.min(Math.max(0, now - last), 1000 / 12);
            last = now;
            if (test(window.__game.livePlay)) done();
            else if (left < 0) fail(new Error('gave up'));
            else requestAnimationFrame(look);
          };
          requestAnimationFrame(look);
        }),
      [String(fn), ms],
    )
    .then(() => check(true, what))
    .catch(async () => {
      check(false, what);
      const now = await page.evaluate(() => {
        const m = window.__game.livePlay;
        const { user, ball, t, input, s, banner, events } = m || { events: [], s: {}, ball: {} };
        const last = events.slice(-3).map((e) => e.text);
        const owner = ball.owner?.name;
        return { t, phase: s.phase, user: user?.name, owner, input, banner: banner?.text, last };
      });
      console.log('     ', JSON.stringify(now));
    });
const leave = async (page) => {
  await page.evaluate(() => {
    window.__bl.closeAllModals();
    document.querySelector('.play-hud .sim').click();
  });
  await page.waitForSelector('text=Head out');
  await page.evaluate(() => window.__bl.closeAllModals());
};
/** Gives your kid the ball in the open, with everybody else out of the way. */
const giveBall = (page) =>
  page.evaluate(() => {
    const m = window.__game.livePlay;
    const S = m.s;
    S.phase = 'live';
    S.restart = S.inbound = S.pass = S.flight = null;
    const u = m.user;
    m.ball.owner = m.ball.last = u;
    m.ball.held = false;
    u.x = m.f.cx + 2;
    u.z = m.f.cz;
    u.rot = Math.PI / 2;
    for (const a of m.team(m.userSide === 'home' ? 'away' : 'home')) {
      if (a.pos === 'GK') continue;
      a.x = m.f.cx - m.f.L / 2 + 1;
      a.stun = 60;
    }
  });

// Keyboard
async function keyboard() {
  const page = await open({ viewport: { width: 1280, height: 720 } });
  const k = page.keyboard;

  await start(page, 'soccer');
  await page.screenshot({ path: path.join(out, 's01-howto.png') });
  check(await page.evaluate(() => window.__game.livePlay.t === 0), 'the match waits for the how-to card');
  await k.press('Space');
  await until(page, (m) => m.t > 0.2, 'Space starts the game');
  await k.press('KeyE'); // early: kicks off as soon as it's ready
  await until(page, (m) => m.s.phase === 'live', 'kickoff pass pressed early still happens', 5000);
  await giveBall(page);
  await k.press('KeyE');
  await until(
    page,
    (m) => m.s.pass && !m.s.pass.to.isPlayer && m.user.isPlayer,
    'soccer: after a pass you are still your own character',
    1500,
  );
  await until(page, (m) => m.ball.owner && m.ball.owner !== m.user, 'soccer: a teammate gets it', 4000);
  await page.evaluate(() => {
    // somebody back in front of their goal, so you're onside
    const m = window.__game.livePlay;
    for (const a of m.team('away').slice(-2)) Object.assign(a, { x: m.f.cx + 15, z: m.f.cz + 9 });
  });
  await k.press('KeyE');
  await until(page, (m) => m.s.pass?.to === m.user, 'soccer: calling for the ball gets you a pass', 3000);
  await until(page, (m) => m.ball.owner === m.user, 'soccer: you run onto it by yourself', 4000);
  await giveBall(page);
  await k.down('Space');
  await until(page, (m) => m.meter && m.meter.v > 0.6, 'soccer: holding shoot charges the meter', 3000);
  await page.screenshot({ path: path.join(out, 's02-soccer-charge.png') });
  await k.up('Space');
  await until(
    page,
    (m) => !m.ball.owner && Math.hypot(m.ball.vx, m.ball.vz) > 8,
    'soccer: letting go shoots',
    1000,
  );
  await k.press('Escape');
  await page.waitForTimeout(150);
  check((await page.$('#modal.show')) != null, 'Esc pauses');
  await k.press('Escape');
  await page.waitForTimeout(150);
  check((await page.$('#modal.show')) == null, 'Esc again resumes');
  await leave(page);

  await start(page, 'basketball');
  await k.press('Enter');
  await giveBall(page);
  await k.down('Space');
  await until(
    page,
    (m) => m.meter && m.meter.v > 0.58,
    'basketball: holding shoot goes up for the shot',
    3000,
  );
  await k.up('Space');
  await until(page, (m) => m.s.flight && !m.ball.owner, 'basketball: letting go releases it', 1000);
  await leave(page);

  await start(page, 'football');
  await k.press('Enter');
  await page.waitForTimeout(200);
  await k.press('Space');
  await until(page, (m) => m.s.phase === 'live', 'football: snaps once everybody is lined up', 8000);
  await until(page, (m) => m.targets?.length > 2, 'football: receivers are numbered', 2000);
  await page.screenshot({ path: path.join(out, 's03-football-throw.png') });
  // teammates out of the picture get a pin at the edge of the screen
  const pins = await page.evaluate(async () => {
    const eng = window.__game.engine;
    const real = eng.toScreen;
    eng.toScreen = (x, y, z) => ({ ...real.call(eng, x, y, z), x: 5000 });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const list = [...document.querySelectorAll('.play-edge:not(.hidden)')].map((n) => n.textContent);
    eng.toScreen = real;
    return list;
  });
  check(pins.length > 3 && pins.some((t) => /2/.test(t)), `off-screen receivers are pinned: ${pins}`);
  await page.evaluate(() => (window.__want = window.__game.livePlay.targets[1].a));
  await k.press('Digit2');
  await until(
    page,
    (m) => m.s.play.pass?.to === window.__want && m.user.isPlayer,
    'football: 2 throws to receiver 2',
    1500,
  );
  await leave(page);

  await start(page, 'baseball');
  await k.press('Enter');
  await until(
    page,
    (m) => m.s.phase === 'pitch' && m.s.pitch.state === 'ready' && m.s.pitch.t > 0.5,
    'baseball: your turn to pitch',
  );
  await k.down('Space');
  await until(page, (m) => m.meter?.v > 0.72, 'baseball: holding winds up', 6000);
  await k.up('Space');
  await until(
    page,
    (m) => m.s.pitch.state === 'flight' && m.s.pitch.quality > 0.5,
    'baseball: letting go in the green throws it',
    1000,
  );
  await leave(page);
  await page.context().close();
}

// Touch
async function touch() {
  const page = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const cdp = await page.context().newCDPSession(page);
  const fingers = new Map();
  const send = (type) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [...fingers].map(([id, p]) => ({ id, ...p })),
    });
  const put = async (id, x, y) => {
    const type = fingers.has(id) ? 'touchMove' : 'touchStart';
    fingers.set(id, { x, y });
    await send(type);
  };
  const lift = async (id) => {
    fingers.delete(id);
    await send('touchEnd');
  };
  const at = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const go = () => page.tap("text=Got it, let's go!");

  await start(page, 'soccer');
  await page.screenshot({ path: path.join(out, 's04-howto-touch.png') });
  await go();
  await page.waitForTimeout(300);
  // the stick works right where the info card used to swallow touches
  await giveBall(page);
  await put(1, 120, 340);
  await put(1, 170, 340);
  await until(
    page,
    (m) => m.input.mx > 0.8 && !m.input.sprint && m.user.vx > 1.5,
    'touch: the stick runs',
    3000,
  );
  await put(1, 230, 340);
  await until(page, (m) => m.input.sprint, 'touch: pushing past the ring sprints', 1500);
  await put(2, ...(await at('.play-tbtn.shoot')));
  await until(
    page,
    (m) => m.meter?.v > 0.4 && m.input.mx > 0.8,
    'touch: steer and charge a shot with two thumbs',
    2500,
  );
  await page.screenshot({ path: path.join(out, 's05-soccer-touch.png') });
  await put(2, 640, 200); // the thumb slides off the button: still held
  await page.waitForTimeout(60);
  check(
    await page.evaluate(() => window.__game.livePlay.input.shoot),
    'touch: sliding off the button keeps it held',
  );
  await lift(2);
  await until(page, (m) => !m.ball.owner, 'touch: lifting the thumb shoots', 1000);
  await lift(1);
  await until(page, (m) => m.input.mx === 0, 'touch: lifting the stick stops', 1000);
  await leave(page);

  await start(page, 'football');
  await go();
  await page.waitForTimeout(200);
  await page.tap('.play-tbtn.shoot');
  await until(page, (m) => m.targets?.length > 2, 'touch: HIKE snaps the ball', 8000);
  await page.screenshot({ path: path.join(out, 's06-football-touch.png') });
  await page.evaluate(() => (window.__want = window.__game.livePlay.targets[0].a));
  await page.tap('.play-target >> nth=0');
  await until(
    page,
    (m) => m.s.play.pass?.to === window.__want && m.user.isPlayer,
    'touch: tapping a receiver throws to them',
    1500,
  );
  await leave(page);

  for (const sport of ['basketball', 'baseball']) {
    await start(page, sport);
    await go();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(out, `s07-${sport}-touch.png`) });
    await leave(page);
  }
  // upright phone
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page, 'football');
  await page.screenshot({ path: path.join(out, 's08-howto-portrait.png') });
  await go();
  await page.waitForTimeout(200);
  await page.tap('.play-tbtn.shoot');
  await until(page, (m) => m.targets?.length > 2, 'touch, upright: snap', 8000);
  await page.screenshot({ path: path.join(out, 's09-football-portrait.png') });
  await leave(page);
  await page.context().close();
}

// Controller
async function pad() {
  const page = await open({ viewport: { width: 1280, height: 720 } }, () => {
    const p = {
      id: 'Test Pad',
      index: 0,
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    window.__pad = p;
    navigator.getGamepads = () => [p];
    window.__press = (i, on) => (p.buttons[i] = { pressed: on, value: on ? 1 : 0 });
  });
  const set = (i, on) => page.evaluate(([b, v]) => window.__press(b, v), [i, on]);
  const hit = async (i) => {
    await set(i, true);
    await page.waitForTimeout(120);
    await set(i, false);
    await page.waitForTimeout(120);
  };
  await start(page, 'soccer');
  await hit(0);
  await until(page, (m) => m.t > 0.1, 'pad: A starts the game', 2000);
  await giveBall(page);
  await set(2, true);
  await until(page, (m) => m.meter?.v > 0.6, 'pad: holding X charges the shot', 3000);
  await page.screenshot({ path: path.join(out, 's10-soccer-pad.png') });
  await set(2, false);
  await until(page, (m) => !m.ball.owner && !m.input.shoot, 'pad: letting go shoots', 1000);
  await hit(9);
  check((await page.$('#modal.show')) != null, 'pad: Start pauses');
  await hit(1);
  check((await page.$('#modal.show')) == null, 'pad: B resumes');
  await page.context().close();
}

await Promise.all([keyboard(), touch(), pad()].map((p) => p.catch((e) => errors.push(String(e.stack || e)))));
console.log(`\n${errors.length} errors`);
for (const e of errors.slice(0, 15)) console.log(e);
await browser.close();
process.exit(errors.length ? 1 : 0);
