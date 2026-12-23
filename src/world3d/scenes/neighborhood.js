// The neighborhood: streets, houses and the park.
import { hashString, mulberry32 } from '../../game/rng.js';
import { PRISM } from '../build.js';
import * as P from '../props.js';
import * as THREE from 'three';
import { act, base, finish, ground, road, sidewalk, zone } from './common.js';

// ======================================================== NEIGHBORHOOD ==
const HOOD_STYLE = {
  maple: {
    walls: ['#f2d6a2', '#e8b78e', '#f6e2b3', '#d9a87a', '#cfe0c3'],
    roofs: ['#7a3b2e', '#5b4a42', '#4a4f57'],
    tree: 4,
    styles: ['ranch', 'craftsman', 'colonial'],
  },
  sunnyside: {
    walls: ['#fff1a8', '#ffd6a5', '#fdffb6', '#caffbf', '#bde0fe'],
    roofs: ['#c0503a', '#e76f51', '#8c4a3a'],
    tree: 3,
    styles: ['ranch', 'craftsman'],
  },
  pickle: {
    walls: ['#d8f3dc', '#b7e4c7', '#e9f5db', '#cfe1b9', '#f1f1e6'],
    roofs: ['#386641', '#4f5d4a', '#6a5a4a'],
    tree: 2,
    styles: ['farm', 'ranch'],
  },
  oakridge: {
    walls: ['#f8f9fa', '#e9ecef', '#f1e3d3', '#e2ece9'],
    roofs: ['#3b3f47', '#2f3238', '#5b4a42'],
    tree: 0,
    styles: ['colonial'],
    big: true,
  },
  riverside: { walls: ['#eaa987', '#dfa07c', '#d9947a'], roofs: ['#6d4c41'], tree: 1, apts: true },
  oldtown: {
    walls: ['#c96a4e', '#b85c38', '#d08c60', '#a44a3f'],
    roofs: ['#3d2b26', '#4a3a32'],
    tree: 1,
    styles: ['colonial'],
    brick: true,
  },
};
// Every street is one-sided, like a classic 2D town: the houses line the far
// (north) side of the road and face the camera, and the near side is an open
// waterfront promenade with benches and lamps along the creek.
const LOT = 13; // meters between house centers
const LOT_BIG = 16;
const ROW_Z = -13.8; // house row, close behind the sidewalk
const WALK_N = -5.75; // north edge of the north sidewalk
export function buildNeighborhood(hoodId, residents, opts = {}) {
  const st = HOOD_STYLE[hoodId];
  const rng = mulberry32(hashString(hoodId));
  const nHouses = st.apts ? 4 : Math.min(20, Math.max(12, residents.length + (opts.playerHome ? 1 : 0)));
  const lot = st.apts ? 32 : st.big ? LOT_BIG : LOT;
  const x0 = -58;
  const xEnd = x0 + (nHouses - 1) * lot; // last house
  const culX = xEnd + 24; // cul-de-sac at the far end
  const len = culX - -72; // road from the west edge to the cul-de-sac
  const midX = (-72 + culX) / 2;
  const sc = base({ minX: -74, maxX: culX + 12, minZ: -38, maxZ: 30 });
  const b = sc.b;
  ground(sc, midX - 10, -4, len + 110, 90);
  // the street runs on past the west edge you can walk to
  road(b, midX - 20, 0, len + 40, 7);
  for (const sd of [-1, 1]) sidewalk(b, midX - 20, sd * 4.75, len + 40, 2);
  // cul-de-sac
  b.cyl(10, 10, 0.036, '#7d8192', culX, 0, 0, { mat: 'asphalt' });
  b.cyl(3, 3, 0.1, '#83c35a', culX, 0, 0, { mat: 'grass' });
  P.tree(b, culX, 0, 0.9, st.tree);
  zone(sc, 'cul-de-sac', culX, 0, 12, 12);
  // the waterfront: a paved promenade, a low railing and the creek, with a little bridge
  const CZ = 12; // creek center
  b.box(len + 80, 0.05, 1.9, '#ead6b8', midX, 0, 6.7, { mat: 'paving' });
  b.box(len + 80, 0.05, 8, '#4f9fd4', midX, 0.01, CZ, { mat: 'water' });
  b.box(len + 80, 0.03, 9.4, '#b59f7c', midX, 0, CZ, { mat: 'dirt' });
  sc.colliders.push(
    { minX: -90, maxX: -3, minZ: 7.6, maxZ: CZ + 4.7 },
    { minX: 3, maxX: culX + 30, minZ: 7.6, maxZ: CZ + 4.7 },
  );
  b.box(5, 0.3, 10, '#8d5a3b', 0, 0.05, CZ, { mat: 'wood' });
  for (const sd of [-2.4, 2.4]) b.box(0.12, 0.9, 10, '#6e4a2c', sd, 0.35, CZ, { mat: 'wood' });
  // railing along the water, with a gap for the bridge
  P.fence(b, -112, 7.55, -3, 7.55, '#f4ead5', 0.8);
  P.fence(b, 3, 7.55, culX - 12, 7.55, '#f4ead5', 0.8);
  for (let i = 0; i < 24; i++)
    b.sphere(
      0.35 + rng() * 0.4,
      '#8f948c',
      -60 + rng() * (len - 20),
      0.0,
      CZ + 4 + rng() * 0.6,
      [1.3, 0.55, 1],
      {
        low: true,
        mat: 'concrete',
      },
    );
  for (let x = -50; x < culX - 16; x += 26) {
    P.bench(b, x, 6.9, Math.PI);
    P.flowers(b, x + 13, 7.0, 3.4, 0.7);
  }
  zone(sc, 'creek', 10, 6.6, 30, 1);
  if (opts.tire) {
    act(sc, 'tire', 18, 6.8, 'An old tire! (take it)');
    b.add(
      new THREE.TorusGeometry(0.45, 0.18, 10, 20),
      '#1d1d1d',
      [18, 0.2, 6.8],
      [Math.PI / 2, 0, 0],
      [1, 1, 1],
      null,
      'rubber',
    );
  }

  const houses = [];
  if (st.apts) {
    const blocks = {
      'Building A': [x0, ROW_Z],
      'Building B': [x0 + lot, ROW_Z],
      'Building C': [x0 + lot * 2, ROW_Z],
      'Building D': [x0 + lot * 3, ROW_Z],
    };
    for (const [name, [x, z]] of Object.entries(blocks)) {
      P.apartment(b, x, z, {
        wall: st.walls[Math.floor(rng() * st.walls.length)],
        floors: 3 + Math.floor(rng() * 2),
      });
      P.addSign(sc.group, name, x, 3.4, z + 4.62, 2.6, 0, { bg: '#1d3557', color: '#ffffff' });
      houses.push({
        address: name,
        x,
        z,
        face: 1,
        door: { x, z: z + 6 },
        porch: { x, z: z + 5.4 },
        lawn: { x, z: z + 6.8, w: 12, d: 2 },
      });
      P.bench(b, x - 4.5, z + 7.2, 0);
      P.bush(b, x + 5, z + 5.6);
      P.bush(b, x - 6, z + 5.6);
    }
    // residents park along the curb; the playground sits in the gap between buildings
    P.car(b, x0 + lot * 0.5, 2.1, Math.PI / 2, '#f4a261');
    P.car(b, x0 + lot * 2.5, 2.1, Math.PI / 2, '#457b9d');
    const pg = x0 + lot * 1.5;
    b.box(12, 0.06, 7, '#c9b38f', pg, 0, ROW_Z + 2, { mat: 'dirt' });
    P.swingSet(b, pg - 3, ROW_Z + 1);
    P.slide(b, pg + 3, ROW_Z + 3);
    zone(sc, 'driveway hoop', pg, -7.5, 6, 3);
    sc.grass.push({ x: midX, z: -10, w: len, d: 5 });
  } else {
    const slots = [];
    for (let i = 0; i < nHouses; i++) slots.push({ x: x0 + i * lot, z: ROW_Z, face: 1, toStreet: 1 });
    const assign = [];
    if (opts.playerHome) assign.push({ address: 'Your house', you: true });
    for (const r of residents) assign.push(r);
    while (assign.length < slots.length)
      assign.push({ address: `${100 + assign.length * 10} ${hoodId} Ln`, empty: true });
    slots.forEach((s, i) => {
      const a = assign[i];
      const wall = a.you ? '#ffd6e0' : st.walls[Math.floor(rng() * st.walls.length)];
      const big = st.big ? 1.25 : 1;
      const style = st.styles[Math.floor(rng() * st.styles.length)];
      const garage = st.big ? (rng() < 0.5 ? 1 : -1) : 0;
      const h = P.house(b, s.x, s.z, {
        w: 8.4 * big,
        d: 7 * big,
        wall,
        roof: st.roofs[Math.floor(rng() * st.roofs.length)],
        face: s.face,
        style,
        brick: st.brick,
        shutter: ['#4a6fa5', '#2d6a4f', '#9d0208', '#5a189a', null][Math.floor(rng() * 5)],
        garage,
      });
      const frontZ = s.z + s.face * (3.5 * big);
      const st2 = s.toStreet; // the street is south (+1) of every house
      const lawn = { x: s.x, z: frontZ + 2.6, w: 10, d: 3.6 };
      b.box(1.3, 0.06, WALK_N - frontZ - 1.2, '#ead6b8', h.door.x, 0, (frontZ + 1.2 + WALK_N) / 2, {
        mat: 'paving',
      });
      const mail = { x: s.x + 3.6, z: WALK_N + 0.35 };
      const number = a.you ? 'HOME' : String(a.address).split(' ')[0];
      P.mailbox(b, mail.x, mail.z, '#2f5d8a', number);
      if (rng() < 0.7)
        // in the gap between lots, so the canopy doesn't hide the house front
        P.tree(b, s.x - lot / 2, WALK_N - 1.9, 0.85 + rng() * 0.25, st.tree + (rng() < 0.3 ? 1 : 0));
      for (let k = 0; k < 3; k++) P.bush(b, s.x + 1.2 + k * 1.1, frontZ + s.face * 0.7, 0.7);
      if (rng() < 0.5)
        P.fence(b, s.x - 5, WALK_N - 0.4, s.x - 1.5, WALK_N - 0.4, st.big ? '#2b2d42' : '#f4ead5', 0.9);
      houses.push({
        address: a.address,
        you: !!a.you,
        x: s.x,
        z: s.z,
        face: s.face,
        toStreet: st2,
        door: h.door,
        porch: h.porch,
        drop: h.porch,
        mail,
        windows: h.windows,
        lawn,
      });
      if (a.you) {
        act(sc, 'go-home', h.door.x, h.door.z, 'Go inside your house');
        P.addSign(
          sc.group,
          `${opts.playerName || 'Your'}'s House`,
          s.x,
          6.6,
          s.z + s.face * 3.7,
          3,
          s.face > 0 ? 0 : Math.PI,
          { bg: '#ffe5ec' },
        );
      }
      sc.grass.push(
        { x: s.x, z: s.z + s.face * 8.5, w: 13, d: 6 },
        { x: s.x, z: s.z - s.face * 7, w: 13, d: 5 },
      );
    });
    const hh = houses[3] || houses[0];
    b.box(3.4, 0.07, 5, '#cfcac0', hh.x + 5.2, 0, hh.z + hh.face * 7.6, { mat: 'concrete' });
    b.cyl(0.07, 0.08, 3.05, '#8a8f96', hh.x + 5.2, 0, hh.z + hh.face * 5.2, { collide: true, mat: 'metal' });
    b.box(1.2, 0.85, 0.06, '#ffffff', hh.x + 5.2, 2.6, hh.z + hh.face * 5.3, { mat: 'plastic' });
    b.add(
      new THREE.TorusGeometry(0.23, 0.035, 8, 18),
      '#ff6b00',
      [hh.x + 5.2, 2.65, hh.z + hh.face * 5.6],
      [Math.PI / 2, 0, 0],
      [1, 1, 1],
      null,
      'metal',
    );
    zone(sc, 'driveway hoop', hh.x + 5.2, hh.z + hh.face * 8, 3, 3);
    if (st.brick) {
      b.box(3.2, 10, 3.2, '#8c5a3c', -66, 0, -12, { collide: true, mat: 'brick' });
      b.add(PRISM, '#4a3a32', [-66, 10, -12], [0, 0, 0], [3.6, 2.2, 3.6], null, 'shingle');
      b.cyl(1.0, 1.0, 0.2, '#fff8e7', -66, 7.8, -10.3, { rot: [Math.PI / 2, 0, 0], mat: 'glow' });
      P.addSign(sc.group, 'OLD TOWN', -66, 9.4, -10.35, 2.6, 0, { bg: '#3d2b26', color: '#ffd166' });
    }
  }
  // back gardens: a long fence and a loose line of trees behind the houses
  P.fence(b, -88, -20.5, culX + 18, -20.5, '#e9d8bb', 1.5);
  for (let x = -86; x < culX + 18; x += 5.2)
    if (rng() < 0.82)
      (rng() < 0.24 ? P.pine : P.tree)(
        b,
        x + rng() * 2,
        -23.5 - rng() * 5,
        1.1 + rng() * 0.6,
        rng() < 0.2 ? st.tree : Math.floor(rng() * 3),
      );
  for (let x = -68; x < culX - 10; x += 13) P.streetLamp(b, x + 0.6, -3.95);
  zone(sc, 'street', midX, 0, len / 2, 8);
  act(sc, 'lemonade', -8, 6.7, 'Set up lemonade stand here', { face: -1, walkZ: 4.75 });
  act(sc, 'exit', -70, 0, 'Leave (Town Map)', {}, 2.6);
  if (opts.paperRoute) act(sc, 'paper', -60, -4.8, 'Start paper route');
  if (opts.mowJob) {
    const target = houses[1 + (hashString(opts.mowJob.id) % Math.max(1, houses.length - 1))] || houses[0];
    sc.extra.mowLawn = { ...target.lawn, job: opts.mowJob };
    act(sc, 'mow', target.lawn.x, target.lawn.z, `Mow ${opts.mowJob.who}'s lawn ($${opts.mowJob.pay})`);
  }
  sc.houses = houses;
  sc.spawn = { x: -66, z: 0, rot: Math.PI / 2 };
  sc.grassCount = 7000;
  sc.grassSeed = hashString(hoodId);
  const avoidLawn = sc.extra.mowLawn
    ? [
        {
          minX: sc.extra.mowLawn.x - 5,
          maxX: sc.extra.mowLawn.x + 5,
          minZ: sc.extra.mowLawn.z - 2.2,
          maxZ: sc.extra.mowLawn.z + 2.2,
        },
      ]
    : [];
  return finish(sc, [{ minX: -80, maxX: culX + 12, minZ: -6, maxZ: 10 }, ...avoidLawn]);
}
