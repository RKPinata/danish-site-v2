/** The face of the star. `p` runs -1..1 across the disc. */

type Vec3 = [number, number, number];

const RAD = Math.PI / 180;
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const vec = (v: Vec3) => `vec3(${v.map((n) => n.toFixed(5)).join(", ")})`;

/** A point on the star and the direction `tilt` degrees up from east there. */
function frame(lat: number, lon: number, tilt: number) {
  const [a, o, t] = [lat * RAD, lon * RAD, tilt * RAD];
  const c: Vec3 = [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)];
  const east: Vec3 = [Math.cos(o), 0, -Math.sin(o)];
  const north = cross(c, east);
  const u = east.map((e, i) => e * Math.cos(t) + north[i] * Math.sin(t)) as Vec3;
  return { c, u, v: cross(c, u) };
}

/**
 * Active regions: pairs of opposite magnetic poles in the two bands either side
 * of the equator where sunspots live. Longitude 0 faces the visitor on arrival
 * and the star turns left to right. `gap` is half the distance between poles.
 */
const REGIONS = [
  // A large tangled group, upper right,
  { lat: 25, lon: 33, tilt: -14, gap: 0.075, power: 1.0 },
  { lat: 16, lon: 44, tilt: 38, gap: 0.04, power: 0.75 },
  // and its partner, lower left.
  { lat: -22, lon: -37, tilt: 12, gap: 0.066, power: 0.95 },
  { lat: -31, lon: -27, tilt: -34, gap: 0.034, power: 0.65 },
  { lat: 33, lon: -27, tilt: -24, gap: 0.018, power: 0.35 },
  { lat: -14, lon: 62, tilt: 10, gap: 0.03, power: 0.7 },
  // Still to come round the edge.
  { lat: 17, lon: -84, tilt: -9, gap: 0.07, power: 1.0 },
  { lat: -25, lon: -122, tilt: 16, gap: 0.04, power: 0.9 },
  { lat: 22, lon: -165, tilt: -14, gap: 0.05, power: 1.0 },
  { lat: -18, lon: 140, tilt: 10, gap: 0.045, power: 0.95 },
];

/** Filaments: ropes of cooler plasma. `long` and `bend` are in star radii. */
const FILAMENTS = [
  { lat: 47, lon: 8, tilt: 14, long: 0.21, bend: -0.6 },
  { lat: -47, lon: -12, tilt: -10, long: 0.19, bend: 0.5 },
  { lat: 4, lon: -52, tilt: 58, long: 0.13, bend: 0.9 },
  { lat: -8, lon: 41, tilt: -48, long: 0.09, bend: -1.6 },
  { lat: 38, lon: -112, tilt: 20, long: 0.2, bend: 1.0 },
  { lat: -34, lon: 178, tilt: -16, long: 0.2, bend: -1.2 },
];

const regions = REGIONS.map((r) => {
  const { c, u, v } = frame(r.lat, r.lon, r.tilt);
  return `starRegion(s, eye, bent, ${vec(c)}, ${vec(u)}, ${vec(v)}, ${r.gap.toFixed(4)}, ${r.power.toFixed(3)}, field, grad, heat, core);`;
}).join("\n    ");

const filaments = FILAMENTS.map((f) => {
  const { c, u, v } = frame(f.lat, f.lon, f.tilt);
  return `dark = max(dark, starRope(s, ${vec(c)}, ${vec(u)}, ${vec(v)}, ${f.long.toFixed(4)}, ${f.bend.toFixed(3)}, wob));`;
}).join("\n    ");

export const STAR = /* glsl */ `
// Fragment shaders default to 16-bit ints on phones, too few for these hashes.
precision highp int;

const float STAR_TURN = 0.004;   // radians per second

vec4 starRnd(uvec4 h) {
  h ^= h >> 15; h *= 0x2C1B3C6Du;
  h ^= h >> 13;
  return vec4(h & 0xFFFFu) * (1.0 / 65535.0);
}

// Integer hashing shares its work between corners, so this costs about half
// of noise() and keeps its quality at high frequencies.
float starNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  uvec3 u = uvec3(ivec3(i)) * uvec3(0x8DA6B343u, 0xD8163841u, 0xCB1AB31Fu);
  uint h = u.x + u.y + u.z;
  uvec4 c = h + uvec4(0u, 0x8DA6B343u, 0xD8163841u, 0x65BCEB84u);
  vec4 a = starRnd(c);
  vec4 b = starRnd(c + 0xCB1AB31Fu);
  a = mix(a, b, f.z);
  a.xy = mix(a.xz, a.yw, f.x);
  return mix(a.x, a.y, f.y);
}

// Three independent noises for little more than the price of one.
vec3 starRnd3(uint h) {
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 14;
  return vec3(uvec3(h, h >> 10, h >> 20) & 1023u) * (1.0 / 1023.0);
}
vec3 starNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  uvec3 u = uvec3(ivec3(i)) * uvec3(0x8DA6B343u, 0xD8163841u, 0xCB1AB31Fu);
  uint h = u.x + u.y + u.z;
  return mix(
    mix(mix(starRnd3(h), starRnd3(h + 0x8DA6B343u), f.x),
        mix(starRnd3(h + 0xD8163841u), starRnd3(h + 0x65BCEB84u), f.x), f.y),
    mix(mix(starRnd3(h + 0xCB1AB31Fu), starRnd3(h + 0x58C16662u), f.x),
        mix(starRnd3(h + 0xA330EB60u), starRnd3(h + 0x30D79EA3u), f.x), f.y),
    f.z);
}

// 2D noise that wraps in x, for anything measured as an angle. y is the slope
// in x, per cell.
vec2 starWrap(vec2 p, float cells) {
  uint period = uint(cells);
  p.x *= cells;
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 e = f * f * (3.0 - 2.0 * f);
  uint x0 = uint(int(i.x)) & (period - 1u);
  uint x1 = (x0 + 1u) & (period - 1u);
  uint y0 = (uint(int(i.y)) + period * 37u) * 0xD8163841u;
  uvec2 x = uvec2(x0, x1) * 0x8DA6B343u + y0;
  vec4 a = starRnd(uvec4(x, x + 0xD8163841u));
  a.xy = mix(a.xy, a.zw, e.y);
  return vec2(mix(a.x, a.y, e.x), (a.y - a.x) * 6.0 * f.x * (1.0 - f.x));
}

float starFbm(vec3 p) {
  return (starNoise(p) + 0.5 * starNoise(TURN * p * 2.03 + 11.3)
    + 0.25 * starNoise(p * 4.1 + 5.7)) / 1.75;
}

// A ridge with a rounded top. A sharp one draws wiry contour lines.
float starCrest(float n) {
  n = 2.0 * n - 1.0;
  return 1.11 - sqrt(n * n + 0.0121);
}

// Convection granules: soft domes that swell and shrink in place. Adding up
// blurred points instead of measuring to the nearest one leaves no hard edges,
// and squashing the sum only a little keeps the tops round. Centred on zero.
float starGranules(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  uvec2 u = uvec2(ivec2(i)) * uvec2(0x8DA6B343u, 0xD8163841u);
  float sum = 0.0;
  for (int y = -1; y <= 1; y++)
  for (int x = -1; x <= 1; x++) {
    ivec2 e = ivec2(x, y);
    uvec2 q = u + uvec2(e) * uvec2(0x8DA6B343u, 0xD8163841u);
    uint h = q.x + q.y;
    h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 14;
    vec3 k = vec3(uvec3(h, h >> 10, h >> 20) & 1023u) * (1.0 / 1023.0);
    vec2 d = vec2(e) - f + k.xy;
    float age = fract(uTime * 0.045 + k.z);
    sum += exp(5.0 * age * (1.0 - age) - 4.5 * dot(d, d));
  }
  return 1.6 * sum / (sum + 5.0) - 0.39;
}

// Adds one bipolar region. The angle two poles subtend is constant along every
// field line between them, so it draws the loops for us.
void starRegion(vec3 s, vec3 eye, vec2 bent, vec3 c, vec3 ax, vec3 ay, float gap, float power,
                inout vec2 field, inout float grad, inout float heat, inout float core) {
  float k = dot(s, c);
  if (k < 0.72) return;
  vec2 w = vec2(dot(s, ax), dot(s, ay)) * 2.0 / (1.0 + k);
  float g2 = gap * gap;
  vec2 m = vec2(abs(w.x) - gap, w.y);
  core += power * exp(-dot(m, m) / (g2 * 0.8));
  w += bent * gap * 3.4;
  // Loops stand up off the surface, so seen from the side they lean outward.
  float r2 = dot(w, w) / g2;
  vec2 l = w + vec2(dot(eye, ax), dot(eye, ay)) * gap * 1.3 * exp(-r2 * 0.12);
  vec2 a = l - vec2(gap, 0.0);
  vec2 b = l + vec2(gap, 0.0);
  float a2 = dot(a, a) + g2 * 0.004;
  float b2 = dot(b, b) + g2 * 0.004;
  float win = smoothstep(0.72, 0.86, k);
  field += vec2(atan(a.y * b.x - a.x * b.y, dot(a, b) + 1e-9), 0.5 * log(a2 / b2)) * win;
  grad += 2.0 * gap * win / sqrt(a2 * b2);
  heat += power * win * exp(-sqrt(r2 + 1.0) * 0.42) * 1.5;
}

// How dark a filament makes this point. x is a slow wander, y varies the width.
float starRope(vec3 s, vec3 c, vec3 ax, vec3 ay, float len, float bend, vec2 wob) {
  if (dot(s, c) < 0.94) return 0.0;
  vec2 w = vec2(dot(s, ax), dot(s, ay));
  float along = w.x / len;
  float t = 1.0 - along * along;
  if (t <= 0.0) return 0.0;
  float off = w.y - bend * w.x * w.x + wob.x;
  // Pointed at both ends, thick and thin in between.
  float side = off / (0.002 + (0.003 + 0.014 * wob.y) * t);
  float spine = (1.0 - smoothstep(0.2, 1.2, abs(side))) * smoothstep(0.05, 0.4, wob.y);
  // Barbs lean off one side, through a soft shadow.
  float barb = 0.5 + 0.5 * sin(w.x * 230.0 + off * 210.0 + wob.x * 300.0);
  float skirt = exp(-max(side, -2.5 * side) * 0.42) * (0.5 + 0.3 * barb);
  return max(spine, skirt) * smoothstep(0.0, 0.4, t);
}

// Black through blood red to a hot, still saturated red. White never comes from
// here: fading red into white gives pink. Straight segments on purpose: easing
// between stops leaves flat, posterised plateaus around each colour.
vec3 starRamp(float i) {
  vec3 c = mix(uDeep * 0.08, uDeep, sat(i / 0.18));
  c = mix(c, uMid, sat((i - 0.18) / 0.20));
  c = mix(c, uHot * vec3(1.2, 1.0, 1.0), sat((i - 0.38) / 0.28));
  return mix(c, uHot * vec3(1.6, 1.8, 1.6), sat((i - 0.66) / 0.44));
}

vec3 starSurface(vec2 p, float radius) {
  float r2 = dot(p, p);
  float z = sqrt(max(0.0, 1.0 - r2));
  float angle = uTime * STAR_TURN;
  vec2 cs = vec2(cos(angle), sin(angle));
  vec3 s = vec3(p.x * cs.x - z * cs.y, p.y, p.x * cs.y + z * cs.x);

  // Patterns evolve by sliding the noise along the line of sight. In the
  // star's own turning frame that path is a circle, so it never runs away.
  vec3 drift = vec3(cs.x, 0.0, cs.y) / STAR_TURN;

  float css = radius / uScale;
  // Measured in octaves, so the hand-over keeps pace with the zoom. Granules
  // arrive on top of the plasma before it starts to fade.
  float zoom = log2(max(css, 1.0));
  float near = smoothstep(9.5, 10.6, zoom);
  float grit = smoothstep(9.0, 9.45, zoom);

  // Slow structure.
  float tone = starFbm(s * 2.6 + drift * 0.010);
  float curl = starFbm(s * 4.7 + drift * 0.014 + 31.0);

  float swell = tone - 0.5;
  float far = 0.0;
  float white = 0.0;
  if (near < 1.0) {
    float turn = 1.0 - z;
    // Seen edge on, fine detail only shimmers.
    float open = smoothstep(0.05, 0.45, z);
    // A grain that holds its size on screen, too fine to see at low detail.
    float mott = 0.0;
    float fuzz = 1.0 - smoothstep(9.4, 10.1, zoom);
    if (uDetail > 0.5 && fuzz > 0.0) {
      float wish = log2(max(css / 5.5, 8.0)) + 1.0;
      float f = fract(wish);
      vec3 q = TURN * s * exp2(floor(wish));
      mott = mix(starNoise(q + drift * 0.13), starNoise(q * 2.0 + drift * 0.13), f) - 0.5;
      mott *= open * fuzz / sqrt(f * f + (1.0 - f) * (1.0 - f));
    }

    // field.x is constant along a magnetic field line, field.y runs along it.
    vec2 field = vec2(0.0);
    float grad = 0.0;
    float heat = 0.0;
    float core = 0.0;
    vec3 eye = vec3(-cs.y, 0.0, cs.x);
    vec2 bent = vec2(curl, tone) - 0.5;
    ${regions}
    float held = smoothstep(0.8, 6.0, grad);
    field += vec2(curl, tone) * 0.5;

    // Threads that follow the field, a few pixels wide wherever they are.
    float fine = 4.0 * clamp(css / 380.0, 0.55, 1.0);
    float turns = field.x / 6.2831853;
    float want = log2(max(6.2831853 * css / ((grad + 0.6) * fine), 8.0));
    float n = exp2(floor(want));
    float f = fract(want);
    float run = field.y * 0.016;
    float flow = uTime * 0.08;
    vec2 t0 = starWrap(vec2(turns, run * n * 0.5 + flow), n * 0.5);
    vec2 t1 = starWrap(vec2(turns, run * n + flow), n);
    float t2 = starWrap(vec2(turns, run * n * 2.0 + flow), n * 2.0).x;
    float fib = (t0.x - 0.5) * (1.0 - f) + (t1.x - 0.5) + (t2 - 0.5) * f;
    vec3 line = 1.0 - abs(2.0 * vec3(t0.x, t1.x, t2) - 1.0);
    line *= line; line *= line;
    float strand = dot(line * (0.35 + 0.65 * line), vec3(1.0 - f, 1.0, f));

    // White strands are measured in screen pixels, so they never break into dots.
    // Where the field is flat they would spread into blobs, so they drop out.
    vec2 across = vec2(dFdx(turns), dFdy(turns));
    across -= floor(across + 0.5);
    float cell = 1.0 / max(n * length(across), 1e-4);
    vec2 slope = abs(vec2(t0.y, t1.y));
    vec2 away = abs(vec2(t0.x, t1.x) - 0.5) / max(slope, 0.05) * vec2(2.0, 1.0) * cell;
    vec2 lit = smoothstep(0.0, 0.4, vec2(1.0 - f, f)) * smoothstep(0.15, 0.6, slope);
    lit *= smoothstep(vec2(1.5, 3.0), vec2(2.7, 5.4), vec2(cell));

    // Quiet plasma: a wool of fine ridges.
    vec3 q = TURN * s * 15.0 + vec3(curl, tone, curl * tone) * 5.0;
    float w1 = starCrest(starNoise(q + drift * 0.03));
    float w2 = starCrest(starNoise(TURN * q * 2.1 + w1 * 0.7 + drift * 0.05));
    float wool = w1 * w1 * 0.45 + w2 * w2 * 0.55;

    // Dark threads follow one contour of the slow noise, so they never cross.
    // Broken up by the wool, or they look like cracks in a crust.
    float cool = 1.0 - smoothstep(0.32, 0.56, tone);
    float vein = abs(curl - 0.47 + (w1 - 0.5) * 0.07 + mott * 0.02) / (0.007 + 0.016 * cool);
    vein = max(0.0, 1.0 - 0.22 * vein * vein);
    vein *= vein * cool * (1.0 - held) * (1.0 - smoothstep(0.22, 0.62, wool));

    heat = min(heat, 1.3);
    // Broad hot continents and cooler seas, under the wool.
    float quiet = 0.44 + swell * (swell > 0.0 ? 1.1 : 0.6) + (wool - 0.47) * 0.70 + mott * 0.30;
    // Text sits on the star, so only the threads are allowed to go black.
    quiet += max(0.0, 0.46 - quiet) * (0.54 + 0.26 * turn) - vein * 0.36;
    // Loops hang over darker ground, which is what makes them glow.
    float loops = 0.33 + swell * 0.3 + (wool - 0.42) * 0.12 + mott * 0.16 + fib * 0.75;
    loops += min(heat, 1.0) * strand * 0.62 + core * 0.35;
    // Zooming in, they thin out to nothing: fading would turn them pink.
    float fire = smoothstep(0.55, 1.15, (heat + core * 0.4) * open - near * 2.5);
    lit = sqrt(lit) * fire;
    // Fat where the field is strongest, drawn out to a hair at the ends.
    vec2 thick = max(vec2(0.6), uScale * (0.12 + 0.95 * lit * lit));
    vec2 sheath = (1.0 - smoothstep(thick, thick + 3.0 * uScale, away)) * lit;
    loops = mix(loops, 1.1, max(sheath.x, sheath.y));
    far = mix(quiet, loops, held * min(heat * 1.6, 1.0));
    far -= max(0.0, far - 0.92) * 0.4;
    lit = smoothstep(0.2, 0.45, lit) * clamp(thick + 0.5 - away, 0.0, 1.0);
    white = max(lit.x, lit.y);

    float dark = 0.0;
    vec2 wob = vec2((curl - 0.5) * 0.13 + (w2 - 0.6) * 0.004, w1);
    ${filaments}
    far = mix(far, 0.07, dark * 0.95);
    white *= 1.0 - dark;

    // The sphere turns away into darkness, then ends in a thin bright line.
    // Any darker and black letters get lost where they cross the edge.
    far *= 1.12 - 0.20 * turn - 0.52 * turn * turn * turn;
    far += 0.9 * exp(-(1.0 - sqrt(r2)) * css / 1.5);
  }

  float i = far;
  if (grit > 0.0) {
    // Conformal map of the star, so granules stay round away from its centre.
    float y = clamp(p.y, -0.95, 0.95);
    vec2 g = vec2(atan(p.x, max(z, 0.001)) - angle, 0.5 * log((1.0 + y) / (1.0 - y)));
    g = mat2(0.829, 0.559, -0.559, 0.829) * g;
    // Granules keep their size on screen: two scales trade places as it grows.
    float wish = 2.0 * log2(css / 15.0);
    float f = fract(wish);
    g *= exp2(floor(wish) * 0.5);
    float grain = starGranules(g) * (1.0 - f) + starGranules(g * 1.41421356 + 7.3) * f;
    grain /= sqrt(f * f + (1.0 - f) * (1.0 - f));
    i = mix(far, 0.585 + swell * 0.36 + (curl - 0.5) * 0.20, near);
    i += grain * grit * mix(0.35, 0.18, smoothstep(10.0, 10.9, zoom));
  }
  i = mix(0.62, i, mix(0.5, 1.0, uSurface));

  vec3 col = starRamp(i);
  // Small text sits on the calm views, so the white loops go out there.
  white *= smoothstep(0.45, 0.9, uSurface);
  // Straight from red to white, so there is no pink on the way.
  return mix(col, uCore * 1.2, smoothstep(0.15, 0.95, white));
}

// A sunspot opens wherever the cursor rests on the star. The page flips its
// text to white inside 1.15 radii, so the umbra has to end close to there.
vec3 applySpot(vec3 col, vec2 frag) {
  if (uSpot.w <= 0.001) return col;
  float size = max(uSpot.z, 1.0);
  vec2 d = (frag - uSpot.xy) / size;
  float r = length(d);
  if (r > 1.7) return col;
  vec2 dir = d / max(r, 0.001);
  vec3 lump = starNoise3(vec3(dir * 1.4, uTime * 0.05)) - 0.5;

  // Threads radiate, with a slow swirl.
  float turns = atan(d.y, d.x + step(r, 0.0005)) / 6.2831853;
  turns += lump.z * 0.14 * (r - 0.9);
  float want = log2(max(8.0 * size / max(uScale * 1.3, 1.6), 8.0));
  float n = exp2(floor(want));
  float f = fract(want);
  // Each octave keeps its own stretch, so threads do not jump as the spot grows.
  float run = (r * 1.7 - uTime * 0.08) * 0.085 * sqrt(n);
  float t0 = starWrap(vec2(turns, run * 0.70710678), n * 0.5).x;
  float t1 = starWrap(vec2(turns, run), n).x;
  float t2 = starWrap(vec2(turns, run * 1.41421356), n * 2.0).x;
  // The coarse octave is held back: at full weight it draws fat eyelashes.
  float th = (t0 - 0.5) * 0.3 * (1.0 - f) + (t1 - 0.5) * (1.0 - 0.7 * f) + (t2 - 0.5) * f;

  float inner = 1.16 + lump.x * 0.03 - th * 0.07;
  float outer = 1.46 + lump.y * 0.08 + th * 0.10;
  float pen = 1.0 - smoothstep(outer - 0.14, outer + 0.06, r);
  float umb = 1.0 - smoothstep(inner - 0.09, inner + 0.07, r);

  // Penumbra: a ring that climbs from black through blood red to the surface,
  // combed by fine threads.
  float depth = sat((r - 1.08) / 0.35);
  float i = depth * (0.92 - 0.30 * depth) + th * 0.55;
  // Umbra: black. Cool through red on the way in, never through grey.
  vec3 glow = starRamp(max(i, 0.0) * (1.0 - umb)) * (1.0 - umb);

  // White loops under the fading edge would turn pink once darkened.
  col = mix(col, min(col, uHot * 1.2), sat(pen * 3.0) * uSpot.w);
  return mix(col, glow, pen * uSpot.w);
}
`;
