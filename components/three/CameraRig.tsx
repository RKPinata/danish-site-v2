"use client";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { pointer } from "@/lib/pointer";

const FOV_DESKTOP = 75;
const FOV_MOBILE = 90;
const MOBILE_WIDTH = 768;

/** How far the pilot's head turns (radians) and leans (metres) towards the cursor. */
const LOOK = { yaw: 0.1, pitch: 0.06 };
const LEAN = { x: 0.06, y: 0.03 };

/**
 * The pilot's head. The ship stays still around it, so leaning shifts the
 * near dashboard more than the far stars.
 */
export function CameraRig() {
  useFrame(({ camera, size }) => {
    camera.position.set(pointer.x * LEAN.x, pointer.y * LEAN.y, 0);
    camera.rotation.set(pointer.y * LOOK.pitch, -pointer.x * LOOK.yaw, 0);

    const fov = size.width < MOBILE_WIDTH ? FOV_MOBILE : FOV_DESKTOP;
    const perspective = camera as THREE.PerspectiveCamera;
    if (perspective.fov !== fov) {
      perspective.fov = fov;
      perspective.updateProjectionMatrix();
    }
  });

  return null;
}
