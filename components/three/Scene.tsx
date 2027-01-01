"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { CameraRig } from "./CameraRig";
import { Effects } from "./Effects";
import { PictureCheck } from "./PictureGuard";
import { Ship } from "./ship/Ship";
import { Space } from "./space/Space";

const CRUISE_FRAME_MS = 1000 / 30;

/** Tried in order. A machine that cannot hold a smooth rate moves one step down and stays there. */
const QUALITY = [
  { maxDpr: 1.5, multisampling: 4 },
  { maxDpr: 1, multisampling: 4 },
  { maxDpr: 1, multisampling: 0 },
  { maxDpr: 0.75, multisampling: 0 },
];
/** Phones have fine enough pixels to skip edge smoothing, which mobile browsers handle least reliably. */
const TOUCH_QUALITY = [
  { maxDpr: 2, multisampling: 0 },
  { maxDpr: 1.5, multisampling: 0 },
  { maxDpr: 1, multisampling: 0 },
];

/** Steps down below 27 fps. Phones in low power mode are held at 30, and that is no reason to blur them. */
const FRAME_RATE = (): [number, number] => [27, 60];

/** A black picture first loses edge smoothing, then the glow. After that there is no cockpit. */
const WITHOUT_SMOOTHING = 1;
const WITHOUT_GLOW = 2;
const GIVE_UP = 3;

type SceneProps = {
  /** True while reading the page: half the frame rate and no post-processing. */
  calm: boolean;
  onReady: () => void;
  /** The browser cannot show the scene, whatever we leave out. */
  onFail: () => void;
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

/** Phones drop the graphics context when memory runs short, which leaves the canvas black. */
function ContextWatch({ onLost }: { onLost: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    canvas.addEventListener("webglcontextlost", onLost);
    return () => canvas.removeEventListener("webglcontextlost", onLost);
  }, [canvas, onLost]);
  return null;
}

/** One fixed window on space behind the whole page. */
export function Scene({ calm, onReady, onFail }: SceneProps) {
  const [levels] = useState(() => (window.matchMedia("(pointer: coarse)").matches ? TOUCH_QUALITY : QUALITY));
  const [step, setStep] = useState(0);
  const [blackouts, setBlackouts] = useState(0);
  const [contextLosses, setContextLosses] = useState(0);
  const { maxDpr, multisampling } = levels[step];
  const smoothing = blackouts >= WITHOUT_SMOOTHING ? 0 : multisampling;
  const glow = blackouts < WITHOUT_GLOW;

  const handleBlack = useCallback(() => setBlackouts((n) => n + 1), []);
  const handleLost = useCallback(() => {
    setStep(levels.length - 1);
    setContextLosses((n) => n + 1);
  }, [levels]);

  const failed = blackouts >= GIVE_UP || contextLosses >= GIVE_UP;
  useEffect(() => {
    if (failed) onFail();
  }, [failed, onFail]);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-0 h-lvh"
      data-picture={`step ${step}, smoothing ${smoothing}, glow ${glow}, blackouts ${blackouts}, context losses ${contextLosses}`}
      aria-hidden
    >
      <Canvas
        // A lost context never recovers on its own, so start over with a new canvas
        key={contextLosses}
        camera={{ position: [0, 0, 0], fov: 75, near: 0.05, far: 400 }}
        dpr={[Math.min(1, maxDpr), maxDpr]}
        frameloop={calm ? "demand" : "always"}
        gl={{ antialias: false, alpha: false, powerPreference: "high-performance" }}
        onCreated={onReady}
      >
        <color attach="background" args={["#000000"]} />
        <CameraRig />
        <ContextWatch onLost={handleLost} />
        <Suspense fallback={null}>
          <Space />
          <Ship />
          <Effects enabled={!calm && glow} multisampling={smoothing} />
        </Suspense>
        {calm ? (
          <CruiseTicker />
        ) : (
          <>
            <PerformanceMonitor bounds={FRAME_RATE} onDecline={() => setStep((now) => Math.min(now + 1, levels.length - 1))} />
            <PictureCheck key={`${step} ${blackouts}`} onBlack={handleBlack} />
          </>
        )}
      </Canvas>
    </div>
  );
}
