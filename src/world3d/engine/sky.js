// Sky, sunlight, drifting clouds and the far background (hills, trees and the
// Suncrest skyline) that slides by slower than the street as you walk.
import * as THREE from 'three';
import { mulberry32 } from '../../game/rng.js';
import { mix, shade } from '../build.js';
import { U } from '../materials.js';

/** Colors through the day: [minute, top, horizon, sun, sunI, ambient, ground, ambI, glow]. */
const DAY = [
  [300, '#1a2150', '#4a4f8f', '#a9b4ff', 0.75, '#9aa3dc', '#6c6484', 1.65, 1],
  [370, '#5a78c8', '#ffc4a0', '#ffc08a', 1.5, '#c9c6f0', '#a8806c', 1.98, 0.35],
  [450, '#4ea7ee', '#ffe9c9', '#ffe6bd', 2.5, '#dcecff', '#c9a37d', 2.05, 0],
  [720, '#3b9df0', '#d3efff', '#fff3d9', 2.9, '#dff0ff', '#cdb18c', 2.11, 0],
  [960, '#3f98ea', '#e3f1f5', '#ffebc2', 2.8, '#e4eeff', '#cfa980', 2.05, 0],
  [1080, '#5b86dc', '#ffcf9a', '#ffbf7a', 2.4, '#e6d8f2', '#c08c6b', 1.98, 0.12],
  [1170, '#5a4fa8', '#ff9a7a', '#ff9466', 1.5, '#b9a6e6', '#7d5f7a', 1.91, 0.7],
  [1240, '#20265f', '#6a5aa6', '#b3bcff', 0.95, '#a3aae0', '#7a7090', 1.78, 1],
  [1440, '#141a45', '#343c7a', '#a9b4ff', 0.8, '#98a1da', '#6b6386', 1.72, 1],
];
const A = new THREE.Color();
const B = new THREE.Color();
const lerpC = (a, b, t) => A.set(a).lerp(B.set(b), t).clone();

export function dayAt(minute) {
  let i = DAY.findIndex((d) => d[0] > minute);
  if (i < 0) i = DAY.length - 1;
  if (i === 0) i = 1;
  const a = DAY[i - 1];
  const b = DAY[i];
  const t = Math.max(0, Math.min(1, (minute - a[0]) / (b[0] - a[0])));
  const n = (k) => a[k] + (b[k] - a[k]) * t;
  return {
    top: lerpC(a[1], b[1], t),
    low: lerpC(a[2], b[2], t),
    sun: lerpC(a[3], b[3], t),
    sunI: n(4),
    amb: lerpC(a[5], b[5], t),
    gnd: lerpC(a[6], b[6], t),
    ambI: n(7),
    glow: n(8),
  };
}

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.hemi = new THREE.HemisphereLight('#dff0ff', '#cdb18c', 1.6);
    this.sun = new THREE.DirectionalLight('#fff3d9', 2.8);
    this.sun.castShadow = true;
    const c = this.sun.shadow.camera;
    c.near = 1;
    c.far = 120;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.radius = 5;
    this.dir = new THREE.Vector3(-0.46, 0.86, 0.62).normalize();
    scene.add(this.hemi, this.sun, this.sun.target);
    this.setExtent(24);

    this.uni = {
      top: { value: new THREE.Color() },
      low: { value: new THREE.Color() },
      sun: { value: new THREE.Color() },
      glow: U.uGlow,
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(600, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.uni,
        vertexShader:
          'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 vD; uniform vec3 top; uniform vec3 low; uniform vec3 sun; uniform float glow;
          float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          void main(){
            vec3 d = normalize(vD);
            float t = pow(clamp(d.y * 2.3 + 0.02, 0.0, 1.0), 0.62);
            vec3 c = mix(low, top, t);
            float s = max(0.0, dot(d, normalize(vec3(-0.42, 0.2, -0.9))));
            c += sun * (pow(s, 900.0) * 1.2 * (1.0 - glow * 0.2) + pow(s, 12.0) * 0.16);
            vec2 g = floor(vec2(atan(d.x, -d.z), d.y) * 150.0);
            c += vec3(0.9, 0.93, 1.0) * step(0.9965, h(g)) * h(g + 3.0) * glow * step(0.02, d.y);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);
    this.clouds = clouds();
    scene.add(this.clouds);
    this.back = null;
    this.fog = new THREE.Fog('#d3efff', 34, 300);
    scene.fog = this.fog;
  }

  /** Half-size (meters) of the area around you that gets sun shadows. */
  setExtent(e) {
    if (this.extent === e) return;
    this.extent = e;
    const c = this.sun.shadow.camera;
    c.left = -e;
    c.right = e;
    c.top = e;
    c.bottom = -e;
    c.updateProjectionMatrix();
  }

  /** Builds the far background for a world. */
  setWorld(desc) {
    if (this.back) {
      this.scene.remove(this.back);
      this.back.traverse((o) => o.geometry && o.geometry.dispose());
    }
    this.back = null;
    if (desc.plain) return;
    const b = desc.bounds || { minX: -60, maxX: 60, minZ: -40 };
    this.back = background(b, desc.backZ ?? Math.min(-58, b.minZ - 22));
    this.scene.add(this.back);
  }

  setTime(minute) {
    const d = dayAt(minute);
    this.day = d;
    this.uni.top.value.copy(d.top);
    this.uni.low.value.copy(d.low);
    this.uni.sun.value.copy(d.sun);
    this.fog.color.copy(d.low).lerp(d.top, 0.22);
    U.uGlow.value = d.glow;
    U.uRim.value.copy(d.sun);
    this.clouds.material.color.copy(d.low).lerp(new THREE.Color('#ffffff'), 0.72 - d.glow * 0.6);
    this.clouds.material.emissive.copy(d.low).multiplyScalar(0.35);
    this.lights(false);
  }

  /** Indoors the light is even and warm at any hour. */
  lights(indoor) {
    const d = this.day;
    if (!d) return;
    this.indoor = indoor;
    if (indoor) {
      this.hemi.color.set('#fff6e6');
      this.hemi.groundColor.set('#d8b48f');
      this.hemi.intensity = 2.3;
      this.sun.color.set('#fff0d6');
      this.sun.intensity = 2.1;
    } else {
      this.hemi.color.copy(d.amb);
      this.hemi.groundColor.copy(d.gnd);
      this.hemi.intensity = d.ambI;
      this.sun.color.copy(d.sun);
      this.sun.intensity = d.sunI;
    }
    for (const o of [this.dome, this.clouds, this.back]) if (o) o.visible = !indoor;
  }

  update(dt, camera, focus) {
    this.dome.position.copy(camera.position);
    this.clouds.position.x = camera.position.x * 0.92 + Math.sin(U.uTime.value * 0.004) * 60;
    if (this.back) {
      const half = 60;
      for (const l of this.back.children)
        l.position.x = (camera.position.x - this.back.userData.cx) * l.userData.slide;
      this.back.userData.half = half;
    }
    // snap the shadow area to its own texels so shadow edges don't crawl
    const texel = (this.extent * 2) / this.sun.shadow.mapSize.x;
    const fx = Math.round(focus.x / texel) * texel;
    const fz = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.set(fx + this.dir.x * 60, this.dir.y * 60, fz + this.dir.z * 60);
  }
}

function clouds() {
  const rng = mulberry32(77);
  const ball = new THREE.SphereGeometry(1, 12, 9);
  const puffs = [];
  for (let i = 0; i < 15; i++) {
    const cx = -210 + i * 30 + rng() * 14;
    const cy = 34 + rng() * 34;
    const cz = -185 - rng() * 60;
    const s = 4 + rng() * 5;
    const n = 5 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1) - 0.5;
      puffs.push([
        cx + t * s * 4.6,
        cy + (0.25 - t * t) * s * 1.6,
        cz + rng() * 3,
        s * (0.62 + (0.25 - t * t) * 2),
      ]);
    }
  }
  const m = new THREE.InstancedMesh(
    ball,
    new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#88a8c8', fog: false }),
    puffs.length,
  );
  const o = new THREE.Object3D();
  puffs.forEach(([x, y, z, s], i) => {
    o.position.set(x, y, z);
    o.scale.set(s * 1.25, s * 0.72, s * 0.8);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.frustumCulled = false;
  return m;
}

/** A ridge: a strip of ground whose top edge rolls, colored lighter toward the top. */
function ridge(x0, x1, y0, amp, seed, color, z) {
  const n = 90;
  const pos = [];
  const col = [];
  const idx = [];
  const hi = new THREE.Color(mix(color, '#fff6b8', 0.18));
  const lo = new THREE.Color(shade(color, 0.86));
  const top = (x) =>
    y0 +
    amp *
      (Math.sin(x * 0.021 + seed) +
        0.55 * Math.sin(x * 0.047 + seed * 2.3) +
        0.2 * Math.sin(x * 0.11 + seed));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = top(x);
    pos.push(x, -2, z + 14, x, y * 0.7, z + 5, x, y, z);
    for (const c of [lo, color, hi]) {
      const k = c.isColor ? c : new THREE.Color(c);
      col.push(k.r, k.g, k.b);
    }
    if (i < n) {
      const a = i * 3;
      idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { g, top };
}

function background(b, z0) {
  const root = new THREE.Group();
  const cx = (b.minX + b.maxX) / 2;
  root.userData.cx = cx;
  const half = (b.maxX - b.minX) / 2;
  const rng = mulberry32(Math.round(half * 13));
  const ground = new THREE.MeshLambertMaterial({ vertexColors: true });
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  const ball = new THREE.IcosahedronGeometry(1, 2);
  const layer = (dz, y0, amp, color, slide, treeN, treeS, cols) => {
    const l = new THREE.Group();
    l.userData.slide = slide;
    const reach = half + 130 - dz * 0.5;
    const z = z0 + dz;
    const { g, top } = ridge(cx - reach, cx + reach, y0, amp, dz * 0.7 + half, color, z);
    l.add(new THREE.Mesh(g, ground));
    const n = Math.round(treeN * (reach / 100));
    const m = new THREE.InstancedMesh(ball, new THREE.MeshLambertMaterial(), n);
    for (let i = 0; i < n; i++) {
      const x = cx + (rng() - 0.5) * 2 * reach;
      const s = treeS * (0.7 + rng() * 0.7);
      const f = rng();
      o.position.set(x, top(x) * (0.72 + f * 0.28) + s * 0.55, z + 5 - f * 5);
      o.scale.set(s, s * (0.95 + rng() * 0.5), s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(cols[Math.floor(rng() * cols.length)]));
    }
    m.frustumCulled = false;
    l.add(m);
    root.add(l);
    return { l, top, z, reach };
  };
  layer(-96, 15, 6, '#8fb6cf', 0.72, 0, 1, ['#8fb6cf']);
  const mid = layer(-52, 7.5, 3, '#8cc68a', 0.45, 70, 2.6, ['#6fb37a', '#7fc083', '#5fa674']);
  // the town: little buildings between the hills
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  boxG.translate(0, 0.5, 0);
  const n = Math.round(26 * (mid.reach / 100));
  const town = new THREE.InstancedMesh(boxG, new THREE.MeshLambertMaterial(), n * 2);
  for (let i = 0; i < n; i++) {
    const x = cx + (rng() - 0.5) * 2 * mid.reach;
    const w = 4 + rng() * 6;
    const h = 5 + rng() * rng() * 22;
    const y = mid.top(x) * 0.7;
    o.position.set(x, y - 1, mid.z + 4);
    o.scale.set(w, h, 4);
    o.updateMatrix();
    town.setMatrixAt(i * 2, o.matrix);
    const col = ['#f6e0c4', '#e9b9a2', '#cfe0ee', '#f3cf9a', '#d9c7e8'][Math.floor(rng() * 5)];
    town.setColorAt(i * 2, c.set(col));
    o.position.y = y - 1 + h;
    o.scale.set(w + 0.6, 0.8, 4.6);
    o.updateMatrix();
    town.setMatrixAt(i * 2 + 1, o.matrix);
    town.setColorAt(i * 2 + 1, c.set(['#c96a55', '#5b7ba8', '#8a6a9c'][Math.floor(rng() * 3)]));
  }
  town.frustumCulled = false;
  mid.l.add(town);
  layer(-14, 3.2, 1.3, '#83cc5e', 0.18, 110, 1.9, ['#5fb458', '#74c25c', '#4fa65d', '#8fce5f']);
  return root;
}
