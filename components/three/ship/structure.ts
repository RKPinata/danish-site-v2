import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Batch, beam, bezel, box, curve, instances, mirrored, pose, range, surface, type Vec3 } from "./geometry";
import { TINT, type ShipMaterials } from "./materials";

const SIDES = [1, -1] as const;

/** Where each instrument panel sits. Screens and switches are placed relative to these. */
export const CENTRE_PANEL = pose([0, -0.475, -1.08], [-0.42, 0, 0], 0.95);
export const SIDE_PANEL = {
  right: pose([0.95, -0.472, -1.06], [-0.42, -0.45, 0.04]),
  left: pose([-0.95, -0.472, -1.06], [-0.42, 0.45, -0.04]),
};

/** Screen openings on the centre panel, in panel space: x, y, width, height */
export const CENTRE_SLOTS = {
  status: [0, 0.124, 0.9, 0.036],
  radar: [-0.306, -0.032, 0.284, 0.26],
  flight: [0, -0.032, 0.284, 0.26],
  mission: [0.319, -0.032, 0.31, 0.26],
  tape: [0, -0.196, 0.56, 0.037],
} satisfies Record<string, [number, number, number, number]>;

const PLATE_DEPTH = 0.03;
/** Screens sit this far behind the front of their plate. */
export const SCREEN_RECESS = 0.014;

function rectHole(x: number, y: number, w: number, h: number) {
  const hole = new THREE.Path();
  hole.moveTo(x - w / 2, y - h / 2);
  hole.lineTo(x + w / 2, y - h / 2);
  hole.lineTo(x + w / 2, y + h / 2);
  hole.lineTo(x - w / 2, y + h / 2);
  hole.closePath();
  return hole;
}

/** A panel with real openings. Its front face sits at z = 0. */
function plate(outline: [number, number][], holes: [number, number, number, number][]) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  holes.forEach((hole) => shape.holes.push(rectHole(...hole)));
  return new THREE.ExtrudeGeometry(shape, {
    depth: PLATE_DEPTH - 0.005,
    bevelThickness: 0.005,
    // Keep this small: bevels of neighbouring openings must not meet, or the face fills in
    bevelSize: 0.0015,
    bevelOffset: -0.0015,
    bevelSegments: 2,
  }).translate(0, 0, -PLATE_DEPTH);
}

const GLARE = { halfWidth: 0.575, droop: 0.115 };
const glareDroop = (u: number) => Math.abs(u) ** 5 * GLARE.droop;

/** Padded glare shield over the centre panel: bulges forward, and droops at both ends. */
function glareShield() {
  const halfWidth = GLARE.halfWidth;
  const profile: [number, number][] = [
    // share of the way from far edge to near lip, height above the crown line
    [0, -0.16], [0, -0.03], [0.015, -0.012], [0.05, 0], [0.3, 0.02], [0.6, 0.042], [0.86, 0.06], [0.94, 0.063],
    [0.98, 0.058], [1, 0.045], [0.995, 0.033], [0.97, 0.025], [0.9, 0.021], [0.7, 0.01],
  ];
  return surface(range(-1, 1, 48), profile.length, (u, v) => {
    const [along, rise] = profile[v];
    const droop = glareDroop(u);
    const far = -1.5 + u * u * 0.1;
    const near = -1.045 + u * u * 0.015;
    return new THREE.Vector3(u * halfWidth, -0.336 - droop + rise, far + (near - far) * along);
  });
}

const DASH_PATH = new THREE.CatmullRomCurve3(
  ([[-1.98, 0.3], [-1.95, -0.45], [-1.68, -1.0], [-1.28, -1.36], [-0.75, -1.53], [0, -1.56],
    [0.75, -1.53], [1.28, -1.36], [1.68, -1.0], [1.95, -0.45], [1.98, 0.3]] as const).map(([x, z]) => new THREE.Vector3(x, 0, z)),
);

/** Point on the dashboard: `out` metres towards the pilot, `rise` metres above its top edge. */
function dashPoint(t: number, out: number, rise: number) {
  const point = DASH_PATH.getPoint(t);
  const tangent = DASH_PATH.getTangent(t);
  const top = -(0.1 + 0.2 * Math.max(0, -point.z));
  return new THREE.Vector3(point.x + tangent.z * -out, top + rise, point.z + tangent.x * out);
}

const DASH_TOP: [number, number][] = [
  [-0.05, -0.5], [-0.05, -0.03], [-0.045, -0.012], [-0.03, 0], [0, 0.004], [0.09, 0.006],
  [0.09, 0.006], [0.1, -0.006], [0.1, -0.006], [0.25, 0.004], [0.25, 0.004], [0.27, -0.004], [0.28, -0.025],
  [0.28, -0.025], [0.25, -0.12],
];
/** Face and floor. Warp widens the view, so these run deep. */
const DASH_BASE: [number, number][] = [[0.25, -0.12], [0.5, -0.95], [0.5, -0.95], [1.1, -1.35]];

/** The wraparound dashboard: a rolled top edge and flat shelf, or the face below it. */
function dashboard(profile: [number, number][]) {
  return surface(range(0, 1, 90), profile.length, (t, v) => dashPoint(t, ...profile[v]));
}

const PILLAR: Vec3[] = [[0.53, -0.47, -1.56], [0.8, 0.14, -1.45], [1.06, 0.66, -1.3], [1.215, 0.955, -1.2]];
const REAR_PILLAR: Vec3[] = [[1.98, -0.4, -0.92], [1.97, 0, -0.945], [1.92, 0.33, -0.94], [1.86, 0.57, -0.925]];
const HEADER: Vec3[] = [[-2.1, 0.44, -0.72], [-1.62, 0.79, -1.1], [-0.85, 1.0, -1.36], [0, 1.05, -1.43], [0.85, 1.0, -1.36], [1.62, 0.79, -1.1], [2.1, 0.44, -0.72]];

/** Cross-sections: x towards the middle of the window, y out towards space. */
const PILLAR_SECTION: [number, number][] = [
  [-0.085, -0.05], [-0.07, -0.062], [0.052, -0.062],
  [0.066, -0.048], [0.036, 0.075], [-0.07, 0.075],
];
/** Dark inlay down the face of each pillar. */
const PILLAR_INLAY: [number, number][] = [[-0.036, -0.0632], [0.014, -0.0632]];
const HEADER_SECTION: [number, number][] = [
  [-0.2, -0.1], [-0.08, -0.1], [-0.072, -0.088], [-0.03, -0.088], [-0.022, -0.1], [0.042, -0.1], [0.06, -0.082], [0.03, 0.09], [-0.2, 0.09],
];

function up(y = 1) {
  return new THREE.Vector3(0, y, 0);
}

/** Thin strip of light that sits proud of a beam's inner corner. */
function strip(path: THREE.Vector3[], inward: THREE.Vector3, x: number, y: number, size = 0.006) {
  return beam(path, inward, [[x, y], [x + size, y + size * 0.4], [x + size * 0.8, y + size * 1.6], [x - size * 0.2, y + size]]);
}

/** Cabin roof, from the header back over the seat. Only seen when warp widens the view. */
function roof() {
  const edge = curve(HEADER, 44);
  const rows: Vec3[] = [[1, 0.17, 0.06], [0.97, 0.27, 0.35], [0.9, 0.3, 1.9]];
  return surface(range(0, 44, 44), rows.length, (i, v) => {
    const [narrow, rise, back] = rows[v];
    return new THREE.Vector3(edge[i].x * narrow, edge[i].y + rise, edge[i].z + back);
  });
}

/** Top of the projector that throws the LAUNCH hologram. On the centre line, at y/|z| = -0.23. */
const EMITTER: Vec3 = [0, -0.3056, -1.33];

/** The windscreen pane between the two front pillars. */
function windscreen() {
  const left = curve(mirrored(PILLAR), 12);
  const right = curve(PILLAR, 12);
  const columns = 10;
  const geometry = surface(range(0, 1, 12), columns + 1, (v, i) => {
    const row = Math.round(v * 12);
    const point = left[row].clone().lerp(right[row], i / columns);
    point.z -= 0.04 + 0.05 * Math.sin((i / columns) * Math.PI);
    return point;
  });
  const uv: number[] = [];
  for (let row = 0; row <= 12; row++) for (let i = 0; i <= columns; i++) uv.push(i / columns, row / 12);
  return geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
}

export function buildStructure(materials: ShipMaterials, stripMaterial: THREE.Material, glassMaterial: THREE.Material) {
  const group = new THREE.Group();
  const metal = new Batch();
  const padding = new Batch();
  const strips: THREE.BufferGeometry[] = [];
  const bolts: THREE.Matrix4[] = [];
  const stitches: THREE.Matrix4[] = [];
  const vents: THREE.Matrix4[] = [];

  /* ── Dashboard and glare shield ── */
  metal.add(dashboard(DASH_TOP), TINT.hull);
  metal.add(dashboard(DASH_BASE), TINT.deep);
  padding.add(glareShield(), TINT.pad);

  // Padded roll along the top of each side console, with a seam every so often
  for (const [from, to] of [[0.1, 0.395], [0.605, 0.9]]) {
    const roll = range(from, to, 30).map((t) => dashPoint(t, 0.235, -0.006));
    padding.add(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(roll), 40, 0.02, 8),
      TINT.pad,
    );
    for (const t of range(from, to, 46)) {
      const at = dashPoint(t, 0.235, 0.015);
      const next = dashPoint(t + 0.002, 0.235, 0.015);
      stitches.push(new THREE.Matrix4().lookAt(at, next, up()).setPosition(at));
    }
    // Air vents let into the shelf behind the roll
    for (const t of range(from + 0.06, to - 0.06, 34)) {
      const at = dashPoint(t, 0.16, 0.003);
      const towards = dashPoint(t, 0.3, 0.003);
      vents.push(new THREE.Matrix4().lookAt(at, towards, up()).setPosition(at));
    }
  }
  // Double row of stitching along the lip of the glare shield
  for (const u of range(-0.9, 0.9, 92)) {
    const droop = glareDroop(u);
    for (const [z, rise] of [[-1.078, 0.0655], [-1.1, 0.0635]]) {
      stitches.push(pose([u * GLARE.halfWidth, -0.336 - droop + rise, z + u * u * 0.02], [0, Math.PI / 2, 0]));
    }
  }

  // Light line tucked under the lip, washing down over the instruments
  const lip = range(-0.97, 0.97, 40).map((u) => new THREE.Vector3(u * GLARE.halfWidth, -0.336 - glareDroop(u) + 0.0325, -1.046 + u * u * 0.015));
  strips.push(strip(lip, up(-1), 0, -0.004, 0.005));
  // And one along each side of the dashboard, just inside its far edge
  for (const [from, to] of [[0.08, 0.37], [0.63, 0.92]]) {
    strips.push(strip(range(from, to, 30).map((t) => dashPoint(t, 0.012, 0.005)), up(), 0, 0, 0.004));
  }

  // Hologram projector set into the glare shield: metal collar, glowing lens
  const emitter = pose(EMITTER, [-0.16, 0, 0]);
  metal.add(new THREE.CylinderGeometry(0.058, 0.066, 0.012, 32).translate(0, -0.007, 0), TINT.edge, emitter);
  metal.add(new THREE.CylinderGeometry(0.046, 0.046, 0.004, 32).translate(0, -0.0015, 0), TINT.deep, emitter);
  for (const [inner, outer] of [[0.034, 0.04], [0, 0.017]]) {
    strips.push(new THREE.RingGeometry(inner, outer, 32).rotateX(-Math.PI / 2).translate(0, 0.001, 0).applyMatrix4(emitter).toNonIndexed());
  }

  /* ── Centre panel ── */
  const slots = Object.values(CENTRE_SLOTS);
  metal.add(plate([[-0.478, 0.2], [0.49, 0.2], [0.515, -0.275], [-0.503, -0.275]], slots), TINT.panel, CENTRE_PANEL);
  slots.forEach(([x, y, w, h]) => {
    metal.add(bezel(w - 0.003, h - 0.003, 0.0075, 0.01, 0.009).translate(x, y, -0.002), TINT.edge, CENTRE_PANEL);
  });
  metal.add(box(1.0, 0.5, 0.1, 0.02).translate(0, -0.03, -0.095), TINT.deep, CENTRE_PANEL);
  for (const [x, y] of [[-0.466, 0.13], [0.478, 0.13], [-0.49, -0.26], [0.502, -0.26], [-0.474, -0.03], [0.488, -0.03], [-0.31, -0.196], [0.31, -0.196]]) {
    bolts.push(CENTRE_PANEL.clone().multiply(pose([x, y, 0.002], [Math.PI / 2, 0, 0])));
  }

  // Cheeks close the gap between the glare shield and the panel
  for (const side of SIDES) {
    metal.add(box(0.035, 0.5, 0.34, 0.01), TINT.hull, pose([side * 0.535, -0.63, -1.17], [-0.42, side * 0.07, side * 0.06]));
  }

  // Pedestal below the panel, running back towards the seat
  metal.add(box(1.04, 0.05, 0.5, 0.014), TINT.hull, pose([0, -0.83, -0.81], [0.32, 0, 0]));
  metal.add(box(0.5, 0.04, 0.44, 0.012), TINT.panel, pose([0, -0.806, -0.8], [0.32, 0, 0]));

  /* ── Side consoles ── */
  for (const panel of Object.values(SIDE_PANEL)) {
    metal.add(plate([[-0.31, 0.2], [-0.29, 0.222], [0.29, 0.222], [0.31, 0.2], [0.31, -0.2], [0.29, -0.222], [-0.29, -0.222], [-0.31, -0.2]], [[0, 0, 0.52, 0.34]]), TINT.panel, panel);
    metal.add(bezel(0.517, 0.337, 0.013, 0.014, 0.008).translate(0, 0, -0.002), TINT.edge, panel);
    metal.add(box(0.6, 0.43, 0.13, 0.02).translate(0, 0, -0.11), TINT.deep, panel);
    for (const [x, y] of [[-0.288, 0.198], [0.288, 0.198], [-0.288, -0.198], [0.288, -0.198], [0, 0.2], [0, -0.2]]) {
      bolts.push(panel.clone().multiply(pose([x, y, 0.002], [Math.PI / 2, 0, 0])));
    }
  }

  /* ── Canopy ── */
  for (const side of SIDES) {
    const points = side === 1 ? PILLAR : mirrored(PILLAR);
    const path = curve(points, 20);
    const inward = new THREE.Vector3(-side, 0.35, 0);
    metal.add(beam(path, inward, PILLAR_SECTION), TINT.hull);
    metal.add(beam(path, inward, PILLAR_INLAY, false), TINT.deep);
    strips.push(strip(path, inward, 0.055, -0.066));
    path.filter((_, i) => i % 3 === 1).forEach((point, i) => {
      const next = path[Math.min(i * 3 + 2, path.length - 1)];
      const spin = Math.atan2(next.y - point.y, next.x - point.x);
      for (const x of [-0.052, 0.034]) {
        const across = new THREE.Vector3(-Math.sin(spin), Math.cos(spin), 0).multiplyScalar(side * x);
        bolts.push(pose([point.x + across.x, point.y + across.y, point.z + 0.062], [Math.PI / 2, 0, 0]));
      }
    });

    const rear = curve(side === 1 ? REAR_PILLAR : mirrored(REAR_PILLAR), 14);
    metal.add(beam(rear, new THREE.Vector3(-side, 0, 0), PILLAR_SECTION), TINT.deep);
    strips.push(strip(rear, new THREE.Vector3(-side, 0, 0), 0.055, -0.066, 0.004));

    // Joint where the pillar meets the header
    const joint = pose([side * 1.212, 0.95, -1.175], [0, side * -0.33, side * -0.48]);
    metal.add(box(0.2, 0.15, 0.13, 0.022, 3), TINT.panel, joint);
    for (const x of [-0.07, 0.07]) bolts.push(joint.clone().multiply(pose([x, 0, 0.066], [Math.PI / 2, 0, 0])));

    // Gusset where the pillar meets the dashboard
    metal.add(box(0.19, 0.16, 0.13, 0.02), TINT.hull, pose([side * 0.57, -0.43, -1.53], [0, 0, side * -0.42]));
  }

  const header = curve(HEADER, 44);
  metal.add(beam(header, up(-1), HEADER_SECTION), TINT.hull);
  strips.push(strip(header, up(-1), 0.046, -0.105));
  header.filter((_, i) => i % 4 === 2).forEach((point) => bolts.push(pose([point.x, point.y + 0.005, point.z + 0.1], [Math.PI / 2, 0, 0])));

  metal.add(roof(), TINT.deep);

  // Overhead panel, seen on tall phone screens
  metal.add(box(1.3, 0.05, 0.62, 0.016), TINT.hull, pose([0, 1.13, -0.98], [-0.14, 0, 0]));
  metal.add(box(0.62, 0.03, 0.34, 0.01), TINT.panel, pose([0, 1.095, -1.0], [-0.14, 0, 0]));
  for (const side of SIDES) {
    strips.push(strip([new THREE.Vector3(side * 0.36, 1.118, -1.24), new THREE.Vector3(side * 0.36, 1.045, -0.74)], up(-1), 0.01, 0));
  }

  /* ── Small parts ── */
  const grabPaths = SIDES.map((side) => {
    const handle: Vec3[] = [[0.772, 0.06, -1.4], [0.782, 0.085, -1.335], [0.82, 0.17, -1.318], [0.858, 0.255, -1.302], [0.875, 0.285, -1.35]];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve(side === 1 ? handle : mirrored(handle))), 22, 0.0105, 8);
  });
  const handles = new THREE.Mesh(mergeGeometries(grabPaths), materials.chrome);

  const hull = metal.build(materials.metal);
  const pads = padding.build(materials.padding);
  hull.castShadow = hull.receiveShadow = pads.castShadow = pads.receiveShadow = true;
  group.add(
    hull,
    pads,
    handles,
    new THREE.Mesh(mergeGeometries(strips), stripMaterial),
    new THREE.Mesh(windscreen(), glassMaterial),
    instances(new THREE.CylinderGeometry(0.0052, 0.0064, 0.005, 6), materials.chrome, bolts),
    instances(new THREE.CapsuleGeometry(0.0017, 0.0085, 2, 5).rotateX(Math.PI / 2), materials.stitching, stitches),
    instances(new Batch().add(box(0.005, 0.009, 0.075, 0.002, 1), TINT.panel).build(materials.metal).geometry, materials.metal, vents),
  );
  return group;
}
