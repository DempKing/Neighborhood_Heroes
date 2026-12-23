// The look of the characters: one material for skin, cloth, hair, shoes and eyes.
// Each point of a character says what it's made of (see STUFF in clay.js) and
// this shader adds the fine detail: knitted stitches, ribbed cuffs, denim,
// hair strands, printed patterns and glossy eyes. It is all computed, not
// painted, so it stays crisp up close and fades out in the distance.

export const FIGURE_VERT_HEAD = /* glsl */ `
attribute vec4 fig;
attribute vec3 color2;
varying vec4 vFig;
varying vec3 vCol2;
`;
export const FIGURE_VERT = /* glsl */ `
vFig = fig;
vCol2 = color2;
`;

export const FIGURE_FRAG_HEAD = /* glsl */ `
varying vec4 vFig;
varying vec3 vCol2;
float figStuff;
float figHeight; // the little bumps, in meters
float figGloss;
// how visible a detail is: 1 up close, 0 when it's smaller than a pixel or two
float figNear(float c) { return 1.0 - smoothstep(0.18, 0.5, fwidth(c)); }
float figBand(float x, float w) { // a soft-edged stripe that fills w of every unit of x
  float a = fwidth(x);
  float f = abs(fract(x) - 0.5) * 2.0;
  return 1.0 - smoothstep(w - a * 2.0, w + a * 2.0, f);
}
float figHash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec3 figPattern(vec3 base, float kind, vec2 q) {
  if (kind < 1.5) return mix(base, vCol2, figBand(q.y * 17.0, 0.42)); // stripes
  if (kind < 2.5) { // plaid
    float a = figBand(q.x * 15.0, 0.42);
    float b = figBand(q.y * 15.0, 0.42);
    vec3 c = base * (1.0 - 0.3 * a) * (1.0 - 0.3 * b);
    return mix(c, vCol2, 0.55 * max(figBand(q.x * 15.0 + 0.5, 0.09), figBand(q.y * 15.0 + 0.5, 0.09)));
  }
  if (kind < 3.5) { // dots
    vec2 g = q * 24.0;
    g.x += 0.5 * mod(floor(g.y), 2.0);
    float d = length(fract(g) - 0.5);
    float a = fwidth(g.y);
    return mix(base, vCol2, 1.0 - smoothstep(0.25 - a, 0.25 + a, d));
  }
  if (kind < 4.5) { // tie-dye: a rainbow swirl
    vec2 c = vec2(abs(q.x), q.y - 0.13); // folded in half before dyeing, so the back has no seam
    float s = length(c) * 26.0 + atan(c.y, c.x) * 0.95 + 0.35 * sin(c.x * 60.0) * sin(c.y * 50.0);
    vec3 h = 0.5 + 0.5 * cos(s + vec3(0.0, 2.1, 4.2));
    return mix(vec3(1.0), h, 0.86);
  }
  // camouflage
  float n = sin(q.x * 47.0 + q.y * 21.0) + sin(q.y * 52.0 - q.x * 19.0) + 0.6 * sin(q.x * 88.0 + q.y * 73.0);
  float a = fwidth(n) + 0.02;
  vec3 c = mix(base, base * 0.42, smoothstep(0.1 - a, 0.1 + a, -n));
  c = mix(c, vCol2, smoothstep(1.0 - a, 1.0 + a, n));
  return mix(c, vec3(0.16, 0.08, 0.04), smoothstep(1.15 - a, 1.15 + a, -n));
}
vec3 figEye(vec3 iris, vec2 p) {
  float d = length(p);
  float a = fwidth(d) * 1.2 + 0.004;
  vec3 c = vec3(0.93, 0.92, 0.9) * (1.0 - 0.28 * smoothstep(0.55, 1.0, d));
  float ring = 1.0 - smoothstep(0.66 - a, 0.66 + a, d);
  // the iris is lit from below, with fine rays and a dark edge
  float ang = atan(p.y, p.x);
  float rays = 0.5 + 0.5 * sin(ang * 23.0) * sin(ang * 11.0 + 1.7);
  vec3 ic = iris * (0.5 + 0.8 * smoothstep(0.4, -0.5, p.y));
  ic *= 0.92 + 0.12 * rays * figNear(ang * 4.0);
  ic *= 1.0 - 0.72 * smoothstep(0.52, 0.66, d);
  c = mix(c, ic, ring);
  c = mix(c, vec3(0.012, 0.008, 0.012), 1.0 - smoothstep(0.35 - a, 0.35 + a, d));
  c *= 1.0 - 0.5 * smoothstep(0.32, 0.86, p.y); // the lid's shadow
  return c;
}
float figSparkle(vec2 p) {
  float a = fwidth(p.x) + 0.012;
  float s = 1.0 - smoothstep(0.16 - a, 0.16 + a, length(p - vec2(-0.2, 0.27)));
  return s + 0.55 * (1.0 - smoothstep(0.075 - a, 0.075 + a, length(p - vec2(0.24, -0.26))));
}
// soft wrinkles: long shallow folds that come and go across the cloth
float figFolds(vec2 q) {
  q.x = abs(q.x); // the same on both sides, so there's no seam down the back
  float drift = sin(q.x * 13.0 + 1.3) * 1.9 + sin(q.x * 29.0 - q.y * 11.0) * 0.7;
  float f = sin(q.y * 47.0 + drift + q.x * 16.0);
  float where = smoothstep(-0.2, 0.9, sin(q.x * 21.0 + q.y * 9.0 + 0.6) * sin(q.y * 15.0 - q.x * 7.0 + 2.1));
  return f * abs(f) * where;
}
void figDetail(inout vec3 c) {
  float code = floor(vFig.x + 0.5);
  float pattern = floor(code / 16.0);
  figStuff = code - pattern * 16.0;
  figHeight = 0.0;
  figGloss = 0.0;
  vec2 q = vFig.yz;
  if (pattern > 0.5) c = figPattern(c, pattern, q);
  if (figStuff < 0.5) {
    figGloss = 0.16; // a soft sheen on the nose, the forehead and the cheeks
    return;
  }
  if (figStuff < 1.5) { // knit: columns of V stitches
    vec2 g = q * vec2(230.0, 185.0);
    float n = figNear(g.x) * figNear(g.y);
    float side = abs(fract(g.x) - 0.5);
    float row = fract(g.y + side * 1.1);
    float h = (1.0 - pow(abs(side * 2.0 - 0.5) * 2.0, 2.0) * 0.7) * (0.55 + 0.45 * sin(row * 6.2832));
    figHeight = h * n * 0.0004;
    c *= 1.0 - 0.12 * n * (1.0 - h);
  } else if (figStuff < 2.5) { // ribs
    float g = q.x * 135.0;
    float n = figNear(g);
    float h = pow(0.5 + 0.5 * cos(g * 6.2832), 0.6);
    figHeight = h * n * 0.0013;
    c *= 1.0 - 0.24 * n * (1.0 - h);
  } else if (figStuff < 3.5) { // smooth jersey
    vec2 g = q * 420.0;
    float n = figNear(g.x) * figNear(g.y);
    figHeight = sin(g.x * 6.2832) * n * 0.0002;
  } else if (figStuff < 4.5) { // twill: fine slanted lines
    float g = (q.x + q.y) * 300.0;
    float n = figNear(g);
    float h = 0.5 + 0.5 * sin(g * 6.2832);
    figHeight = h * n * 0.0005;
    c *= 1.0 - 0.1 * n * h;
  }
  if (figStuff < 1.5 || (figStuff > 2.5 && figStuff < 4.5)) {
    float f = figFolds(q);
    figHeight += f * 0.0032;
    c *= 1.0 - 0.1 * max(0.0, -f);
  } else if (figStuff < 2.5) {
  } else if (figStuff < 5.5) { // hair: big combed clumps made of fine strands
    float w = q.x + 0.05 * sin(q.y * 5.0 + q.x * 2.0);
    float g = w * vFig.w;
    float n = 1.0 - smoothstep(0.08, 0.3, fwidth(g));
    float id = floor(g);
    float f = 0.5 + 0.5 * cos(g * 6.2832); // 1 in the groove between two clumps
    float clump = 1.0 - pow(f, 5.0);
    float s1 = w * vFig.w * 5.0;
    float s2 = w * vFig.w * 12.7 + 0.4 * sin(q.y * 9.0);
    float n1 = 1.0 - smoothstep(0.1, 0.32, fwidth(s1));
    float n2 = (1.0 - smoothstep(0.1, 0.32, fwidth(s2))) * n1;
    float strand = (0.5 + 0.5 * sin((s1 + figHash(id)) * 6.2832)) * clump; // calm at the edges of a clump
    float fine = 0.5 + 0.5 * sin(s2 * 6.2832);
    figHeight = clump * n * 0.005 + strand * n1 * 0.0006 + fine * n2 * 0.0002;
    c *= mix(vec3(1.0), vec3(0.6, 0.5, 0.4), n * pow(f, 6.0)) * (1.0 - 0.12 * n1 * strand) * (1.0 - 0.1 * n2 * fine);
    c *= 1.0 + (figHash(id + 3.0) - 0.5) * 0.12 * n * clump;
    figGloss = 0.3;
  } else if (figStuff < 6.5) figGloss = 0.34;
  else if (figStuff < 7.5) figGloss = 0.12;
  else if (figStuff < 8.5) figGloss = 0.4;
  else if (figStuff < 9.5) figGloss = 1.2;
  else if (figStuff < 10.5) {
    c = figEye(c, q);
    figGloss = 0.35;
  } else if (figStuff > 11.5) { // tight curls: a coil in every cell
    vec2 g = q * vFig.w;
    float n = 1.0 - smoothstep(0.12, 0.4, max(fwidth(g.x), fwidth(g.y)));
    vec2 id = floor(g);
    float best = 9.0;
    vec2 to = vec2(0.0);
    for (int i = -1; i <= 1; i++)
      for (int j = -1; j <= 1; j++) {
        vec2 o = vec2(float(i), float(j));
        float k = dot(id + o, vec2(1.0, 57.0));
        vec2 d = o + 0.5 + 0.42 * (vec2(figHash(k), figHash(k + 0.37)) - 0.5) * 2.0 - fract(g);
        float l = dot(d, d);
        if (l < best) { best = l; to = d; }
      }
    float d = sqrt(best);
    float coil = 0.5 + 0.5 * cos(d * 17.0 - atan(to.y, to.x));
    float dome = 1.0 - smoothstep(0.1, 0.85, d);
    figHeight = (dome * 0.007 + coil * dome * 0.0009) * n;
    c *= 1.0 - 0.45 * n * (1.0 - dome) - 0.07 * n * coil;
    figGloss = 0.12;
  }
}
vec3 figBump(vec3 n) {
  if (figHeight == 0.0) return n;
  vec3 dx = dFdx(-vViewPosition);
  vec3 dy = dFdy(-vViewPosition);
  vec3 r1 = cross(dy, n);
  vec3 r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 grad = sign(det) * (dFdx(figHeight) * r1 + dFdy(figHeight) * r2);
  return normalize(abs(det) * n - grad);
}
float figRough() {
  if (figStuff < 0.5) return 0.62;
  if (figStuff < 4.5) return 0.96;
  if (figStuff < 5.5) return 0.55;
  if (figStuff < 6.5) return 0.5;
  if (figStuff < 7.5) return 0.8;
  if (figStuff < 8.5) return 0.5;
  if (figStuff < 9.5) return 0.3;
  if (figStuff < 10.5) return 0.12;
  return 0.95;
}
// the reflection of a big soft window up and to the left, for things that shine
float figWindow(vec3 n, vec3 v) {
  vec3 r = reflect(-v, n);
  return smoothstep(0.72, 0.98, dot(r, normalize(vec3(-0.45, 0.62, 0.64))));
}
`;
export const FIGURE_COLOR = 'figDetail(diffuseColor.rgb);';
export const FIGURE_ROUGH = 'roughnessFactor = figRough();';
export const FIGURE_NORMAL = 'normal = figBump(normal);';
export const FIGURE_OUT = /* glsl */ `
vec3 nhN = normalize(normal);
vec3 nhV = normalize(vViewPosition);
float nhLit = clamp(dot(outgoingLight, vec3(0.4)), 0.0, 1.0);
float nhF = pow(1.0 - clamp(dot(nhN, nhV), 0.0, 1.0), 2.6);
outgoingLight += uRim * nhF * 0.2 * (0.35 + 0.65 * clamp(nhN.y + 0.45, 0.0, 1.0));
outgoingLight += uRim * figWindow(nhN, nhV) * figGloss * (0.06 + 0.24 * nhLit);
if (figStuff < 0.5) outgoingLight += diffuseColor.rgb * vec3(0.62, 0.36, 0.26) * (0.35 + nhF) * 0.55; // light glowing through skin
if (figStuff > 9.5 && figStuff < 10.5) outgoingLight = mix(outgoingLight, vec3(1.0), figSparkle(vFig.yz));
`;
