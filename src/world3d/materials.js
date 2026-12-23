// Materials of the 3D world. Everything shares one small set of uniforms, so the
// whole world can be cut open like a dollhouse (uCutZ) and anything standing
// between the camera and you turns see-through (uEye / uYou), without touching
// a single mesh.
import * as THREE from 'three';
import * as F from './figureShader.js';
import { texture, TEX_SIZE } from './textures.js';

/** Uniforms shared by every world material (updated once per frame by the engine). */
export const INDOOR_BG = new THREE.Color('#2b3054');
export const U = {
  uTime: { value: 0 },
  uCutZ: { value: 1e5 }, // nothing taller than a curb is drawn nearer the camera than this
  uBox: { value: new THREE.Vector4(-1e5, 1e5, -1e5, 1e5) }, // indoors only this box (minX, maxX, minZ, maxZ) is drawn
  uEye: { value: new THREE.Vector3(0, 5, 20) },
  uYou: { value: new THREE.Vector3(0, -100, 0) },
  uHole: { value: 1.15 }, // radius of the see-through hole around you, in meters
  uRim: { value: new THREE.Color('#fff2d8') },
  uGlow: { value: 0 }, // 0 by day, 1 at night: lit windows and lamps
};

const VERT_HEAD = /* glsl */ `
varying vec3 vWP;
uniform float uTime;
`;
const VERT_WORLD = /* glsl */ `
#ifdef USE_INSTANCING
  vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif
`;
const FRAG_HEAD = /* glsl */ `
varying vec3 vWP;
uniform float uCutZ;
uniform vec4 uBox;
uniform vec3 uEye;
uniform vec3 uYou;
uniform float uHole;
uniform float uTime;
uniform float uGlow;
uniform vec3 uRim;
float nhBayer(vec2 p) {
  vec2 q = floor(mod(p, 4.0));
  float a = mod(q.x + q.y * 2.0, 4.0);
  float b = mod(q.x * 3.0 + q.y + floor(q.y * 0.5) * 2.0, 4.0);
  return (a * 4.0 + b + 0.5) / 16.0;
}
void nhCut() {
  if (vWP.x < uBox.x || vWP.x > uBox.y || vWP.z < uBox.z || vWP.z > uBox.w) discard;
  if (vWP.y > 0.32 && vWP.z > uCutZ) discard;
  if (vWP.y > 0.55) {
    vec3 ray = uYou - uEye;
    float len = length(ray);
    vec3 dir = ray / len;
    float t = dot(vWP - uEye, dir);
    if (t < len - 0.9) {
      float d = length(vWP - uEye - dir * t) / (uHole * max(t / len, 0.35));
      float keep = smoothstep(0.75, 1.25, d);
      if (keep < 1.0 && keep * 0.86 + 0.07 < nhBayer(gl_FragCoord.xy)) discard;
    }
  }
}
`;

/** Hooks a material into the shared uniforms. kind: 'world' | 'figure' (characters) | 'char' (things on them) | 'sway' | 'water' | 'window'. */
export function patch(m, kind = 'world') {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    let vs = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT_HEAD}`);
    if (kind === 'sway')
      vs = vs.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 nhW = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          nhW = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        float nhH = max(0.0, nhW.y - 0.4) * 0.018;
        transformed.x += sin(uTime * 1.5 + nhW.x * 0.5 + nhW.z * 0.4) * nhH;
        transformed.y += sin(uTime * 1.9 + nhW.x * 0.8) * nhH * 0.4;`,
      );
    if (kind === 'figure')
      vs = vs
        .replace('#include <common>', `#include <common>\n${F.FIGURE_VERT_HEAD}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${F.FIGURE_VERT}`);
    vs = vs.replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_WORLD}`);
    sh.vertexShader = vs;
    let fs = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_HEAD}`);
    if (kind !== 'char' && kind !== 'figure')
      fs = fs.replace('#include <map_fragment>', `nhCut();\n#include <map_fragment>`);
    if (kind === 'figure')
      fs = fs
        .replace('void main() {', `${F.FIGURE_FRAG_HEAD}\nvoid main() {`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${F.FIGURE_COLOR}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${F.FIGURE_ROUGH}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${F.FIGURE_NORMAL}`)
        .replace('#include <opaque_fragment>', `${F.FIGURE_OUT}\n#include <opaque_fragment>`);
    if (kind === 'char')
      fs = fs.replace(
        '#include <opaque_fragment>',
        `float nhF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6);
        outgoingLight += uRim * nhF * 0.34 * (0.35 + 0.65 * clamp(normal.y + 0.45, 0.0, 1.0));
        #include <opaque_fragment>`,
      );
    if (kind === 'sway')
      fs = fs.replace(
        '#include <opaque_fragment>',
        `outgoingLight += diffuseColor.rgb * vec3(0.95, 1.0, 0.55) * 0.16 * clamp(vWP.y * 0.22, 0.0, 1.0) * (1.0 - uGlow);
        #include <opaque_fragment>`,
      );
    if (kind === 'pool')
      fs = fs.replace(
        '#include <opaque_fragment>',
        'outgoingLight *= uGlow * 0.55;\n#include <opaque_fragment>',
      );
    if (kind === 'water')
      fs = fs.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 nhA = texture2D(map, vMapUv + vec2(uTime * 0.018, uTime * 0.006));
          vec4 nhB = texture2D(map, vMapUv * 1.7 + vec2(-uTime * 0.013, uTime * 0.011));
          float nhS = nhA.r * nhB.r;
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.86, diffuseColor.rgb * 1.08, nhS) + vec3(0.42) * smoothstep(0.88, 0.99, nhS);
        #endif`,
      );
    if (kind === 'window')
      fs = fs.replace(
        '#include <opaque_fragment>',
        `float nhStripe = smoothstep(0.0, 0.04, fract((vWP.x + vWP.y * 0.9) * 0.42) - 0.62) * (1.0 - smoothstep(0.0, 0.04, fract((vWP.x + vWP.y * 0.9) * 0.42) - 0.8));
        outgoingLight = mix(outgoingLight, outgoingLight + vec3(0.2), nhStripe * (1.0 - uGlow));
        outgoingLight = mix(outgoingLight, vec3(1.0, 0.8, 0.45) * 1.02, uGlow * 0.86);
        #include <opaque_fragment>`,
      );
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => `nh-${kind}`;
  return m;
}

/** The shadow pass has to be cut open the same way, or rooms would sit in the dark. */
export const cutDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
cutDepth.onBeforeCompile = (sh) => {
  sh.uniforms.uCutZ = U.uCutZ;
  sh.uniforms.uBox = U.uBox;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
    .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_WORLD}`);
  sh.fragmentShader = sh.fragmentShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vWP;\nuniform float uCutZ;\nuniform vec4 uBox;',
    )
    .replace(
      '#include <map_fragment>',
      'if ((vWP.y > 0.32 && vWP.z > uCutZ) || vWP.x < uBox.x || vWP.x > uBox.y || vWP.z < uBox.z || vWP.z > uBox.w) discard;\n#include <map_fragment>',
    );
};
cutDepth.userData.shared = true;

// tex: texture kind, rough < 0.6 = a shiny (standard) material, otherwise a cheap matte one
const DEFS = {
  plain: {},
  paint: {},
  stucco: { tex: 'stucco' },
  brick: { tex: 'brick' },
  siding: { tex: 'siding' },
  shingle: { tex: 'shingle' },
  wood: { tex: 'wood' },
  paving: { tex: 'paving' },
  tile: { tex: 'tile', rough: 0.35 },
  checker: { tex: 'checker', rough: 0.4 },
  carpet: { tex: 'carpet' },
  grass: { tex: 'grass' },
  dirt: { tex: 'dirt' },
  asphalt: { tex: 'asphalt' },
  concrete: { tex: 'concrete' },
  fabric: {},
  metal: { rough: 0.38, metal: 0.35 },
  lockers: { tex: 'lockers', rough: 0.45, metal: 0.1 },
  leaves: { kind: 'sway' },
  bark: {},
  plastic: { rough: 0.38 },
  gloss: { rough: 0.2 },
  leather: { rough: 0.5 },
  rubber: {},
  shoe: { rough: 0.45 },
  char: { kind: 'char' },
  figure: { kind: 'figure', rough: 0.9 },
  water: { tex: 'water', kind: 'water', rough: 0.25 },
};
/** Flat things lying on the ground don't cast shadows. */
export const NO_CAST = new Set([
  'grass',
  'asphalt',
  'concrete',
  'paving',
  'glass',
  'water',
  'dirt',
  'carpet',
  'tile',
  'checker',
  'window',
  'glow',
  'pool',
  'void',
]);

const cache = new Map();
export function texSize(key) {
  const d = DEFS[key];
  return (d && d.tex && TEX_SIZE[d.tex]) || 2;
}
/** The shared material for a surface kind (brick, wood, skin...). Colors are per vertex. */
export function matFor(key) {
  if (cache.has(key)) return cache.get(key);
  let m;
  if (key === 'glass')
    m = patch(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.08,
        metalness: 0.1,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    );
  else if (key === 'window')
    m = patch(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.15 }),
      'window',
    );
  else if (key === 'glow') m = patch(new THREE.MeshBasicMaterial({ vertexColors: true }));
  else if (key === 'void')
    m = patch(new THREE.MeshBasicMaterial({ color: INDOOR_BG, toneMapped: false })); // tops of closed rooms
  else if (key === 'pool')
    // pools of lamp light on the ground after dark
    m = patch(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      'pool',
    );
  else {
    const d = DEFS[key] || DEFS.plain;
    const p = { vertexColors: true, map: d.tex ? texture(d.tex) : null };
    m = patch(
      d.rough
        ? new THREE.MeshStandardMaterial({ ...p, roughness: d.rough, metalness: d.metal || 0 })
        : new THREE.MeshLambertMaterial(p),
      d.kind || 'world',
    );
  }
  m.name = key;
  m.userData.shared = true;
  cache.set(key, m);
  return m;
}
