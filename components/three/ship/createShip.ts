import * as THREE from "three";
import { createGlassMaterial, createMaterials, createStripMaterial, SUN_DIRECTION } from "./materials";
import { buildControls } from "./controls";
import { createScreens, flightReadout, loadScreenFont, sectorTime, statusLights, TAPE_DEGREES, type Screen } from "./screens";
import { buildStructure, CENTRE_PANEL, CENTRE_SLOTS, SCREEN_RECESS, SIDE_PANEL } from "./structure";

/** Cursor at the edge of the window reads as this many degrees off course. */
const HEADING_RANGE = 32;
const SWEEP_SECONDS = 4.5;
const SCREEN_FPS = 30;
const SUNLIGHT = 2.5;
/** How long each screen takes to warm up, as a share of the power ramp. */
const WARM_UP = 0.22;
/** Where the cockpit goes as you leave it: back past your shoulders, and down. */
const EXIT = { back: 2.1, down: 0.55 };

const { clamp, smoothstep } = THREE.MathUtils;

export type ShipInput = {
  time: number;
  delta: number;
  power: number;
  thrust: number;
  warp: number;
  ship: number;
  steer: number;
  reducedMotion: boolean;
};

/** Cheap repeatable noise, for flicker. */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Builds the whole cockpit. World space, metres, pilot's eye at the origin looking down -z.
 * Plain three.js, so the React component only has to mount it and pass the flight state in.
 */
export function createShip(gl: THREE.WebGLRenderer, compact: boolean) {
  const root = new THREE.Group();
  const materials = createMaterials(gl);
  const stripMaterial = createStripMaterial();
  const glassMaterial = createGlassMaterial();
  const controls = buildControls(materials);
  const screens = createScreens(compact ? 0.55 : 1);
  const all: Screen[] = Object.values(screens);
  root.add(buildStructure(materials, stripMaterial, glassMaterial), controls.group);

  for (const name of ["status", "radar", "flight", "mission", "tape"] as const) {
    const [x, y] = CENTRE_SLOTS[name];
    screens[name].mesh.position.set(x, y, -SCREEN_RECESS);
    screens[name].mesh.applyMatrix4(CENTRE_PANEL);
  }
  for (const [screen, panel] of [[screens.stack, SIDE_PANEL.left], [screens.log, SIDE_PANEL.right]] as const) {
    screen.mesh.position.set(0, 0, -SCREEN_RECESS);
    screen.mesh.applyMatrix4(panel);
  }
  root.add(...all.map((screen) => screen.mesh));

  // Fixed needle over the heading tape
  const needle = new THREE.Mesh(new THREE.PlaneGeometry(0.003, 0.04), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.2, 0.15), toneMapped: false }));
  needle.position.set(0, CENTRE_SLOTS.tape[1], -SCREEN_RECESS + 0.003);
  needle.applyMatrix4(CENTRE_PANEL);
  root.add(needle);

  /* ── Light ── */
  const sun = new THREE.DirectionalLight("#ffe3d2", SUNLIGHT);
  sun.position.copy(SUN_DIRECTION).multiplyScalar(5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(compact ? 1024 : 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.006;
  Object.assign(sun.shadow.camera, { left: -2.3, right: 2.3, top: 1.5, bottom: -1.5, near: 1, far: 8 });
  const cabin = [
    { at: [0, -0.34, -0.8], strength: 0.3 },
    { at: [-0.76, -0.27, -0.8], strength: 0.26 },
    { at: [0.76, -0.27, -0.8], strength: 0.26 },
    { at: [0, 0.72, -1.02], strength: 0.3 },
  ].map(({ at, strength }) => {
    const light = new THREE.PointLight("#ff2a20", 0, 3, 2);
    light.position.set(at[0], at[1], at[2]);
    root.add(light);
    return { light, strength };
  });
  root.add(sun, sun.target);

  // The ship never changes shape, so its shadows are drawn once and again only while it leaves
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;

  let sinceScreens = 1;
  let phase = 0;
  let lastLeaving = 0;
  let disposed = false;
  loadScreenFont().catch(() => {}).then(() => {
    if (!disposed) all.forEach((screen) => screen.invalidate());
  });

  function drawScreens(power: number, thrust: number, warp: number) {
    statusLights[0].lit = power > 0.12;
    statusLights[1].lit = thrust > 0.02;
    statusLights[2].lit = power > 0.95;
    statusLights[3].lit = warp > 0.05;
    screens.status.show(statusLights.map(({ lit }) => lit).join());

    flightReadout.throttle = Math.round(thrust * 100) / 100;
    flightReadout.warp = Math.round(warp * 50) / 50;
    flightReadout.velocity = Math.round((thrust * 0.3 + warp * 0.7) * 100) / 100;
    flightReadout.online = power > 0.3;
    screens.flight.show(Object.values(flightReadout).join());

    screens.mission.show(sectorTime());
    screens.radar.show("static");
    screens.tape.show("static");
    screens.stack.show("static");
    screens.log.show("static");
  }

  return {
    root,

    update({ time, delta, power, thrust, warp, ship, steer, reducedMotion }: ShipInput) {
      const leaving = smoothstep(1 - ship, 0, 1);
      if (leaving !== lastLeaving) {
        lastLeaving = leaving;
        gl.shadowMap.needsUpdate = true;
      }
      root.visible = ship > 0.001;
      if (!root.visible) return;

      // Structural vibration: a few sines that never line up, a couple of millimetres at most
      const shake = reducedMotion ? 0 : thrust * 0.0022 + warp * 0.0016;
      root.position.set(
        shake * (Math.sin(time * 71) + Math.sin(time * 43.3)),
        shake * (Math.sin(time * 83.7) + Math.sin(time * 57.1)) - leaving * EXIT.down,
        leaving * EXIT.back,
      );
      root.rotation.z = shake * 0.5 * Math.sin(time * 37.7);

      for (const screen of all) {
        const warm = clamp((power - screen.order * (1 - WARM_UP)) / WARM_UP, 0, 1);
        const stutter = warm > 0 && warm < 1 && !reducedMotion && hash(Math.floor(time * 24) + screen.order * 50) > 0.25 + warm * 0.7 ? 0.25 : 1;
        screen.uniforms.uPower.value = warm * stutter;
        screen.uniforms.uTime.value = reducedMotion ? 0 : time;
      }
      screens.radar.uniforms.uSweep.value = reducedMotion ? 0.9 : ((time / SWEEP_SECONDS) * Math.PI * 2) % (Math.PI * 2);
      screens.tape.uniforms.uShift.value = (steer * HEADING_RANGE) / TAPE_DEGREES;
      needle.visible = screens.tape.uniforms.uPower.value > 0.6;

      sinceScreens += delta;
      if (sinceScreens > 1 / SCREEN_FPS) {
        sinceScreens = 0;
        drawScreens(power, thrust, warp);
      }

      const surge = warp * 1.1 + thrust * 0.35 + (reducedMotion ? 0 : warp * 0.25 * Math.sin(time * 19));
      sun.intensity = SUNLIGHT * (1 + warp * 0.9);
      cabin.forEach(({ light, strength }) => {
        light.intensity = strength * power * (1 + surge);
      });
      materials.setCabinLight(power);

      if (!reducedMotion) phase += delta * (0.12 + thrust * 1.1 + warp * 1.6);
      stripMaterial.uniforms.uLevel.value = smoothstep(power, 0.05, 0.6);
      stripMaterial.uniforms.uPhase.value = phase;
      stripMaterial.uniforms.uThrust.value = thrust;
      stripMaterial.uniforms.uWarp.value = warp;
      glassMaterial.uniforms.uPower.value = power * (1 + warp);
      glassMaterial.uniforms.uSteer.value = steer;
      controls.update(thrust, steer, power);
    },

    dispose() {
      disposed = true;
      all.forEach((screen) => screen.dispose());
      root.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) object.dispose();
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          (object.material as THREE.Material).dispose();
        }
      });
      sun.dispose();
      materials.dispose();
      stripMaterial.dispose();
      glassMaterial.dispose();
    },
  };
}
