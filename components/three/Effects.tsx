"use client";

import { memo, useCallback, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Bloom, ChromaticAberration, EffectComposer, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { flight } from "@/lib/flight";
import { BrokenPixelFilter } from "./PictureGuard";

/** Just enough to smear the edges. More turns the white streaks into rainbows. */
const WARP_FRINGE = 0.0014;
const NO_FRINGE = new THREE.Vector2(0, 0);

type EffectsProps = {
  /** Off while cruising: nothing behind the page glows enough to need it. */
  enabled: boolean;
  multisampling: number;
};

export const Effects = memo(function Effects({ enabled, multisampling }: EffectsProps) {
  const fringeRef = useRef<{ offset: THREE.Vector2 } | null>(null);
  // Must be a callback: the library serialises its props, and a ref object holding the effect is circular
  const holdFringe = useCallback((effect: { offset: THREE.Vector2 } | null) => {
    fringeRef.current = effect;
  }, []);

  useFrame(() => {
    const fringe = WARP_FRINGE * flight.warp ** 2;
    fringeRef.current?.offset.set(fringe, fringe * 0.5);
  });

  return (
    <EffectComposer enabled={enabled} multisampling={multisampling}>
      <BrokenPixelFilter />
      {/* Threshold 1: only light sources bloom, so screen text stays crisp */}
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.15} intensity={0.6} radius={0.72} />
      <ChromaticAberration ref={holdFringe} offset={NO_FRINGE} radialModulation modulationOffset={0.2} />
      <Vignette offset={0.28} darkness={0.55} />
    </EffectComposer>
  );
});
