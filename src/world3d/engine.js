// The 3D engine: a side-scrolling camera that follows you along the street, soft
// sunlight and shadows, characters, name tags, markers and buildings that open
// up like dollhouses. World x runs left to right on screen and z runs from the
// back of the scene toward the camera.
import * as THREE from 'three';
import { nameplate, sprite } from './build.js';
import { easeCut, updateAreas } from './engine/areas.js';
import { bindInput, faceAndTalk, updateFocus } from './engine/input.js';
import { updateNPCs, updatePlayer } from './engine/motion.js';
import { Sky } from './engine/sky.js';
import { buildCharacter } from './kidModel.js';
import { INDOOR_BG, U } from './materials.js';

const FOV = 30;
const TAN = Math.tan((FOV * Math.PI) / 360);

export class Engine {
  constructor(container) {
    this.container = container;
    const r = new THREE.WebGLRenderer({
      antialias: storedQuality() !== 'low',
      powerPreference: 'high-performance',
      stencil: false,
    });
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.06;
    r.domElement.className = 'world3d';
    container.appendChild(r.domElement);
    this.renderer = r;
    this.canvas = r.domElement;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 900);
    this.sky = new Sky(this.scene);
    this.world = null;
    this.npcs = new Map();
    this.markers = [];
    this.keys = new Set();
    this.paused = false;
    this.cam = { yaw: Math.PI, pitch: 0.78, dist: 11, anchor: null };
    // what the camera looks at, from how far, and at which angles
    this.view = { x: 0, y: 1.5, z: 0, dist: 14, pitch: 0.2, yaw: 0 };
    this.lead = 0;
    this.camMode = 'follow';
    this.cine = null;
    this.player = null;
    this.playerState = { x: 0, z: 0, rot: 0, speed: 0, mode: 'idle', sitting: false };
    this.speedMult = 1;
    this.focus = null;
    this.onFocus = () => {};
    this.onInteract = () => {};
    this.onTick = () => {};
    this.onQualityChange = () => {};
    this.extraUpdaters = new Set();
    this.areaState = { inside: new Set(), focus: null };
    this.minute = 12 * 60;
    this.visT = 0;
    this.perf = { n: 0, t: 0, done: false };
    this.ring = moveRing();
    this.scene.add(this.ring);
    bindInput(this);
    this.setQuality(storedQuality(), true);
    this.sky.setTime(this.minute);
    window.addEventListener('resize', () => this.resize());
    this._last = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  // Display
  /** 'high' | 'medium' | 'low'. auto = picked by the game, not the person. */
  setQuality(q, auto = false) {
    this.quality = q;
    if (!auto) {
      this.perf.done = true;
      store('nh-quality', q);
    }
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(q === 'low' ? Math.min(0.8, dpr) : Math.min(dpr, q === 'high' ? 2 : 1.5));
    const size = q === 'high' ? 4096 : q === 'medium' ? 2048 : 1024;
    const sh = this.sky.sun.shadow;
    if (sh.mapSize.x !== size) {
      sh.mapSize.set(size, size);
      if (sh.map) {
        sh.map.dispose();
        sh.map = null;
      }
    }
    this.resize();
    this.onQualityChange(q);
  }
  setPreviewMode() {}
  /** Centers the view on a screen point (CSS px) instead of the window center; null resets. */
  setViewCenter(px, py = null) {
    this.viewCenterX = px;
    this.viewCenterY = px == null ? null : py;
    this._offset();
  }
  _offset() {
    const { w, h } = this;
    if (this.viewCenterX != null)
      this.camera.setViewOffset(w, h, w / 2 - this.viewCenterX, h / 2 - (this.viewCenterY ?? h / 2), w, h);
    else this.camera.clearViewOffset();
  }

  /** Matches the canvas to the window size. */
  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this._offset();
    this.camera.updateProjectionMatrix();
  }

  // World
  loadWorld(desc, spawn) {
    this.autoWalk = null;
    this.moveMarker = null;
    if (this.world) {
      this.scene.remove(this.world.group);
      disposeTree(this.world.group);
    }
    this.clearNPCs();
    this.clearMarkers();
    this.world = desc;
    desc.areas = desc.areas || [];
    this.scene.add(desc.group);
    this.sky.setWorld(desc);
    const s = spawn || desc.spawn;
    const p = this.playerState;
    p.x = s.x;
    p.z = s.z;
    p.rot = s.rot || 0;
    p.sitting = false;
    p.vy = null;
    this.cam.dist = 11;
    this.cam.anchor = null;
    this.camMode = 'follow';
    this.cine = null;
    this.areaState = { inside: new Set(), focus: null };
    this._placePlayer();
    updateAreas(this);
    this._snapCamera();
    updateFocus(this);
  }

  setPlayer(look) {
    const prev = this.player;
    if (prev) {
      this.scene.remove(prev.root);
      prev.dispose();
    }
    this.player = buildCharacter(look);
    if (prev) {
      this.player.root.visible = prev.root.visible;
      this.player.root.rotation.y = prev.root.rotation.y;
    }
    this.scene.add(this.player.root);
    this._placePlayer();
  }

  /** Moves the player straight to a spot. */
  teleport(x, z, rot) {
    this.autoWalk = null;
    this.moveMarker = null;
    const p = this.playerState;
    p.x = x;
    p.z = z;
    if (rot != null) p.rot = rot;
    this._placePlayer();
    updateAreas(this);
    this._snapCamera();
  }

  /** Puts the player model at the player position. */
  _placePlayer() {
    if (!this.player) return;
    const r = this.player.root;
    r.position.x = this.playerState.x;
    r.position.z = this.playerState.z;
    r.rotation.y = this.playerState.rot;
  }

  /** A hop. */
  jump() {
    const p = this.playerState;
    if (p.vy != null || p.sitting || p.override || !this.player) return;
    p.vy = 5.6;
    p.y = 0;
  }

  // NPCs
  addNPC(npc) {
    if (this.npcs.has(npc.id)) this.removeNPC(npc.id);
    const char = buildCharacter(npc.look, { uniform: npc.uniform, number: npc.number });
    char.root.position.set(npc.x, 0, npc.z);
    char.root.rotation.y = npc.rot || 0;
    this.scene.add(char.root);
    const rng = mulberry(npc.id);
    const entry = {
      ...npc,
      char,
      rng,
      tx: npc.x,
      tz: npc.z,
      wait: rng() * 3,
      anim: npc.mode === 'sit' ? 'sit' : 'idle',
      showTag: false,
    };
    this.npcs.set(npc.id, entry);
    return entry;
  }

  removeNPC(id) {
    const n = this.npcs.get(id);
    if (!n) return;
    this.scene.remove(n.char.root);
    n.char.dispose();
    dropTag(n);
    this.npcs.delete(id);
  }
  clearNPCs() {
    for (const id of [...this.npcs.keys()]) this.removeNPC(id);
  }
  npc(id) {
    return this.npcs.get(id);
  }

  /** Makes an NPC walk somewhere. */
  walkNPC(id, x, z, speed = 2.2) {
    const n = this.npcs.get(id);
    if (!n) return Promise.resolve();
    n.mode = 'goto';
    n.tx = x;
    n.tz = z;
    n.gotoSpeed = speed;
    return new Promise((res) => {
      n.onArrive = res;
    });
  }

  // Markers
  addMarker(x, z, color = '#ffd23f', label = null) {
    const g = new THREE.Group();
    const flat = { color, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide };
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.82, 40),
      new THREE.MeshBasicMaterial({ ...flat, opacity: 0.95 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.17;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.72, 1.5, 28, 1, true),
      new THREE.MeshBasicMaterial({ ...flat, opacity: 0.2 }),
    );
    beam.position.y = 0.9;
    const star = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.42, 4),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        flatShading: true,
      }),
    );
    star.rotation.x = Math.PI;
    star.position.y = 2.4;
    g.add(ring, beam, star);
    if (label) {
      const s = sprite(label, 0.36);
      s.position.y = 3.05;
      g.add(s);
    }
    g.position.set(x, 0, z);
    this.scene.add(g);
    const m = { x, z, color, g, ring, star, t: Math.random() * 6 };
    this.markers.push(m);
    return m;
  }

  clearMarkers() {
    for (const m of this.markers) {
      this.scene.remove(m.g);
      disposeTree(m.g);
    }
    this.markers = [];
  }

  // Time of day
  setTimeOfDay(minute) {
    this.minute = minute;
    this.sky.setTime(minute);
    this.sky.lights(!!this.areaState.indoor);
  }

  // Camera
  /**
   * A staged shot. radius is roughly how many meters fit on screen; opts.height
   * sets how high it looks down from, opts.angle turns it around the center.
   */
  cinematic(center, radius = 18, opts = {}) {
    this.camMode = 'cine';
    this.cine = {
      center: new THREE.Vector3(center.x, 0, center.z),
      radius,
      height: radius * 0.6,
      look: new THREE.Vector3(center.x, 0.5, center.z),
      angle: 0,
      ...opts,
    };
    updateAreas(this);
    this._snapCamera();
  }

  follow() {
    this.camMode = 'follow';
    this.cine = null;
  }

  /** Distance at which one meter covers ppm screen pixels. */
  _distFor(ppm) {
    return this.h / (2 * ppm * TAN);
  }

  /** Where the camera wants to be. */
  _targetView() {
    const c = this.cine;
    if (this.camMode === 'cine' && c) {
      let ppm = Math.min(this.w, this.h * 1.5) / (c.radius * 2.1);
      if (c.maxPpm) ppm = Math.min(ppm, c.maxPpm);
      return {
        x: c.look.x,
        y: c.look.y,
        z: c.look.z,
        dist: this._distFor(ppm),
        pitch: Math.atan2(c.height, c.radius),
        yaw: c.turnPlayer ? 0 : c.angle || 0,
      };
    }
    const p = this.playerState;
    const a = this.cam.anchor;
    // Screen pixels per meter: a kid is about a fifth of the screen tall.
    const base = Math.max(46, Math.min(this.w, this.h * 1.6) / 13.2);
    let dist = this._distFor(base * (11 / this.cam.dist));
    if (a) return { x: a.x, y: 1.0, z: a.z, dist, pitch: 0.46, yaw: 0 };
    const indoor = this.areaState.indoor;
    if (indoor) dist *= 0.86; // closer in, so the room fills the screen
    return {
      x: p.x + this.lead,
      y: indoor ? 1.25 : 1.95,
      z: indoor ? this._roomZ(dist, 0.36, 1.25) : p.z,
      dist,
      pitch: indoor ? 0.36 : 0.2,
      yaw: 0,
    };
  }

  /** Indoors, slides the view back so the front edge of the room sits near the bottom of the screen. */
  _roomZ(dist, pitch, y) {
    const p = this.playerState;
    const half = dist * TAN;
    const at = (share) => (half * share - y * Math.cos(pitch)) / Math.sin(pitch); // how far in front of the look point a spot on the floor is
    const front = this.cut && this.cut.box ? this.cut.box[3] : p.z + 9;
    return Math.max(p.z - at(0.55), Math.min(p.z, front - at(0.8)));
  }

  _snapCamera() {
    this.lead = 0;
    this.view = this._targetView();
    easeCut(this, 0, true);
    this._applyCamera();
  }

  /** Eases the camera toward its target. */
  _updateCamera(dt) {
    const c = this.cine;
    if (c) {
      c.angle = (c.angle || 0) + dt * (c.spin || 0);
      if (c.turnPlayer && this.player) this.player.root.rotation.y = c.angle;
    }
    // look a little ahead of where you're walking
    const p = this.playerState;
    const moving = p.mode === 'walk' || p.mode === 'run';
    const want = moving ? Math.sin(p.rot) * (p.mode === 'run' ? 2.3 : 1.4) : this.lead * 0.985;
    this.lead += (want - this.lead) * Math.min(1, dt * 1.8);
    const t = this._targetView();
    const v = this.view;
    const k = 1 - Math.exp(-dt * 7);
    const slow = 1 - Math.exp(-dt * 3.6);
    v.x += (t.x - v.x) * k;
    v.z += (t.z - v.z) * k;
    v.y += (t.y - v.y) * slow;
    v.dist += (t.dist - v.dist) * slow;
    v.pitch += (t.pitch - v.pitch) * slow;
    v.yaw += (t.yaw - v.yaw) * k;
    easeCut(this, dt);
    this._applyCamera();
  }

  _applyCamera() {
    const v = this.view;
    const c = this.camera;
    const cp = Math.cos(v.pitch);
    c.position.set(
      v.x + Math.sin(v.yaw) * cp * v.dist,
      v.y + Math.sin(v.pitch) * v.dist,
      v.z + Math.cos(v.yaw) * cp * v.dist,
    );
    c.lookAt(v.x, v.y, v.z);
    c.updateMatrixWorld();
  }

  /** World point under a screen pixel, on the ground. */
  _ground(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    const o = this.camera.position;
    const d = new THREE.Vector3(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2, 0.5)
      .unproject(this.camera)
      .sub(o);
    if (d.y > -1e-4) return null;
    const t = -o.y / d.y;
    return { x: o.x + d.x * t, z: o.z + d.z * t };
  }

  /**
   * World position to screen position (CSS px from the top left of the view).
   * Behind the camera, visible is false and x/y still lie on the correct side.
   */
  toScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
    const visible = v.z < -this.camera.near;
    const side = v.z > 0 ? -1 : 1; // projecting a point behind you mirrors it
    v.applyMatrix4(this.camera.projectionMatrix);
    return { x: ((v.x * side + 1) / 2) * this.w, y: ((1 - v.y * side) / 2) * this.h, visible };
  }

  // Building views
  _areaContains(a, x, z, pad = 0) {
    const r = a.rect;
    return x > r.minX - pad && x < r.maxX + pad && z > r.minZ - pad && z < r.maxZ + pad;
  }

  /** Is an NPC somewhere that's drawn right now? */
  _npcVisible(x, z) {
    const st = this.areaState;
    const w = this.world;
    if (!w || !w.areas.length) return true;
    if (st.focus) return this._areaContains(st.focus, x, z, 0.3);
    const { z: cut, box } = this.cut;
    if (z > cut + 0.2) return false;
    if (box && (x < box[0] || x > box[1] || z < box[2] || z > box[3])) return false;
    for (const a of w.areas) {
      if (st.inside.has(a.id) || !this._areaContains(a, x, z)) continue;
      if (a.lid || a.roof) return false; // behind closed walls
    }
    return true;
  }

  /** Is a circle at x,z blocked by a collider? */
  _blocked(x, z, r = 0.3) {
    const w = this.world;
    if (!w) return false;
    for (const c of w.colliders)
      if (!(x + r <= c.minX || x - r >= c.maxX || z + r <= c.minZ || z - r >= c.maxZ)) return true;
    const bd = w.bounds;
    return bd ? x < bd.minX || x > bd.maxX || z < bd.minZ || z > bd.maxZ : false;
  }

  // Loop
  _loop(now) {
    requestAnimationFrame(this._loop);
    const t = now || performance.now();
    const raw = Math.max(0, (t - this._last) / 1000);
    const dt = Math.min(0.05, raw);
    this._last = t;
    if (!this.world) {
      if (!this._blank) this.renderer.clear();
      this._blank = true;
      return;
    }
    this._blank = false;
    this.tick(dt);
    this._watch(raw);
  }

  /** One step of the world, and a frame. */
  tick(dt) {
    U.uTime.value += dt;
    updatePlayer(this, dt);
    updateNPCs(this, dt);
    for (const f of this.extraUpdaters) f(dt);
    updateDoors(this, dt);
    updateFocus(this);
    updateAreas(this);
    if (this.sky.indoor !== !!this.areaState.indoor) this.sky.lights(!!this.areaState.indoor);
    this._updateCamera(dt);
    this.onTick(dt);
    if (this.world) this.draw(dt);
  }

  draw(dt = 0) {
    const cine = this.camMode === 'cine' && this.cine;
    const p = this.playerState;
    const at = cine ? this.cine.center : { x: this.view.x, z: p.z - (this.areaState.indoor ? 2 : 5) };
    this.sky.setExtent(cine ? Math.max(12, Math.min(34, this.cine.radius * 1.7)) : 20);
    this.sky.update(dt, this.camera, at);
    U.uEye.value.copy(this.camera.position);
    const seeYou = !cine && this.player && this.player.root.visible && !this.cam.anchor;
    U.uYou.value.set(p.x, seeYou ? 0.75 + (p.vy != null ? p.y : 0) : -900, p.z);
    for (const m of this.markers) {
      m.t += dt;
      m.star.rotation.y += dt * 2;
      m.star.position.y = 2.4 + Math.sin(m.t * 2.5) * 0.14;
      m.ring.scale.setScalar(1 + Math.sin(m.t * 3.3) * 0.07);
      m.g.visible = this._npcVisible(m.x, m.z);
    }
    const mm = this.moveMarker;
    this.ring.visible = !!mm;
    if (mm) {
      const k = 1 + 0.12 * Math.sin(mm.t * 8);
      this.ring.position.set(mm.x, 0.16, mm.z);
      this.ring.scale.set(k, 1, k);
    }
    this._tags();
    this.scene.background = this.areaState.indoor ? INDOOR_BG : null;
    // on Low, shadows are redrawn every third frame
    const shadows = this.renderer.shadowMap;
    shadows.autoUpdate = this.quality !== 'low';
    this._frame = (this._frame || 0) + 1;
    if (this._frame % 3 === 1) shadows.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  /** Name tags: a constant size on screen, whatever the zoom. */
  _tags() {
    const v = new THREE.Vector3();
    for (const n of this.npcs.values()) {
      const on = n.showTag && n.tag && n.char.root.visible;
      const key = on ? `${n.tag}|${n.tagColor}` : null;
      if (key && key !== n._tagKey) {
        dropTag(n);
        n._tag = nameplate(n.tag, n.tagColor);
        n._tagKey = key;
        this.scene.add(n._tag);
      }
      if (!n._tag) continue;
      n._tag.visible = !!on;
      if (!on) continue;
      const r = n.char.root.position;
      v.set(r.x, r.y + n.char.height + 0.12, r.z);
      n._tag.position.copy(v);
      const h = (30 / this.h) * 2 * this.camera.position.distanceTo(v) * TAN;
      n._tag.scale.set(h * n._tag.userData.aspect, h, 1);
    }
  }

  /** Lowers the quality by itself when the computer can't keep up. */
  _watch(raw) {
    const p = this.perf;
    if (p.done || document.hidden || raw > 1) return;
    p.n++;
    if (p.n < 20) return; // loading hitches
    p.t += raw;
    const n = p.n - 19;
    if (n < 90 && !(n >= 12 && p.t / n > 0.09)) return;
    const avg = p.t / n;
    p.n = 0;
    p.t = 0;
    if (avg > 0.024 && this.quality !== 'low')
      this.setQuality(this.quality === 'high' && avg < 0.05 ? 'medium' : 'low', true);
    else p.done = true;
  }

  // Picking
  pickNPC(cx, cy) {
    if (this.paused || this.camMode !== 'follow' || !this.npcs.size) return null;
    const r = this.canvas.getBoundingClientRect();
    let best = null;
    for (const n of this.npcs.values()) {
      if (!n.interact || !n.char.root.visible) continue;
      const pos = n.char.root.position;
      const a = this.toScreen(pos.x, pos.y, pos.z);
      const b = this.toScreen(pos.x, pos.y + n.char.height, pos.z);
      const half = (a.y - b.y) * 0.32 + 6;
      const x = cx - r.left;
      const y = cy - r.top;
      if (x < a.x - half || x > a.x + half || y < b.y - 8 || y > a.y + 8) continue;
      if (!best || pos.z > best.char.root.position.z) best = n; // the one in front
    }
    return best;
  }

  /** Clicking the ground: walk there. */
  clickToMove(cx, cy) {
    if (this.paused || this.camMode !== 'follow' || this.playerState.sitting || !this.world) return false;
    const hit = this._ground(cx, cy);
    if (!hit) return false;
    const p = this.playerState;
    if (Math.hypot(hit.x - p.x, hit.z - p.z) > 60) return false;
    let spot = null;
    let best = Infinity;
    for (const it of this.world.interact || []) {
      if (it.hidden) continue;
      const d = Math.hypot(it.x - hit.x, it.z - hit.z);
      if (d < Math.max(1.2, (it.r || 1.6) * 0.8) && d < best) {
        best = d;
        spot = it;
      }
    }
    const [tx, tz] = spot ? [spot.x, spot.z] : [hit.x, hit.z];
    const far = Math.hypot(tx - p.x, tz - p.z);
    this.autoWalk = { point: { x: tx, z: tz }, spot, t: 0, last: far, stuck: 0, run: far > 10 };
    this.moveMarker = { x: tx, z: tz, t: 0 };
    return true;
  }

  /** Clicking an NPC: walk over and talk. */
  clickNPC(n) {
    const p = this.playerState;
    const pos = n.char.root.position;
    const d = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (d <= 2.2) {
      this.autoWalk = null;
      faceAndTalk(this, n);
      return;
    }
    this.autoWalk = { id: n.id, t: 0, last: d, stuck: 0 };
  }
}

// Helpers
/** Doors swing open (garages roll up) when someone is near. */
function updateDoors(engine, dt) {
  const doors = engine.world.doors;
  if (!doors) return;
  const p = engine.playerState;
  for (const d of doors) {
    let near = Math.hypot(p.x - d.x, p.z - d.z) < 2.4;
    if (!near)
      for (const n of engine.npcs.values()) {
        const r = n.char.root.position;
        if (Math.abs(r.x - d.x) < 1.8 && Math.abs(r.z - d.z) < 1.8) {
          near = true;
          break;
        }
      }
    const to = near ? 1 : 0;
    if (Math.abs(to - d.open) < 0.002) continue;
    d.open += (to - d.open) * Math.min(1, dt * 7);
    if (d.roll) {
      d.pivot.position.y = d.open * d.dh * 0.92;
      d.pivot.scale.y = 1 - d.open * 0.85;
    } else d.pivot.rotation.y = d.open * 1.45 * (d.dir || 1);
  }
}

function dropTag(n) {
  if (!n._tag) return;
  n._tag.removeFromParent();
  n._tag.material.map.dispose();
  n._tag.material.dispose();
  n._tag = null;
  n._tagKey = null;
}

/** The yellow ring where you're walking to (and under the kid you control in a match). */
function moveRing() {
  const m = new THREE.MeshBasicMaterial({
    color: '#ffd23f',
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    toneMapped: false,
  });
  const g = new THREE.RingGeometry(0.36, 0.5, 36);
  g.rotateX(-Math.PI / 2);
  const r = new THREE.Mesh(g, m);
  r.visible = false;
  return r;
}

const store = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};
function storedQuality() {
  let q = null;
  try {
    q = localStorage.getItem('nh-quality');
  } catch {
    /* private mode */
  }
  if (['high', 'medium', 'low'].includes(q)) return q;
  const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  return touch ? 'medium' : 'high';
}

/** A seeded random function from an id. */
function mulberry(id) {
  let h = 2166136261;
  for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Frees the graphics memory of a tree (shared materials and textures stay). */
export function disposeTree(root) {
  root.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) {
      if (m.userData.shared) continue;
      if (m.map && !m.map.userData.shared) m.map.dispose();
      m.dispose();
    }
  });
}
