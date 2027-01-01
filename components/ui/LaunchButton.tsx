"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { projectFromSeat } from "@/components/three/CameraRig";

/** Where the hologram floats inside the ship: between the sun and the dashboard, in metres. */
const SEAT_POSITION: [number, number, number] = [0, -0.117, -1.3];
/** Width as a slope from the pilot's eye, so it keeps its place at every screen size. */
const WIDTH_SLOPE = 0.38;
const MIN_WIDTH = 196;
const MAX_WIDTH = 330;

const FRAME = "1,36 25,1 275,1 299,36 275,71 25,71";

export type LaunchState = "hidden" | "ready" | "fired";

type LaunchButtonProps = {
  onClick: () => void;
  state: LaunchState;
  nudge: boolean;
};

const MOTION = {
  hidden: { opacity: 0, scaleX: 1, scaleY: 1, transition: { duration: 0.2 } },
  ready: { opacity: 1, scaleX: 1, scaleY: 1, transition: { duration: 1.2, ease: [0.16, 1, 0.3, 1] as const } },
  // Closes into a line of light along the horizon
  fired: {
    opacity: [1, 1, 0],
    scaleX: [1, 1.08, 1.7],
    scaleY: [1, 0.04, 0.02],
    transition: { duration: 0.6, times: [0, 0.5, 1], ease: "easeInOut" as const },
  },
};

/** Hexagonal launch control, projected above the dashboard. */
export function LaunchButton({ onClick, state, nudge }: LaunchButtonProps) {
  const anchorRef = useRef<HTMLDivElement>(null);

  // Follow the pilot's head, so the hologram stays put inside the ship
  useEffect(() => {
    if (state === "hidden") return;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const anchor = anchorRef.current;
      const frame = anchor?.parentElement;
      if (!anchor || !frame) return;
      const { x, y, focal } = projectFromSeat(SEAT_POSITION, frame.clientWidth, frame.clientHeight);
      const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, focal * WIDTH_SLOPE));
      anchor.style.width = `${width.toFixed(1)}px`;
      anchor.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  const ready = state === "ready";

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <div ref={anchorRef} className="absolute left-0 top-0" style={{ width: MIN_WIDTH }}>
        <motion.button
          type="button"
          onClick={onClick}
          disabled={!ready}
          initial={false}
          animate={state}
          variants={MOTION}
          className={`launch-button ${ready ? "pointer-events-auto" : ""} ${nudge ? "is-nudged" : ""}`}
          aria-label="Launch: fly to the content"
          aria-hidden={!ready}
        >
          <svg viewBox="0 0 300 72" className="block w-full overflow-visible" fill="none" aria-hidden>
            <defs>
              <linearGradient id="launch-horizon" gradientUnits="userSpaceOnUse" x1="-80" y1="0" x2="-10" y2="0">
                <stop offset="0%" stopColor="#ff6a55" stopOpacity="0" />
                <stop offset="100%" stopColor="#ff6a55" stopOpacity="0.9" />
              </linearGradient>
            </defs>

            {/* Echoes the sun's lens streak */}
            <path id="launch-line" className="launch-line" d="M-80 35.5 h70 v1 h-70 z" fill="url(#launch-horizon)" />
            <use href="#launch-line" transform="translate(300 0) scale(-1 1)" />

            <polygon className="launch-focus" points="-9,36 20,-7 280,-7 309,36 280,79 20,79" />
            <polygon className="launch-frame" points={FRAME} />
            {/* A single glint that travels the outline */}
            <polygon className="launch-glint" points={FRAME} pathLength={100} />
            {/* x is nudged by half the letter spacing, which also trails the last letter */}
            <text className="launch-label" x="154.5" y="43.5" textAnchor="middle">
              LAUNCH
            </text>
          </svg>
        </motion.button>
      </div>
    </div>
  );
}
