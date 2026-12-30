/** Whatever is passing in front of the star. Returns premultiplied colour. */
export const BODY = /* glsl */ `
// Integers default to 16 bits in fragment shaders on some phones, which would break the hash below.
precision highp int;

const uint PL_A = 0x9E3779B1u, PL_B = 0x85EBCA77u, PL_C = 0xC2B2AE3Du;

struct PlSkin {
  vec3 tone;   // reflected colour
  vec3 glow;   // own light
  vec3 slope;  // relief, as a height gradient in the planet's frame
  float wet;   // how mirror-like the surface is
  float grain; // how much of the surface one pixel covers, in radii
};

// Pixels per planet radius at this point: fewer near the limb, where the surface turns away, and
// fewer when quality is reduced. Detail fades against it.
float plSize = 100.0;

float plPixel = 0.01;       // size of a pixel, in planet radii
vec3 plSlant = vec3(0.0);   // direction of the viewer, longer where the surface turns away

// 1 when a feature of the given width (in radii) spans 4 px or more, 0 below 2 px.
float plFade(float width) { return sat(width * plSize * 0.5 - 1.0); }

float plBump(float x) { return exp(-x * x); }

// How far a pattern moves across one pixel at m, given its slope there. fwidth would do, but it forces
// some drivers to run every branch.
float plFoot(vec3 m, vec3 slope) {
  slope -= m * dot(slope, m);
  float away = dot(slope, plSlant);
  return plPixel * sqrt(dot(slope, slope) + away * away);
}

// 1 while a repeating pattern has pixels to spare, 0 once one repeat is about a pixel. x is repeats per pixel.
float plSeen(float x) { return sat(0.5 / max(x, 0.0001) - 0.6); }

// Two inks, bone and red. Anything halfway between them reads as pink, so it is pushed to the nearer
// one, with a dip in brightness where they meet. The step is gentler on small planets, to keep edges smooth.
vec3 plInk(vec3 c, float grain) {
  float v = max(c.r, max(c.g, c.b));
  float k = min(0.16, 10.0 * grain);
  float t = smoothstep(0.32 - k, 0.56 + k, 1.0 - min(c.g, c.b) / max(v, 0.00001));
  float g = mix(mix(0.82, 0.90, sat(v * 1.6)), 0.026, t);
  return v * vec3(1.0, g, g * 0.985) * (1.0 - 1.3 * t * (1.0 - t));
}

uvec4 plMix(uvec4 h) {
  h = (h ^ (h >> 15)) * 0x2C1B3C6Du;
  return h ^ (h >> 13);
}

// Four random numbers per lattice cell.
vec4 plCell(vec3 i, uint salt) {
  uvec3 b = uvec3(ivec3(i));
  uint k = b.x * PL_A + b.y * PL_B + b.z * PL_C + salt * 0x27D4EB2Fu;
  return vec4(plMix(uvec4(k, k + 0x51ED27u, k + 0xA3B195u, k + 0xF1BBCDu)) >> 8) / 16777216.0;
}

// Value and slope.
vec2 plSlide(float x, float seed) {
  float i = floor(x), f = x - i;
  uint k = uint(int(i)) * PL_A + uint(int(seed * 97.0)) * PL_B;
  uvec4 h = plMix(uvec4(k, k + PL_A, 0u, 0u));
  vec2 v = vec2(h.xy >> 8) / 16777216.0;
  return vec2(mix(v.x, v.y, f * f * (3.0 - 2.0 * f)), (v.y - v.x) * 6.0 * f * (1.0 - f));
}

float plLine(float x, float seed) { return plSlide(x, seed).x; }

// Gradient noise: xyz is the slope, w the value (about -0.8..0.8). All eight corners are hashed as two vectors.
vec4 plNoise(vec3 p) {
  vec3 i = floor(p), f = p - i;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec3 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  uvec3 b = uvec3(ivec3(i));
  uint k = b.x * PL_A + b.y * PL_B + b.z * PL_C;
  uvec4 h0 = uvec4(k, k + PL_A, k + PL_B, k + PL_A + PL_B);
  uvec4 h1 = plMix(h0 + PL_C);
  h0 = plMix(h0);
  const float S = 1.0 / 511.5;
  vec4 x0 = vec4(h0 & 1023u) * S - 1.0, y0 = vec4((h0 >> 10) & 1023u) * S - 1.0, z0 = vec4((h0 >> 20) & 1023u) * S - 1.0;
  vec4 x1 = vec4(h1 & 1023u) * S - 1.0, y1 = vec4((h1 >> 10) & 1023u) * S - 1.0, z1 = vec4((h1 >> 20) & 1023u) * S - 1.0;
  vec4 fx = vec4(f.x, f.x - 1.0, f.x, f.x - 1.0), fy = vec4(f.y, f.y, f.y - 1.0, f.y - 1.0);
  vec4 d0 = x0 * fx + y0 * fy + z0 * f.z;
  vec4 d1 = x1 * fx + y1 * fy + z1 * (f.z - 1.0);
  vec4 w = vec4((1.0 - u.x) * (1.0 - u.y), u.x * (1.0 - u.y), (1.0 - u.x) * u.y, u.x * u.y);
  vec4 d = mix(d0, d1, u.z);
  vec3 g = vec3(dot(mix(x0, x1, u.z), w), dot(mix(y0, y1, u.z), w), dot(mix(z0, z1, u.z), w));
  g += du * vec3(mix(d.y - d.x, d.w - d.z, u.y), mix(d.z - d.x, d.w - d.y, u.x), dot(d1 - d0, w));
  return vec4(g, dot(d, w)) * 1.25;
}

// Octaves finer than the pixel grid are dropped, so small planets are both cleaner and cheaper.
vec4 plFbm(vec3 p, float freq, int octaves, float gain) {
  vec4 s = vec4(0.0);
  float a = 1.0, k = freq, rough = 1.0;
  p *= freq;
  for (int i = 0; i < 6; i++) {
    float f = plFade(1.0 / k);
    if (i >= octaves || f <= 0.0) break;
    vec4 n = plNoise(p);
    s += vec4(n.xyz * k * rough, n.w) * a * f;
    p = p * 2.03 + 17.31;
    k *= 2.03;
    a *= gain;
    rough *= 0.62;
  }
  return s;
}

// Streaks thrown out by a young impact at c.
float plRays(vec3 m, vec3 c, float reach) {
  vec3 v = m - c;
  float d2 = dot(v, v);
  if (d2 > reach * reach * 6.25) return 0.0;
  float d = sqrt(d2);
  float n = plNoise(v / max(d, 0.001) * 2.7 + m * 2.0).w;
  return (smoothstep(-0.10, 0.50, n) * exp(-d / reach) + exp(-d2 / (reach * reach * 0.06))) * smoothstep(2.5, 1.2, d / reach);
}

// One crater per lattice cell. It always fits inside its cell, so no neighbours need searching.
void plCrater(vec3 m, float freq, uint salt, inout vec3 slope, inout float tone) {
  if (plFade(0.21 / freq) <= 0.0) return;
  vec3 o = vec3(0.37, 0.71, 0.13) * float(salt);
  vec3 i = floor(m * freq + o);
  vec3 mid = (i + 0.5 - o) / freq;
  if (abs(dot(mid, mid) - 1.0) > 1.0 / freq) return;
  vec4 h = plCell(i, salt);
  vec3 c = (i + 0.5 + (h.xyz - 0.5) * 0.24 - o) / freq;
  float lc = max(length(c), 0.001);
  float r = 0.285 / freq * (0.62 + 0.38 * h.w);
  float r2 = r * r - (lc - 1.0) * (lc - 1.0);
  vec3 v = m - c / lc;
  float d2 = dot(v, v);
  if (d2 > r2 * 1.82 || r2 <= 0.0) return;
  r = sqrt(r2);
  float keep = plFade(r * 0.75);
  float d = sqrt(max(d2, 1e-8)), x = d / r;
  // Bowl, sharp rim, apron of ejecta. Old ones are worn shallow.
  float age = fract(h.x * 7.3 + h.z);
  float bowl = x * x * mix(1.0, x * x, smoothstep(0.05, 0.16, r)) * smoothstep(1.03, 0.90, x);
  float apron = smoothstep(0.93, 1.05, x) * smoothstep(1.35, 1.0, x);
  slope += v / d * (bowl * 1.25 - apron * 0.55) * keep * mix(1.0, 0.30, age);
  tone += keep * (apron * 0.22 * (1.0 - age) - smoothstep(0.95, 0.5, x) * 0.10);
}

PlSkin plRock(vec3 m, float seed, float sun) {
  PlSkin k;
  vec4 land = plFbm(m + seed * 13.7, 1.6, sun < -0.13 ? 2 : 4, 0.72);
  // Old lava plains sit low and dark between the highlands.
  float tone = 0.10 + 0.42 * smoothstep(-0.42, 0.20, land.w) + land.w * 0.22;
  vec3 slope = land.xyz * 0.062;
  plCrater(m, 1.1, 3u, slope, tone);
  plCrater(m, 1.9, 5u, slope, tone);
  plCrater(m, 3.2, 7u, slope, tone);
  // Fine relief is only seen by the shadows it throws, so the night side skips it.
  if (sun > -0.12) {
    plCrater(m, 5.1, 11u, slope, tone);
    plCrater(m, 8.3, 13u, slope, tone);
    plCrater(m, 14.0, 17u, slope, tone);
    // One young impact on each side has splashed bright dust half way round the world.
    vec3 hit = m.x * 0.52 + m.z * 0.80 > 0.0 ? vec3(0.42, -0.36, 0.833) : vec3(-0.55, 0.30, -0.779);
    tone += 0.55 * plRays(m, hit, 0.46) * smoothstep(-0.12, 0.15, sun);
  }
  k.tone = mix(mix(uBodyLow, uBodyMid, 0.30), uBodyHigh, max(tone, 0.0));
  k.glow = vec3(0.0);
  k.slope = slope;
  k.wet = 0.0;
  k.grain = 1.0 / plSize;
  return k;
}

// calm: 0 = Jupiter's weather, 1 = Saturn's haze.
PlSkin plGas(vec3 m, float seed, float calm, float sun) {
  PlSkin k;
  float lat = m.y;

  // The great storm. Its latitude lines are pushed aside so the bands flow round it.
  vec2 e = vec2(m.x, lat + 0.33) / vec2(0.35, 0.165);
  float r2 = dot(e, e) + 40.0 * sat(-m.z);
  float storm = (1.0 - calm) * exp(-r2 * 0.75);
  // A second, smaller pair on the far side, so no face is empty.
  vec2 e2 = vec2(dot(m.xz, vec2(-0.78, 0.62)), lat - 0.42) / vec2(0.115, 0.046);
  float o2 = dot(e2, e2) + 40.0 * sat(-dot(m.xz, vec2(0.62, 0.78)));
  float wake = (1.0 - calm) * smoothstep(-0.12, -0.42, m.x) * smoothstep(-0.5, 0.1, m.z) * exp(-(lat + 0.30) * (lat + 0.30) * 90.0);

  // Jets run at different speeds, which draws every eddy out into a slanted festoon. Small planets get
  // gentler ones, or the eddies are drawn out thinner than a pixel.
  vec2 jet = (plSlide(lat * 8.0 + 40.0, seed) - vec2(0.5, 0.0)) * mix(0.45, 1.0, sat(uBody.z * 0.0125 - 1.0));
  jet *= 1.3 + 0.25 * sin(uTime * 0.03);
  mat2 turn = rot(jet.x);
  vec2 xz = turn * m.xz;
  vec3 p = vec3(xz.x, lat * 2.8, xz.y);
  float amp = mix(1.0, 0.30, calm);
  float big = plFbm(p + seed * 3.1, 1.9, 2, 0.5).w;
  // Eddies are squashed towards the equator and drawn out by the jets, so they run out of pixels sooner than
  // their length suggests.
  float full = plSize, shear = jet.y * 8.0;
  plSize /= max(2.5, 1.4 * abs(shear) * length(m.xz));
  vec4 eddy = plFbm(p * vec3(1.0, 1.5, 1.0) + vec3(big * 0.55, uTime * 0.004, seed), 4.2, sun < -0.24 ? 2 : 4, 0.62);
  float curl = eddy.w;
  plSize = full;

  float y = lat - (lat + 0.33) * 0.75 * exp(-r2 * 0.45) * (1.0 - calm);
  float sway = amp * (0.026 + 0.055 * wake);
  y += amp * big * 0.050 + curl * sway;
  y += (seed - floor(seed) - 0.5) * 0.05;

  float belts = exp(-pow(abs(y - 0.20) / 0.085, 2.6)) + exp(-pow(abs(y + 0.25) / 0.100, 2.6))
    + 0.60 * plBump((y - 0.49) / 0.045) + 0.65 * plBump((y + 0.56) / 0.050) + 0.45 * plBump((y - 0.68) / 0.040);
  eddy.xyz *= sway;
  vec2 ex = eddy.xz * turn;
  k.grain = plFoot(m, vec3(ex.x, 1.0 + eddy.y * 4.2 + shear * dot(eddy.xz, vec2(xz.y, -xz.x)), ex.y));
  float grain = (plLine(y * 21.0 + 60.0, seed + 3.0) * 0.6 - 0.28) * plSeen(21.0 * k.grain)
    + (plLine(y * 57.0 + 90.0, seed + 5.0) * 0.4 - 0.15) * plSeen(57.0 * k.grain);
  float v = belts * 0.62 + grain * 0.42 + curl * mix(0.26, 0.05, calm) + 0.10;
  v = mix(v, 0.12 + 0.45 * abs(lat) + grain * 0.30 + curl * 0.04, calm * 0.72);

  // Belt edges are never narrower than a pixel or two.
  float w = mix(max(0.10, min(20.0 * k.grain, 0.26)), 0.25, calm);
  vec3 c = mix(uBodyHigh * (0.86 + grain * 0.45), uBodyMid, smoothstep(0.24 - w, 0.24 + w, v));
  c = mix(c, uBodyLow, smoothstep(0.48, 0.80, v));
  // Poles lose their bands to a dusky mottle.
  float pole = smoothstep(0.66, 0.93, abs(lat));
  c = mix(c, mix(uBodyMid, uBodyLow, 0.55 + curl * 0.5) * 0.85, pole * 0.75);

  if (storm > 0.02) {
    float r = sqrt(r2);
    float a = 4.4 * exp(-r * 1.1);
    float arms = plNoise(vec3(rot(a) * e * vec2(1.5, 2.1), seed * 5.0)).w;
    vec3 eye = mix(uBodyMid * 0.45, uHot, sat(0.45 + arms * 1.7));
    c = mix(c, uBodyHigh, 0.75 * smoothstep(0.5, 0.9, r) * smoothstep(1.75, 1.0, r) * (1.0 - calm));
    c = mix(c, eye, smoothstep(1.02, 0.72, r + arms * 0.10));
  }
  // Pale centre, thin dark moat.
  c = mix(c, uBodyLow * 1.6, 0.26 * exp(-(o2 - 1.7) * (o2 - 1.7) * 0.8) * (1.0 - calm));
  c = mix(c, uBodyHigh * (0.90 + curl * 0.25), smoothstep(1.35, 0.25, o2) * (0.92 - 0.6 * calm));

  k.tone = c;
  k.glow = vec3(0.0);
  k.slope = vec3(0.0);
  k.wet = 0.0;
  return k;
}

// Winds a point round a storm centre; the tightest turns are nearest the eye.
vec3 plTwist(vec3 p, vec3 c, float turns, float tight, inout float eye) {
  float g = exp((dot(p, c) - 1.0) * tight);
  if (g < 0.01) return p;
  eye = max(eye, g);
  float a = turns * g, s = sin(a), k = cos(a);
  return p * k + cross(c, p) * s + c * dot(c, p) * (1.0 - k);
}

PlSkin plOcean(vec3 m, float seed, float sun) {
  PlSkin k;
  vec4 h = plFbm(m + seed * 13.7, 1.35, 5, 0.55);
  float land = smoothstep(0.07, 0.07 + max(0.02, 2.0 / plSize), h.w);
  float shelf = smoothstep(-0.10, 0.07, h.w);
  float cold = abs(m.y) + h.w * 0.12;

  vec3 sea = mix(uBodyLow, uBodyMid * 0.05, shelf * shelf);
  vec3 c = mix(sea, uBodyMid * (0.30 + h.w * 2.0), land);
  float ice = smoothstep(0.80, 0.86, cold);
  c = mix(c, uBodyHigh, ice);

  float eye = 0.0;
  vec3 w = m;
  w.xz = rot(uTime * 0.006) * w.xz;
  w = plTwist(w, vec3(0.549, 0.469, 0.692), 5.4, 62.0, eye);
  w = plTwist(w, vec3(-0.695, -0.449, 0.561), -5.0, 38.0, eye);
  w = plTwist(w, vec3(0.137, 0.399, -0.907), 5.2, 48.0, eye);
  w = plTwist(w, vec3(0.623, -0.516, -0.588), -5.6, 70.0, eye);
  float drift = plNoise(w * 1.7 + 5.0).w;
  vec4 cl = plFbm(w * vec3(1.0, 1.55, 1.0) + drift * 0.55 + seed, 2.7, sun < -0.13 ? 2 : 5, 0.58);
  float cover = smoothstep(-0.02, 0.62, cl.w + eye * 0.34 + drift * 0.55 - 0.70 * smoothstep(0.96, 0.995, eye));

  k.tone = mix(c, uBodyHigh, cover * 0.94);
  k.slope = cl.xyz * 0.060 * cover * (1.3 - cover) + h.xyz * 0.050 * land * (1.0 - cover);
  // Duller in the shallows, so the glint goes out before a coast can cut it.
  k.wet = (1.0 - land) * (1.0 - ice) * (1.0 - cover) * mix(0.5, 1.0, smoothstep(0.06, -0.03, h.w));
  k.grain = 1.0 / plSize;

  // People live here: towns gather along the coasts and only show at night.
  float crowd = land * smoothstep(0.42, 0.10, h.w) * (1.0 - ice);
  float town = 0.0;
  if (crowd > 0.0 && sun < 0.30) {
    crowd *= smoothstep(0.02, 0.42, plNoise(m * 5.0 + seed).w);
    // The grain follows the planet's size on screen, so towns are always points and never blobs or shimmer.
    float level = clamp(log2(uBody.z * mix(0.45, 1.0, uDetail) / 3.1), 3.0, 6.5);
    float f = exp2(floor(level));
    vec2 n = vec2(plNoise(m * f).w, plNoise(m * f * 2.0 + 9.0).w);
    n = smoothstep(vec2(0.20), vec2(0.62), n);
    town = mix(n.x, n.y, fract(level));
  }
  town *= crowd * (1.0 - 0.8 * cover) * smoothstep(0.30, 0.0, sun);
  k.glow = uHot * min(town * 2.6, 1.1) + uCore * smoothstep(0.40, 0.70, town);
  return k;
}

// One fracture: a great arc with its own offset, curve and strength (bend) and its own width.
// jag shifts it sideways; xyz is the slope of that shift.
void plArc(vec3 m, vec3 axis, vec3 bend, float wide, float scallop, float crust, vec4 jag, inout float ink, inout vec3 slope) {
  float t = dot(m, axis.yzx);
  float d = dot(m, axis) - bend.x + bend.y * t * t + jag.w;
  if (abs(d) > min(0.14, 16.0 * wide + 0.03 * scallop)) return;
  float wave = sin(t * 11.0);
  d += scallop * 0.030 * abs(wave);
  float lean = 2.0 * bend.y * t + scallop * 0.33 * cos(t * 11.0) * sign(wave);
  // Never thinner than a pixel, measured the way it lies on screen. One that would need much widening is
  // left out: drawn faintly it would break into dots.
  float least = plFoot(m, axis + lean * axis.yzx + jag.xyz) * 0.9;
  // Each one tapers along its own length.
  float run = smoothstep(-0.75, -0.25, dot(m, axis.zxy) + crust * 0.5);
  float w = max(wide * (0.75 + 0.9 * sat(0.5 + crust)) * (0.4 + 0.6 * run), least);
  float x = d / w;
  if (abs(x) > 2.6) return;
  run = smoothstep(0.25, 0.55, run) * smoothstep(6.0, 4.4, least / wide);
  // Scallops need room, or only scraps of them survive.
  run *= mix(1.0, smoothstep(60.0, 90.0, uBody.z), scallop);
  float core = exp(-x * x);
  ink = max(ink, core * run * bend.z);
  slope += axis * x * core * run * 0.42;
}

PlSkin plIce(vec3 m, float seed) {
  PlSkin k;
  vec4 a = plFbm(m + seed * 13.7, 1.7, 5, 0.62);
  vec4 b = plNoise(m * 1.9 + seed * 5.1);
  vec3 c = mix(uBodyMid, uBodyHigh, sat(0.62 + a.w * 1.2));
  // Dust gathers in broad ashen provinces.
  c *= 1.0 - 0.45 * smoothstep(0.02, 0.55, b.w + a.w * 0.5);

  // A few are scalloped, the way Europa's tides draw them.
  float ink = 0.0;
  vec3 slope = a.xyz * 0.050;
  vec4 jag = a * 0.016 + b * vec4(vec3(1.9), 1.0) * 0.05;
  plArc(m, vec3(0.329, 0.944, 0.000), vec3(0.208, -0.190, 0.846), 0.0240, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(-0.408, 0.833, 0.373), vec3(-0.220, -0.362, 0.721), 0.0070, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(0.060, 0.722, -0.689), vec3(0.302, 0.417, 0.976), 0.0055, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(0.482, 0.611, 0.628), vec3(-0.126, 0.245, 0.851), 0.0110, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(-0.853, 0.500, -0.151), vec3(0.397, 0.073, 0.726), 0.0050, 1.0, a.w, jag, ink, slope);
  plArc(m, vec3(0.777, 0.389, -0.494), vec3(-0.031, -0.099, 0.981), 0.0090, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(-0.249, 0.278, 0.928), vec3(-0.459, -0.270, 0.856), 0.0170, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(-0.454, 0.167, -0.875), vec3(0.063, -0.442, 0.731), 0.0055, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(0.938, 0.056, 0.342), vec3(-0.365, 0.336, 0.986), 0.0070, 1.0, a.w, jag, ink, slope);
  plArc(m, vec3(-0.923, -0.056, 0.381), vec3(0.158, 0.164, 0.861), 0.0130, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(0.418, -0.167, -0.893), vec3(-0.270, -0.007, 0.736), 0.0050, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(0.288, -0.278, 0.917), vec3(0.252, -0.179, 0.990), 0.0110, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(-0.797, -0.389, -0.462), vec3(-0.176, -0.351, 0.865), 0.0055, 1.0, a.w, jag, ink, slope);
  plArc(m, vec3(0.846, -0.500, -0.186), vec3(0.347, 0.427, 0.740), 0.0080, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(-0.455, -0.611, 0.648), vec3(-0.081, 0.256, 0.995), 0.0200, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(-0.089, -0.722, -0.686), vec3(0.441, 0.084, 0.870), 0.0050, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(0.423, -0.833, 0.356), vec3(0.013, -0.088, 0.745), 0.0070, 0.0, a.w, jag, ink, slope);
  plArc(m, vec3(-0.328, -0.944, 0.014), vec3(-0.415, -0.260, 0.620), 0.0120, 0.0, a.w, jag, ink, slope);
  c = mix(c, uBodyLow, min(ink * 1.3, 1.0));
  c = mix(c, uBodyHigh * 1.10, 0.80 * sat(plRays(m, vec3(0.31, -0.42, 0.853), 0.26)));
  k.tone = c;
  // The cracks are warm underneath, which is all that shows of them at night.
  k.glow = uHot * ink * ink * 0.06;
  k.slope = slope;
  k.wet = 0.0;
  k.grain = 1.0 / plSize;
  return k;
}

PlSkin plLava(vec3 m, float seed, float sun) {
  PlSkin k;
  vec3 s = m + seed * 13.7;
  vec4 warp = plNoise(s * 1.4);
  vec4 a = plFbm(s + warp.xyz * 0.13, 1.7, 5, 0.52);
  // Heat comes up in provinces, so some of the crust stays cold and black.
  float heat = sat(0.52 + 1.25 * plNoise(s * 1.15 + vec3(0.0, uTime * 0.012, 4.0)).w);
  float edge = abs(a.w);
  float wide = 0.012 + 0.085 * heat * heat;
  // The middle of a seam is always a full pixel wide, or its white heart breaks into beads.
  float foot = 1.3 * plFoot(m, a.xyz);
  float seam = exp(-max(edge - 0.5 * foot, 0.0) / max(wide, foot)) * smoothstep(0.10, 0.50, heat) * smoothstep(3.0, 1.6, foot / wide);
  vec4 rubble = plFbm(s + warp.xyz * 0.05, 5.2, 3, 0.5);
  float crack = 1.5 * plFoot(m, rubble.xyz);
  float fine = exp(-max(abs(rubble.w) - 0.6 * crack, 0.0) * 20.0) * heat * smoothstep(0.16, 0.07, crack);
  float spill = exp(-edge * 7.0) * heat;
  // By day only the hottest seams still show, as plain red.
  float t = (seam * (0.35 + 1.05 * heat) + fine * 0.42) * mix(1.0, 0.45, smoothstep(-0.05, 0.40, sun));
  // Red however hot, until it is white. Anything in between would be orange or pink.
  k.glow = uBodyHigh * min(spill * 0.06 + t * 0.34 + t * t * 1.25, 1.15) + uCore * smoothstep(0.96, 1.16, t) * smoothstep(2.6, 1.8, length(plSlant)) * 1.3;
  // The crust is scorched black beside a seam, so ash and red never mix.
  k.tone = mix(uBodyLow, uBodyMid, sat(0.45 + a.w * 0.9 + rubble.w * 0.6)) * (1.0 - sat(spill * 1.1 + fine));
  k.slope = a.xyz * 0.085 + rubble.xyz * 0.045;
  k.wet = 0.0;
  k.grain = 1.0 / plSize;
  return k;
}

// sun is the cosine of the star's height above the horizon. The night side is nearly black, so surfaces
// spend fewer octaves there.
PlSkin plSurface(vec3 m, float kind, float seed, float sun) {
  if (kind < 0.5) return plRock(m, seed, sun);
  if (kind < 1.5) return plGas(m, seed, uBodyInfo.y, sun);
  if (kind < 2.5) return plOcean(m, seed, sun);
  if (kind < 3.5) return plIce(m, seed);
  return plLava(m, seed, sun);
}

float plStep(float edge, float x, float w) { return smoothstep(edge - w, edge + w, x); }

// Ring brightness (x) and how much light it blocks (y) at distance r. w is the width of a pixel out there.
// The proportions are Saturn's own: faint inner ring, dense middle, Cassini gap, outer ring, Encke gap, one stray thread.
vec2 plRing(float r, float w, float seed) {
  if (r < 1.20 || r > 2.36) return vec2(0.0);
  float e = max(w, 0.006);
  float c = plStep(1.24, r, e) * (1.0 - plStep(1.52, r, e * 1.5));
  float b = plStep(1.53, r, e * 1.5) * (1.0 - plStep(1.94, r, e));
  float a = plStep(2.03, r, e) * (1.0 - plStep(2.265, r, e));
  float encke = 1.0 - plBump((r - 2.21) / max(w * 0.9, 0.006)) * min(1.0, 0.009 / max(w, 0.0001));
  float thread = plBump((r - 2.325) / max(w, 0.006)) * min(1.0, 0.008 / max(w, 0.0001));

  float n1 = plLine(r * 17.0, seed) - 0.5;
  float n2 = (plLine(r * 47.0, seed + 1.0) - 0.5) * sat(0.5 / (47.0 * w) - 0.6);
  float n3 = (plLine(r * 118.0, seed + 2.0) - 0.5) * sat(0.5 / (118.0 * w) - 0.6);
  float n4 = (plLine(r * 260.0, seed + 3.0) - 0.5) * sat(0.5 / (260.0 * w) - 0.6);
  float n = n1 * 0.8 + n2 + n3 * 0.9 + n4 * 0.7;

  float dens = c * sat(0.17 + 0.22 * (r - 1.24) / 0.28 + n * 0.28)
    + b * sat(0.90 + n * 0.55)
    + a * encke * sat(0.58 + n * 0.30)
    + 0.07 * plStep(1.94, r, e) * (1.0 - plStep(2.03, r, e))
    + thread * 0.35;
  float tone = c * 0.42 + b * (0.88 + n * 0.45) + a * (0.70 + n * 0.30) + thread * 0.8;
  return vec2(sat(tone), sat(dens));
}

vec4 drawBody(vec2 frag) {
  if (uBody.w <= 0.001 || uBody.z <= 0.0) return vec4(0.0);
  vec2 q = (frag - uBody.xy) / uBody.z;
  float px = 1.0 / uBody.z;
  float len = length(q);
  bool ringed = uBodyInfo.y > 0.5;
  if (len > (ringed ? 2.42 : 1.12 + 3.0 * px)) return vec4(0.0);

  float kind = uBodyInfo.x, tilt = uBodyInfo.z, seed = uBodyInfo.w;
  float disc = smoothstep(px, -px, len - 1.0);
  // Only the Moon has no air colour at all. It is a hole in the sky, as black as the page, with text on it.
  if (uBodyAir.r <= 0.0) return vec4(0.0, 0.0, 0.0, disc * uBody.w);
  float air = kind < 0.5 ? 0.25 : kind > 2.5 && kind < 3.5 ? 0.6 : 1.0;

  // The star stands behind and beside. Out in space the planet shows a half lit face; as it moves in front,
  // the light slides round to its back and leaves a crescent, then a silhouette.
  vec2 toStar = (uStar.xy - uBody.xy) / max(uStar.z, 1.0);
  float off = length(toStar);
  // Near the middle of the star no daylight is left on our side at all.
  float dawn = smoothstep(0.30, 0.56, off);
  float rise = mix(-1.0, 0.42, smoothstep(0.0, 1.62, off) * dawn);
  vec3 L = vec3(toStar / max(off, 0.0001) * sqrt(max(0.0, 1.0 - rise * rise)), rise);

  // Planet frame: y is the pole, leaning towards us by the same angle that opens the ring.
  float sp = 0.30 + 0.035 * clamp(toStar.x, -1.5, 1.5);
  float cp = sqrt(1.0 - sp * sp);
  mat2 T = rot(tilt);
  vec2 k = T * q;
  vec3 Lk = vec3(T * L.xy, L.z);
  vec3 Le = vec3(Lk.x, Lk.y * cp + Lk.z * sp, -Lk.y * sp + Lk.z * cp);

  const float KEY = 1.22;
  vec4 acc = vec4(0.0);
  // 1 on dark ground, 0 on bone. Red light is only laid over the first; on the second it would turn pink.
  float dark = 1.0;

  if (disc > 0.0) {
    float z = sqrt(max(0.0, 1.0 - min(len * len, 1.0)));
    vec3 e = vec3(k.x, k.y * cp + z * sp, -k.y * sp + z * cp);
    e /= max(length(e), 0.001);
    // It turns as it travels, so scrolling rolls it past as a solid thing.
    mat2 spin = rot(seed - uTime * 0.03 - toStar.x * 0.7);
    vec3 m = e, Lm = Le;
    m.xz = spin * m.xz;
    Lm.xz = spin * Lm.xz;
    vec3 V = vec3(0.0, sp, cp);
    V.xz = spin * V.xz;

    float size = uBody.z * mix(0.45, 1.0, uDetail);
    plSize = size * sqrt(max(z, 0.03));
    plPixel = 1.0 / size;
    plSlant = V / max(z, 0.06);
    float d0 = dot(m, Lm);
    PlSkin s = plSurface(m, kind, seed, d0);
    vec3 nb = normalize(m - (s.slope - m * dot(s.slope, m)));
    float d1 = dot(nb, Lm);
    float soft = kind < 0.5 ? 0.02 : kind < 1.5 ? 0.30 : kind < 2.5 ? 0.10 : 0.05;
    float day = sat((d1 + soft) / (1.0 + soft)) * smoothstep(-soft - 0.02, 0.10 + soft, d0);
    day = 1.0 - exp(-2.2 * day);
    day *= (0.24 + 0.84 * day) * dawn;

    if (ringed && e.y * Le.y < 0.0) {
      // The lower the light, the more ring is squeezed into each pixel of shadow, so blur it by that much.
      float t = -e.y / Le.y;
      float w = 0.018 + 1.6 * px / max(abs(Le.y), 0.0001);
      day *= 1.0 - 0.88 * plRing(length(e.xz + t * Le.xz), w, seed).y * smoothstep(0.45, 0.10, w);
    }

    // Night side: a breath of corona light, more where the limb catches it.
    float limb = 1.0 - z;
    float edge3 = limb * limb * limb;
    float behind = smoothstep(1.15, 0.45, off);
    vec3 fill = uHot * (kind < 0.5 ? 1.8 : 1.0) * (0.004 + 0.008 * behind + 0.11 * behind * behind * edge3);
    // Bone falls through warm greys nearly to black, and only then does the last light turn red. Any
    // brighter and the change of colour would show as pink.
    vec3 sun = KEY * mix(vec3(1.0, 0.80, 0.79), vec3(1.0), smoothstep(0.0, 0.30, day));
    sun = mix(sun, uHot * 1.4, air * smoothstep(0.030, 0.0, day));
    float past = d0 + 0.5 * soft + 0.03;
    vec3 ember = uHot * plBump(past / (past > 0.0 ? 0.070 : 0.150)) * 0.030 * air * dawn;
    vec3 c = plInk(s.tone, s.grain) * (sun * day + fill + ember);
    c += s.glow;

    if (s.wet > 0.0 && day > 0.0) {
      vec3 H = Lm + V;
      H /= max(length(H), 0.05);
      vec3 D = nb - H, along = Lm - H * dot(Lm, H);
      float d2 = dot(D, D), a = dot(D, along);
      // The star in black water: a red pool drawn out towards it, with a small white heart. The heart is
      // either full white or absent, because a dimmed one is pink.
      float pool = exp(-18.0 * max(d2 - 0.55 * a * a / max(dot(along, along), 0.001), 0.0));
      c += uHot * s.wet * day * pool * 0.42;
      float heart = max(0.034, 1.2 * px);
      c = mix(c, uCore * 1.3, smoothstep(heart + 1.2 * px, heart, sqrt(d2)) * smoothstep(0.30, 0.42, day * s.wet * s.wet));
    }
    dark = 1.0 - sat(c.g * 6.0);

    // Haze seen edge-on along the lit limb. Bone is brighter than the haze, and would only turn pink.
    c += uBodyAir * air * edge3 * limb * 0.7 * smoothstep(-0.10, 0.6, d0) * dark;
    acc = vec4(c, 1.0) * disc;
  }

  // Light that has come through the air, or simply glares, round the edge.
  if (len > 0.55 && len < 1.12 + 3.0 * px) {
    vec2 dir = q / max(len, 0.0001);
    float starAt = length((uBody.xy + dir * uBody.z - uStar.xy) / max(uStar.z, 1.0));
    float lit = smoothstep(1.32, 0.94, starAt);
    float facing = off > 0.001 ? dot(dir, toStar / off) : 0.0;
    float x = len - 1.0;
    float skirt = exp(-abs(x) / max(0.0156, 1.95 * px));
    // Brightest where the edge is nearest the middle of the star.
    float near = mix(1.0, 0.30 + 0.85 * smoothstep(-1.0, 1.0, facing), smoothstep(0.0, 0.45, off));
    // Weather thins the air in places, so the ring is never one even stroke.
    if (len > 0.93 && air > 0.5 && lit > 0.0) near *= 0.95 + 0.18 * plNoise(vec3(dir * 2.6, seed + uTime * 0.03)).w;
    // Over the star the edge is a thin line of the brightest red; beside it, a hairline round the day side.
    float hair = skirt * skirt * (x > 0.0 ? 1.0 : dark);
    acc.rgb += uHot * hair * lit * max(near, 0.7) * mix(0.8, 1.3, air);
    if (x > 0.0) {
      acc.rgb += uBodyAir * hair * air * 0.85 * (1.0 - lit) * smoothstep(-0.1, 0.9, facing);
    } else {
      float mid = exp(x / 0.030), wide = exp(x / 0.11) * sat(3.0 + x * 7.0);
      acc.rgb += (uHot * mid * 0.60 + uMid * wide * 0.14) * mix(0.45, 1.0, air) * lit * near * disc * dark;
    }

    // The white heart of the ring. Strength sets where it is and how wide, never how bright: white dimmed
    // over red is pink. Thin air needs more of it, and bare rock never gets there.
    float hot = smoothstep(0.5, 1.0, lit) * near - (air > 0.9 ? 0.80 : air > 0.5 ? 0.92 : 9.0);
    float core = max(0.5 * px, 0.0085 * smoothstep(0.0, 0.30, hot));
    float white = smoothstep(core + 0.8 * px, core, abs(x)) * smoothstep(-0.035, 0.035, hot);
    acc = mix(acc, vec4(uCore * 1.3, 1.0), white);
  }

  if (ringed) {
    float r = length(vec2(k.x, k.y / sp));
    if (r > 1.18 && r < 2.42) {
      // How far r moves across one pixel; about three times faster where the ring is foreshortened.
      float w = px * length(vec2(k.x, k.y / (sp * sp))) / r;
      vec2 ring = plRing(r, w * 0.8, seed);
      if (ring.y > 0.0) {
        vec3 P = vec3(k.x, 0.0, -k.y / sp);
        float b = dot(P, Le);
        float miss = sqrt(max(0.0, r * r - b * b));
        float shadow = smoothstep(0.02, -0.10, b) * smoothstep(1.03, 0.95, miss);
        // Bone against space, but against the star's own face the dense parts are black and the thin parts
        // let the red through. In front of the globe it simply dims as the light moves behind.
        float over = smoothstep(1.015, 0.985, length(frag - uStar.xy) / max(uStar.z, 1.0));
        over = mix(over, smoothstep(1.05, 0.45, off), disc);
        float refl = ring.x * mix(0.62, 1.0, smoothstep(-0.12, 0.12, Le.y));
        float trans = 4.0 * ring.y * (1.0 - ring.y);
        // The faint inner ring and the stray thread are red dust, but only a grey veil in front of bone.
        float dust = max(smoothstep(1.535, 1.515, r), smoothstep(2.285, 2.295, r)) * dark;
        vec3 rc = mix(mix(uBodyMid, uBodyHigh, ring.x), uHot, dust);
        rc = plInk(rc * KEY * refl * mix(1.0, 0.012, over) * (1.0 - 0.94 * shadow) + uHot * trans * 0.015, 0.01);
        float a = sat(ring.y * mix(0.96, 1.12, over));
        if (k.y < 0.0) acc = vec4(rc * a, a) + acc * (1.0 - a);
        else acc += vec4(rc * a, a) * (1.0 - acc.a);
      }
    }
  }
  return acc * uBody.w;
}
`;
