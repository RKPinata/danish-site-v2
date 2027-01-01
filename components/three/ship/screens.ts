import * as THREE from "three";
import { FLIGHT_LOG, MISSION, SECTORS_AHEAD, STACK } from "@/lib/cockpit";

const RED = "#ff3b36";
const HOT = "#ff8f80";
const DIM_RED = "#7a1f1d";
const VALUE = "#fff0ec";
const LABEL = "#d29a94";
const LINE = "#4a1c1a";

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

const SCREEN_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uPower, uGain, uTime, uShift, uSpan;
  uniform vec2 uSize;
  varying vec2 vUv;
  varying vec3 vView;
  varying vec3 vNormalView;

  #ifdef RADAR
    uniform vec2 uCentre;
    uniform float uRadius, uSweep;
    uniform vec3 uContacts[3];
  #endif

  void main() {
    // Tube warm-up: the picture opens from a bright line in the middle
    float open = smoothstep(0.0, 0.7, uPower);
    float fromMiddle = abs(vUv.y - 0.5) * 2.0;
    float visible = 1.0 - smoothstep(open, open + 0.04, fromMiddle);
    float line = (1.0 - open) * (1.0 - smoothstep(0.0, 0.03, fromMiddle)) * step(0.001, uPower);

    vec2 uv = vec2((vUv.x - 0.5) * uSpan + 0.5 + uShift, vUv.y);
    vec3 color = texture2D(uMap, uv, -0.6).rgb * uGain;

    #ifdef RADAR
      vec2 p = (vUv * uSize - uCentre) / uRadius;
      float r = length(p);
      float disc = 1.0 - smoothstep(0.985, 1.0, r);
      float behind = fract((uSweep - atan(p.x, p.y)) / 6.28318);
      float trail = pow(max(1.0 - behind, 0.0), 5.0);
      float edge = (1.0 - smoothstep(0.0, 0.012, behind * r));
      color += disc * vec3(0.5, 0.022, 0.015) * trail;
      color += disc * vec3(1.2, 0.28, 0.2) * edge * step(0.06, r);
      for (int i = 0; i < 3; i++) {
        float age = fract((uSweep - uContacts[i].z) / 6.28318);
        float d = distance(p, uContacts[i].xy);
        float ring = (1.0 - smoothstep(0.0, 0.03, abs(d - 0.07 - age * 0.3))) * exp(-age * 9.0);
        color += vec3(1.3, 0.42, 0.34) * ((1.0 - smoothstep(0.03, 0.075, d)) * (0.35 + 1.3 * exp(-age * 4.0)) + ring * 0.8);
      }
    #endif

    // Backlight: brighter towards the centre, with a slow refresh band
    vec2 c = vUv - 0.5;
    float vignette = 1.0 - dot(c, c) * 1.1;
    float band = (1.0 - smoothstep(0.0, 0.1, abs(fract(vUv.y + uTime * 0.11) - 0.5))) * 0.012;
    color += vec3(0.0135, 0.0016, 0.0013) * vignette + vec3(band, band * 0.15, band * 0.12);
    color = color * mix(0.72, 1.0, vignette) * visible * uPower + vec3(2.2, 0.7, 0.55) * line;

    // Cover glass: a soft diagonal reflection that slides as the head moves
    float facing = abs(dot(normalize(vView), normalize(vNormalView)));
    float sheen = (1.0 - smoothstep(0.0, 0.34, abs(vUv.x * 0.7 + vUv.y * 0.5 - 0.78 + facing * 0.25)));
    color += vec3(0.0105, 0.0058, 0.0055) * sheen + vec3(0.0016, 0.0007, 0.0007);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }`;

const SCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vView;
  varying vec3 vNormalView;
  void main() {
    vUv = uv;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vView = view.xyz;
    vNormalView = normalMatrix * normal;
    gl_Position = projectionMatrix * view;
  }`;

type ScreenOptions = {
  /** Size in metres */
  width: number;
  height: number;
  /** Canvas pixels for the full picture, before the phone scale */
  pixels: [number, number];
  paint: Painter;
  /** Brightness. Keep at or under 1 for anything with small text: above 1 it blooms. */
  gain?: number;
  /** Share of the picture width visible at once, for the sliding heading tape */
  span?: number;
  /** Position in the power-up order, 0..1 */
  order: number;
  radar?: boolean;
};

export class Screen {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private canvas = document.createElement("canvas");
  private texture: THREE.CanvasTexture;
  private paintedKey = "";

  constructor(
    private options: ScreenOptions,
    private scale: number,
  ) {
    const [w, h] = options.pixels;
    this.canvas.width = Math.round(w * scale);
    this.canvas.height = Math.round(h * scale);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    const material = new THREE.ShaderMaterial({
      vertexShader: SCREEN_VERTEX,
      fragmentShader: SCREEN_FRAGMENT,
      defines: options.radar ? { RADAR: "" } : {},
      uniforms: {
        uMap: { value: this.texture },
        uPower: { value: 0 },
        uGain: { value: options.gain ?? 1 },
        uTime: { value: 0 },
        uShift: { value: 0 },
        uSpan: { value: options.span ?? 1 },
        uSize: { value: new THREE.Vector2(w, h) },
        ...(options.radar && {
          uCentre: { value: new THREE.Vector2(RADAR.x, h - RADAR.y) },
          uRadius: { value: RADAR.r },
          uSweep: { value: 0 },
          uContacts: { value: CONTACTS.map(({ x, y, bearing }) => new THREE.Vector3(x, y, bearing)) },
        }),
      },
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(options.width, options.height), material);
  }

  get uniforms() {
    return this.mesh.material.uniforms;
  }

  get order() {
    return this.options.order;
  }

  /** Repaints only when `key` differs from what is already on screen. */
  show(key: string) {
    if (key === this.paintedKey) return;
    this.paintedKey = key;
    const ctx = this.canvas.getContext("2d")!;
    const [w, h] = this.options.pixels;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = "alphabetic";
    this.options.paint(ctx, w, h);
    this.texture.needsUpdate = true;
  }

  /** Forces the next show() to repaint, used once the web font has loaded. */
  invalidate() {
    this.paintedKey = "";
  }

  dispose() {
    this.texture.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/* ===== Painting ===== */

let family = "monospace";

/** Loads the site's mono font for canvas use. next/font generates its real name, so read it from the CSS variable. */
export async function loadScreenFont() {
  // First name only: the second is next/font's local fallback, which fails to load where it isn't installed
  const name = getComputedStyle(document.body).getPropertyValue("--font-jetbrains-mono").split(",")[0].trim();
  if (!name) return;
  await Promise.all([500, 700].map((weight) => document.fonts.load(`${weight} 40px ${name}`)));
  family = `${name}, monospace`;
}

type TextStyle = { size: number; color?: string; align?: CanvasTextAlign; weight?: number; spacing?: number };

function text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, style: TextStyle) {
  ctx.font = `${style.weight ?? 500} ${style.size}px ${family}`;
  ctx.textAlign = style.align ?? "left";
  ctx.letterSpacing = `${style.spacing ?? 0}px`;
  ctx.fillStyle = style.color ?? LABEL;
  ctx.fillText(value, x, y);
}

function rule(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color = LINE, width = 3) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** Smallest type on the centre panel. Works out at about 10 px on a phone and 12 px on a laptop. */
const BASE = 54;

/** Screen title with a hatched tail, shared by the two side consoles. */
function header(ctx: CanvasRenderingContext2D, title: string, w: number) {
  text(ctx, title, 34, 62, { size: 40, color: RED, weight: 700, spacing: 8 });
  const from = 34 + ctx.measureText(title).width + 16;
  for (let x = from; x < w - 40; x += 14) rule(ctx, x, 60, x + 12, 36, DIM_RED, 3);
  rule(ctx, 34, 82, w - 34, 82, DIM_RED);
}

const RADAR = { x: 288, y: 240, r: 226 };

/** Sections fan out ahead of the ship, each further away than the last, as on the page. */
const CONTACTS = SECTORS_AHEAD.slice(0, 3).map((name, i) => {
  const bearing = [-0.72, 0.62, -0.16][i];
  const distance = [0.42, 0.56, 0.76][i];
  return { name, bearing, x: Math.sin(bearing) * distance, y: Math.cos(bearing) * distance };
});

const paintRadar: Painter = (ctx, w, h) => {
  const { x, y, r } = RADAR;
  ctx.lineWidth = 3;
  [1 / 3, 2 / 3, 1].forEach((f) => {
    ctx.strokeStyle = f === 1 ? "#8f2724" : "#56201e";
    ctx.beginPath();
    ctx.arc(x, y, r * f, 0, Math.PI * 2);
    ctx.stroke();
  });
  rule(ctx, x - r, y, x + r, y, "#40191a", 2);
  rule(ctx, x, y - r, x, y + r, "#40191a", 2);
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36;
    const inner = r - (i % 6 === 0 ? 20 : 9);
    rule(ctx, x + Math.sin(a) * inner, y - Math.cos(a) * inner, x + Math.sin(a) * r, y - Math.cos(a) * r, "#8f2724", 2.5);
  }
  CONTACTS.forEach((contact) => {
    const cx = x + contact.x * r;
    const cy = y - contact.y * r;
    const toLeft = contact.bearing < -0.4;
    text(ctx, contact.name, cx + (toLeft ? -24 : 24), cy + 18, {
      size: BASE,
      color: VALUE,
      weight: 700,
      align: toLeft ? "right" : "left",
    });
  });
  // You are here
  ctx.fillStyle = VALUE;
  ctx.beginPath();
  ctx.moveTo(x, y - 20);
  ctx.lineTo(x + 15, y + 16);
  ctx.lineTo(x, y + 7);
  ctx.lineTo(x - 15, y + 16);
  ctx.fill();
  text(ctx, "RADAR", 10, h - 10, { size: BASE });
};

const SHIP_OUTLINE: [number, number][] = [
  [0, -150], [14, -104], [22, -58], [96, 22], [104, 52], [100, 68], [36, 62], [32, 84], [50, 112], [48, 126], [16, 120],
];

/** What the flight screen shows. Rounded, so tiny changes do not trigger a repaint. */
export const flightReadout = { throttle: 0, velocity: 0, warp: 0, online: false };

const paintFlight: Painter = (ctx, w, h) => {
  const { throttle, velocity, warp, online } = flightReadout;
  const cx = w / 2;
  const cy = 206;

  // Shield ring closes as the engines spool
  ctx.lineWidth = 9;
  for (let i = 0; i < 4; i++) {
    const middle = -Math.PI / 2 + (i * Math.PI) / 2;
    const half = 0.42 + 0.32 * throttle;
    ctx.strokeStyle = online ? RED : DIM_RED;
    ctx.beginPath();
    ctx.arc(cx, cy, 186, middle - half, middle + half);
    ctx.stroke();
  }

  // Exhaust
  if (throttle > 0.01) {
    const length = 34 + 58 * throttle + 20 * warp;
    for (const x of [-30, 30]) {
      const g = ctx.createLinearGradient(0, cy + 104, 0, cy + 104 + length);
      g.addColorStop(0, "#fff0ec");
      g.addColorStop(0.3, HOT);
      g.addColorStop(1, "rgba(255,40,30,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx + x - 15, cy + 106);
      ctx.lineTo(cx + x + 15, cy + 106);
      ctx.lineTo(cx + x, cy + 106 + length);
      ctx.fill();
    }
  }

  ctx.beginPath();
  [...SHIP_OUTLINE, ...SHIP_OUTLINE.map(([x, y]) => [-x, y]).reverse()].forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(cx + x, cy + y);
    else ctx.lineTo(cx + x, cy + y);
  });
  ctx.closePath();
  ctx.fillStyle = `rgba(255, 50, 44, ${0.16 + throttle * 0.4})`;
  ctx.fill();
  ctx.strokeStyle = online ? HOT : DIM_RED;
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  ctx.stroke();
  rule(ctx, cx, cy - 120, cx, cy + 92, "#b83430", 3);
  rule(ctx, cx - 22, cy - 52, cx + 22, cy - 52, "#b83430", 3);
  rule(ctx, cx - 62, cy + 48, cx - 24, cy - 8, "#b83430", 3);
  rule(ctx, cx + 62, cy + 48, cx + 24, cy - 8, "#b83430", 3);

  // Side bars, filling in segments
  const bar = (x: number, level: number) => {
    const count = 14;
    for (let i = 0; i < count; i++) {
      const lit = (i + 0.5) / count < level;
      ctx.fillStyle = lit ? (i > 10 ? HOT : RED) : "#2e1211";
      ctx.fillRect(x, 388 - i * 27, 30, 20);
    }
  };
  bar(16, throttle);
  bar(w - 46, velocity);
  text(ctx, "THR", 10, h - 12, { size: BASE });
  text(ctx, `${Math.round(throttle * 100)}%`, 116, h - 12, { size: BASE, color: VALUE, weight: 700 });
  text(ctx, "VEL", w - 282, h - 12, { size: BASE });
  text(ctx, `${velocity.toFixed(2)}c`, w - 8, h - 12, { size: BASE, color: VALUE, weight: 700, align: "right" });
};

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: MISSION.timeZone });
export const sectorTime = () => clock.format(new Date());

const paintMission: Painter = (ctx, w, h) => {
  text(ctx, "CURRENT MISSION", 24, 58, { size: BASE, color: RED, weight: 700 });
  rule(ctx, 24, 80, w - 24, 80, DIM_RED);
  text(ctx, MISSION.employer, 22, 170, { size: 90, color: VALUE, weight: 700, spacing: -1 });
  text(ctx, MISSION.role, 24, 236, { size: BASE });
  rule(ctx, 24, 266, w - 24, 266);
  [
    ["SECTOR", MISSION.sector],
    ["YEARS IN", MISSION.years()],
    ["LOCAL TIME", sectorTime()],
  ].forEach(([label, value], i) => {
    const y = 330 + i * ((h - 350) / 2);
    text(ctx, label, 24, y, { size: BASE });
    text(ctx, value, w - 24, y, { size: 62, color: VALUE, weight: 700, align: "right" });
  });
};

const paintStack: Painter = (ctx, w) => {
  header(ctx, "STACK", w);
  let y = 122;
  STACK.forEach(({ group, items }) => {
    text(ctx, group, 34, y, { size: 40, color: LABEL, spacing: 2 });
    y += 16;
    let x = 34;
    items.forEach((item) => {
      ctx.font = `500 42px ${family}`;
      ctx.letterSpacing = "0px";
      const width = ctx.measureText(item).width + 26;
      if (x + width > w - 30) {
        x = 34;
        y += 60;
      }
      ctx.fillStyle = "#2c0d0c";
      ctx.fillRect(x, y, width, 50);
      ctx.fillStyle = RED;
      ctx.fillRect(x, y, 4, 50);
      text(ctx, item, x + 15, y + 39, { size: 42, color: VALUE });
      x += width + 9;
    });
    y += 96;
  });
};

const paintLog: Painter = (ctx, w, h) => {
  header(ctx, "FLIGHT LOG", w);
  const row = (h - 96) / FLIGHT_LOG.length;
  const spine = 42;
  const left = 70;
  // One size for every job line, as large as the longest of them allows
  ctx.font = `500 100px ${family}`;
  ctx.letterSpacing = "0px";
  const longest = Math.max(...FLIGHT_LOG.map(({ role, period }) => ctx.measureText(`${role} · ${period}`).width));
  const size = Math.min(44, ((w - left - 22) / longest) * 100);
  rule(ctx, spine, 96 + row * 0.4, spine, 96 + row * (FLIGHT_LOG.length - 0.6), "#8f2724", 4);
  FLIGHT_LOG.forEach(({ company, role, period }, i) => {
    const y = 96 + row * i;
    const current = i === 0;
    if (i > 0) rule(ctx, left, y, w - 34, y, LINE, 2);
    ctx.beginPath();
    ctx.arc(spine, y + row * 0.4, current ? 15 : 10, 0, Math.PI * 2);
    ctx.fillStyle = current ? VALUE : "#1a0707";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = RED;
    ctx.stroke();
    text(ctx, company, left, y + row * 0.46, { size: 46, color: VALUE, weight: 700 });
    text(ctx, `${role} · ${period}`, left, y + row * 0.84, { size, color: current ? HOT : LABEL });
  });
};

/** Which status lights are lit. Set from the real flight state each frame. */
export const statusLights = [
  { label: "POWER", lit: false },
  { label: "ENGINES", lit: false },
  { label: "NAV", lit: false },
  { label: "WARP", lit: false },
];

const paintStatus: Painter = (ctx, w, h) => {
  const gap = 12;
  const width = (w - gap * (statusLights.length - 1)) / statusLights.length;
  statusLights.forEach(({ label, lit }, i) => {
    const x = i * (width + gap);
    ctx.fillStyle = lit ? "#e02d29" : "#1c0908";
    ctx.fillRect(x, 0, width, h);
    ctx.strokeStyle = lit ? "#ff9b8c" : "#54201e";
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, 2, width - 4, h - 4);
    text(ctx, label, x + width / 2, h / 2 + 19, {
      size: BASE,
      color: lit ? "#ffffff" : "#a06a66",
      weight: 700,
      align: "center",
      spacing: 5,
    });
  });
};

const TAPE = { from: -80, to: 80, span: 0.42 };
export const TAPE_DEGREES = TAPE.to - TAPE.from;

const paintTape: Painter = (ctx, w, h) => {
  for (let deg = TAPE.from; deg <= TAPE.to; deg += 2) {
    const x = ((deg - TAPE.from) / TAPE_DEGREES) * w;
    const major = deg % 10 === 0;
    rule(ctx, x, 0, x, major ? 15 : 9, major ? HOT : DIM_RED, major ? 4 : 3);
    if (major) {
      const label = String((deg + 360) % 360).padStart(3, "0");
      text(ctx, label, x, h - 9, { size: BASE, color: deg === 0 ? VALUE : LABEL, weight: 700, align: "center" });
    }
  }
};

/** Every screen in the cockpit. Sizes are in metres, and 1970 canvas pixels make one metre on the centre panel. */
export function createScreens(scale: number) {
  return {
    status: new Screen({ width: 0.9, height: 0.036, pixels: [1773, 71], paint: paintStatus, order: 0 }, scale),
    flight: new Screen({ width: 0.284, height: 0.26, pixels: [560, 512], paint: paintFlight, order: 0.2 }, scale),
    radar: new Screen({ width: 0.284, height: 0.26, pixels: [560, 512], paint: paintRadar, order: 0.34, radar: true }, scale),
    mission: new Screen({ width: 0.31, height: 0.26, pixels: [611, 512], paint: paintMission, order: 0.48 }, scale),
    tape: new Screen({ width: 0.56, height: 0.037, pixels: [2626, 73], paint: paintTape, order: 0.58, span: TAPE.span }, scale),
    stack: new Screen({ width: 0.52, height: 0.34, pixels: [1024, 670], paint: paintStack, order: 0.66 }, scale),
    log: new Screen({ width: 0.52, height: 0.34, pixels: [1024, 670], paint: paintLog, order: 0.78 }, scale),
  };
}

export type Screens = ReturnType<typeof createScreens>;
