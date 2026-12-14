// School classrooms: one per teacher, with chalkboard, desks and posters.
import { roomNumber } from '../../../data/world.js';
import { makeArea, wallPicture } from '../../buildings.js';
import * as P from '../../props.js';
import { chalkboardTexture, posterTexture, subjectPoster } from '../../textures.js';
import { zone } from '../common.js';

// ======================================================== SCHOOL ========
// One long building: a lockers-lined main hallway with classrooms on both
// sides. Every grade has a Math, Language Arts, Science and History teacher,
// each in their own room. Rooms face the top of the screen: the chalkboard is
// on the far wall, desks face it, and the door is in the hallway wall.
export const SLOT = 11;
export const slotX = (i) => -71.5 + i * SLOT;
export const LOCKER_BLUE = '#4f78a6';
export const PAL8 = ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#e9c46a', '#8338ec', '#ff006e', '#06d6a0'];
export function classroom(sc, school, { x, north, teacher, subject, grade, i }) {
  const z = north ? -8 : 8;
  const doorSide = north ? 'S' : 'N';
  const DOOR_AT = 3.5;
  const wall =
    { Math: '#f3e6cf', 'Language Arts': '#e9efe0', Science: '#e2ecf4', History: '#f4e4dc' }[subject] ||
    '#efe6d2';
  const a = makeArea(sc, {
    id: `room-${teacher}`,
    x,
    z,
    w: SLOT - 0.2,
    d: 9.8,
    wallH: 3.4,
    parent: 'school',
    mode: 'cutaway',
    focus: true,
    lid: true,
    ext: { color: '#e9e2d0', mat: 'paint' },
    int: { color: wall, mat: 'paint' },
    floor: { color: '#d8cdb8', mat: 'tile' },
    doors: [{ side: doorSide, at: DOOR_AT, w: 1.6, color: '#7a5233' }],
    baseboard: '#6b5a4a',
  });
  const ab = a.b;
  // The room faces the top of the screen: the board is on the far (outside)
  // wall, the desks face it, and the door is in the hallway wall at the bottom.
  const d = north ? 1 : -1; // from the board toward the back of the room
  const rot = north ? 0 : Math.PI; // things on the board wall face into the room
  const fz = z - d * (4.9 - 0.13); // inside face of the board wall
  const bz = z + d * (4.9 - 0.13); // inside face of the hallway (back) wall
  const lw = x - (SLOT - 0.2) / 2 + 0.13; // inside face of the left wall
  const rw = x + (SLOT - 0.2) / 2 - 0.13; // inside face of the right wall
  // Front: chalkboard with tray, alphabet strip, clock, flag.
  ab.box(5.6, 1.5, 0.08, '#7a5233', x, 0.85, fz + d * 0.02, { mat: 'wood' });
  wallPicture(a.contents, chalkboardTexture(subject), x, 1.6, fz + d * 0.08, 5.3, 1.3, rot);
  ab.box(5.4, 0.05, 0.16, '#9a6a44', x, 0.92, fz + d * 0.1, { mat: 'wood' });
  for (let k = 0; k < 4; k++)
    ab.box(0.12, 0.03, 0.03, '#ffffff', x - 1.5 + k * 0.4, 0.97, fz + d * 0.12, { mat: 'plastic' });
  ab.box(5.6, 0.22, 0.03, '#ffffff', x, 2.55, fz + d * 0.04, {
    mat: 'plastic',
    shade: (px) => ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'][Math.abs(Math.floor(px * 26)) % 5],
  });
  ab.cyl(0.24, 0.24, 0.05, '#ffffff', x + 3.6, 2.6, fz + d * 0.06, {
    rot: [Math.PI / 2, 0, 0],
    mat: 'plastic',
  });
  ab.cyl(0.26, 0.26, 0.04, '#2b2d42', x + 3.6, 2.6, fz + d * 0.04, {
    rot: [Math.PI / 2, 0, 0],
    mat: 'plastic',
  });
  ab.cyl(0.015, 0.015, 1.6, '#b08d57', lw + 0.4, 0, fz + d * 0.5, { mat: 'metal' });
  ab.box(0.62, 0.42, 0.02, '#b22234', lw + 0.71, 1.15, fz + d * 0.5, {
    mat: 'fabric',
    shade: (px, py) => (Math.floor((py + 0.5) * 6.5) % 2 ? '#ffffff' : null),
  });
  ab.box(0.26, 0.22, 0.025, '#3c3b6e', lw + 0.52, 1.35, fz + d * 0.5, { mat: 'fabric' });
  // Teacher's desk at the front, facing the class.
  P.teacherDesk(ab, x + 3.1, fz + d * 1.55, rot);
  // Subject touches along the side walls, clear of the desks.
  const side = (k) => fz + d * (2.6 + k);
  if (subject === 'Science') {
    ab.rbox(0.7, 0.9, 2.2, '#3d4a57', lw + 0.4, 0, side(0.8), { mat: 'metal', collide: true });
    for (let k = 0; k < 4; k++)
      ab.cyl(
        0.06,
        0.08,
        0.22,
        ['#8ac926', '#4cc9f0', '#ffca3a', '#ff595e'][k],
        lw + 0.4,
        0.9,
        side(0) + d * k * 0.5,
        {
          mat: 'glass',
        },
      );
    P.table(ab, rw - 0.4, side(3.2), 0.55, 0.8, 0.9, '#8d99a6', 0, 'metal');
    ab.box(0.36, 0.2, 0.56, '#4aa3df', rw - 0.4, 0.91, side(3.2), { mat: 'water' });
  } else if (subject === 'History') {
    P.table(ab, rw - 0.4, side(0.8), 0.55, 0.55, 0.9, '#8a5a3b');
    ab.cyl(0.05, 0.08, 0.45, '#8a5a3b', rw - 0.4, 0.9, side(0.8), { mat: 'wood' });
    ab.sphere(0.24, '#3a86ff', rw - 0.4, 1.58, side(0.8), [1, 1, 1], {
      mat: 'plastic',
      shade: (px, py, pz) => (Math.sin(px * 9) + Math.cos(pz * 7) > 0.6 ? '#57cc99' : null),
    });
  } else if (subject === 'Language Arts') {
    ab.box(1.2, 0.02, 2.2, '#e76f51', lw + 0.7, 0.02, side(1.2), { mat: 'carpet' });
    for (let k = 0; k < 3; k++)
      ab.sphere(
        0.3,
        ['#ffca3a', '#8ac926', '#1982c4'][k],
        lw + 0.5,
        0.2,
        side(0.4) + d * k * 0.75,
        [1, 0.6, 1],
        {
          mat: 'fabric',
        },
      );
  } else {
    ab.box(0.46, 0.75, 2.3, '#c99a6b', rw - 0.3, 0, side(1.2), { mat: 'wood' });
    for (let k = 0; k < 6; k++)
      ab.box(
        0.1,
        0.1,
        0.1,
        ['#ff595e', '#ffca3a', '#8ac926', '#1982c4'][k % 4],
        rw - 0.3,
        0.81,
        side(0.3) + d * k * 0.35,
        {
          mat: 'plastic',
        },
      );
  }
  // Back (hallway) wall: cubbies left of the door, bins and a plant.
  for (let r2 = 0; r2 < 3; r2++)
    for (let c2 = 0; c2 < 6; c2++) {
      const cx = x - 4.4 + c2 * 0.62;
      ab.box(0.6, 0.04, 0.4, '#c99a6b', cx, r2 * 0.42, bz - d * 0.22, { mat: 'wood' });
      ab.box(
        0.5,
        0.3,
        0.36,
        ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#8338ec', '#ffbe0b'][(r2 + c2 + i) % 6],
        cx,
        r2 * 0.42 + 0.06,
        bz - d * 0.26,
        {
          mat: 'fabric',
        },
      );
    }
  P.trashCan(ab, x + 1.2, bz - d * 0.35, '#6c757d', 0.85);
  P.trashCan(ab, x + 1.7, bz - d * 0.35, '#1982c4', 0.85, true);
  P.plant(ab, rw - 0.4, bz - d * 0.4, 1.1);
  // Two windows beside the board, posters on the side walls.
  for (const off of [-4.3, 4.3]) {
    ab.box(1.0, 1.3, 0.03, '#bfe3ff', x + off, 1.2, fz + d * 0.02, { mat: 'glass' });
    ab.box(1.1, 0.08, 0.12, '#f4f1ea', x + off, 1.16, fz + d * 0.06, { mat: 'paint' });
  }
  for (let k = 0; k < 2; k++) {
    wallPicture(
      a.contents,
      subjectPoster(subject, k + i),
      lw + 0.02,
      1.85,
      side(0.6 + k * 2.2),
      1.0,
      1.0,
      Math.PI / 2,
    );
    wallPicture(
      a.contents,
      posterTexture(i * 13 + 5 + k, 'art'),
      rw - 0.02,
      2.0,
      side(0.6 + k * 2.2),
      0.9,
      0.9,
      -Math.PI / 2,
    );
  }
  // A number line over the board and a calendar by the door.
  for (let k = 0; k < 11; k++) {
    const nx = x - 3.1 + k * 0.62;
    ab.box(
      0.6,
      0.22,
      0.02,
      ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'][k % 5],
      nx,
      2.95,
      fz + d * 0.02,
      {
        mat: 'paint',
      },
    );
  }
  const calF = P.frame(ab, x + 2.2, bz, north ? Math.PI : 0);
  calF
    .box(0.62, 0.72, 0.02, '#ffffff', 0, 1.45, 0.01, 'plain')
    .box(0.62, 0.14, 0.025, '#e63946', 0, 2.03, 0.012, 'plain');
  for (let k = 0; k < 4; k++) calF.box(0.54, 0.012, 0.025, '#adb5bd', 0, 1.55 + k * 0.11, 0.013, 'plain');
  // 4 rows x 6 desks, all facing the board. Row 0 is the front (top of the
  // screen) and column 0 is on the left, the same as the seat chart.
  const seats = [];
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 6; col++) {
      const dx = x - 3.9 + col * 1.56;
      const dz = fz + d * (2.5 + row * 1.65);
      P.studentDesk(ab, dx, dz, rot, ['#2f6fb5', '#2f6fb5', '#e85d04', '#2f6fb5'][(row + col) % 4]);
      seats.push({ x: dx, z: dz + d * 0.62, rot: north ? Math.PI : 0 });
    }
  // Hallway side: door plaque and a bulletin board.
  const hz = north ? -2.95 : 2.95;
  P.addSign(
    school.contents,
    `${roomNumber(grade, subject)} ${subject.toUpperCase()}`,
    x + DOOR_AT,
    2.48,
    hz + (north ? 0.03 : -0.03),
    1.5,
    north ? 0 : Math.PI,
    { bg: '#1d3557', color: '#ffffff' },
  );
  P.addSign(
    school.contents,
    teacher,
    x + DOOR_AT - 1.3,
    1.6,
    hz + (north ? 0.03 : -0.03),
    0.95,
    north ? 0 : Math.PI,
    { bg: '#f4f1ea', color: '#1d3557' },
  );
  const name = `room:${teacher}`;
  zone(sc, name, x, z, SLOT - 1.6, 8.6, {
    seats,
    subject,
    grade,
    teacher: { x: x - 0.4, z: fz + d * 1.3, rot },
    door: { x: x + DOOR_AT, z: north ? -1.4 : 1.4, rot: north ? 0 : Math.PI },
    anchor: { x, z: z - d * 0.3 },
  });
  return a;
}
