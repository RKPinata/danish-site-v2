/** Everything the star throws outward. `p` runs from 1 at the edge. */
export const CORONA = /* glsl */ `
const float COR_TAU = 6.2831853;

float corWrap(float a) { return a - COR_TAU * floor(a / COR_TAU + 0.5); }

// Value noise around the limb. It repeats after a whole number of cells, so
// there is no seam where the angle jumps from pi to -pi.
float corNoise(float turns, float y, float cells) {
  vec2 p = vec2(turns * cells, y);
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  float x0 = mod(i.x, cells);
  float x1 = mod(i.x + 1.0, cells);
  return mix(
    mix(hash21(vec2(x0, i.y)), hash21(vec2(x1, i.y)), f.x),
    mix(hash21(vec2(x0, i.y + 1.0)), hash21(vec2(x1, i.y + 1.0)), f.x),
    f.y);
}

// Heat to colour. Red fills up first and green and blue wait until it has, then
// arrive all at once: a slow blend from red to white would pass through pink.
vec3 corFire(float heat) {
  vec3 c = mix(uCorona, uHot, sat(heat)) * min(heat, 1.3);
  c += vec3(0.0, 0.026, 0.018) * smoothstep(0.8, 1.3, heat);
  return mix(c, uCore * 1.4, smoothstep(1.35, 1.85, heat));
}

// ---- Prominences ----------------------------------------------------------
// q is local to one site: x along the limb, y up, both roughly -1..1.
// light.x collects the plasma and light.y the few strands allowed to go white.
// shade is the dark cavity underneath.

// Signed distance to an arch standing on the limb. Dividing by the gradient
// keeps a line drawn along it equally thin from foot to crown.
float corArch(vec2 q, vec2 size, out float r) {
  vec2 e = q / size;
  r = max(length(e), 0.001);
  return (r - 1.0) * r / max(length(e / size), 0.001);
}

// Threads narrower than a pixel would sparkle, so they settle to their average.
// thin is one pixel in a site's own units.
float corFine(float thin) { return smoothstep(0.024, 0.009, thin); }

// One sheet of loops. Threads are drawn in arch coordinates, so they stay
// parallel, merge and fray without ever closing into a clean hoop.
float corSheet(vec2 q, vec2 size, float seed, float fine, out float r) {
  vec2 e = q / size;
  r = length(e);
  if (r > 1.25) return 0.0;
  float side = e.x / max(r, 0.001);
  float t = uTime * 0.02;
  float a = noise(vec3(r * 8.0 - t, side * 1.4, seed));
  float b = noise(vec3(r * 21.0 + a * 1.5, side * 2.0 + t, seed + 7.0));
  // Plasma condenses at the top and rains down the loops in clumps.
  float fall = 2.0 * sqrt(side * side + 0.03) + 0.9 * side - uTime * 0.05;
  float rain = noise(vec3(fall, r * 3.0, seed + 3.0));
  float env = smoothstep(1.22, 0.80, r + a * 0.25) * smoothstep(0.18, 0.60, r);
  float sheet = env * (pow(ridge(a), 6.0) * 0.75 + mix(0.12, pow(ridge(b), 6.0) * 0.80, fine) + 0.09) * (0.12 + 1.8 * rain * rain);
  return sheet / (1.0 + 0.4 * sheet);
}

// An arcade: sheets of nested loops seen slightly from the side, with a few
// hot strands picked out of them.
void corArcade(vec2 q, float seed, float thin, inout vec2 light, inout float shade) {
  if (abs(q.x) > 1.5 || q.y > 1.6) return;
  float n = noise(vec3(q * 2.1, seed + uTime * 0.03)) - 0.5;
  float foot = exp(-q.y * 4.5);
  q += vec2(0.22, 0.18) * n * min(q.y * 3.0, 1.0);
  float fine = corFine(thin);
  float r1, r2, hot = 0.0;
  float sum = corSheet(vec2(q.x + 0.16 - 0.22 * q.y, q.y), vec2(0.78, 0.98), seed, fine, r1);
  sum += corSheet(vec2(q.x - 0.34 + 0.12 * q.y, q.y), vec2(0.56, 0.58), seed + 20.0, fine, r2);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec3 h = fract(vec3(0.7548, 0.5698, 0.4287) * (k + 1.0) + seed * vec3(0.31, 0.47, 0.73));
    vec2 size = vec2(0.34 + 0.20 * k + 0.10 * h.x, 0.40 + 0.22 * k + 0.16 * h.y);
    vec2 o = vec2(q.x + 0.10 - 0.36 * h.z - 0.16 * q.y, q.y);
    float r;
    float dist = corArch(o, size, r);
    float w = thin * 1.5;
    float line = w * w / (dist * dist + w * w);
    float flow = 0.5 + 0.5 * sin(o.x / (size.x * r) * 3.4 + h.x * 6.3 + uTime * (0.10 + 0.12 * h.z));
    hot = max(hot, line * line * smoothstep(0.62, 0.90, flow) * (0.70 + 0.30 * k));
    sum += 0.18 * exp(-abs(dist) * 12.0) * flow * flow;
  }
  light.x += sum * (1.0 + 0.6 * foot) + 0.35 * foot * exp(-q.x * q.x * 3.0);
  light.y += hot;
  shade = max(shade, smoothstep(1.0, 0.7, min(r1, r2)));
}

// One big arch wound out of many threads, like a loose rope.
void corRope(vec2 q, float seed, float thin, inout vec2 light, inout float shade) {
  if (abs(q.x) > 1.5 || q.y > 1.5) return;
  float t = uTime;
  float foot = exp(-q.y * 5.0);
  q.x += 0.06 * sin(q.y * 3.0 + seed + t * 0.05) - 0.22 * sin(seed * 1.3 + 2.0) * q.y;
  float r;
  float dist = corArch(q, vec2(0.80, 0.92), r);
  float along = atan(max(q.y, 0.0), q.x + 0.00001) * 0.3183;
  float crown = sin(along * 3.1416);
  // The legs splay where they stand on the limb.
  float swell = 0.075 + 0.14 * crown + 0.09 * foot;
  float m = dist / swell;
  if (abs(m) < 2.2) {
    // Two sheets of threads wound in opposite directions, front and back.
    float knots = noise(vec3(along * 7.0 + seed, m * 0.8, t * 0.05));
    float fa = noise(vec3(m * 2.6 + along * 9.0 + knots, along * 5.0 - t * 0.10, seed));
    float fb = noise(vec3(m * 3.4 - along * 11.0 - knots, along * 6.0 + t * 0.08, seed + 5.0));
    float body = exp(-m * m * 1.4);
    float sum = body * (pow(ridge(fa), 7.0) * 0.8 + pow(ridge(fb), 7.0) * 0.45 + 0.26);
    sum /= 1.0 + 0.7 * sum;
    float hot = 0.0;
    // Three bright threads hold the shape together.
    for (int i = 0; i < 3; i++) {
      float k = float(i);
      float wind = along * (6.5 + 1.7 * k) + k * 2.1 + seed + knots * 1.2;
      float g = dist - swell * 0.75 * sin(wind + t * 0.07);
      float w = thin * (1.25 + 0.25 * k);
      float line = w * w / (g * g + w * w);
      float flow = 0.5 + 0.5 * sin(along * (8.0 + k) - t * (0.16 + 0.03 * k) + k * 1.9);
      hot += line * (0.25 + 0.75 * line) * (0.15 + 1.1 * smoothstep(0.35, 0.90, flow)) * (0.65 + 0.35 * cos(wind + t * 0.07));
    }
    light += vec2(sum, hot) * (0.25 + 1.15 * knots) * (1.0 + 0.4 * foot);
  }
  if (r < 1.0) {
    // Threads that have slipped off the arch and hang down towards the limb.
    float hang = noise(vec3(q.x * 13.0 + 1.5 * sin(q.y * 2.0 + seed), q.y * 1.3 + t * 0.06, seed + 11.0));
    light.x += pow(ridge(hang), 5.0) * 0.32 * smoothstep(0.30, 0.95, r) * smoothstep(1.0, 0.92, r);
  }
  shade = max(shade, smoothstep(0.95, 0.7, r));
}

// A hedgerow: fine threads hanging over the limb, touching it in a few places.
void corCurtain(vec2 q, float seed, float thin, inout vec2 light, inout float shade) {
  if (abs(q.x) > 1.0 || q.y > 1.4) return;
  float t = uTime * 0.05;
  float ends = smoothstep(1.0, 0.45, abs(q.x));
  float lean = q.x + 0.16 * q.y * q.y * sin(seed) + 0.05 * sin(q.y * 5.0 + seed + t * 2.0);
  float n = noise(vec3(lean * 9.0, q.y * 1.1 + t * 1.2, seed));
  float n2 = noise(vec3(lean * 27.0, q.y * 1.9 + t * 1.7, seed + 9.0));
  // Every thread ends at its own height, which leaves the top edge feathered.
  float top = (0.72 + 0.22 * sin(q.x * 3.1 + seed)) * mix(0.35, 1.0, ends) + (n - 0.5) * 0.75;
  float gap = 0.26 * abs(sin(q.x * 3.6 + seed * 1.7)) * ends;
  float threads = pow(ridge(n), 3.0) * 0.45 + mix(0.14, pow(ridge(n2), 5.0) * 0.85, corFine(thin));
  float inside = smoothstep(top, top - 0.60, q.y) * smoothstep(gap - 0.16, gap + 0.16, q.y);
  light.x += ends * inside * (threads * (0.8 + 0.6 * n) + 0.22);
  shade = max(shade, 0.4 * ends * smoothstep(gap + 0.12, gap - 0.2, q.y));
}

// Moves into a site's own frame. Lengths are in units of the reference radius
// so the plasma keeps its size on screen when the camera is at the horizon.
vec2 corSite(float th, float d, float curve, float at, vec2 size) {
  return vec2(corWrap(th - at) * curve * (1.0 + d / curve) / size.x, d / size.y);
}

float corBreath(float seed) { return 0.86 + 0.14 * sin(uTime * 0.045 + seed); }

// ---- The ordinary glow -----------------------------------------------------

vec3 dailyCorona(vec2 p, float radius) {
  float len = length(p);
  float ref = min(radius, uRes.y * 0.62);
  float curve = radius / ref;
  float d = (len - 1.0) * curve;
  // White text sits beyond this, on true black.
  if (d > 0.62) return vec3(0.0);

  float th = atan(p.y, p.x);
  float turns = th / COR_TAU;
  float t = uTime;

  // Active stretches of limb glow taller than quiet ones.
  float busy = corNoise(turns, t * 0.02, 9.0);
  float tall = mix(0.55, 1.35, busy);

  float bend = turns + (corNoise(turns, d * 2.0 - t * 0.02, 17.0) - 0.5) * 0.03 * d;
  float fine = corNoise(bend, d * 2.2 - t * 0.07, 260.0);
  float rays = smoothstep(0.30, 0.80, corNoise(bend, d * 1.4 - t * 0.05, 84.0) * 0.6 + fine * 0.4);

  // Spicules: a short uneven fur that keeps the rim from being a clean line.
  float rim = exp(-d * mix(95.0, 38.0, fine));
  float near = exp(-d * 17.0 / tall);
  // Near the horizon the same glow would fill the sky, so it thins out.
  float far = exp(-d * 6.5 * mix(1.0, 1.7, smoothstep(1.2, 3.0, curve)) / tall);
  float fade = smoothstep(0.62, 0.18, d);

  vec2 light = vec2(0.0);
  float shade = 0.0;
  if (d < 0.5 && uTotality < 0.75) {
    float thin = max(uScale / ref, 0.0024);
    corArcade(corSite(th, d, curve, 1.36, vec2(0.150, 0.155) * corBreath(0.0)), 1.0, thin / 0.150, light, shade);
    corCurtain(corSite(th, d, curve, 1.86, vec2(0.25, 0.17) * corBreath(3.0)), 2.0, thin / 0.25, light, shade);
    corRope(corSite(th, d, curve, 2.92, vec2(0.29, 0.33) * corBreath(2.0)), 4.0, thin / 0.30, light, shade);
    corCurtain(corSite(th, d, curve, -2.52, vec2(0.20, 0.24) * corBreath(5.0)), 5.0, thin / 0.20, light, shade);
    corArcade(corSite(th, d, curve, -0.62, vec2(0.215, 0.180) * corBreath(4.0)), 7.0, thin / 0.195, light, shade);
    corRope(corSite(th, d, curve, 0.46, vec2(0.175, 0.170) * corBreath(1.0)), 1.6, thin / 0.17, light, shade);
    // Dim them before the grade, so white strands cool to red instead of grey.
    light *= smoothstep(0.75, 0.25, uTotality);
  }

  float heat = rim * 0.85;
  heat += (near * (0.45 + 0.30 * rays) + far * 0.055 * (0.35 + 1.3 * rays)) * fade * (1.0 - 0.6 * shade);
  return corFire(min(heat, 1.2)) + corFire(min(light.x * 1.15, 1.2) + light.y * 1.15);
}

// ---- Totality ---------------------------------------------------------------
// The field lines are drawn by asking, for every point, which spot on the limb
// its line grew from. Streamers pinch lines together with height and the poles
// let them fan out, so anything painted by that footpoint curves by itself.

// One helmet streamer: a bulb on the limb that closes to a stalk and a point.
float corHelmet(float th, float d, float at, float lean, float wide, float high, float reach, float open,
                inout float foot, inout float dome) {
  float a = corWrap(th - at - lean * d / (0.7 + d));
  float k = a / (wide * 1.9);
  foot += a * exp(-k * k) * (0.5 + wide) * open;
  float y = d / high;
  float point = max(1.0 - d / reach, 0.0);
  float w = wide * (0.05 + 0.95 / (1.0 + y * y * y)) * point + 0.0001;
  float u = a / w;
  dome = min(dome, (a * a) / (wide * wide) + y * 0.95);
  return exp(-u * u * 1.5) * point * point * exp(-d * 1.1);
}

// How far the star's edge pokes out past the Moon, as a fraction of its
// radius, turned into the strength of the bead.
float corBead(out vec2 dir, out float sliver) {
  dir = vec2(1.0, 0.0);
  sliver = 0.0;
  if (uTotality <= 0.001 || uBody.w <= 0.001) return 0.0;
  vec2 away = uStar.xy - uBody.xy;
  float dist = length(away);
  if (dist < 0.001) return 0.0;
  dir = away / dist;
  sliver = (uStar.z + dist - uBody.z) / uStar.z;
  return smoothstep(-0.004, 0.018, sliver) * smoothstep(0.17, 0.05, sliver) * uTotality * uBody.w;
}

// A small cloud of hydrogen seen past the Moon, painted over the corona.
// arch = 1 bends it into a loop, arch = 0 leaves a leaning tongue.
void corTongue(inout vec3 c, float th, float d, float px, float at, vec2 size, float seed, float lean, float arch, float show) {
  // One unit is the height of the cloud both ways, so distances are true.
  vec2 q = vec2(corWrap(th - at) * (1.0 + d), d) / size.y;
  if (abs(q.x) > 1.5 || q.y > 1.5) return;
  float slim = size.x / size.y;
  float t = uTime * 0.03;
  float n = noise(vec3(q * 1.6, seed + t)) - 0.5;
  float foot = exp(-q.y * 5.0);
  float across, along, w, ends = 1.0;
  if (arch > 0.5) {
    float r;
    float x = q.x + (n * 0.9 - lean * q.y) * q.y;
    across = corArch(vec2(x, q.y), vec2(0.72 * slim, 0.80), r);
    along = atan(q.y, x + 0.00001) * 0.3183;
    w = 0.15 + 0.06 * sin(along * 5.0 + seed) + 0.10 * foot;
  } else {
    float slope = 2.0 * lean * q.y * slim;
    across = (q.x - (lean * q.y + n * 0.9) * q.y * slim) / sqrt(1.0 + slope * slope);
    along = q.y;
    w = slim * mix(0.62, 0.16, sat(q.y * 0.8)) + 0.10 * foot;
    ends = smoothstep(1.40, 0.55, q.y);
  }
  float m = across / w;
  float body = exp(-m * m * 1.1) * ends * show;
  // A dark outline first, so the cloud stands clear of the red behind it.
  c *= 1.0 - 0.70 * exp(-m * m * 0.32) * ends * show;
  float threads = ridge(noise(vec3(m * 1.7 + n * 3.0 + along * 5.0, along * 6.0 - t * 2.0, seed + 5.0)));
  c = mix(c, corFire(0.55 + 0.70 * threads), smoothstep(0.05, 0.60, body * (0.6 + 0.6 * threads)));

  // Two hot strands wound loosely round each other. They swell and taper, and
  // stop short of being finer than a pixel.
  px /= size.y;
  float wind = along * mix(3.6, 6.0, arch) + seed + t * 2.0;
  vec2 flow = 0.5 + 0.5 * sin(along * mix(vec2(3.0, 4.2), vec2(5.2, 7.0), arch) + seed * vec2(1.0, 2.3) - t * vec2(3.0, 4.0));
  vec2 core = w * mix(vec2(0.23, 0.12), vec2(0.26, 0.13) * flow, arch) * flow * ends * show;
  vec2 g = abs(vec2(across - w * 0.34 * sin(wind), across + w * 0.60 * sin(wind * 0.8 + 1.1)));
  vec2 soft = max(vec2(0.8 * px), core * 0.6);
  vec2 white = smoothstep(core + soft, core - soft, g) * smoothstep(0.3, 0.9, core / px);
  c = mix(c, uCore * 1.4, max(white.x, white.y));
}

vec3 eclipseCorona(vec2 p, float radius) {
  float len = length(p);
  float d = len - 1.0;
  // The long axis follows the long side of the screen.
  float axis = mix(0.36, 1.22, smoothstep(0.9, 1.5, uRes.y / uRes.x));
  float th = corWrap(atan(p.y, p.x) - axis);
  float limb = th;
  float t = uTime;
  float open = 1.0 - exp(-d * 2.4);
  th += (corNoise(th / COR_TAU, d * 0.8 - t * 0.012, 9.0) - 0.5) * 0.07 * open;

  float foot = th;
  float dome = 9.0;
  float s = 0.0;
  s += corHelmet(th, d,  0.06,  0.10, 0.44, 0.50, 4.2, open, foot, dome);
  s += corHelmet(th, d, -0.66, -0.16, 0.27, 0.36, 2.6, open, foot, dome) * 0.7;
  s += corHelmet(th, d,  2.88, -0.12, 0.36, 0.46, 3.8, open, foot, dome) * 0.95;
  s += corHelmet(th, d, -2.62,  0.14, 0.32, 0.40, 2.9, open, foot, dome) * 0.8;
  s += corHelmet(th, d,  0.84,  0.06, 0.23, 0.34, 2.0, open, foot, dome) * 0.5;

  // Coronal holes at both poles.
  float north = corWrap(th - 1.72);
  float south = corWrap(th + 1.60);
  float kn = exp(-north * north / 0.30);
  float ks = exp(-south * south / 0.36);
  foot -= (north * kn + south * ks) * 0.28 * open;
  float hole = max(kn, ks);

  float turns = foot / COR_TAU;
  float uneven = corNoise(turns, 4.0 + t * 0.01, 15.0);
  float base = exp(-d * mix(9.0, 3.0, uneven * uneven)) * mix(0.20, 0.40, uneven) * (1.0 - 0.78 * hole);
  float seen = smoothstep(0.0004, 0.006, s + base + hole * exp(-d * 3.0) * 0.3);
  if (seen <= 0.0) return vec3(0.0);

  float a = corNoise(turns, d * 0.9 - t * 0.020, 110.0);
  float b = corNoise(turns + 0.006 * d, d * 1.5 - t * 0.028, 290.0);
  float fineOn = uDetail * smoothstep(1.8, 3.5, radius * len / 115.0);
  float c3 = 0.5;
  if (fineOn > 0.0) c3 = mix(0.5, corNoise(turns - 0.004 * d, d * 2.0 - t * 0.035, 720.0), fineOn);
  float far = sat(d * 0.8);
  float hair = a * mix(0.42, 0.24, far) + b * mix(0.34, 0.40, far) + c3 * mix(0.24, 0.36, far);

  // Under a helmet the lines close, so the hair turns into nested arches.
  float closed = smoothstep(0.95, 0.35, dome);
  if (closed > 0.0) {
    float n = corNoise(dome * 0.36 + 0.004 * sin(limb * 17.0), limb * 3.0, 90.0);
    hair = mix(hair, 0.55 + (n - 0.5) * 0.44 + (hair - 0.5) * 0.28, closed);
  }
  // A second, straighter sheet behind the first. The two cross at shallow
  // angles, which is what gives the corona its depth.
  float back = 0.0;
  if (uDetail > 0.0) {
    float bt = mix(th, foot, 0.62) / COR_TAU + 0.37;
    back = corNoise(bt, d * 0.8 - t * 0.015, 150.0) * 0.55 + corNoise(bt, d * 1.3 - t * 0.02, 430.0) * 0.45;
    back = smoothstep(0.35, 0.85, back) * uDetail;
  }

  float comb = smoothstep(0.22, 0.80, hair);
  comb = mix(0.38, 1.60, comb * comb);

  float ring = 0.95 * exp(-d * 11.0) * mix(0.55, 1.0, comb * 0.6);
  float plumes = hole * exp(-d * 3.0) * 0.34 * pow(sat(a * 0.6 + b * 0.55), 3.0);
  float light = ring + (base + s * 0.72) * comb + s * 0.10 + plumes;
  light += back * (1.0 - closed) * (exp(-d * 5.0) * 0.13 * (1.0 - 0.85 * hole) + s * 0.13);

  // The bead is so bright that the eye stops down and the corona recedes.
  vec2 beadDir;
  float sliver;
  float bead = corBead(beadDir, sliver);
  light *= seen * (1.0 - 0.42 * bead);

  // The shoulder keeps the strands readable where the red is brightest.
  float heat = 1.45 * (1.0 - exp(-light * 0.9));
  if (d > 0.45) return corFire(min(heat, 1.25));

  // Hottest right at the Moon's edge, unevenly.
  float px = 1.0 / radius;
  float gap = max(uBody.w > 0.001 ? (length(p * radius + uStar.xy - uBody.xy) - uBody.z) / radius : d - 0.03, 0.0);
  float arcs = corNoise(limb / COR_TAU, 3.0 + t * 0.01, 9.0);
  float nicks = corNoise(limb / COR_TAU, 7.0, 41.0);
  heat += 0.6 * exp(-gap / mix(0.35, 1.9, smoothstep(0.25, 0.80, arcs * 0.65 + nicks * 0.35)) * 28.0) * smoothstep(0.45, 0.25, d);
  vec3 c = corFire(min(heat, 1.25));

  if (d < 0.24) {
    float show = smoothstep(0.3, 0.9, uTotality);
    corTongue(c, limb, d, px,  0.50, vec2(0.060, 0.150), 1.0, 0.8, 0.0, show);
    corTongue(c, limb, d, px, -1.32, vec2(0.060, 0.090), 2.3, -0.5, 1.0, show);
    corTongue(c, limb, d, px,  2.36, vec2(0.092, 0.140), 4.1, 0.6, 1.0, show);
    corTongue(c, limb, d, px, -2.10, vec2(0.050, 0.130), 5.2, -1.0, 0.0, show);
  }

  // White waits for totality and for the bead to go out. It grows in width from
  // a hairline: fading it in over the red would pass through pink.
  float ready = smoothstep(0.55, 0.95, uTotality) * (1.0 - bead);
  float swell = smoothstep(0.28, 0.80, arcs * 0.85 + nicks * 0.15);
  float wide = 0.0065 * mix(0.12, 3.0, swell * swell) * ready - 0.12 * max(d - 0.03, 0.0);
  float soft = max(0.7 * px, 0.35 * wide);
  c = mix(c, uCore * 1.4, smoothstep(wide + soft, wide - soft, gap) * smoothstep(0.35, 0.65, wide / px));
  return c;
}

// ---- The diamond ring --------------------------------------------------------

// Drawn over everything, Moon included: this bloom happens in the eye.
vec3 diamondRing(vec2 frag) {
  vec2 dir;
  float sliver;
  float on = corBead(dir, sliver);
  if (on <= 0.0) return vec3(0.0);

  vec2 bead = uStar.xy + dir * uStar.z * (1.0 - 0.5 * max(sliver, 0.0));
  vec2 v = (frag - bead) / uStar.z;
  float vl = length(v);
  if (vl > 1.8) return vec3(0.0);
  // Measured along the crescent and across it, on the circle midway between the
  // two edges, so the light bends with the limb.
  vec2 hub = 0.5 * (uStar.xy + uBody.xy);
  vec2 arm = frag - hub;
  float al = max(length(arm), 0.001);
  float turn = acos(clamp(dot(arm / al, dir), -1.0, 1.0));
  vec2 l = vec2(turn * al / uStar.z, (al - length(bead - hub)) / uStar.z);
  float open = max(sliver, 0.0);
  float d = length(vec2(max(l.x - open * 1.3, 0.0), l.y));

  // A red-hot crescent that gathers into one white point as the last of it goes.
  float near = mix(0.16, 1.0, smoothstep(0.090, 0.035, sliver));
  float flare = smoothstep(0.055, 0.025, sliver);
  float bloom = near * 1.8 * exp(-d * 21.0) + 0.50 * exp(-d * 7.0) + 0.05 * exp(-d * 2.8);

  // Light running round the edge both ways.
  vec2 m = frag - uBody.xy;
  float ml = max(length(m), 0.001);
  float rim = (ml - uBody.z) / uStar.z;
  float arc = near * exp(-turn * 2.6) * (exp(-abs(rim - 0.003) * 190.0) * 1.8 + exp(-abs(rim) * 38.0) * 0.30);

  // Diffraction: a fine uneven burst and one slim cross, held still on screen.
  float a = atan(v.y, v.x + 0.00001) / COR_TAU;
  float point = smoothstep(0.10, 0.03, sliver);
  float burst = pow(corNoise(a, 2.0, 46.0), 5.0) * exp(-vl * 9.5) * smoothstep(0.03, 0.15, vl) * 0.95 * point;
  // Turned to sit 45 degrees off the limb where the page puts the bead. The arms
  // that cross the black disc reach further.
  vec2 x = abs(rot(-0.25) * v);
  float over = smoothstep(-0.02, 0.05, -dot(v, dir));
  float slim = min(330.0, uStar.z);
  float vanes = exp(-x.x * slim - x.y * mix(7.0, 4.2, over)) + 0.7 * exp(-x.y * slim - x.x * mix(8.0, 5.0, over));
  float fade = on * smoothstep(1.8, 1.0, vl);
  vec3 c = corFire(min((arc + burst + vanes * mix(0.8, 1.1, over) * point + bloom) * fade, 1.25));

  // The white is kept apart from the rays, which would dent its outline. It
  // shrinks as it goes out instead of fading.
  float size = pow(on * flare, 0.4) * clamp(240.0 * uScale / uStar.z, 1.0, 1.5);
  float glare = sat((0.043 * size - length(vec2(l.x / (1.15 + 4.0 * open), l.y))) / (0.021 * size + 0.0001));
  float px = 1.0 / uStar.z;
  glare *= glare * smoothstep(2.0, 4.0, 0.043 * size / px);
  float hair = 0.007 * smoothstep(0.4, 0.9, on) * flare * exp(-turn * (8.0 + 270.0 * open));
  hair = smoothstep(hair + 0.7 * px, hair - 0.7 * px, abs(l.y)) * smoothstep(0.2, 0.7, hair / px);
  return mix(c, uCore * 1.4, max(glare, hair));
}
`;
