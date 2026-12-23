// Shared helpers for the browser tests.

/**
 * Software rendering takes most of a second per picture, which slows the game's
 * clock to a crawl. The game still runs every step; it just draws twice a second.
 */
export const drawLess = (page) =>
  page.evaluate(() => {
    const engine = window.__bl.engine;
    const draw = engine.draw.bind(engine);
    let last = 0;
    engine.draw = (dt) => {
      const now = performance.now();
      if (now - last < 500 && engine.world === engine._drawn) return;
      draw(dt);
      engine._drawn = engine.world;
      last = performance.now();
    };
  });
