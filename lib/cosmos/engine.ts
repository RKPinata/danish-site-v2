import Lenis from "lenis";
import type { Career } from "./career";
import {
  direct, pinned, smooth, totalityOf, TOTALITY_AT, type Layout, type Scene,
} from "./choreography";
import { createFlips } from "./flips";
import { curveX, curveY, CURVE_H, CURVE_W } from "./lightcurve";
import { createQuality } from "./quality";
import { createRenderer, type Renderer, type Spot } from "./renderer";

const IGNITION_MS = 2600;
const SPOT_LIFE_MS = 1300;
const PATIENCE_MS = 6000;

const approach = (from: number, to: number, rate: number, dt: number) =>
  from + (to - from) * (1 - Math.exp(-rate * dt));

/** Runs the whole show. Returns a function that stops it. */
export function startCosmos(stage: HTMLElement, career: Career): () => void {
  const html = document.documentElement;
  const canvas = stage.querySelector("canvas")!;
  const plainStar = stage.querySelector<HTMLElement>("[data-plain-star]")!;
  const plainBody = stage.querySelector<HTMLElement>("[data-plain-body]")!;
  const probe = stage.querySelector<HTMLElement>("[data-probe]")!;
  const experience = document.querySelector<HTMLElement>('[data-section="experience"]')!;
  const curve = document.querySelector<HTMLElement>("[data-curve]");
  const landings = [...experience.querySelectorAll<HTMLElement>("[data-landing]")];
  const jobs = [...document.querySelectorAll<HTMLElement>("[data-job]")];
  const dips = [...document.querySelectorAll<HTMLElement>("[data-dip]")];
  const links = [...document.querySelectorAll<HTMLElement>("[data-nav]")];
  const flips = createFlips(document);

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hover = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const pinnedQuality = new URLSearchParams(location.search).has("best");

  const events = new AbortController();
  const listen = { signal: events.signal, passive: true } as const;

  const lenis = calm ? null : new Lenis({ lerp: 0.11, anchors: true });

  // ---- Layout -------------------------------------------------------------
  let layout: Layout;
  let renderer: Renderer | null = createRenderer(canvas);
  const born = performance.now();
  /** Resizing or restoring clears the canvas, so the next frame has to draw. */
  let dirty = true;
  let size = "";

  const sharpest = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (pinnedQuality) return dpr;
    return Math.min(dpr, Math.max(1, Math.sqrt(2_600_000 / (canvas.clientWidth * canvas.clientHeight))));
  };
  const quality = createQuality(sharpest());

  function sizeCanvas() {
    renderer?.resize(canvas.clientWidth, canvas.clientHeight, quality.scale);
    dirty = true;
  }

  const pageTop = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

  function measure() {
    const top = (name: string) => pageTop(document.querySelector(`[data-section="${name}"]`)!);
    const vh = probe.clientHeight;

    // Pin the jobs only when the longest one fits between the title and the
    // curve. Small windows, zoomed text and long summaries get a plain list.
    const head = experience.querySelector<HTMLElement>("[data-stage-head]")!;
    const tallest = Math.max(0, ...jobs.map((el) => el.offsetHeight));
    const title = head.offsetTop + head.offsetHeight;
    const footer = (curve?.offsetHeight ?? 0) + 58;
    const list = tallest + 24 > vh - title - footer;
    experience.toggleAttribute("data-list", list);
    landings.forEach((el, i) => {
      if (list) el.style.top = `${pageTop(jobs[i]) - pageTop(experience) - head.offsetTop}px`;
      else el.style.top = el.dataset.landing!;
    });

    const tops = {
      vw: html.clientWidth,
      vh,
      about: top("about"),
      experience: top("experience"),
      work: top("work"),
      contact: top("contact"),
    };
    // Where the smallest type starts, under the tallest company name.
    const details = Math.max(0, ...jobs.map((el) => el.offsetHeight - el.querySelector("h3")!.offsetHeight));
    const clear: [number, number] = [title + 10, vh - footer - 48 - details];
    const [first] = links;
    const menu: [number, number] = [first.offsetLeft, first.offsetTop + first.offsetHeight];
    layout = { ...tops, ...pinned(tops, jobs.length), clear, menu };
    if (list) {
      layout.jobs = jobs.map((el) => pageTop(el) - vh * 0.4);
      layout.dive = [tops.work - vh * 1.2, tops.work - vh * 0.3];
    }
    dirty = true;
  }

  function resize() {
    measure();
    // Phones fire this whenever the address bar moves; the canvas has not changed.
    const next = [canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio].join();
    if (next === size) return;
    size = next;
    quality.setMax(sharpest());
    sizeCanvas();
  }
  resize();
  // Unpinning moves everything below it, including the spot a link pointed at.
  if (experience.hasAttribute("data-list") && location.hash.length > 1) {
    document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }
  window.addEventListener("resize", resize, listen);
  document.addEventListener("visibilitychange", () => quality.rest(), listen);
  const watcher = new ResizeObserver(measure);
  watcher.observe(document.body);

  // Jumping to a job from the curve moves the reading position there too.
  dips.forEach((dip, i) =>
    dip.addEventListener(
      "click",
      () => {
        const heading = jobs[i].querySelector<HTMLElement>("h3")!;
        heading.tabIndex = -1;
        // Following the link clears the focus, so this has to come after it.
        setTimeout(() => heading.focus({ preventScroll: true }));
      },
      { signal: events.signal },
    ),
  );

  // ---- Pointer ------------------------------------------------------------
  const pointer = { x: 0, y: 0, moved: -Infinity };
  const lean = { x: 0, y: 0 };
  const spot: Spot & { size: number } = { x: 0, y: 0, r: 0, strength: 0, size: 0 };
  let touched = performance.now();
  if (hover) {
    window.addEventListener(
      "pointermove",
      (e) => {
        if (spot.size < 0.02) Object.assign(spot, { x: e.clientX, y: e.clientY });
        Object.assign(pointer, { x: e.clientX, y: e.clientY, moved: performance.now() });
        touched = pointer.moved;
      },
      listen,
    );
    html.addEventListener("pointerleave", () => (pointer.moved = -Infinity), listen);
  }

  let previous = window.scrollY;
  let downward = false;
  window.addEventListener(
    "scroll",
    () => {
      touched = performance.now();
      if (Math.abs(window.scrollY - previous) < 6) return;
      downward = window.scrollY > previous;
      previous = window.scrollY;
    },
    listen,
  );

  // ---- WebGL can vanish under us -------------------------------------------
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    renderer = null;
    html.dataset.star = "plain";
  }, { signal: events.signal });
  canvas.addEventListener("webglcontextrestored", () => {
    renderer = createRenderer(canvas);
    sizeCanvas();
  }, listen);

  // ---- State mirrored into the page ----------------------------------------
  const lit = { job: -1, section: "", header: "", dive: -1, key: "" };
  let ignition = calm || window.scrollY > 40 ? 1 : 0;

  function paint(scene: Scene) {
    if (scene.job !== lit.job) {
      lit.job = scene.job;
      jobs.forEach((el, i) => {
        el.dataset.job = i === scene.job ? "here" : i < scene.job ? "past" : "next";
      });
    }
    if (scene.section !== lit.section) {
      lit.section = html.dataset.at = scene.section;
      links.forEach((a) =>
        a.dataset.nav === scene.section
          ? a.setAttribute("aria-current", "location")
          : a.removeAttribute("aria-current"),
      );
    }
    // The header shows while the frame under it holds still, and steps aside
    // while type scrolls through it. Coming back up through the projects it
    // returns on a solid strip.
    const y = window.scrollY;
    const { vh, about, work, contact, dive } = layout;
    const list = experience.hasAttribute("data-list");
    const still =
      y < vh * 0.22 ||
      Math.abs(y - about) < vh * 0.05 ||
      Math.abs(y - work) < vh * 0.04 ||
      (list ? Math.abs(y - layout.experience) < vh * 0.05 : y > layout.experience - 4 && y < dive[1] - vh * 0.1) ||
      y > contact - vh * 0.3;
    const covered = scene.star.r > Math.hypot(layout.vw, vh);
    const header = still ? "here" : scene.section === "work" && covered && !downward ? "strip" : "away";
    if (header !== lit.header) lit.header = html.dataset.header = header;
    if (scene.dive !== lit.dive) {
      lit.dive = scene.dive;
      experience.style.setProperty("--dive", scene.dive.toFixed(3));
      experience.toggleAttribute("data-cleared", scene.dive > 0.4);
    }
    if (curve && scene.section === "experience") {
      curve.style.setProperty("--x", `${(curveX(career, scene.month) / CURVE_W) * 100}%`);
      curve.style.setProperty("--y", `${(curveY(career, scene.month) / CURVE_H) * 100}%`);
    }
  }

  /** Reduced motion: no travel. Each place has one still, and they crossfade. */
  function settle(scroll: number): number {
    const l = layout;
    const at = direct(l, career, scroll);
    if (at.section === "top") return 0;
    if (at.section === "about") return l.about;
    if (at.section === "contact") return l.eclipse[0] + TOTALITY_AT * (l.eclipse[1] - l.eclipse[0]);
    if (at.section === "work" || at.dive > 0.35) return (l.dive[1] + l.contact - l.vh) / 2;
    const from = l.jobs[at.job];
    const to = l.jobs[at.job + 1] ?? l.dive[0];
    return from + (at.job === 0 ? 0.12 : 0.42) * (to - from);
  }

  const ghost = document.createElement("canvas");
  ghost.style.opacity = "0";
  let still: Scene | null = null;
  stage.append(ghost);

  /** Lays the old still over the new one and fades it out, so it never dips to black. */
  function crossfade() {
    if (!still || !renderer) return;
    renderer.draw(still, spot, clock, 1);
    ghost.width = canvas.width;
    ghost.height = canvas.height;
    ghost.getContext("2d")?.drawImage(canvas, 0, 0);
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: "ease-out" });
  }

  function movePointer(scene: Scene, now: number, dt: number) {
    const { star, body } = scene;
    const w = layout.vw / 2;
    const h = layout.vh / 2;
    const seen = pointer.moved > 0;
    lean.x = approach(lean.x, seen ? (pointer.x - w) / w : 0, 3, dt);
    lean.y = approach(lean.y, seen ? (pointer.y - h) / h : 0, 3, dt);
    star.x -= lean.x * 9;
    star.y -= lean.y * 7;
    if (scene.section === "contact") {
      // Small enough that totality stays total wherever the cursor rests.
      body.x += lean.x * star.r * 0.026;
      body.y += lean.y * star.r * 0.026;
    } else {
      body.x -= lean.x * 24;
      body.y -= lean.y * 18;
    }

    const awake = now - pointer.moved < SPOT_LIFE_MS;
    const onStar =
      Math.hypot(pointer.x - star.x, pointer.y - star.y) < star.r * 0.97 &&
      Math.hypot(pointer.x - body.x, pointer.y - body.y) > body.r * 1.1;
    const open = awake && onStar && scene.section !== "contact";
    const full = Math.min(78, Math.max(44, layout.vw * 0.046)) * (scene.section === "work" ? 0.72 : 1);
    spot.x = approach(spot.x, pointer.x, 14, dt);
    spot.y = approach(spot.y, pointer.y, 14, dt);
    spot.size = approach(spot.size, open ? 1 : 0, open ? 5 : 2.4, dt);
    spot.r = full * spot.size;
    spot.strength = smooth(0.02, 0.3, spot.size);
  }

  // ---- Frame ---------------------------------------------------------------
  let last = performance.now();
  let clock = 20;
  let frame = 0;
  let request = 0;

  function tick(now: number) {
    request = requestAnimationFrame(tick);
    const elapsed = now - last;
    const dt = Math.min(0.05, elapsed / 1000);
    last = now;
    frame++;
    lenis?.raf(now);

    const status = renderer?.status() ?? "failed";
    if (status === "failed") renderer = null;
    const live = status === "ready";
    // Give the shader a moment to compile before settling for the flat star.
    const waiting = status === "compiling" && now - born < PATIENCE_MS;
    if (!waiting && html.dataset.star !== (live ? "live" : "plain")) {
      html.dataset.star = live ? "live" : "plain";
    }

    const scroll = calm ? settle(window.scrollY) : window.scrollY;
    const scene = direct(layout, career, scroll);

    if (!waiting && ignition < 1) ignition = Math.min(1, ignition + (elapsed > 100 ? 16 : elapsed) / IGNITION_MS);
    if (ignition < 1) {
      // Sunrise, straight up through the name.
      const rise = (1 - ignition) ** 4;
      scene.star.y += rise * (layout.vh * 0.62 + scene.star.r);
      scene.glow *= 1 - rise * 0.5;
    }
    if (hover && !calm) movePointer(scene, now, dt);
    scene.totality = totalityOf(scene);

    paint(scene);
    const nowhere = { x: -1e4, y: -1e4, r: 1 };
    flips.update(waiting ? nowhere : scene.star, [
      ...(scene.body.alpha ? [scene.body] : []),
      ...(live && spot.r > 4 ? [{ x: spot.x, y: spot.y, r: spot.r * 1.2 }] : []),
    ]);

    if (waiting) return;
    if (!renderer || !live) {
      const place = (el: HTMLElement, c: { x: number; y: number; r: number }) =>
        (el.style.transform = `translate(${c.x}px, ${c.y}px) scale(${c.r / 50})`);
      place(plainStar, scene.star);
      place(plainBody, scene.body.alpha ? scene.body : { x: 0, y: 0, r: 0 });
      return;
    }

    if (calm || quality.crawling) {
      const { star, body } = scene;
      const key = [star.x, star.y, star.r, body.x, body.y, body.r, body.seed * 9, scene.job, spot.x, spot.y, spot.r]
        .map(Math.round)
        .join();
      const moved = key !== lit.key;
      if (!moved && !dirty) return;
      if (moved && calm) crossfade();
      lit.key = key;
      still = scene;
    } else {
      if (!pinnedQuality && quality.frame(elapsed)) sizeCanvas();
      clock += dt;
      // Nobody is touching anything: half the frames, half the battery.
      if (!dirty && ignition === 1 && now - touched > 2500 && frame % 2) return;
    }
    dirty = false;
    renderer.draw(scene, spot, clock, quality.detail);
  }
  request = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(request);
    events.abort();
    watcher.disconnect();
    flips.dispose();
    lenis?.destroy();
    ghost.remove();
    renderer?.dispose();
  };
}
