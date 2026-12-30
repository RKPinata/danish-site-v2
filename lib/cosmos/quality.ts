const WINDOW = 45;
const MIN_SCALE = 0.5;
/** Slower than this per frame, in ms, and the picture gets softer to keep up. */
const TOO_SLOW = 21;

/** Finds the sharpest resolution this machine can draw smoothly. */
export function createQuality(max: number) {
  let scale = max;
  let samples: number[] = [];
  // The first second is busy with everything else, so it proves nothing.
  let warmup = 60;
  let stalls = 0;
  let easy = 0;
  let climbed = false;
  let settled = false;
  let before: { scale: number; ms: number } | null = null;
  let cap = 0;
  let crawling = false;

  const setScale = (next: number) => {
    scale = next;
    samples = [];
    easy = 0;
    return true;
  };

  return {
    get scale() {
      return scale;
    },
    get detail() {
      return scale >= Math.min(1, max * 0.8) ? 1 : 0;
    },
    /** Too slow even at the lowest setting: draw only when something changes. */
    get crawling() {
      return crawling;
    },
    setMax(next: number) {
      scale = Math.min(next, scale === max ? next : scale);
      max = next;
      crawling = false;
      cap = 0;
    },
    /** After the tab was hidden, the next few frames mean nothing. */
    rest() {
      samples = [];
      warmup = 10;
    },
    /** Call once per drawn frame. True when the scale has changed. */
    frame(ms: number): boolean {
      stalls = ms > 180 ? stalls + 1 : 0;
      if (stalls >= 4) {
        stalls = 0;
        before = null;
        if (scale > MIN_SCALE) return setScale(MIN_SCALE);
        crawling = true;
        return false;
      }

      if (warmup > 0) {
        warmup--;
        return false;
      }
      samples.push(ms);
      if (samples.length < WINDOW) return false;
      const median = samples.sort((a, b) => a - b)[WINDOW >> 1];
      samples = [];

      if (before) {
        const { scale: previous, ms: was } = before;
        before = null;
        // A smaller picture was no faster, so the display is holding the frame
        // rate down (low power mode does this), not the graphics chip.
        if (median > was * 0.9) {
          cap = median;
          return setScale(previous);
        }
      }

      if (median > TOO_SLOW && median > cap * 1.25) {
        if (scale <= MIN_SCALE) {
          crawling = median > 45;
          return false;
        }
        if (climbed) settled = true;
        before = { scale, ms: median };
        return setScale(Math.max(MIN_SCALE, scale * (median > 30 ? 0.66 : 0.82)));
      }

      // Smooth for a while: try sharper, until the first time that fails.
      if (median < 18 && scale < max && !settled && ++easy >= 4) {
        climbed = true;
        return setScale(Math.min(max, scale / 0.82));
      }
      return false;
    },
  };
}
