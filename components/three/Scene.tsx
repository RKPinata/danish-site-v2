"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { CameraRig } from "./CameraRig";
import { CockpitView } from "./CockpitView";
import { Effects } from "./Effects";
import { Ship } from "./ship/Ship";

type SceneProps = {
  onReady?: () => void;
};

export function Scene({ onReady }: SceneProps) {
  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        camera={{ position: [0, 0, 0], fov: 75, near: 0.05, far: 400 }}
        dpr={[1, 1.5]}
        gl={{ antialias: false, alpha: false, powerPreference: "high-performance" }}
        onCreated={() => onReady?.()}
      >
        <color attach="background" args={["#000000"]} />
        <CameraRig />
        <Suspense fallback={null}>
          <CockpitView />
          <Ship />
          <Effects />
        </Suspense>
      </Canvas>
    </div>
  );
}
