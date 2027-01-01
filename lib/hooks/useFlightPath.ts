"use client";

import { useEffect, useState, type RefObject } from "react";

type Stop = {
  /** The latest month there: the one the ship meets first. */
  last: number;
  months: number;
};

/** The first company lights up this far down the screen, before the ship starts moving. */
const FIRST_LIGHT = 0.72;
/** Scrolling this many pixels the other way turns the ship around. */
const TURN_AFTER = 14;
/** Pixels per frame that stretch the trail to its full length. */
const FULL_THRUST = 60;

/**
 * Follows the ship along its path. CSS keeps the ship at the same height on screen
 * (`position: sticky`), so this only reads where it is and works out what it has passed.
 */
export function useFlightPath(
  trackRef: RefObject<HTMLElement | null>,
  shipRef: RefObject<HTMLElement | null>,
  stops: Stop[]
) {
  const [live, setLive] = useState(false);
  const [reached, setReached] = useState(0);
  const [month, setMonth] = useState(stops[0].last);
  // A plain string, so a new array on every render does not restart the effect
  const plan = stops.map(({ last, months }) => `${last}:${months}`).join();

  useEffect(() => {
    const track = trackRef.current;
    const ship = shipRef.current;
    if (!track || !ship) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const items = Array.from(track.querySelectorAll<HTMLElement>("li"));
    const spans = plan.split(",").map((stop) => stop.split(":").map(Number));

    let raf = 0;
    let scrolled = window.scrollY;
    let turning = 0;
    let thrust = 0;

    const update = () => {
      raf = 0;
      const on = !calm.matches && CSS.supports("overflow", "clip");
      setLive(on);
      if (!on) return;

      const moved = window.scrollY - scrolled;
      scrolled = window.scrollY;
      const screen = window.innerHeight;
      const { top, bottom } = track.getBoundingClientRect();
      if (bottom < -screen || top > screen * 2) return;

      const head = ship.getBoundingClientRect().top;
      let passed = 0;
      let here = 0;
      let share = 0;
      items.forEach((item, i) => {
        const box = item.getBoundingClientRect();
        const flown = Math.min(1, Math.max(0, (head - box.top) / box.height));
        item.style.setProperty("--flown", flown.toFixed(4));
        if (head >= box.top - 1 && box.top < screen * FIRST_LIGHT) passed = i + 1;
        if (flown > 0) {
          here = i;
          share = flown;
        }
      });
      const [last, months] = spans[here];
      setReached(passed);
      setMonth(last - Math.min(months - 1, Math.floor(share * months)));

      turning = Math.sign(moved) === Math.sign(turning) ? turning + moved : moved;
      if (Math.abs(turning) > TURN_AFTER) ship.dataset.heading = turning > 0 ? "down" : "up";
      thrust += (Math.min(1, Math.abs(moved) / FULL_THRUST) - thrust) * 0.14;
      ship.style.setProperty("--thrust", thrust.toFixed(3));
      // Keep going until the trail has settled
      if (thrust > 0.004) schedule();
    };
    const schedule = () => {
      raf ||= requestAnimationFrame(update);
    };

    schedule();
    // The track moves without scrolling too: fonts load, and the cockpit goes away without WebGL
    const resized = new ResizeObserver(schedule);
    resized.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    calm.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(raf);
      resized.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      calm.removeEventListener("change", schedule);
    };
  }, [trackRef, shipRef, plan]);

  return { live, reached, month };
}
