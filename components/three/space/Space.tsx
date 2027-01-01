"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { pointer } from "@/lib/pointer";
import { Dust } from "./Dust";
import { Stars } from "./Stars";
import { Sun } from "./Sun";
import { updateSpace } from "./uniforms";
import { WarpStars } from "./WarpStars";
import { WarpTunnel } from "./WarpTunnel";

/** How far the ship steers towards the cursor (radians), on top of the pilot's head turn. */
const STEER = { yaw: 0.13, pitch: 0.08, roll: 0.05 };
/** The sun sits above the dashboard, and the flight path runs straight into it. */
const COURSE_PITCH = Math.atan(0.15);

/** Everything outside the glass. */
export function Space() {
  const ref = useRef<THREE.Group>(null);

  useFrame(({ gl }, delta) => {
    updateSpace(delta, gl);
    // Ship noses towards the cursor, so the sky slides the other way
    ref.current?.rotation.set(-pointer.y * STEER.pitch, pointer.x * STEER.yaw, pointer.x * STEER.roll);
  });

  return (
    <group ref={ref}>
      <Dust />
      <Stars />
      <group rotation-x={COURSE_PITCH}>
        <Sun />
        <WarpTunnel />
        <WarpStars />
      </group>
    </group>
  );
}
