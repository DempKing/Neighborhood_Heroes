// Dev-only: load a location into the engine for screenshots.
import { KIDS } from '../data/kids.js';
import { Engine } from '../world3d/engine.js';
import { lookFromKid } from '../world3d/looks.js';
import * as S from '../world3d/scenes.js';
import { playCamera } from '../ui/playCamera.js';

const q = new URLSearchParams(location.search);
const which = q.get('s') || 'home';
const sport = q.get('sport') || 'soccer';
const tier = Number(q.get('t') || 0);
/** Field upgrade levels to preview each venue with. */
const ups = {
  goals: tier,
  lines: tier,
  flags: tier,
  benches: tier,
  seating: Math.min(tier, 3),
  scoreboard: tier,
  announcer: tier,
  concessions: tier,
  uniforms: 0,
  training: 0,
};
document.body.style.margin = '0';
document.body.textContent = '';
const div = document.createElement('div');
div.style.cssText = 'width:100vw;height:100vh';
document.body.appendChild(div);
const eng = new Engine(div);
window.__eng = eng;
if (q.get('q')) eng.setQuality(q.get('q'), false);
let desc;
if (which === 'home')
  desc = S.turnAround(
    S.buildHome({
      sport,
      upgrades: ups,
      colors: ['#e63946', '#ffffff'],
      trophies: [
        { name: 'Jr League Champions', slot: 0 },
        { name: 'Game Ball: First Win', slot: 1 },
      ],
    }),
  );
else if (which === 'venue') desc = S.buildVenue(sport, ups, ['#e63946', '#ffffff'], 'League Field');
else if (which === 'hilltop') desc = S.buildHilltop(sport);
else if (which === 'hood') {
  const hood = q.get('h') || 'maple';
  const res = KIDS.filter(
    (k) =>
      k.residence.neighborhood ===
      {
        maple: 'Maple Hollow',
        riverside: 'Riverside Apartments',
        oldtown: 'Old Town',
        oakridge: 'Oakridge Heights',
      }[hood],
  ).map((k) => ({ address: k.residence.address, kidIds: [k.id] }));
  desc = S.buildNeighborhood(hood, res, { playerHome: true, playerName: 'Tess', tire: hood === 'pickle' });
} else if (which === 'school') desc = S.buildSchool({ grade: 3 });
else if (which === 'mall') desc = S.buildMall();
else if (which === 'library') desc = S.buildLibrary();
else if (which === 'museum') desc = S.buildMuseum();
else if (which === 'grocery') desc = S.buildGrocery();
const sx = Number(q.get('x') ?? desc.spawn.x);
const sz = Number(q.get('z') ?? desc.spawn.z);
eng.loadWorld(desc, { x: sx, z: sz, rot: Number(q.get('r') || 0) });
eng.setPlayer({
  id: 'PLAYER',
  top: 'raglan',
  bottom: 'shorts',
  pants: 'denim',
  shoes: 'sneakers',
  shoeColor: 'white',
  skin: 'tan',
  hairStyle: 'spiky',
  hairColor: 'brown',
  eyeColor: 'brown',
  build: 'average',
  heightIn: 50,
  accessories: ['backwards cap'],
  shirt: 'red',
  grade: 3,
});
eng.setTimeOfDay(Number(q.get('m') || 600), desc.indoor);
if (q.get('d')) eng.cam.dist = Number(q.get('d'));
const off = Number(q.get('o') || 0);
const nk = Number(q.get('n') ?? 8);
KIDS.slice(off, off + nk).forEach((k, i) =>
  eng.addNPC({
    id: k.id,
    look: lookFromKid(k, 3),
    tag: q.get('notag') ? null : k.first_name,
    x: sx + (i % 4) * 1.3 - 2,
    z: sz - 2.5 - Math.floor(i / 4) * 1.6,
    rot: Number(q.get('kr') || 0),
    mode: 'idle',
    interact: 'Talk',
  }),
);
if (q.get('cine'))
  eng.cinematic(
    desc.fieldInfo ? { x: desc.fieldInfo.cx, z: desc.fieldInfo.cz } : { x: sx, z: sz },
    Number(q.get('cine')) || 22,
  );
// play=x,z frames the field the way a match does, with the ball at that offset
if (q.get('play') && desc.fieldInfo) {
  const [bx, bz] = q.get('play').split(',').map(Number);
  const ball = { x: desc.fieldInfo.cx + bx, z: desc.fieldInfo.cz + bz, vx: 0 };
  const cam = playCamera(eng, desc.fieldInfo, sport);
  for (let i = 0; i < 80; i++) cam(0.1, ball);
}
// draw a couple of steps, then stop, so a screenshot costs only one frame
eng._loop = () => {};
if (q.get('go')) for (let i = 0; i < 40; i++) eng.tick(0.03);
eng._snapCamera();
eng.tick(0.03);
window.__done = {
  npcs: eng.npcs.size,
  calls: eng.renderer.info.render.calls,
  tris: eng.renderer.info.render.triangles,
};
console.log(JSON.stringify(window.__done));
window.__ready = true;
