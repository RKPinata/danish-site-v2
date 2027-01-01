/**
 * Mutable flight state, shared by everything that draws the trip.
 * Written only by the launch sequence. Read inside useFrame, like `pointer`:
 * it never triggers React re-renders. Every value runs 0..1.
 */
export const flight = {
  /** Cockpit power. Ramps up during boot: screens and lights come on as it rises. */
  power: 0,
  /** Engine spool. Drives throttle, velocity, shake and engine glow. */
  thrust: 0,
  /** Star stretch. 0 = drifting, 1 = full warp tunnel. */
  warp: 0,
  /** Arrival light that hides the cut from space to content. */
  flash: 0,
  /** Ship presence. 1 = seated in the cockpit, 0 = ship out of view while reading content. */
  ship: 1,
  /** Page text is over the sky. 0 = hero or title, 1 = reading the sections. */
  reading: 0,
};
