import { COMMON } from "./common";
import { STAR } from "./star";
import { CORONA } from "./corona";
import { BODY } from "./body";

const MAIN = /* glsl */ `
vec3 sky(vec2 frag) {
  vec2 g = frag / (uScale * 74.0);
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash21(id);
  if (h > 0.62) {
    vec2 o = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.8;
    float d = length(f - o) * 74.0;
    float mag = pow(hash21(id + 11.0), 5.0);
    float tw = 0.75 + 0.25 * sin(uTime * (0.4 + h) + h * 90.0);
    return mix(uCore, vec3(1.0), 0.4) * smoothstep(1.35, 0.2, d / (0.55 + mag)) * (0.10 + 0.75 * mag) * tw;
  }
  return vec3(0.0);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 p = (frag - uStar.xy) / uStar.z;
  float len = length(p);
  float px = 1.0 / uStar.z;
  float disc = smoothstep(px, -px, len - 1.0);

  vec3 col = uVoid;
  if (disc < 1.0) {
    col += sky(frag) * smoothstep(1.0, 1.6, len);
    vec3 halo = vec3(0.0);
    float l = max(len, 1.0);
    vec2 pp = p / max(len, 0.0001) * l;
    if (uTotality < 0.999) halo += dailyCorona(pp, uStar.z) * uGlow * (1.0 - uTotality);
    if (uTotality > 0.001) halo += eclipseCorona(pp, uStar.z) * uTotality;
    col += halo;
  }
  if (disc > 0.0) {
    vec3 face = applySpot(starSurface(p, uStar.z), frag);
    col = mix(col, face, disc);
  }

  vec4 body = drawBody(frag);
  col = col * (1.0 - body.a) + body.rgb;

  col += diamondRing(frag);

  // Soft shoulder, then sRGB, then a grain that hides banding.
  col = col / (1.0 + max(col - 0.82, 0.0) * 0.55);
  col = mix(12.92 * col, 1.055 * pow(max(col, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
  col += (hash21(frag + fract(uTime) * 61.0) - 0.5) / 255.0 * 2.2;
  outColor = vec4(col, 1.0);
}
`;

export const VERTEX = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const FRAGMENT = COMMON + STAR + CORONA + BODY + MAIN;
