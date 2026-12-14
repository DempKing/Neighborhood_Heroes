// The school: one long hallway with classrooms (drawn one room at a time) and service rooms.
import { CORE_SUBJECTS, SUBJECT_TEACHERS } from '../../data/world.js';
import { TORUS } from '../build.js';
import { makeArea } from '../buildings.js';
import * as P from '../props.js';
import { busArt } from '../pixel/props.js';
import * as THREE from '../three2d.js';
import { act, base, finish, ground, sidewalk, zone } from './common.js';
import { classroom, LOCKER_BLUE, SLOT } from './school/classroom.js';
import { serviceRoom } from './school/serviceRoom.js';

export function buildSchool(opts) {
  const grade = opts.grade;
  const elementary = grade <= 5;
  const sc = base({ minX: -114, maxX: 108, minZ: -60, maxZ: 26 });
  const b = sc.b;
  // One long hallway along the front of the building with every room on the
  // far (north) side of it, like the houses along a street: office, nurse,
  // library and cafeteria by the main doors, then the classrooms (the doors out
  // to the playground in the middle), then the band room and the rest.
  const grades = elementary ? [3, 4, 5, 2] : [6, 7, 8];
  const rooms = grades.flatMap((g) =>
    CORE_SUBJECTS.map((subject) => ({ grade: g, subject, teacher: SUBJECT_TEACHERS[g][subject] })),
  );
  const head = ['office', 'nurse', 'school library', null, 'cafeteria', null, null];
  const tail = ['band room', 'after-care room', 'detention', "teachers' lounge"];
  const N = head.length + rooms.length + 1 + tail.length;
  const W = N * SLOT;
  const sx = (i) => -W / 2 + SLOT / 2 + i * SLOT;
  const mid = Math.floor(N / 2);
  const north = [...head.map((n) => (n ? { kind: 'service', name: n } : null))];
  let ri = 0;
  while (north.length < N - tail.length) {
    if (north.length === mid) north.push({ kind: 'passage' });
    else north.push({ kind: 'class', ...rooms[ri++] });
  }
  for (const n of tail) north.push({ kind: 'service', name: n });
  const passX = sx(mid);
  const mainX = sx(0) + SLOT / 2; // main doors: between the office and the nurse
  const school = makeArea(sc, {
    id: 'school',
    x: 0,
    z: -5,
    w: W,
    d: 16,
    wallH: 3.4,
    mode: 'down',
    floor: false,
    ext: { color: '#b5543c', mat: 'brick' },
    int: { color: '#efe6d2', mat: 'paint' },
    trim: '#f4f1ea',
    doors: [
      { side: 'W', at: 5, w: 3, glass: true },
      { side: 'E', at: 5, w: 3, glass: true },
      { side: 'N', at: passX, w: 3, glass: true },
      { side: 'S', at: mainX, w: 3.2, glass: true },
    ],
    windows: {
      N: north.flatMap((r, i) => (r && r.kind === 'class' ? [sx(i) - 3.2, sx(i) - 0.6, sx(i) + 2.0] : [])),
      S: Array.from({ length: N }, (_, i) => i).flatMap((i) =>
        [sx(i) - 3.2, sx(i) - 0.6, sx(i) + 2.0].filter((o) => Math.abs(o - mainX) > 2.6),
      ),
    },
    windowW: 1.8,
    windowH: 1.4,
    windowY: 1.1,
    roof: {
      type: 'flat',
      color: '#7d838a',
      units: [
        [-W / 3, -5],
        [-W / 8, -3],
        [W / 6, -6],
        [W / 3, -4],
      ],
    },
  });
  const hb = school.b;
  ground(sc, 9.5, -16, W + 80, 100);
  // Main hallway: speckled vinyl tile with a two-tone border, like every school ever.
  hb.box(W, 0.06, 6, '#e9e4d6', 0, 0, 0, { mat: 'tile' });
  for (const sz of [-1, 1]) hb.box(W, 0.065, 0.35, '#1d3557', 0, 0, sz * 2.3, { mat: 'tile' });
  for (const sz of [-1, 1]) hb.box(W, 0.065, 0.12, '#ffd166', 0, 0, sz * 2.0, { mat: 'tile' });
  hb.box(SLOT - 1, 0.06, 10, '#e9e4d6', passX, 0, -8, { mat: 'tile' });
  hb.box(3.6, 0.065, 2.2, '#1d3557', mainX, 0, 1.9, { mat: 'carpet' }); // entry mat
  zone(sc, 'hall-north', passX, -8, 8, 8);
  zone(sc, 'hallway', 0, 0, W - 8, 3.4);

  // Lockers line every stretch of hallway wall that isn't a door.
  const lockerRuns = [];
  north.forEach((r, i) => {
    if (!r) return;
    const x = sx(i);
    if (r.kind === 'passage') {
      P.addSign(school.contents, 'To Playground', x, 2.6, -3.15, 2.4);
      // Trophy case beside the playground doors: two old school awards, then a
      // Crest Cup for every time Suncrest has won it (read the plates with E).
      const cups = opts.crestCups || [];
      const slots = Math.max(4, Math.min(10, cups.length + 2));
      const cw = 0.6 * slots + 0.2;
      const cx = x + 2.5 + cw / 2;
      hb.box(cw, 0.9, 0.5, '#6d4630', cx, 0, -2.8, { mat: 'wood' });
      hb.box(cw, 1.3, 0.48, '#d6ecff', cx, 0.9, -2.8, { mat: 'glass' });
      for (let k = 0; k < slots; k++) {
        const tx = x + 2.9 + k * 0.6;
        if (k < 2) {
          hb.cyl(0.08, 0.12, 0.35 + (k % 2) * 0.15, '#c0c6cc', tx, 0.95, -2.8, { mat: 'metal' });
          continue;
        }
        if (k - 2 >= cups.length) continue;
        // a Crest Cup: base, stem, bowl, handles, and a navy plate
        hb.box(0.34, 0.1, 0.24, '#13294b', tx, 0.9, -2.8, { mat: 'wood' });
        hb.box(0.2, 0.05, 0.01, '#f2c14e', tx, 0.93, -2.67, { mat: 'metal' });
        hb.cyl(0.04, 0.07, 0.16, '#f2c14e', tx, 1.0, -2.8, { mat: 'metal' });
        hb.cyl(0.15, 0.06, 0.22, '#f2c14e', tx, 1.16, -2.8, { mat: 'metal' });
        for (const sd of [-1, 1])
          hb.add(
            TORUS,
            '#f2c14e',
            [tx + sd * 0.15, 1.28, -2.8],
            [0, 0, Math.PI / 2],
            [0.06, 0.06, 0.5],
            null,
            'metal',
          );
      }
      sc.colliders.push({ minX: cx - cw / 2, maxX: cx + cw / 2, minZ: -3.05, maxZ: -2.55 });
      act(
        sc,
        'trophycase',
        cx,
        -2.2,
        cups.length
          ? `Read the trophy case (${cups.length} Crest Cup${cups.length === 1 ? '' : 's'})`
          : 'Look at the trophy case',
        { cups },
      );
      lockerRuns.push([x - 5.3, x - 1.8, -2.98, 1]);
      return;
    }
    if (r.kind === 'class') {
      classroom(sc, school, { x, north: true, teacher: r.teacher, subject: r.subject, grade: r.grade, i });
      lockerRuns.push([x - 5.3, x + 1.75, -2.98, 1]);
      return;
    }
    const span = r.name === 'school library' ? 2 : r.name === 'cafeteria' ? 3 : 1;
    serviceRoom(sc, school, r.name, x, true, span);
    if (span === 1) lockerRuns.push([x - 5.3, x + 1.75, -2.98, 1]);
  });
  P.addSign(school.contents, 'Gym ->', W / 2 - 1.2, 2.6, -3.15, 1.6);
  for (const [x0, x1, z, face] of lockerRuns) {
    if (x1 - x0 < 1) continue;
    sc.colliders.push(P.lockerBank(hb, x0, x1, z, face, LOCKER_BLUE));
  }
  // hallway: bulletin boards and pennants above the lockers, clocks and fire extinguishers by the doors,
  // and the bare cafeteria/library walls get a fountain, bins and boards
  lockerRuns.forEach(([x0, x1, z, face], k) => {
    if (x1 - x0 < 3) return;
    const wz = z + face * 0.0;
    const rot = face > 0 ? 0 : Math.PI;
    if (k % 2 === 0)
      P.bulletinBoard(hb, (x0 + x1) / 2, 2.95, wz, Math.min(2.6, x1 - x0 - 1), 0.75, rot, k + 7);
    else
      for (let q = 0; q < 4; q++)
        P.pennant(
          hb,
          (x0 + x1) / 2 - 1.5 + q,
          2.95,
          wz + face * 0.02,
          0.7,
          0.55,
          rot,
          ['#1d3557', '#ffd166', '#e63946', '#2a9d8f'][(q + k) % 4],
          '#ffffff',
        );
    if (k % 3 === 0) P.wallClock(hb, x1 + 3.2, 2.75, wz, rot);
    if (k % 4 === 1) {
      const ef = P.frame(hb, x1 + 3.4, wz, rot);
      ef.box(0.34, 0.6, 0.12, '#c1121f', 0, 0.8, 0.06, 'metal')
        .box(0.26, 0.45, 0.01, '#cfe8ff', 0, 0.86, 0.125, 'glass')
        .cyl(0.08, 0.08, 0.4, '#e63946', 0, 0.88, 0.06, 'metal');
    }
  });
  hb.rbox(0.9, 0.9, 0.45, '#c9ced4', -7.0, 0, 2.75, { mat: 'metal', collide: true });
  for (const sd of [-0.22, 0.22]) hb.cyl(0.15, 0.12, 0.05, '#adb5bd', -7.0 + sd, 0.9, 2.72, { mat: 'metal' });
  P.trashCan(hb, -0.2, 2.72);
  P.trashCan(hb, 0.35, 2.72, '#1982c4', 1, true);
  sc.colliders.push({ minX: -0.45, maxX: 0.6, minZ: 2.5, maxZ: 2.98 });
  P.plant(hb, -24.6, 2.6, 1.2);
  P.plant(hb, -42.6, 2.6, 1.2);
  // gym (its own building) at the east end of the hallway
  const GX = W / 2 + 19;
  const gym = makeArea(sc, {
    id: 'gym',
    x: GX,
    z: -8,
    w: 18,
    d: 16,
    wallH: 5,
    mode: 'cutaway',
    focus: true,
    ext: { color: '#b5543c', mat: 'brick' },
    int: { color: '#ffe8a3', mat: 'paint' },
    floor: { color: '#d9a066', mat: 'wood' },
    doors: [{ side: 'W', at: 6.5, w: 2.5, glass: true }],
    windows: { N: [-5, 0, 5], S: [-5, 5] },
    windowY: 3.4,
    roof: { type: 'gable', color: '#5b6168', h: 2.5 },
  });
  for (const sx of [-1, 1]) {
    gym.b.box(0.15, 3.2, 0.15, '#6c757d', GX + sx * 8.4, 0, -8, { mat: 'metal' });
    gym.b.box(1.2, 0.9, 0.06, '#ffffff', GX + sx * 8.2, 3.0, -8, {
      mat: 'plastic',
      rot: [0, Math.PI / 2, 0],
    });
  }
  gym.b.cyl(1.5, 1.5, 0.02, '#e63946', GX, 0.05, -8, { mat: 'plastic' });
  // gym furnishings: court lines, rims + nets, wall pads, bleachers, scoreboard, mats, ball carts, banners
  const gb2 = gym.b;
  const line = (w2, d2, lx2, lz2, c = '#ffffff') =>
    gb2.box(w2, 0.006, d2, c, lx2, 0.062, lz2, { mat: 'plain' });
  line(15, 0.08, GX, -14);
  line(15, 0.08, GX, -2.4);
  line(0.08, 11.6, GX - 7.5, -8.2);
  line(0.08, 11.6, GX + 7.5, -8.2);
  line(0.08, 11.6, GX, -8.2);
  for (const sx of [-1, 1]) {
    const kx = GX + sx * 6.5;
    gb2.box(3, 0.005, 2.4, '#c0392b', kx, 0.06, -8, { mat: 'plain' });
    line(0.08, 2.4, GX + sx * 5, -8);
    gb2.add(
      TORUS,
      '#ff6b00',
      [GX + sx * 7.75, 3.05, -8],
      [Math.PI / 2, 0, 0],
      [0.23, 0.23, 0.15],
      null,
      'metal',
    );
    gb2.cyl(0.21, 0.13, 0.42, '#f4f1ea', GX + sx * 7.75, 2.63, -8, { mat: 'fabric' });
    gb2.box(0.3, 0.04, 0.05, '#ff6b00', GX + sx * 7.98, 3.03, -8, { mat: 'metal' });
    gb2.box(0.03, 0.05, 0.5, '#e63946', GX + sx * 8.16, 3.1, -8, { mat: 'plastic' });
    gb2.box(0.03, 0.4, 0.05, '#e63946', GX + sx * 8.16, 3.1, -8.25, { mat: 'plastic' });
    gb2.box(0.03, 0.4, 0.05, '#e63946', GX + sx * 8.16, 3.1, -7.75, { mat: 'plastic' });
    gb2.box(0.1, 1.6, 3.2, '#1d4ed8', GX + sx * 8.82, 0.25, -8, { mat: 'fabric' });
  }
  P.bleachers(gb2, GX + 0.5, -2.6, 10, 3, Math.PI);
  gb2.colliders.pop();
  gb2.colliders.push({ minX: GX - 4.7, maxX: GX + 5.7, minZ: -2.95, maxZ: -0.12 });
  const sbf = P.frame(gb2, GX - 2.5, -15.88, 0);
  sbf.box(2.4, 1.1, 0.12, '#1a1a1a', 0, 2.95, 0.06, 'metal');
  for (const sd of [-1, 1]) {
    sbf.box(0.6, 0.4, 0.02, '#ff6b00', sd * 0.7, 3.2, 0.13, 'glow');
    sbf.box(0.7, 0.14, 0.02, '#ffffff', sd * 0.7, 3.75, 0.13, 'plain');
  }
  sbf.box(0.4, 0.22, 0.02, '#ffd60a', 0, 3.05, 0.13, 'glow');
  P.addSign(gym.contents, 'GO GRIFFINS!', GX + 2.6, 3.45, -15.82, 2.8, 0, {
    bg: '#1d3557',
    color: '#ffd166',
  });
  for (let k = 0; k < 4; k++)
    P.pennant(
      gb2,
      GX - 6.4 + k * 0.9,
      4.6,
      -15.85,
      0.7,
      0.55,
      0,
      ['#e63946', '#ffd166', '#2a9d8f', '#3a86ff'][k],
      '#ffffff',
    );
  P.matStack(gb2, GX + 6.6, -14.9, 0, 4, '#1d4ed8');
  P.matStack(gb2, GX - 6.4, -14.9, 0, 3, '#e63946');
  P.ballCart(gb2, GX + 2.3, -14.6, 0);
  P.ballCart(gb2, GX - 2.3, -14.6, 0, ['#ffffff', '#e63946', '#3a86ff']);
  P.wallClock(gb2, GX + 8.88, 4.1, -12, -Math.PI / 2, 0.32);
  zone(sc, 'gym', GX, -8, 14, 12);
  b.box(10, 0.1, 3, '#cfcac0', GX - 14, 0, -0.8, { mat: 'concrete' });
  b.box(4, 0.1, 6, '#cfcac0', GX - 11, 0, -4, { mat: 'concrete' });
  // playground
  b.box(92, 0.03, 34, '#83c35a', 0, 0, -33, { mat: 'grass' });
  P.fence(b, -46, -15, -46, -51, '#9aa0a6');
  P.fence(b, 46, -15, 46, -51, '#9aa0a6');
  P.fence(b, -46, -51, 46, -51, '#9aa0a6');
  const spots = {
    'tetherball pole': [-30, -22],
    swings: [-18, -24],
    'monkey bars': [-6, -24],
    'blacktop four square': [8, -22],
    'kickball diamond': [25, -36],
    'under the slide': [-30, -36],
    sandbox: [-16, -38],
    'the big oak tree': [8, -42],
  };
  b.box(16, 0.04, 10, '#55585e', 8, 0, -22, { mat: 'asphalt' });
  P.tetherball(b, ...spots['tetherball pole']);
  P.swingSet(b, ...spots.swings);
  P.monkeyBars(b, ...spots['monkey bars']);
  P.fourSquare(b, ...spots['blacktop four square']);
  P.slide(b, ...spots['under the slide']);
  P.sandbox(b, ...spots.sandbox);
  P.tree(b, ...spots['the big oak tree'], 1.7, 0);
  b.add(
    new THREE.CylinderGeometry(1, 1, 1, 4),
    '#c68b59',
    [30, 0.02, -36],
    [0, 0, 0],
    [6, 0.04, 6],
    null,
    'dirt',
  );
  for (const [bx, bz] of [
    [25, -36],
    [30, -31],
    [35, -36],
    [30, -41],
  ])
    b.box(0.6, 0.06, 0.6, '#ffffff', bx, 0.03, bz, { rot: [0, Math.PI / 4, 0], mat: 'rubber' });
  zone(sc, 'playground', 0, -33, 80, 30, {
    spots: Object.fromEntries(Object.entries(spots).map(([k, [x, z]]) => [k, { x, z }])),
  });
  sc.schoolField = { x: 30, z: -36 };
  // front, like a street: a paved walk along the front wall, a strip of lawn
  // with the sign and the flag, then the bus loop along the bottom of the screen
  const X0 = -W / 2 - 12;
  const X1 = GX + 12;
  b.box(X1 - X0, 0.06, 9, '#55585e', (X0 + X1) / 2, 0, 14.5, { mat: 'asphalt' });
  for (let x = X0 + 4; x < X1 - 2; x += 6) b.box(2.4, 0.065, 0.16, '#f2c14e', x, 0, 14.5, { mat: 'plain' });
  sidewalk(b, 0, 5.1, W + 4, 4);
  sidewalk(b, mainX, 8.4, 3.2, 2.8);
  b.box(4, 0.8, 0.6, '#b5543c', mainX - 7, 0, 8.6, { mat: 'brick' });
  P.addSign(sc.group, 'SUNCREST ACADEMY', mainX - 7, 1.5, 8.95, 4.6, 0, { bg: '#1d3557', color: '#ffd166' });
  b.cyl(0.07, 0.09, 9, '#d0d7df', mainX + 7, 0, 8.2, { mat: 'metal', collide: true });
  b.box(1.6, 1.0, 0.03, '#d62828', mainX + 7.8, 7.8, 8.2, {
    mat: 'fabric',
    shade: (x, y) => (Math.floor((y + 0.5) * 7) % 2 ? '#ffffff' : null),
  });
  b.box(0.7, 0.55, 0.035, '#1d3557', mainX + 7.45, 8.03, 8.2, { mat: 'fabric' });
  for (let k = 0; k < 8; k++) P.tree(b, -W / 2 + 18 + k * 40, 22, 1.0, k % 4);
  // the school bus (hand-drawn pixel art), parked at the curb nose toward the camera
  const busX = mainX - 16;
  b.paint('art', busX, 18.8, 1, { art: busArt(), w: 2.8, h: 2.7, d: 9 });
  sc.colliders.push({ minX: busX - 1.3, maxX: busX + 1.3, minZ: 9.8, maxZ: 18.8 });
  act(sc, 'exit', busX + 3, 14.5, 'Leave school (Town Map)', {}, 2.6);
  sc.spawn = { x: mainX, z: 6.5, rot: Math.PI };
  sc.bounds = { minX: X0, maxX: X1, minZ: -60, maxZ: 26 };
  sc.grass.push(
    { x: 0, z: 8.6, w: W, d: 3 },
    { x: 0, z: 23, w: X1 - X0, d: 6 },
    { x: 0, z: -33, w: 90, d: 32 },
    { x: GX, z: 6, w: 30, d: 8 },
  );
  sc.grassCount = 7000;
  return finish(sc, [
    { minX: 0, maxX: 16, minZ: -27, maxZ: -17 },
    { minX: 23, maxX: 37, minZ: -43, maxZ: -29 },
  ]);
}

export { PAL8 } from './school/classroom.js';
