"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { flight } from "@/lib/flight";
import { pointer } from "@/lib/pointer";
import { createShip } from "./createShip";

const COMPACT_MAX_WIDTH = 768;

/** The cockpit. World space, metres, pilot's eye at the origin looking down -z. */
export function Ship() {
  const gl = useThree((state) => state.gl);
  const compact = useThree((state) => state.size.width < COMPACT_MAX_WIDTH);
  const mount = useRef<Group>(null);
  const shipRef = useRef<ReturnType<typeof createShip> | null>(null);
  const reducedMotion = useRef(false);

  useEffect(() => {
    const parent = mount.current;
    if (!parent) return;
    const ship = createShip(gl, compact);
    shipRef.current = ship;
    parent.add(ship.root);
    return () => {
      shipRef.current = null;
      parent.remove(ship.root);
      ship.dispose();
    };
  }, [gl, compact]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      reducedMotion.current = query.matches;
    };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useFrame(({ clock }, delta) => {
    shipRef.current?.update({
      ...flight,
      time: clock.elapsedTime,
      delta: Math.min(delta, 0.1),
      steer: pointer.x,
      reducedMotion: reducedMotion.current,
    });
  });

  return <group ref={mount} />;
}
