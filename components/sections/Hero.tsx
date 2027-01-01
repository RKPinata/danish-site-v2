"use client";

import dynamic from "next/dynamic";
import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import type Lenis from "lenis";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LaunchButton } from "@/components/ui/LaunchButton";
import { BOOT_MS, useLaunchSequence } from "@/lib/hooks/useLaunchSequence";
import { usePointerInput } from "@/lib/hooks/usePointerInput";

const Scene = dynamic(
  () => import("@/components/three/Scene").then((m) => ({ default: m.Scene })),
  { ssr: false }
);

const BOOT_LINES = [
  "REACTOR ONLINE",
  "SENSORS ONLINE",
  "WEAPONS ONLINE",
  "ALL SYSTEMS NOMINAL",
];
const BOOT_LINE_MS = BOOT_MS / (BOOT_LINES.length + 0.5);
const NUDGE_MS = 1200;

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

let webglSupport: boolean | undefined;
function hasWebGL() {
  webglSupport ??= !!document.createElement("canvas").getContext("webgl2");
  return webglSupport;
}
const subscribeNever = () => () => {};

type HeroProps = {
  lenisRef: RefObject<Lenis | null>;
};

export function Hero({ lenisRef }: HeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const nudgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [arrived, setArrived] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const canFly = useSyncExternalStore(subscribeNever, hasWebGL, () => true) && !sceneFailed;
  const { tiltOffer, enableTilt } = usePointerInput();
  const reducedMotion = useReducedMotion();

  const handleSceneReady = useCallback(() => setSceneReady(true), []);
  const handleSceneFail = useCallback(() => setSceneFailed(true), []);

  // The cockpit screen is about to go. Anyone already reading below it stays where they are.
  useLayoutEffect(() => {
    if (sceneFailed && window.scrollY > 0) window.scrollBy({ top: -window.innerHeight, behavior: "instant" });
  }, [sceneFailed]);

  const handleNudge = useCallback(() => {
    setNudge(true);
    if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
    nudgeTimerRef.current = setTimeout(() => setNudge(false), NUDGE_MS);
  }, []);

  const handleArrive = useCallback(() => {
    setArrived(true);
    // The LAUNCH button is gone now, so hand keyboard focus to the content
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  const { phase, calm, launch } = useLaunchSequence({
    heroRef,
    lightRef,
    lenisRef,
    ready: sceneReady && canFly,
    onNudge: handleNudge,
    onArrive: handleArrive,
  });

  const handleLaunch = (gentle: boolean) => {
    setArrived(false);
    launch(gentle);
  };

  // Also shown while loading, so the name is there without JavaScript or WebGL
  const titleShown = phase === "cruise" || phase === "loading" || (phase === "launch" && arrived);
  const title = titleShown ? "shown" : "hidden";

  return (
    <>
      {canFly && <Scene calm={calm} onReady={handleSceneReady} onFail={handleSceneFail} />}

      {/* Arrival light. Driven by the launch sequence, not by React. */}
      <div ref={lightRef} className="arrival-light pointer-events-none fixed inset-0 z-[5]" aria-hidden />

      {/* Without WebGL there is no cockpit to sit in, so the page opens on the name */}
      {canFly && <section id="hero" ref={heroRef} className="relative h-lvh w-full overflow-hidden">
        <LaunchButton
          onClick={() => handleLaunch(false)}
          state={phase === "parked" ? "ready" : phase === "launch" ? "fired" : "hidden"}
          nudge={nudge}
        />

        {/* Quiet options. iPhones ask before sharing motion, so tilt has its own control and LAUNCH stays popup-free */}
        <AnimatePresence>
          {phase === "parked" && (tiltOffer || reducedMotion) && (
            <motion.div
              className="absolute left-1/2 top-[18%] z-10 flex -translate-x-1/2 flex-col items-center font-mono"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.8, delay: 1.2 } }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
            >
              {reducedMotion && (
                <button type="button" className="cockpit-option" onClick={() => handleLaunch(true)}>
                  LAUNCH WITHOUT WARP
                </button>
              )}
              {tiltOffer && (
                <button type="button" className="cockpit-option" onClick={enableTilt}>
                  TILT TO LOOK
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Black only until there is a view to show */}
        <AnimatePresence>
          {!sceneReady && (
            <motion.div
              className="absolute inset-0 z-20 bg-black"
              exit={{ opacity: 0 }}
              transition={{ duration: 1.1, ease: "easeInOut" }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {(phase === "loading" || phase === "boot") && (
            <motion.div
              className="boot-readout absolute left-1/2 top-[56%] z-30 -translate-x-1/2 -translate-y-1/2 font-mono"
              exit={{ opacity: 0, transition: { duration: 0.25 } }}
            >
              {sceneReady ? (
                BOOT_LINES.map((line, i) => (
                  <p key={line} className="boot-line" style={{ animationDelay: `${Math.round((i + 0.4) * BOOT_LINE_MS)}ms` }}>
                    {line}
                  </p>
                ))
              ) : (
                <p className="boot-wait">INITIALIZING</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>}

      {/* Where the launch lands: the name coming out of the sun's light */}
      <div id={canFly ? undefined : "hero"} className="relative z-10 flex min-h-svh flex-col items-center justify-center px-6 py-20">
        {/* As wide as the name, so the line below can hang from both of its edges */}
        <div className="w-fit">
          <motion.h1
            ref={titleRef}
            tabIndex={-1}
            className="name"
            initial={false}
            animate={title}
            variants={{
              hidden: { opacity: 0, scale: 1.5, filter: "blur(22px)", transition: { duration: 0 } },
              shown: {
                opacity: 1,
                scale: 1,
                filter: "blur(0px)",
                transition: { duration: 1.5, ease: EASE_OUT },
              },
            }}
          >
            DANISH
          </motion.h1>
          <div className="mt-8 flex flex-col items-center gap-x-10 gap-y-2 text-center text-lead font-medium font-stretch-semi-expanded lg:mt-10 lg:px-[0.45vw] lg:flex-row lg:justify-between">
            {[
              { text: "Product frontend engineer", className: "", delay: 0.7 },
              { text: "AI Agents and Workflows at respond.io", className: "text-ember", delay: 0.9 },
            ].map(({ text, className, delay }) => (
              <motion.p
                key={text}
                className={className}
                initial={false}
                animate={title}
                variants={{
                  hidden: { opacity: 0, y: 18, transition: { duration: 0 } },
                  shown: { opacity: 1, y: 0, transition: { duration: 0.9, delay, ease: EASE_OUT } },
                }}
              >
                {text}
              </motion.p>
            ))}
          </div>
        </div>
        <svg className="scroll-cue absolute bottom-10 max-md:bottom-24" width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="var(--glow-red)" strokeWidth="2" aria-hidden>
          <path d="M2 2l11 10L24 2" />
        </svg>
      </div>
    </>
  );
}
