import type { Scene } from "./choreography";
import { PALETTE, type PaletteKey } from "./palette";
import { FRAGMENT, VERTEX } from "./shaders/main";

const UNIFORMS = [
  "uRes", "uScale", "uTime", "uDetail", "uStar", "uSurface", "uGlow", "uTotality",
  "uBody", "uBodyInfo", "uBodyLow", "uBodyMid", "uBodyHigh", "uBodyAir", "uSpot",
  "uVoid", "uDeep", "uMid", "uHot", "uCore", "uCorona",
] as const;

const SHADER_COLORS: [(typeof UNIFORMS)[number], PaletteKey][] = [
  ["uVoid", "void"], ["uDeep", "deep"], ["uMid", "mid"],
  ["uHot", "hot"], ["uCore", "core"], ["uCorona", "corona"],
];

export type Spot = { x: number; y: number; r: number; strength: number };

export type Renderer = {
  /** Poll this: the shader compiles in the background. */
  status: () => "compiling" | "ready" | "failed";
  resize: (width: number, height: number, scale: number) => void;
  draw: (scene: Scene, spot: Spot, time: number, detail: number) => void;
  dispose: () => void;
};

export function createRenderer(canvas: HTMLCanvasElement): Renderer | null {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
  });
  if (!gl) return null;

  const program = gl.createProgram();
  const shaders = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const).map(
    ([type, source]) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      return shader;
    },
  );
  gl.linkProgram(program);

  // Lets the driver compile off the main thread where it can.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const u = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  let state: "compiling" | "ready" | "failed" = "compiling";
  let scale = 1;
  let height = 0;

  function status() {
    if (state !== "compiling") return state;
    if (parallel && !gl!.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return state;
    if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) {
      if (!gl!.isContextLost()) {
        console.error("Star shader failed:", shaders.map((s) => gl!.getShaderInfoLog(s)).join("\n"));
      }
      return (state = "failed");
    }
    gl!.useProgram(program);
    for (const name of UNIFORMS) u[name] = gl!.getUniformLocation(program, name);
    for (const [name, key] of SHADER_COLORS) gl!.uniform3fv(u[name], PALETTE[key]);
    return (state = "ready");
  }

  return {
    status,
    resize(width, h, s) {
      scale = s;
      height = h;
      canvas.width = Math.max(1, Math.round(width * s));
      canvas.height = Math.max(1, Math.round(h * s));
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(scene, spot, time, detail) {
      const { star, body } = scene;
      const flip = (y: number) => (height - y) * scale;
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uScale, scale);
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uDetail, detail);
      gl.uniform3f(u.uStar, star.x * scale, flip(star.y), star.r * scale);
      gl.uniform1f(u.uSurface, scene.surface);
      gl.uniform1f(u.uGlow, scene.glow);
      gl.uniform1f(u.uTotality, scene.totality);
      gl.uniform4f(u.uBody, body.x * scale, flip(body.y), body.r * scale, body.alpha);
      gl.uniform4f(u.uBodyInfo, body.look.surface, body.look.ring, body.look.tilt, body.seed);
      gl.uniform3fv(u.uBodyLow, body.look.low);
      gl.uniform3fv(u.uBodyMid, body.look.mid);
      gl.uniform3fv(u.uBodyHigh, body.look.high);
      gl.uniform3fv(u.uBodyAir, body.look.air);
      gl.uniform4f(u.uSpot, spot.x * scale, flip(spot.y), Math.max(1, spot.r * scale), spot.strength);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      shaders.forEach((s) => gl.deleteShader(s));
      gl.deleteProgram(program);
    },
  };
}
