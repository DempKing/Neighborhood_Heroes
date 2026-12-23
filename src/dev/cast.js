// Dev-only: a photo studio for the characters. Bundle it, open the page and call
// __shot({ who, w, h, turn, pose, zoom, y }) to get one picture of a line-up.
import * as THREE from 'three';
import { ADULT_CAST } from '../../art/charstyle/adults.js';
import { KIDS } from '../data/kids.js';
import { buildCharacter } from '../world3d/kidModel.js';
import { lookFromKid } from '../world3d/looks.js';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.toneMapping = THREE.NeutralToneMapping;
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.VSMShadowMap;
document.body.style.margin = '0';
document.body.appendChild(r.domElement);

/** who: roster ids, 'adult:<name>', or look objects; each may carry { grade, turn, pose, uniform }. */
window.__shot = ({
  who,
  w = 1200,
  h = 800,
  turn = 0.3,
  pose = 'idle',
  gap = 0.95,
  tall = 1.7,
  y = 0.72,
  bg = '#cfd0d8',
  t = 0,
}) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  scene.add(new THREE.HemisphereLight('#eef2ff', '#d8c4b4', 2.3));
  const key = new THREE.DirectionalLight('#fff3e2', 2.0);
  key.position.set(-1.8, 4.6, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 4, bottom: -2 });
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 9;
  key.shadow.blurSamples = 20;
  scene.add(key);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: bg }),
  );
  floor.receiveShadow = true;
  scene.add(floor);
  const tris = [];
  who.forEach((q, i) => {
    const o = typeof q === 'object' ? q : { id: q };
    const kid = KIDS.find((k) => k.id === o.id);
    const cast = ADULT_CAST.find((a) => `adult:${a.name}` === o.id);
    const look =
      o.look || (kid ? lookFromKid(kid, o.grade || 3) : { id: cast.name, name: cast.name, adult: true });
    const c = buildCharacter(look, { uniform: o.uniform, number: o.number });
    c.root.position.x = (i - (who.length - 1) / 2) * gap;
    c.root.rotation.y = o.turn ?? turn;
    c.update(0.001, o.pose || pose, 1, true);
    if (t) for (let k = 0; k < 20; k++) c.update(t / 20, o.pose || pose, 1);
    if (o.blink) {
      c.blinkT = 0;
      c.update(0.001, o.pose || pose, 1, true);
    }
    scene.add(c.root);
    tris.push(c.mesh.geometry.index.count / 3);
  });
  const cam = new THREE.PerspectiveCamera(16, w / h, 0.1, 60);
  const d = tall / 2 / Math.tan((8 * Math.PI) / 180);
  cam.position.set(0, y + d * 0.07, d);
  cam.lookAt(0, y, 0);
  r.setSize(w, h);
  r.render(scene, cam);
  return tris;
};
window.__kids = KIDS;
window.__adults = ADULT_CAST.map((a) => a.name);
window.__ready = true;
