"use client";

import { Suspense, useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { CameraRig } from "./CameraRig";
import { Effects } from "./Effects";
import { Ship } from "./ship/Ship";
import { Space } from "./space/Space";

const CRUISE_FRAME_MS = 1000 / 30;

type SceneProps = {
  /** True while reading the page: half the frame rate and no post-processing. */
  calm: boolean;
  onReady: () => void;
};

/** Slow, steady redraw for the sky behind the page. Browsers pause the full-speed loop in hidden tabs by themselves. */
function CruiseTicker() {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) invalidate();
    }, CRUISE_FRAME_MS);
    return () => clearInterval(id);
  }, [invalidate]);
  return null;
}

/** One fixed window on space behind the whole page. */
export function Scene({ calm, onReady }: SceneProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-lvh" aria-hidden>
      <Canvas
        camera={{ position: [0, 0, 0], fov: 75, near: 0.05, far: 400 }}
        dpr={[1, 1.5]}
        frameloop={calm ? "demand" : "always"}
        gl={{ antialias: false, alpha: false, powerPreference: "high-performance" }}
        onCreated={onReady}
      >
        <color attach="background" args={["#000000"]} />
        <CameraRig />
        <Suspense fallback={null}>
          <Space />
          <Ship />
          <Effects enabled={!calm} />
        </Suspense>
        {calm && <CruiseTicker />}
      </Canvas>
    </div>
  );
}
