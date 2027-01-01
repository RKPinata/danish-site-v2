import * as THREE from "three";
import { Batch, box, curve, instances, pose, range, type Vec3 } from "./geometry";
import { TINT, type ShipMaterials } from "./materials";
import { CENTRE_PANEL, SIDE_PANEL } from "./structure";

const THROTTLE_BASE = pose([0.566, -0.575, -1.055], [-0.4, -0.3, 0]);
const SWITCH_BASE = pose([-0.566, -0.575, -1.055], [-0.4, 0.3, 0]);
const YOKE_PIVOT: Vec3 = [0, -0.56, -0.66];

/** Lever travel in radians: pulled back at idle, pushed to the nose at full thrust. */
const LEVER = { idle: 0.62, full: -0.5 };
const YOKE_TURN = 0.42;

/** Small lit buttons. Brightness follows cabin power, so they come on with the screens. */
function litButtons(matrices: THREE.Matrix4[], size: [number, number, number]) {
  const material = new THREE.MeshBasicMaterial({ toneMapped: false });
  const mesh = instances(box(...size, 0.002, 1), material, matrices);
  const on = new THREE.Color(2.6, 0.045, 0.03);
  const pale = new THREE.Color(1.15, 0.62, 0.54);
  const off = new THREE.Color(0.1, 0.009, 0.008);
  matrices.forEach((_, i) => mesh.setColorAt(i, i % 7 === 3 ? pale : i % 3 === 1 ? off : on));
  return { mesh, material };
}

export function buildControls(materials: ShipMaterials) {
  const group = new THREE.Group();
  const metal = new Batch();
  const toggles: THREE.Matrix4[] = [];
  const buttons: THREE.Matrix4[] = [];
  const knobs: THREE.Matrix4[] = [];

  /* ── Throttle quadrant ── */
  metal.add(box(0.088, 0.27, 0.05, 0.012).translate(0, 0, -0.025), TINT.panel, THROTTLE_BASE);
  metal.add(box(0.02, 0.2, 0.01, 0.004).translate(0, 0, 0.002), "#050202", THROTTLE_BASE);
  for (const y of range(-0.09, 0.09, 8)) {
    for (const x of [-0.026, 0.026]) metal.add(box(0.014, 0.0035, 0.003, 0.001, 1).translate(x, y, 0.002), TINT.steel, THROTTLE_BASE);
  }
  const lever = new THREE.Group();
  const leverParts = new Batch()
    .add(box(0.016, 0.016, 0.13, 0.005).translate(0, 0, 0.065), TINT.steel)
    .add(new THREE.CapsuleGeometry(0.018, 0.036, 6, 16).rotateZ(Math.PI / 2).translate(0, 0, 0.145), TINT.pad)
    .add(new THREE.CylinderGeometry(0.0192, 0.0192, 0.008, 20).rotateZ(Math.PI / 2).translate(-0.014, 0, 0.145), TINT.red)
    .add(new THREE.CylinderGeometry(0.0192, 0.0192, 0.008, 20).rotateZ(Math.PI / 2).translate(0.014, 0, 0.145), TINT.red)
    .build(materials.metal);
  lever.add(leverParts);
  const throttle = new THREE.Group();
  throttle.applyMatrix4(THROTTLE_BASE);
  throttle.add(lever);
  lever.position.z = -0.02;

  /* ── Switch bank, opposite the throttle ── */
  metal.add(box(0.088, 0.27, 0.05, 0.012).translate(0, 0, -0.025), TINT.panel, SWITCH_BASE);
  for (const y of [0.095, 0.045]) {
    for (const x of [-0.025, 0, 0.025]) toggles.push(SWITCH_BASE.clone().multiply(pose([x, y, 0], [(x + y) * 40 % 1 > 0.4 ? 0.4 : -0.4, 0, 0])));
  }
  for (const y of [0.0, -0.032]) {
    for (const x of [-0.025, 0, 0.025]) buttons.push(SWITCH_BASE.clone().multiply(pose([x, y, 0.004])));
  }
  for (const x of [0]) knobs.push(SWITCH_BASE.clone().multiply(pose([x, -0.088, 0.012], [Math.PI / 2, x * 30, 0])));

  /* ── Panel switches ── */
  for (const x of range(0.345, 0.46, 3)) {
    buttons.push(CENTRE_PANEL.clone().multiply(pose([x, -0.196, 0.004])));
    buttons.push(CENTRE_PANEL.clone().multiply(pose([-x, -0.196, 0.004])));
  }
  for (const x of range(-0.3, 0.3, 11)) toggles.push(CENTRE_PANEL.clone().multiply(pose([x, -0.25, 0], [Math.round(x * 50) % 3 ? 0.4 : -0.4, 0, 0])));
  for (const panel of Object.values(SIDE_PANEL)) {
    for (const x of range(-0.24, -0.06, 5)) {
      buttons.push(panel.clone().multiply(pose([x, 0.199, 0.004])));
      buttons.push(panel.clone().multiply(pose([-x, 0.199, 0.004])));
    }
  }

  /* ── Pedestal and overhead, mostly for phones ── */
  const pedestal = pose([0, -0.784, -0.8], [0.32 - Math.PI / 2, 0, 0]);
  for (const y of [0.1, 0.05, 0, -0.05]) {
    for (const x of range(-0.2, 0.2, 7)) {
      const at = pedestal.clone().multiply(pose([x, y, 0]));
      if (y === 0.05 || y === -0.05) buttons.push(at);
      else toggles.push(at.multiply(pose([0, 0, 0], [Math.round((x + y) * 100) % 2 ? 0.4 : -0.4, 0, 0])));
    }
  }
  const overhead = pose([0, 1.079, -1.0], [Math.PI / 2 - 0.14, 0, 0]);
  for (const y of range(-0.12, 0.12, 4)) {
    for (const x of range(-0.26, 0.26, 9)) {
      const at = overhead.clone().multiply(pose([x, y, 0]));
      if (Math.abs(y) < 0.07) toggles.push(at.multiply(pose([0, 0, 0], [Math.round(x * 60) % 2 ? 0.4 : -0.4, 0, 0])));
      else buttons.push(at);
    }
  }

  /* ── Control yoke: turns with the cursor ── */
  const yoke = new THREE.Group();
  yoke.position.set(...YOKE_PIVOT);
  yoke.rotation.x = -0.42;
  const wheel = new THREE.Group();
  yoke.add(wheel);
  const yokeParts = new Batch();
  yokeParts.add(box(0.13, 0.075, 0.045, 0.016, 3), TINT.panel);
  yokeParts.add(box(0.085, 0.036, 0.012, 0.005).translate(0, 0.004, 0.024), TINT.deep);
  const yokePads = new Batch();
  for (const side of [1, -1]) {
    const arm: Vec3[] = [[side * 0.05, 0, 0], [side * 0.11, -0.012, 0.002], [side * 0.158, 0.004, 0.006]];
    yokeParts.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve(arm)), 16, 0.0135, 10), TINT.edge);
    const grip: Vec3[] = [[side * 0.156, -0.05, 0.01], [side * 0.163, -0.01, 0.007], [side * 0.166, 0.035, 0.0], [side * 0.158, 0.075, -0.012]];
    yokePads.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve(grip)), 22, 0.0195, 14), TINT.pad);
    yokeParts.add(new THREE.SphereGeometry(0.0205, 16, 12).scale(1, 0.75, 1).translate(side * 0.157, 0.083, -0.014), TINT.edge);
    yokeParts.add(new THREE.CylinderGeometry(0.021, 0.021, 0.008, 18).rotateZ(side * 0.02).translate(side * 0.1645, 0.056, -0.006), TINT.red);
  }
  const yokeButtons = litButtons([pose([-0.157, 0.092, 0.0], [-0.6, 0, 0]), pose([0.157, 0.092, 0.0], [-0.6, 0, 0]), pose([0.02, 0.004, 0.031]), pose([-0.02, 0.004, 0.031])], [0.011, 0.011, 0.006]);
  wheel.add(yokeParts.build(materials.metal), yokePads.build(materials.padding), yokeButtons.mesh);

  // Column: fixed, and leaning away under the panel so it never crosses the heading tape
  metal.add(new THREE.CylinderGeometry(0.026, 0.034, 0.34, 20), TINT.hull, pose([0, -0.69, -0.75], [0.62, 0, 0]));

  /* ── Repeated small parts ── */
  const toggle = new Batch()
    .add(new THREE.CylinderGeometry(0.0085, 0.0095, 0.005, 6).rotateX(Math.PI / 2), TINT.edge)
    .add(new THREE.CapsuleGeometry(0.0032, 0.018, 3, 8).rotateX(Math.PI / 2).translate(0, 0, 0.012), TINT.steel)
    .build(materials.metal);
  const knob = new Batch()
    .add(new THREE.CylinderGeometry(0.02, 0.022, 0.022, 18), TINT.pad)
    .add(box(0.003, 0.003, 0.016, 0.001, 1).translate(0, 0.0115, -0.01), "#ffd9d2")
    .build(materials.metal);
  const lit = litButtons(buttons, [0.02, 0.013, 0.008]);

  group.add(
    metal.build(materials.metal),
    throttle,
    yoke,
    instances(toggle.geometry, materials.metal, toggles),
    instances(knob.geometry, materials.metal, knobs),
    lit.mesh,
  );

  return {
    group,
    update(thrust: number, steer: number, power: number) {
      lever.rotation.x = LEVER.idle + (LEVER.full - LEVER.idle) * thrust;
      wheel.rotation.z = -steer * YOKE_TURN;
      lit.material.color.setScalar(0.05 + power * 0.95);
      yokeButtons.material.color.copy(lit.material.color);
    },
  };
}
