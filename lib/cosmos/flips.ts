import type { Circle } from "./choreography";

/**
 * Text marked with <Flip> is light in space and dark on the star, and changes
 * exactly at the star's edge, even halfway through a letter. Two copies are
 * laid over the original, one dark and one light, and trimmed every frame to
 * the circles on screen. The copies are hidden from keyboards and screen readers.
 */
type Entry = {
  el: HTMLElement;
  /** Dark copy, shown inside the star. */
  ink: HTMLElement;
  /** Light copy, shown inside planets, the Moon and sunspots. */
  lit: HTMLElement;
  visible: boolean;
  mode: string;
  inkClip: string;
  litClip: string;
};

const HIDDEN = "circle(0)";

const hits = (c: Circle, r: DOMRect) => {
  const dx = Math.max(r.left - c.x, 0, c.x - r.right);
  const dy = Math.max(r.top - c.y, 0, c.y - r.bottom);
  return dx * dx + dy * dy < c.r * c.r;
};

const contains = (c: Circle, r: DOMRect) => {
  const dx = Math.max(Math.abs(r.left - c.x), Math.abs(r.right - c.x));
  const dy = Math.max(Math.abs(r.top - c.y), Math.abs(r.bottom - c.y));
  return dx * dx + dy * dy < c.r * c.r;
};

const ring = (c: Circle, r: DOMRect) => {
  const d = c.r.toFixed(1);
  const w = (c.r * 2).toFixed(1);
  return `M${(c.x - c.r - r.left).toFixed(1)} ${(c.y - r.top).toFixed(1)}a${d} ${d} 0 1 0 ${w} 0a${d} ${d} 0 1 0 -${w} 0Z`;
};

export function createFlips(root: ParentNode) {
  const copy = (el: HTMLElement) => {
    const clone = el.children[0].cloneNode(true) as HTMLElement;
    clone.inert = true;
    clone.setAttribute("aria-hidden", "true");
    el.append(clone);
    return clone;
  };

  const entries: Entry[] = [...root.querySelectorAll<HTMLElement>("[data-flip]")].map((el) => ({
    el,
    ink: copy(el),
    lit: copy(el),
    visible: false,
    mode: "",
    inkClip: "",
    litClip: HIDDEN,
  }));
  for (const e of entries) e.lit.style.clipPath = HIDDEN;

  // Hot reload edits the original in place, so keep the copies in step.
  const edits = new MutationObserver((records) => {
    for (const e of entries) {
      const original = e.el.children[0];
      if (!records.some((r) => original.contains(r.target))) continue;
      e.ink.innerHTML = e.lit.innerHTML = original.innerHTML;
    }
  });
  for (const e of entries) {
    edits.observe(e.el.children[0], { childList: true, characterData: true, subtree: true });
  }

  const byElement = new Map(entries.map((e) => [e.el as Element, e]));
  const observer = new IntersectionObserver(
    (records) => {
      for (const r of records) byElement.get(r.target)!.visible = r.isIntersecting;
    },
    { rootMargin: "25% 0px" },
  );
  entries.forEach((e) => observer.observe(e.el));

  return {
    update(star: Circle, shades: Circle[]) {
      const live = entries.filter((e) => e.visible);
      const boxes = live.map((e) => e.el.getBoundingClientRect());

      live.forEach((e, i) => {
        const box = boxes[i];
        const mode = contains(star, box) ? "star" : hits(star, box) ? "edge" : "space";
        if (mode !== e.mode) e.el.dataset.flip = e.mode = mode;

        if (mode === "edge") {
          const clip = `circle(${star.r.toFixed(1)}px at ${(star.x - box.left).toFixed(1)}px ${(star.y - box.top).toFixed(1)}px)`;
          if (clip !== e.inkClip) e.ink.style.clipPath = e.inkClip = clip;
        }

        const near = mode === "space" ? [] : shades.filter((c) => c.r > 4 && hits(c, box));
        const clip = near.length ? `path("${near.map((c) => ring(c, box)).join("")}")` : HIDDEN;
        if (clip !== e.litClip) e.lit.style.clipPath = e.litClip = clip;
      });
    },
    dispose() {
      observer.disconnect();
      edits.disconnect();
      for (const e of entries) {
        e.ink.remove();
        e.lit.remove();
        e.el.dataset.flip = "space";
      }
    },
  };
}
