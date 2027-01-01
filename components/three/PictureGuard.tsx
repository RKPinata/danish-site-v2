"use client";

import { useEffect, useMemo } from "react";
import { addAfterEffect, useThree } from "@react-three/fiber";
import { ShaderPass } from "postprocessing";
import * as THREE from "three";
import { flight } from "@/lib/flight";

/** Brightest value the glow may work with. */
const MAX_LIGHT = 64;

/**
 * Removes broken pixels before the glow. Some graphics chips turn a rounding slip into
 * "not a number", and blurring a single one of those blacks out the whole screen.
 * It tests the raw bits, because drivers may optimise an ordinary isnan() away.
 */
export function BrokenPixelFilter() {
  const pass = useMemo(
    () =>
      new ShaderPass(
        new THREE.ShaderMaterial({
          uniforms: { inputBuffer: { value: null } },
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() {
              vUv = position.xy * 0.5 + 0.5;
              gl_Position = vec4(position.xy, 1.0, 1.0);
            }`,
          fragmentShader: /* glsl */ `
            uniform sampler2D inputBuffer;
            varying vec2 vUv;
            void main() {
              vec3 light = texture2D(inputBuffer, vUv).rgb;
              uvec3 bits = floatBitsToUint(light) & 0x7f800000u;
              bool broken = bits.r == 0x7f800000u || bits.g == 0x7f800000u || bits.b == 0x7f800000u;
              gl_FragColor = vec4(broken ? vec3(0.0) : clamp(light, 0.0, ${MAX_LIGHT.toFixed(1)}), 1.0);
            }`,
        })
      ),
    []
  );
  useEffect(() => () => pass.dispose(), [pass]);
  return <primitive object={pass} />;
}

/** Heights to sample, as shares of the canvas from the bottom. The sun always crosses several of them. */
const ROWS = Array.from({ length: 14 }, (_, i) => 0.35 + i * 0.035);
/** The sun is near white, so a working picture is never darker than this at its brightest. */
const BLACK_BELOW = 60;
const FIRST_CHECKS = [8, 30];
const CHECK_EVERY = 150;

type PictureCheckProps = {
  onBlack: () => void;
};

/** Looks at what really reached the canvas while the sun is ahead, and reports a black screen. */
export function PictureCheck({ onBlack }: PictureCheckProps) {
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const context = gl.getContext();
    let frames = 0;
    // After rendering and in the same frame, while the canvas still holds its picture
    return addAfterEffect(() => {
      if (document.hidden || context.isContextLost() || flight.ship < 1 || flight.warp > 0) return;
      frames++;
      if (!FIRST_CHECKS.includes(frames) && frames % CHECK_EVERY !== 0) return;
      const { drawingBufferWidth: width, drawingBufferHeight: height } = context;
      const row = new Uint8Array(width * 4);
      gl.setRenderTarget(null);
      const lit = ROWS.some((share) => {
        context.readPixels(0, Math.floor(height * share), width, 1, context.RGBA, context.UNSIGNED_BYTE, row);
        return row.some((value, i) => i % 4 !== 3 && value >= BLACK_BELOW);
      });
      if (!lit) onBlack();
    });
  }, [gl, onBlack]);

  return null;
}
