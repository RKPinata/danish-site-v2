/** The star's colours. Text colours are in app/globals.css. */
const HEX = {
  /** Space around the star. */
  void: "#000000",
  /** Dark lanes on the surface. */
  deep: "#5c0407",
  mid: "#cc1616",
  hot: "#ff3333",
  /** Flares, and the last bead of light before totality. */
  core: "#ffe8e8",
  corona: "#ff2626",
} as const;

export type RGB = [number, number, number];
export type PaletteKey = keyof typeof HEX;
export type Palette = Record<PaletteKey, RGB>;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** Linear-light RGB, ready for the shader. */
export function hexToLinear(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
}

export const PALETTE = Object.fromEntries(
  Object.entries(HEX).map(([key, hex]) => [key, hexToLinear(hex)]),
) as Palette;

export const SPACE = HEX.void;
