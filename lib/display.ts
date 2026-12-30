import type { CSSProperties } from "react";

/** Letter widths of WildWorld in thousandths of an em, read from the font file. */
const LETTERS = [
  1007, 876, 835, 931, 823, 808, 926, 906, 339, 806, 854, 806, 1317,
  964, 902, 805, 937, 916, 847, 726, 832, 1005, 1306, 917, 695, 975,
];
const DIGITS = [859, 441, 776, 866, 823, 784, 779, 841, 734, 771];
const SPACE = 232;
const DOT = 362;
/** Anything the font lacks is drawn in Mona Sans, which is never wider than this. */
const OTHER = 1000;

function widthOf(text: string): number {
  let total = 0;
  for (const char of text.toUpperCase()) {
    if (char >= "A" && char <= "Z") total += LETTERS[char.charCodeAt(0) - 65];
    else if (char >= "0" && char <= "9") total += DIGITS[Number(char)];
    else total += char === "." ? DOT : char === " " ? SPACE : OTHER;
  }
  return total / 1000;
}

/**
 * Tells the stylesheet how wide the text is, whole and at its widest word, so
 * display type can fill the space and never run off the screen.
 */
export function fit(text: string, rows = text.split(/\s+/)): CSSProperties {
  return {
    "--whole": widthOf(text),
    "--widest": Math.max(1, ...rows.map(widthOf)),
    "--rows": rows.length,
  } as CSSProperties;
}
