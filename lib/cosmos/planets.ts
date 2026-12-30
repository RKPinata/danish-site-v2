import { hexToLinear, type RGB } from "./palette";

export type PlanetKind = "ringed" | "gas" | "ocean" | "ice" | "lava" | "rock";

export type PlanetLook = {
  /** Which surface the shader draws. */
  surface: 0 | 1 | 2 | 3 | 4;
  ring: 0 | 1;
  /** Axial tilt, radians. */
  tilt: number;
  low: RGB;
  mid: RGB;
  high: RGB;
  air: RGB;
};

const c = hexToLinear;

/** Bone, ash, black and red. The bones stay close to neutral: any warmer and they turn salmon. */
export const PLANETS: Record<PlanetKind, PlanetLook> = {
  gas: { surface: 1, ring: 0, tilt: 0.18, low: c("#0a0304"), mid: c("#960c0c"), high: c("#f6ebe9"), air: c("#ff3333") },
  ringed: { surface: 1, ring: 1, tilt: 0.42, low: c("#2c2626"), mid: c("#a09695"), high: c("#fbf3f1"), air: c("#ff3333") },
  ocean: { surface: 2, ring: 0, tilt: 0.3, low: c("#040203"), mid: c("#b80f0f"), high: c("#f8eeec"), air: c("#ff3333") },
  ice: { surface: 3, ring: 0, tilt: 0.1, low: c("#ef1a1a"), mid: c("#aea4a3"), high: c("#fdf6f4"), air: c("#ff3333") },
  lava: { surface: 4, ring: 0, tilt: 0.22, low: c("#040303"), mid: c("#453d3d"), high: c("#ff2622"), air: c("#ff2622") },
  rock: { surface: 0, ring: 0, tilt: 0.15, low: c("#0c0a0a"), mid: c("#4d4746"), high: c("#cbc0be"), air: c("#ff3333") },
};

/** The Moon that closes the show. No air tells the shader to leave it pure black. */
export const MOON: PlanetLook = {
  surface: 0, ring: 0, tilt: 0, low: c("#000000"), mid: c("#000000"), high: c("#000000"), air: c("#000000"),
};

const LARGE: PlanetKind[] = ["ringed", "gas"];
const SMALL: PlanetKind[] = ["ocean", "ice", "lava", "rock"];

/** Longer jobs get giants, shorter ones get small worlds. */
export function pickPlanet(index: number, months: number): PlanetKind {
  const pool = months >= 12 ? LARGE : SMALL;
  return pool[index % pool.length];
}
