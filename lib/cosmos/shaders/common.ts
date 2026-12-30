export const COMMON = /* glsl */ `#version 300 es
precision highp float;

uniform vec2 uRes;        // drawing buffer, px
uniform float uScale;     // drawing buffer px per CSS px
uniform float uTime;
uniform float uDetail;    // 1 = full quality, 0 = cheapest

uniform vec3 uStar;       // centre x, y and radius (buffer px, y up)
uniform float uSurface;   // surface contrast, 0..1
uniform float uGlow;      // corona strength
uniform float uTotality;  // 0 = ordinary star, 1 = seen during an eclipse

uniform vec4 uBody;       // centre x, y, radius, opacity
uniform vec4 uBodyInfo;   // surface id, ring, tilt, seed
uniform vec3 uBodyLow, uBodyMid, uBodyHigh, uBodyAir;

uniform vec4 uSpot;       // centre x, y, radius, strength

uniform vec3 uVoid, uDeep, uMid, uHot, uCore, uCorona;

out vec4 outColor;

float hash21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

// Value noise with quintic easing, 0..1
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1, 0, 0));
  float n010 = hash31(i + vec3(0, 1, 0));
  float n110 = hash31(i + vec3(1, 1, 0));
  float n001 = hash31(i + vec3(0, 0, 1));
  float n101 = hash31(i + vec3(1, 0, 1));
  float n011 = hash31(i + vec3(0, 1, 1));
  float n111 = hash31(i + vec3(1, 1, 1));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z);
}

const mat3 TURN = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);

float fbm(vec3 p, int octaves) {
  float a = 0.5, s = 0.0, w = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= octaves) break;
    s += a * noise(p);
    w += a;
    p = TURN * p * 2.03;
    a *= 0.5;
  }
  return s / w;
}

float ridge(float n) { return 1.0 - abs(2.0 * n - 1.0); }
float sat(float x) { return clamp(x, 0.0, 1.0); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
`;
