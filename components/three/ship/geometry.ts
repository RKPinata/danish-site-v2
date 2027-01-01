import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Vec3 = [number, number, number];

export function pose(position: Vec3, rotation: Vec3 = [0, 0, 0], scale = 1) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation, "YXZ")),
    new THREE.Vector3(scale, scale, scale),
  );
}

/** UVs in metres, projected along each face's main axis, so surface grain has one scale everywhere. */
function projectUVs(geometry: THREE.BufferGeometry) {
  const { position, normal } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const nx = Math.abs(normal.getX(i));
    const ny = Math.abs(normal.getY(i));
    const nz = Math.abs(normal.getZ(i));
    const [a, b] =
      nx > ny && nx > nz
        ? [position.getZ(i), position.getY(i)]
        : ny > nz
          ? [position.getX(i), position.getZ(i)]
          : [position.getX(i), position.getY(i)];
    uv[i * 2] = a;
    uv[i * 2 + 1] = b;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/** Collects parts that share a material and bakes them into one draw call. */
export class Batch {
  private parts: THREE.BufferGeometry[] = [];

  add(source: THREE.BufferGeometry, color: THREE.ColorRepresentation, matrix?: THREE.Matrix4) {
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== "position" && name !== "normal") geometry.deleteAttribute(name);
    }
    if (matrix) geometry.applyMatrix4(matrix);
    projectUVs(geometry);
    const { r, g, b } = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts.push(geometry);
    source.dispose();
    return this;
  }

  build(material: THREE.Material) {
    const geometry = mergeGeometries(this.parts);
    this.parts.forEach((part) => part.dispose());
    this.parts = [];
    return new THREE.Mesh(geometry, material);
  }
}

export function box(w: number, h: number, d: number, radius = 0.006, segments = 2) {
  return new RoundedBoxGeometry(w, h, d, segments, Math.min(radius, w / 2, h / 2, d / 2));
}

/** Smooth surface through a grid of points. Repeat a v value to put a hard crease there. */
export function surface(us: number[], vs: number, at: (u: number, v: number) => THREE.Vector3) {
  const positions: number[] = [];
  const index: number[] = [];
  us.forEach((u) => {
    for (let v = 0; v < vs; v++) positions.push(...at(u, v).toArray());
  });
  for (let i = 0; i < us.length - 1; i++) {
    for (let v = 0; v < vs - 1; v++) {
      const a = i * vs + v;
      index.push(a, a + 1, a + vs, a + 1, a + vs + 1, a + vs);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function range(from: number, to: number, steps: number) {
  return Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);
}

/**
 * Sweeps a hard-edged cross-section along a path.
 * Section x points `inward`, section y points out through the windscreen (-z).
 * `uv.x` runs 0..1 along the length, for the light strips.
 */
export function beam(path: THREE.Vector3[], inward: THREE.Vector3, section: [number, number][], closed = true) {
  const rings = path.map((point, i) => {
    const tangent = path[Math.min(i + 1, path.length - 1)].clone().sub(path[Math.max(i - 1, 0)]).normalize();
    const across = inward.clone().addScaledVector(tangent, -inward.dot(tangent)).normalize();
    const front = tangent.clone().cross(across).normalize();
    if (front.z > 0) front.negate();
    return section.map(([x, y]) => point.clone().addScaledVector(across, x).addScaledVector(front, y));
  });
  const positions: number[] = [];
  const uvs: number[] = [];
  const edges = closed ? section.length : section.length - 1;
  for (let i = 0; i < rings.length - 1; i++) {
    const u0 = i / (rings.length - 1);
    const u1 = (i + 1) / (rings.length - 1);
    for (let e = 0; e < edges; e++) {
      const f = (e + 1) % section.length;
      const quad = [rings[i][e], rings[i][f], rings[i + 1][f], rings[i][e], rings[i + 1][f], rings[i + 1][e]];
      quad.forEach((p) => positions.push(...p.toArray()));
      uvs.push(u0, 0, u0, 1, u1, 1, u0, 0, u1, 1, u1, 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function curve(points: Vec3[], steps = 24) {
  return new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))).getPoints(steps);
}

export const mirrored = (points: Vec3[]): Vec3[] => points.map(([x, y, z]) => [-x, y, z]);

function roundedRect<T extends THREE.Path>(path: T, w: number, h: number, r: number) {
  const x = -w / 2;
  const y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x + w, y + h - r);
  path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  path.lineTo(x + r, y + h);
  path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x, y + r);
  path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

/** Bevelled frame around an opening of w by h. The front face sits at z = depth. */
export function bezel(w: number, h: number, border: number, depth: number, radius = 0.012) {
  const shape = roundedRect(new THREE.Shape(), w + border * 2, h + border * 2, radius + border * 0.6);
  shape.holes.push(roundedRect(new THREE.Path(), w, h, radius));
  return new THREE.ExtrudeGeometry(shape, {
    depth: depth - 0.004,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelOffset: -0.003,
    bevelSegments: 2,
    curveSegments: 5,
  });
}

/** Many copies of one small part in a single draw call. */
export function instances(geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]) {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  return mesh;
}
