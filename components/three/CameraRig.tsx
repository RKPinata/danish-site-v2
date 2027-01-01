"use client";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { flight } from "@/lib/flight";
import { pointer } from "@/lib/pointer";

const FOV_DESKTOP = 75;
const FOV_MOBILE = 90;
const MOBILE_WIDTH = 768;

/** How far the pilot's head turns (radians) and leans (metres) towards the cursor. */
const LOOK = { yaw: 0.1, pitch: 0.06 };
const LEAN = { x: 0.06, y: 0.03 };

/** Spooling up pulls the view in a touch, then warp throws it wide. */
const FOV_SPOOL = -4;
const FOV_WARP = 18;
const SHAKE = { turn: 0.0075, lean: 0.008 };

/** Resting field of view for a given canvas width. */
export function restingFov(width: number) {
  return width < MOBILE_WIDTH ? FOV_MOBILE : FOV_DESKTOP;
}

/**
 * Where a point fixed inside the ship lands on screen, in px from the top left.
 * Lets HTML controls sit in the cockpit as if they were part of it.
 */
export function projectFromSeat([x, y, z]: [number, number, number], width: number, height: number) {
  const focal = height / 2 / Math.tan(THREE.MathUtils.degToRad(restingFov(width) / 2));
  const depth = -z;
  const slopeX = (x - pointer.x * LEAN.x) / depth - Math.tan(pointer.x * LOOK.yaw);
  const slopeY = (y - pointer.y * LEAN.y) / depth - Math.tan(pointer.y * LOOK.pitch);
  return { x: width / 2 + slopeX * focal, y: height / 2 - slopeY * focal, focal };
}

/** Uneven rumble: several out-of-step sines, so it never looks like a loop. */
function rumble(t: number, seed: number) {
  return Math.sin(t * 61 + seed) * 0.5 + Math.sin(t * 97 + seed * 2.3) * 0.3 + Math.sin(t * 23 + seed * 4.1) * 0.35;
}

/**
 * The pilot's head. The ship stays still around it, so leaning shifts the
 * near dashboard more than the far stars.
 */
export function CameraRig() {
  useFrame(({ camera, size, clock }) => {
    const { thrust, warp } = flight;
    // Hardest as the engines spool, smoother once the ship is through into warp
    const shake = thrust * thrust * (1 - 0.55 * warp);
    const t = clock.elapsedTime;

    camera.position.set(
      pointer.x * LEAN.x + rumble(t, 1) * shake * SHAKE.lean,
      pointer.y * LEAN.y + rumble(t, 2) * shake * SHAKE.lean,
      0
    );
    camera.rotation.set(
      pointer.y * LOOK.pitch + rumble(t, 3) * shake * SHAKE.turn,
      -pointer.x * LOOK.yaw + rumble(t, 4) * shake * SHAKE.turn,
      rumble(t, 5) * shake * SHAKE.turn
    );

    const fov = restingFov(size.width) + FOV_SPOOL * thrust * (1 - warp) + FOV_WARP * warp;
    const perspective = camera as THREE.PerspectiveCamera;
    if (Math.abs(perspective.fov - fov) > 0.01) {
      perspective.fov = fov;
      perspective.updateProjectionMatrix();
    }
  });

  return null;
}
