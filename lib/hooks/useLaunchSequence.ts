"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type Lenis from "lenis";
import { flight } from "@/lib/flight";

/**
 * loading → boot → parked → launch → cruise, and back to parked at the top of the page.
 * Scrolling past the hero without launching (keyboard, a reload further down) also cruises.
 */
export type FlightPhase = "loading" | "boot" | "parked" | "launch" | "cruise";

export const BOOT_MS = 2500;

/** Launch timeline, in ms after the click. */
const SPOOL_MS = 1000;
const WARP_START = 800;
const WARP_FULL = 2150;
const FLASH_START = 2150;
/** The light is at its peak: the ship leaves and the page moves to the content behind it. */
const ARRIVE = 2750;
const FLASH_FADE = 1100;
const SLOW_DOWN = 1500;
const LAUNCH_END = ARRIVE + SLOW_DOWN;

/** Reduced motion: fade to black, move, fade back. */
const FADE_MS = 260;

/** A fast scroll stretches the stars a little, so you feel you are still flying. */
const SCROLL_WARP_MAX = 0.16;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const span = (t: number, from: number, to: number) => clamp01((t - from) / (to - from));
const smooth = (t: number) => t * t * (3 - 2 * t);

const SCROLL_KEYS = new Set([" ", "ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"]);

type Options = {
  heroRef: RefObject<HTMLElement | null>;
  /** Full-screen layer that carries the arrival light (or the reduced-motion fade). */
  lightRef: RefObject<HTMLDivElement | null>;
  lenisRef: RefObject<Lenis | null>;
  ready: boolean;
  /** Visitor tried to scroll away from the parked ship. */
  onNudge: () => void;
  onArrive: () => void;
};

/** The only writer of `flight`. One loop drives boot, launch, arrival and the trip back. */
export function useLaunchSequence({ heroRef, lightRef, lenisRef, ready, onNudge, onArrive }: Options) {
  const [flightPhase, setPhase] = useState<FlightPhase>("loading");
  const phase = ready ? flightPhase : "loading";
  /** True when only the quiet sky is on screen and rendering can slow down. */
  const [calm, setCalm] = useState(false);
  const phaseRef = useRef<FlightPhase>("loading");
  const phaseStartRef = useRef(0);

  const enter = useCallback((next: FlightPhase) => {
    phaseRef.current = next;
    phaseStartRef.current = performance.now();
    setPhase(next);
  }, []);

  const fullMotionRef = useRef(false);

  /** `fullMotion` plays the whole warp for someone who asked for it, whatever their motion setting. */
  const launch = useCallback(
    (fullMotion = false) => {
      if (phaseRef.current !== "parked") return;
      fullMotionRef.current = fullMotion;
      enter("launch");
    },
    [enter]
  );

  useEffect(() => {
    if (!ready) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let arrived = false;
    let wasCalm = false;
    let scrollWarp = 0;

    /** `reach` is how far the light spreads from the sun. Without it the layer is a plain black fade. */
    const light = (opacity: number, reach?: number) => {
      const el = lightRef.current;
      if (!el) return;
      el.style.visibility = opacity > 0.001 ? "visible" : "hidden";
      el.style.opacity = opacity.toFixed(3);
      if (reach === undefined) el.style.background = "#000";
      else {
        el.style.background = "";
        el.style.setProperty("--reach", reach.toFixed(3));
      }
    };

    const arrive = () => {
      arrived = true;
      const content = heroRef.current?.nextElementSibling;
      if (content instanceof HTMLElement) {
        const lenis = lenisRef.current;
        if (lenis) lenis.scrollTo(content, { immediate: true, force: true });
        else content.scrollIntoView();
      }
      flight.ship = 0;
      onArrive();
    };

    const runLaunch = (t: number) => {
      if (reducedMotion.matches && !fullMotionRef.current) {
        if (t >= FADE_MS && !arrived) arrive();
        light(t < FADE_MS ? t / FADE_MS : 1 - span(t, FADE_MS * 1.4, FADE_MS * 2.6));
        if (t >= FADE_MS * 2.6) enter("cruise");
        return;
      }
      if (t >= ARRIVE && !arrived) arrive();
      const slowing = (1 - span(t, ARRIVE, LAUNCH_END)) ** 3;
      flight.thrust = t < ARRIVE ? smooth(span(t, 0, SPOOL_MS)) : slowing;
      // Holds back, then leaps
      flight.warp = t < ARRIVE ? span(t, WARP_START, WARP_FULL) ** 3 : slowing * 0.9;
      flight.flash =
        t < ARRIVE ? span(t, FLASH_START, ARRIVE) ** 2 : (1 - span(t, ARRIVE + 80, ARRIVE + FLASH_FADE)) ** 2;
      // Bursts out of the sun, then draws back behind the name. It shrinks before it fades: half-clear white looks grey.
      light(Math.min(1, flight.flash * 7), flight.flash);
      if (t >= LAUNCH_END) enter("cruise");
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const t = now - phaseStartRef.current;
      const heroHeight = heroRef.current?.offsetHeight || 1;
      const screens = window.scrollY / heroHeight;
      const away = clamp01(screens);
      flight.reading = smooth(span(screens, 1.25, 1.8));

      if (phaseRef.current === "boot") {
        flight.power = clamp01(t / BOOT_MS);
        if (flight.power === 1) enter("parked");
      }

      if (phaseRef.current === "launch") {
        runLaunch(t);
      } else {
        arrived = false;
        // The ship rises back into view as the hero scrolls in
        flight.ship = 1 - smooth(span(away, 0.08, 0.85));
        const pull = reducedMotion.matches ? 0 : Math.abs(lenisRef.current?.velocity ?? 0) / 400;
        const target = phaseRef.current === "cruise" ? Math.min(SCROLL_WARP_MAX, pull) * (1 - flight.ship) : 0;
        scrollWarp += (target - scrollWarp) * 0.12;
        flight.warp = scrollWarp < 0.001 ? 0 : scrollWarp;
        flight.thrust = 0;
        flight.flash = 0;
        if (away > 0.6 && phaseRef.current !== "cruise") {
          flight.power = 1;
          enter("cruise");
        } else if (away < 0.01 && phaseRef.current === "cruise") {
          enter("parked");
        }
      }

      const isCalm = phaseRef.current === "cruise" && flight.ship < 0.001;
      if (isCalm !== wasCalm) {
        wasCalm = isCalm;
        setCalm(isCalm);
      }
    };

    phaseStartRef.current = performance.now();
    phaseRef.current = "boot";
    raf = requestAnimationFrame((now) => {
      setPhase("boot");
      tick(now);
    });
    return () => cancelAnimationFrame(raf);
  }, [ready, heroRef, lightRef, lenisRef, enter, onArrive]);

  // Hold the page still while the ship is parked at the top, and all through launch
  useEffect(() => {
    // While loading the page stays free, so a browser that cannot draw the scene never traps anyone
    if (phase === "cruise" || phase === "loading") return;
    const launching = phase === "launch";
    let touchStartY = 0;

    const hold = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      if (phase === "parked") onNudge();
    };
    const onWheel = (e: WheelEvent) => {
      if (launching || (window.scrollY <= 0 && e.deltaY > 0)) hold(e);
    };
    const onTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0].clientY;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (launching || (window.scrollY <= 0 && touchStartY > e.touches[0].clientY)) hold(e);
    };
    // Keys still scroll past the parked ship, so nobody is forced through the launch
    const onKeyDown = (e: KeyboardEvent) => {
      if (launching && SCROLL_KEYS.has(e.key)) hold(e);
    };

    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false, capture: true });
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [phase, onNudge]);

  return { phase, calm, launch };
}
