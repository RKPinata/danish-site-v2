import * as THREE from "three";

/** Unit vector from the pilot to the sun. Matches where the space scene draws it. */
export const SUN_DIRECTION = new THREE.Vector3(0, 0.15, -1).normalize();

export const TINT = {
  hull: "#33201f",
  panel: "#231616",
  deep: "#0d0708",
  edge: "#59403d",
  pad: "#171011",
  steel: "#8c7471",
  red: "#a01a1a",
};

function canvasTexture(size: number, paint: (ctx: CanvasRenderingContext2D) => void, repeatPerMetre: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  // Mirrored, so the painted wear needs no matching edges
  texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
  texture.repeat.set(repeatPerMetre, repeatPerMetre);
  texture.anisotropy = 4;
  return texture;
}

/** Small repeatable generator, so the wear marks are the same on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Worn paint: fine grain, hairline scratches, a few smudges. */
function paintWornMetal(ctx: CanvasRenderingContext2D) {
  const random = seeded(7);
  const { width: s } = ctx.canvas;
  ctx.fillStyle = "#a6a6a6";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [random() * s, random() * s, 20 + random() * 60];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, random() > 0.5 ? "rgba(255,255,255,0.13)" : "rgba(0,0,0,0.15)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = `rgba(${random() > 0.5 ? "255,255,255" : "0,0,0"},${random() * 0.13})`;
    ctx.fillRect(random() * s, random() * s, 1.3, 1.3);
  }
  for (let i = 0; i < 46; i++) {
    const [x, y, a, l] = [random() * s, random() * s, random() * 0.9 - 0.45, 8 + random() * 44];
    ctx.strokeStyle = `rgba(255,255,255,${0.08 + random() * 0.3})`;
    ctx.lineWidth = 0.5 + random() * 0.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
}

/** Leather grain for the padded glare shield. */
function paintLeather(ctx: CanvasRenderingContext2D) {
  const random = seeded(23);
  const { width: s } = ctx.canvas;
  ctx.fillStyle = "#555";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 1500; i++) {
    const [x, y, r] = [random() * s, random() * s, 3 + random() * 5];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(210,210,210,0.55)");
    g.addColorStop(1, "rgba(30,30,30,0.16)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** What the metal reflects: the sun ahead, a dim sky, and red light rising from the screens. */
function buildReflections(gl: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const add = (geometry: THREE.BufferGeometry, color: THREE.Color, position: THREE.Vector3) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    mesh.position.copy(position);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  add(new THREE.SphereGeometry(20, 16, 12), new THREE.Color(0.05, 0.022, 0.022), new THREE.Vector3());
  add(new THREE.CircleGeometry(1.1, 24), new THREE.Color(9, 7, 5.6), SUN_DIRECTION.clone().multiplyScalar(10));
  add(new THREE.CircleGeometry(4, 24), new THREE.Color(0.9, 0.35, 0.26), SUN_DIRECTION.clone().multiplyScalar(11));
  add(new THREE.PlaneGeometry(7, 2), new THREE.Color(0.7, 0.06, 0.05), new THREE.Vector3(0, -6, -6));
  add(new THREE.PlaneGeometry(1.2, 9), new THREE.Color(0.4, 0.04, 0.033), new THREE.Vector3(9, 1, 1));
  add(new THREE.PlaneGeometry(1.2, 9), new THREE.Color(0.4, 0.04, 0.033), new THREE.Vector3(-9, 1, 1));
  add(new THREE.PlaneGeometry(5, 0.7), new THREE.Color(0.6, 0.3, 0.27), new THREE.Vector3(0, 9, 3));
  const generator = new THREE.PMREMGenerator(gl);
  const target = generator.fromScene(scene, 0.02);
  generator.dispose();
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      (object.material as THREE.Material).dispose();
    }
  });
  return target;
}

export function createMaterials(gl: THREE.WebGLRenderer) {
  const reflections = buildReflections(gl);
  const worn = canvasTexture(512, paintWornMetal, 2.2);
  const leather = canvasTexture(256, paintLeather, 7);
  const shared = { vertexColors: true, side: THREE.DoubleSide, envMap: reflections.texture } as const;

  const metal = new THREE.MeshStandardMaterial({
    ...shared,
    metalness: 0.72,
    roughness: 1,
    roughnessMap: worn,
    bumpMap: worn,
    bumpScale: 0.35,
  });
  const padding = new THREE.MeshStandardMaterial({
    ...shared,
    metalness: 0,
    roughness: 0.62,
    bumpMap: leather,
    bumpScale: 1.6,
  });
  const chrome = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    envMap: reflections.texture,
    color: TINT.steel,
    metalness: 1,
    roughness: 0.3,
  });
  const stitching = new THREE.MeshStandardMaterial({ color: "#d32a2a", roughness: 0.7, emissive: "#3a0505" });

  return {
    metal,
    padding,
    chrome,
    stitching,
    /** Reflections dim with the cabin lights, but the sun always leaves some. */
    setCabinLight(level: number) {
      metal.envMapIntensity = 0.35 + level * 0.65;
      padding.envMapIntensity = 0.12 + level * 0.2;
      chrome.envMapIntensity = 0.4 + level * 0.8;
    },
    dispose() {
      [metal, padding, chrome, stitching, worn, leather, reflections].forEach((resource) => resource.dispose());
    },
  };
}

/** Canopy glass: barely there. Red from the screens low down, and a few sun-caught streaks. */
export function createGlassMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uPower: { value: 0 }, uSteer: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uPower, uSteer;
      varying vec2 vUv;
      float band(float x, float at, float width) { return 1.0 - smoothstep(0.0, width, abs(x - at)); }
      void main() {
        float low = pow(max(1.0 - vUv.y, 0.0), 9.0);
        float d = vUv.x * 1.5 + vUv.y * 0.9 + uSteer * 0.12;
        float streaks = band(d, 0.52, 0.16) * 0.8 + band(d, 0.72, 0.035) + band(d, 1.78, 0.2) * 0.7 + band(d, 1.99, 0.03);
        vec3 color = vec3(0.022, 0.0015, 0.001) * low * uPower + vec3(0.0042, 0.003, 0.0028) * streaks * smoothstep(0.02, 0.5, vUv.y);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export type ShipMaterials = ReturnType<typeof createMaterials>;

/** Light strips set into the frame. Pulses run towards the nose as the engines spool. */
export function createStripMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uLevel: { value: 0 }, uPhase: { value: 0 }, uThrust: { value: 0 }, uWarp: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLevel, uPhase, uThrust, uWarp;
      varying vec2 vUv;
      void main() {
        float pulse = pow(max(0.5 + 0.5 * cos(6.2832 * (vUv.x * 3.0 + uPhase)), 0.0), 6.0);
        float glow = 5.0 + pulse * uThrust * 3.0 + uWarp * 2.6;
        vec3 color = mix(vec3(1.0, 0.0085, 0.006), vec3(1.0, 0.13, 0.09), clamp(pulse * uThrust * 0.5 + uWarp * 0.55, 0.0, 1.0));
        gl_FragColor = vec4(color * glow * uLevel + vec3(0.02, 0.003, 0.003), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
