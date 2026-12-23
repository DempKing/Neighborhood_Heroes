// Pictures of characters for the menus: head-and-shoulders portraits and full
// figures, rendered once by a small off-screen renderer and kept as images.
import * as THREE from 'three';
import { Character, specForLook } from './kidModel.js';
import { matFor } from './materials.js';

let studio = null;
function setup() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#e8f2ff', '#d9ad8c', 1.9));
  const key = new THREE.DirectionalLight('#fff3dc', 2.5);
  key.position.set(-2, 3, 4);
  scene.add(key);
  const back = new THREE.DirectionalLight('#bcd8ff', 1.1);
  back.position.set(3, 2, -3);
  scene.add(back);
  return { r, scene, cam: new THREE.PerspectiveCamera(20, 1, 0.1, 40) };
}

function shoot(sp, w, h, frame, pose = 'idle', turn = 0.28) {
  studio = studio || setup();
  const { r, scene, cam } = studio;
  matFor('char');
  const c = new Character(sp, 'portrait');
  c.blob.visible = false;
  c.root.rotation.y = turn;
  c.update(0.001, pose, 1, true);
  scene.add(c.root);
  const m = c.model.m;
  const { y, tall } = frame(m, c);
  const d = tall / 2 / Math.tan((cam.fov * Math.PI) / 360);
  cam.aspect = w / h;
  cam.position.set(0, y + d * 0.06, d);
  cam.lookAt(0, y, 0);
  cam.updateProjectionMatrix();
  r.setPixelRatio(1);
  r.setSize(w, h, false);
  r.setClearColor(0x000000, 0);
  r.render(scene, cam);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  cv.getContext('2d').drawImage(r.domElement, 0, 0);
  scene.remove(c.root);
  c.dispose();
  return cv;
}

const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) {
    cache.set(key, make());
    if (cache.size > 260) cache.delete(cache.keys().next().value);
  }
  const src = cache.get(key);
  const cv = document.createElement('canvas');
  cv.width = src.width;
  cv.height = src.height;
  cv.getContext('2d').drawImage(src, 0, 0);
  return cv;
}

/** A head-and-shoulders portrait canvas on a soft colored background. */
export function portraitCanvas(look, bg = '#bde0fe', size = 160) {
  const sp = specForLook(look);
  return cached(`p|${bg}|${size}|${JSON.stringify(sp)}`, () => {
    const pic = shoot(sp, size, size, (m, c) => ({ y: c.headY - m.R * 0.08, tall: m.R * 3.15 }));
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const x = cv.getContext('2d');
    const g = x.createRadialGradient(size / 2, size * 0.42, size * 0.05, size / 2, size / 2, size * 0.75);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.75, bg);
    g.addColorStop(1, bg);
    x.fillStyle = g;
    x.fillRect(0, 0, size, size);
    x.drawImage(pic, 0, 0);
    return cv;
  });
}

/** A full-body figure canvas (transparent background). */
export function figureCanvas(look, w = 200, h = 280, opts = {}) {
  const sp = opts.spec || specForLook(look, opts);
  const pose = opts.pose || 'idle';
  return cached(`f|${w}|${h}|${pose}|${JSON.stringify(sp)}`, () =>
    shoot(sp, w, h, (m, c) => ({ y: c.height * 0.5, tall: c.height * 1.12 }), pose),
  );
}
