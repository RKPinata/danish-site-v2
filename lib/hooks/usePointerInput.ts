"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pointer } from "@/lib/pointer";

/** Degrees of tilt, away from how the phone is being held, for a full look aside. */
const TILT_RANGE = 16;
/** Tilt never looks as far as a mouse can, so LAUNCH stays on a narrow screen. */
const TILT_LIMIT = 0.6;
/** "Straight ahead" follows the way the phone is held. Share per reading, at about 60 a second. */
const RECENTRE = 0.006;
const TILT_EASE = 0.18;
const MOUSE_EASE = 0.15;
/** Slow drift of the view until there is a mouse or tilt to follow. */
const DRIFT = { x: 0.22, y: 0.16 };

const limit = (value: number) => Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, value));

/** Only iPhones and iPads have this: they show a system popup before sharing motion. */
function tiltPermission(): (() => Promise<string>) | undefined {
  const api = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
  return api?.requestPermission?.bind(api);
}

/**
 * Writes smoothed pointer input to the shared `pointer` store, which useFrame loops read.
 * `tiltOffer` is true when tilt needs a popup. Call `enableTilt` only from a control that
 * says what it does: never from LAUNCH, where the popup would cover the flight.
 */
export function usePointerInput() {
  const [tiltOffer, setTiltOffer] = useState(false);
  const listenRef = useRef(() => {});

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Phones send imitation mouse events after a tap. Only a device that can hover has a real one.
    const canHover = window.matchMedia("(any-hover: hover)");
    let mouse: { x: number; y: number } | null = null;
    let tilt: { x: number; y: number } | null = null;
    let held: { beta: number; gamma: number } | null = null;
    let raf = 0;
    let active = true;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !canHover.matches) return;
      mouse = { x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2 };
    };

    const onTilt = ({ beta, gamma }: DeviceOrientationEvent) => {
      if (beta === null || gamma === null) return;
      held ??= { beta, gamma };
      held.beta += (beta - held.beta) * RECENTRE;
      held.gamma += (gamma - held.gamma) * RECENTRE;
      tilt = { x: limit((gamma - held.gamma) / TILT_RANGE), y: limit((beta - held.beta) / TILT_RANGE) };
    };

    listenRef.current = () => {
      if (active) window.addEventListener("deviceorientation", onTilt);
    };

    const ask = tiltPermission();
    if (!ask) listenRef.current();
    else {
      // Without a tap this never shows the popup: it answers if the visitor already chose, and throws if not.
      // Right after a tap it would show one, so then go straight to offering the control.
      const tapped = navigator.userActivation?.isActive;
      (tapped ? Promise.reject() : ask())
        .then((answer) => answer === "granted" && listenRef.current())
        .catch(() => active && setTiltOffer(true));
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const t = now / 1000;
      const still = { x: 0, y: 0 };
      const drift = reducedMotion.matches ? still : { x: Math.sin(t * 0.37) * DRIFT.x, y: Math.sin(t * 0.23) * DRIFT.y };
      const target = tilt ?? mouse ?? drift;
      const ease = tilt ? TILT_EASE : MOUSE_EASE;
      pointer.x += (target.x - pointer.x) * ease;
      pointer.y += (target.y - pointer.y) * ease;
    };

    window.addEventListener("pointermove", onMove);
    raf = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("deviceorientation", onTilt);
    };
  }, []);

  const enableTilt = useCallback(() => {
    setTiltOffer(false);
    tiltPermission()?.()
      .then((answer) => answer === "granted" && listenRef.current())
      .catch(() => {});
  }, []);

  return { tiltOffer, enableTilt };
}
