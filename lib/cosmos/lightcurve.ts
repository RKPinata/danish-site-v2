import { lossAt, type Career } from "./career";

/** The drawing is 1000 x 100 units, stretched to fit; strokes do not scale. */
export const CURVE_W = 1000;
export const CURVE_H = 100;
const TOP = 16;
const FLOOR = 84;

export const curveX = (c: Career, month: number) => ((month - c.from) / (c.to - c.from)) * CURVE_W;
export const curveY = (c: Career, month: number) => TOP + (lossAt(c, month) / c.depth) * (FLOOR - TOP);

const n = (v: number) => Number(v.toFixed(2));

/** The model: a line that ends today. */
export function curveLine(c: Career): string {
  const stops = new Set<number>([c.from, c.now]);
  for (const t of c.transits) {
    const span = t.to - t.from;
    for (let i = 0; i <= 48; i++) stops.add(t.from + (span * i) / 48);
  }
  return [...stops]
    .filter((m) => m <= c.now)
    .sort((a, b) => a - b)
    .map((m, i) => `${i ? "L" : "M"}${n(curveX(c, m))} ${n(curveY(c, m))}`)
    .join("");
}

/** The measurements: one dot at a time, scattered like real photometry. */
export function curveDots(c: Career): string {
  let seed = 41;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const gaussian = () => (random() + random() + random() + random() - 2) * 0.9;
  let d = "";
  const total = 230;
  for (let i = 0; i < total; i++) {
    const month = c.from + ((i + random() * 0.8) / total) * (c.now - c.from);
    d += `M${n(curveX(c, month))} ${n(curveY(c, month) + gaussian() * 7)}h0`;
  }
  return d;
}

export function curveYears(c: Career): { year: number; x: number }[] {
  const out = [];
  for (let y = Math.ceil(c.from / 12); y * 12 <= c.to; y++) {
    out.push({ year: y, x: (curveX(c, y * 12) / CURVE_W) * 100 });
  }
  return out;
}
