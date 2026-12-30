import type { CSSProperties } from "react";

/*
 * Measurements of WildWorld in thousandths of an em, read from the font file.
 * Knowing them lets display type run exactly from margin to margin, whatever
 * the text, before any script has run.
 */
const A_TO_Z = [
  1007, 876, 835, 931, 823, 808, 926, 906, 339, 806, 854, 806, 1317,
  964, 902, 805, 937, 916, 847, 726, 832, 1005, 1306, 917, 695, 975,
];
const ZERO_TO_NINE = [859, 441, 776, 866, 823, 784, 779, 841, 734, 771];
/** Empty space built into the left and right of each letter, A to Z. */
const LEFT = [-16, 30, 3, 30, 30, 30, 4, 30, 30, -3, 30, 30, 30, 30, 3, 30, 3, 30, 17, -1, 23, -17, -14, -14, -13, -8];
const RIGHT = [-16, 6, -1, 4, 27, 17, 4, 31, 31, 23, -11, 0, 31, 31, 4, 4, -3, -7, 17, 0, 23, -17, -14, -17, -16, -6];
const SPACE = 232;
const DOT = 362;
/** Anything the font lacks is drawn in Mona Sans, which is never wider than this. */
const OTHER = 1000;

const KERNING = new Map(
  `
  AC-36 AG-72 AO-70 AQ-60 AS-6 AT-121 AU-22 AV-147 AW-219 AY-40 CV-39 DA-72 DC12 DO24 DV-36
  DW-48 DX-96 GA-72 GC20 GO30 GV-36 GW-36 KC-72 KG-48 KO-99 KQ-99 OA-70 OC12 OG21 OR25 OV-111
  OW-10 OX-114 OY-62 PA-111 PO10 QV-99 QW-99 RA-48 RO-25 RT-48 RV-48 RW-85 SA-6 TA-121 TY13
  UA-10 UC22 UT30 UY13 VA-147 VC-77 VD36 VG-36 VO-50 VQ-99 VY10 WA-135 WC-48 WD12 WG-36 WO-10
  WQ-99 WY-72 XO-138 YA-200 YG-36 YO-72 YT12 YU-72 YV10 YW-72
  `
    .trim()
    .split(/\s+/)
    .map((pair) => [pair.slice(0, 2), Number(pair.slice(2))]),
);

const letter = (char = "") => (char >= "A" && char <= "Z" ? char.charCodeAt(0) - 65 : -1);

function advance(char: string): number {
  if (letter(char) >= 0) return A_TO_Z[letter(char)];
  if (char >= "0" && char <= "9") return ZERO_TO_NINE[Number(char)];
  return char === " " ? SPACE : char === "." ? DOT : OTHER;
}

/** Gap before the first letter's ink, in em. */
const inset = (text: string) => (LEFT[letter(text.toUpperCase()[0])] ?? 0) / 1000;

/** Width from the first letter's ink to the last one's, in em. */
function inkWidth(text: string): number {
  const chars = [...text.toUpperCase()];
  let total = 0;
  chars.forEach((char, i) => {
    total += advance(char) + (KERNING.get(char + chars[i + 1]) ?? 0);
  });
  return (total - (RIGHT[letter(chars.at(-1))] ?? 0)) / 1000 - inset(text);
}

/** Sizes for one piece of display type. The stylesheet does the rest. */
export function fit(text: string, rows = text.split(/\s+/)): CSSProperties {
  return {
    "--whole": inkWidth(text),
    "--widest": Math.max(1, ...rows.map(inkWidth)),
    "--rows": rows.length,
    "--inset": inset(text),
  } as CSSProperties;
}

/** Lines one row up with the margin. */
export const flush = (text: string) => ({ "--inset": inset(text) }) as CSSProperties;
