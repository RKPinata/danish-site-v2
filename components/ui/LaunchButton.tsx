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

const OUTER = "4,75 50,8 250,8 296,75 250,142 50,142";
const INNER = "20,75 58,20 242,20 280,75 242,130 58,130";

export type LaunchState = "hidden" | "ready" | "fired";

type LaunchButtonProps = {
  onClick: () => void;
  state: LaunchState;
  nudge: boolean;
};

const MOTION = {
  hidden: { opacity: 0, scale: 0.86, y: 14 },
  ready: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] as const } },
  // Swells, then shoots ahead into the sun
  fired: {
    opacity: [1, 1, 0],
    scale: [1, 1.14, 0.12],
    y: [0, 4, -96],
    transition: { duration: 0.62, times: [0, 0.3, 1], ease: "easeIn" as const },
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
          <svg viewBox="0 0 300 150" className="block w-full overflow-visible" fill="none" aria-hidden>
            <defs>
              <linearGradient id="launch-glass" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#260a0a" stopOpacity="0.94" />
                <stop offset="55%" stopColor="#0c0303" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#3a0b0b" stopOpacity="0.94" />
              </linearGradient>
              <linearGradient id="launch-heat" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff6a55" />
                <stop offset="100%" stopColor="#ff2a2a" />
              </linearGradient>
              <linearGradient id="launch-rim" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffd9cf" />
                <stop offset="35%" stopColor="#ff4a3d" />
                <stop offset="100%" stopColor="#a81818" />
              </linearGradient>
              <linearGradient id="launch-beam" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff3333" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#ff3333" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Light cone from the projector on the dashboard */}
            <path d="M50 142 H250 L172 212 H128 Z" fill="url(#launch-beam)" />

            <polygon className="launch-focus" points="-10,75 43,-3 257,-3 310,75 257,153 43,153" />
            <polygon points={OUTER} fill="url(#launch-glass)" stroke="#5a1a1a" strokeWidth="1.5" />
            {/* Segments that run around the frame */}
            <polygon className="launch-runner" points={OUTER} pathLength={120} />
            <polygon points={INNER} fill="url(#launch-heat)" className="launch-fill" />
            <polygon points={INNER} stroke="url(#launch-rim)" strokeWidth="2.5" />

            <g className="launch-ink" strokeWidth="4" strokeLinecap="square">
              <path className="launch-chevron-left" d="M46 62 l10 13 l-10 13" />
              <path className="launch-chevron-right" d="M254 62 l-10 13 l10 13" />
            </g>
            <text className="launch-label" x="153" y="87" textAnchor="middle">
              LAUNCH
            </text>
          </svg>
        </motion.button>
      </div>
    </div>
  );
}
