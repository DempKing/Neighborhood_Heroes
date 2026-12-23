// Caps, beanies and bucket hats, sculpted onto a Clay over the head. hatLine in
// hair.js says where their edge runs, so the hair is tucked in under it.
import { shade } from './build.js';
import { lerp, smooth, STUFF } from './clay.js';
import { hatLine } from './hair.js';

const TAU = Math.PI * 2;

/** at = the middle of the head. accent = the pompom or badge color, hair shows through a snapback. */
export function sculptHat(clay, kind, R, at, color, accent, hair) {
  const back = kind === 'backwards cap' ? -1 : 1; // a backwards cap is a cap turned around
  /** A point over the head in the hat's own direction, k times out. */
  const on = (a, e, k, dx = 0, dy = 0, dz = 0) => [
    at[0] + back * (Math.sin(a) * Math.cos(e) * k + dx) * R,
    at[1] + (Math.sin(e) * 0.97 * k + dy) * R,
    at[2] + back * (Math.cos(a) * Math.cos(e) * 0.96 * k + dz) * R,
  ];
  const line = (a) => hatLine(kind, back < 0 ? a + Math.PI : a);
  const base = { bone: 'head', group: 'hat', stuff: STUFF.twill, color };
  const size = [TAU * R, R * 1.3];
  /** A cord along [azimuth, elevation] points. */
  const cord = (pts, k, r, opt) =>
    clay.sweep(
      pts.map(([a, e]) => on(a, e, k)),
      6,
      () => r,
      {
        ...base,
        up: (p) => [p[0] - at[0], p[1] - at[1], p[2] - at[2]],
        ...opt,
      },
    );
  const ring = (fn, n = 36) => Array.from({ length: n + 1 }, (_, i) => fn(-Math.PI + (i / n) * TAU));

  if (kind === 'beanie') {
    const dome = (a, v) => {
      const e = lerp(line(a) + 0.12, Math.PI / 2, v);
      const slouch = smooth(0.55, 1, v);
      return on(a, e, 1.14 + 0.12 * slouch, 0, 0, -0.1 * slouch);
    };
    clay.grid(40, 12, (u, v) => dome((u - 0.5) * TAU, v), {
      ...base,
      stuff: STUFF.knit,
      closed: true,
      size,
      shade: (u) => 0.93 + 0.07 * Math.cos(u * TAU * 20),
    });
    // the turned-up cuff
    clay.grid(
      40,
      6,
      (u, v) => {
        const a = (u - 0.5) * TAU;
        const f = v * Math.PI;
        return on(a, line(a) + 0.15 - 0.17 * Math.cos(f), 1.13 + 0.07 * Math.sin(f) ** 0.6);
      },
      { ...base, stuff: STUFF.rib, closed: true, size: [TAU * R * 0.55, 0.05], color: shade(color, 0.86) },
    );
    const top = on(0, Math.PI / 2, 1.3, 0, 0, -0.1);
    clay.egg(
      top,
      [R * 0.2, R * 0.19, R * 0.2],
      { ...base, stuff: STUFF.curls, color: accent, uv: (u, v) => [u * 5, v * 3], extra: 2.4 },
      14,
      10,
    );
    return;
  }
  if (kind === 'bucket hat') {
    clay.grid(
      36,
      10,
      (u, v) => {
        const a = (u - 0.5) * TAU;
        const e = lerp(line(a) - 0.02, Math.PI / 2, v);
        const p = on(a, e, 1.13);
        p[1] = Math.min(p[1], at[1] + R * (1.03 + 0.03 * smooth(0.8, 1, v)));
        return p;
      },
      { ...base, closed: true, size },
    );
    const brim = (a, t, drop) => on(a, line(a), 1.12 + t * 0.42, 0, 0.02 - t * 0.26 - drop, 0);
    clay.grid(
      36,
      7,
      (u, v) => {
        // out along the top, round the edge and back underneath
        const a = (u - 0.5) * TAU;
        return v < 0.55 ? brim(a, 1 - v / 0.55, 0) : brim(a, (v - 0.55) / 0.45, 0.035);
      },
      { ...base, closed: true, flip: false, size, color: (u, v) => shade(color, v < 0.55 ? 0.96 : 0.78) },
    );
    for (const t of [0.35, 0.65, 0.95])
      clay.sweep(
        ring((a) => brim(a, t, -0.006)),
        5,
        () => R * 0.008,
        { ...base, loop: true, color: shade(color, 0.86), up: [0, 1, 0] },
      );
    cord(
      ring((a) => [a, line(a) + 0.09]),
      1.135,
      [R * 0.045, R * 0.015],
      { loop: true, color: shade(color, 0.8) },
    );
    return;
  }

  // a six-panel cap
  const K = (a, e) =>
    1.12 + 0.05 * Math.sin(Math.min(e, 1.2)) + 0.035 * Math.max(0, Math.cos(a)) * (1 - smooth(0.6, 1.4, e));
  clay.grid(
    44,
    12,
    (u, v) => {
      const a = (u - 0.5) * TAU;
      const e = lerp(line(a), Math.PI / 2, v);
      return on(a, e, K(a, e));
    },
    { ...base, closed: true, size },
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const pts = [];
    for (let j = 0; j <= 8; j++)
      pts.push(on(a, lerp(line(a) + 0.02, 1.5, j / 8), K(a, lerp(line(a), 1.5, j / 8)) + 0.002));
    clay.sweep(pts, 5, () => [R * 0.012, R * 0.007], {
      ...base,
      color: shade(color, 0.82),
      up: (p) => [p[0] - at[0], p[1] - at[1], p[2] - at[2]],
    });
  }
  clay.sweep(
    ring((a) => on(a, line(a) + 0.03, K(a, line(a)))),
    6,
    () => [R * 0.035, R * 0.014],
    {
      ...base,
      loop: true,
      color: shade(color, 0.88),
      up: (p) => [p[0] - at[0], 0, p[2] - at[2]],
    },
  );
  clay.egg(
    on(0, Math.PI / 2, 1.17),
    [R * 0.07, R * 0.035, R * 0.07],
    { ...base, color: shade(color, 0.85) },
    10,
    6,
  );
  // a round badge on the front, or the snapback gap with hair behind it
  const disc = (a0, e0, r, out, opt) =>
    clay.grid(
      18,
      3,
      (u, v) => {
        const q = (u - 0.5) * TAU;
        const t = 1 - v; // from the rim to the middle
        const a = a0 + (Math.sin(q) * r * t) / Math.cos(e0);
        const e = e0 + Math.cos(q) * r * t;
        return on(a, e, K(a, e) + (v === 0 ? 0 : out));
      },
      { ...base, closed: true, flip: true, ...opt },
    );
  disc(0, 0.84, 0.21, 0.02, { stuff: STUFF.jersey, color: accent });
  disc(0, 0.84, 0.13, 0.03, { stuff: STUFF.jersey, color: shade(color, 0.92) });
  if (back < 0) {
    const e0 = line(Math.PI) + 0.12;
    clay.grid(
      14,
      5,
      (u, v) => {
        const a = Math.PI + (u - 0.5) * 0.84;
        const top = 0.27 * Math.sqrt(Math.max(0, 1 - ((u - 0.5) * 2) ** 2));
        const e = e0 + v * top;
        return on(a, e, K(a, e) + 0.008);
      },
      {
        ...base,
        stuff: hair ? STUFF.hair : STUFF.skin,
        color: hair || shade(color, 0.6),
        extra: 3,
        uv: (u, v) => [u * 2, v],
      },
    );
  }
  // the bill: thick, curved from side to side
  const bill = (s, t, under) => {
    const a = s * 1.02;
    const len = 0.78 * Math.sqrt(1 - (s * 0.985) ** 2 * 0.98) * t;
    return on(
      a,
      line(a) + 0.03,
      1.12,
      s * 0.05 * t,
      -0.13 * t * t - 0.12 * s * s * t - (under ? 0.045 : 0),
      len,
    );
  };
  clay.grid(
    20,
    10,
    (u, v) => {
      const s = u * 2 - 1;
      return v < 0.5 ? bill(s, v * 2, true) : bill(s, 2 - v * 2, false);
    },
    { ...base, size: [R * 1.5, R], color: (u, v) => shade(color, v < 0.5 ? 0.68 : 0.93) },
  );
}
