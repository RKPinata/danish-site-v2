"use client";

import { useEffect, type RefObject } from "react";

/** Scrolling this many pixels the other way turns the ship around. */
const TURN_AFTER = 18;
/** Pixels per second that burn the engine at full length. */
const FULL_THRUST = 2200;
/** The ship drifts this share of the screen up while it crosses a name, and back down in the lane. */
const DRIFT = 0.14;
/** The ship's usual height on screen, as `--line` in the stylesheet. Steadier than innerHeight, which jumps with a phone's toolbar. */
const LINE = 0.56;
/** How far the ship pushes the month ticks aside, in pixels along the lane. */
const WAKE = 44;
/** A jump further than this is a link or a reload, not flying: no sparks. */
const JUMP = 500;

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
/** Leaves straight, crosses fast, arrives straight. */
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Smoothing that does not depend on the frame rate. */
const ease = (dt: number, ms: number) => 1 - Math.exp(-dt / ms);

/**
 * A stretch of the path. A lane is straight down, a crossing has two different sides.
 * `lead` is how far below its usual height on screen the ship is when the stretch starts.
 */
type Leg = { top: number; bottom: number; from: number; to: number; lead: number };

/** Where the ship is on the track, when its usual height on screen is at `line` on the track. */
function shipAt(legs: Leg[], line: number) {
  for (let i = 0; i < legs.length; i++) {
    const { top, bottom, lead } = legs[i];
    const next = legs[i + 1]?.lead ?? 0;
    const start = top - lead;
    const stop = bottom - next;
    if (line > stop && i < legs.length - 1) continue;
    const t = clamp((line - start) / (stop - start || 1));
    return clamp(line + lead + (next - lead) * t * t * (3 - 2 * t), top, bottom);
  }
  return 0;
}

function xAt(legs: Leg[], y: number) {
  const leg = legs.find(({ bottom }) => y <= bottom) ?? legs[legs.length - 1];
  const t = clamp((y - leg.top) / (leg.bottom - leg.top || 1));
  return leg.from + (leg.to - leg.from) * smoother(t);
}

/** Degrees away from straight down. */
function headingAt(legs: Leg[], y: number) {
  return (-Math.atan2(xAt(legs, y + 2) - xAt(legs, y - 2), 4) * 180) / Math.PI;
}

/** The height at which a crossing reaches `x`. */
function crossingAt(leg: Leg, x: number) {
  const share = (x - leg.from) / (leg.to - leg.from || 1);
  let low = 0;
  let high = 1;
  for (let i = 0; i < 16; i++) {
    const middle = (low + high) / 2;
    if (smoother(middle) < share) low = middle;
    else high = middle;
  }
  return leg.top + low * (leg.bottom - leg.top);
}

function drawCourse(legs: Leg[]) {
  const points = [`M${legs[0].from.toFixed(1)} ${legs[0].top.toFixed(1)}`];
  for (const leg of legs) {
    const steps = leg.from === leg.to ? 1 : 56;
    for (let i = 1; i <= steps; i++) {
      const y = leg.top + ((leg.bottom - leg.top) * i) / steps;
      points.push(`L${xAt([leg], y).toFixed(1)} ${y.toFixed(1)}`);
    }
  }
  return points.join("");
}

/**
 * Steers the ship. CSS keeps it at the same height on screen, so this only reads how far down the track it is
 * and works out the rest: where the path is there, what it has lit, and which month it is passing.
 * Everything is measured from the track, never from the page, so nothing goes stale when the page above changes.
 *
 * `plan` is "latest month:number of months" for each job.
 */
export function useFlightPath(trackRef: RefObject<HTMLElement | null>, plan: string) {
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const all = <T extends Element = HTMLElement>(name: string, root: Element = track) =>
      Array.from(root.querySelectorAll<T & HTMLElement>(`[data-part="${name}"]`));
    const [holder] = all("holder");
    const [ship] = all("ship");
    const [flame] = all("flame");
    const [light] = all("light");
    const [flown] = all("flown");
    const [heat] = all("heat");
    const [heatCourse] = all("heat-course");
    const readouts = all("readout");
    const courses = all<SVGPathElement>("course");
    const sparks = all("spark");
    const spans = plan.split(",").map((span) => span.split(":").map(Number));
    const jobs = Array.from(track.querySelectorAll("li")).map((item, i) => ({
      item,
      last: spans[i][0],
      months: spans[i][1],
      lane: all("lane", item)[0],
      gates: all("gate", item),
      letters: all("letter", item),
      rows: all("row", item),
      ticks: all("tick", item),
      monthStrip: all("month-strip", item)[0],
      yearStrips: all("year-strip", item),
      /** How many months back the reels show. They always come to rest on a whole month. */
      shown: -1,
    }));
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

    let legs: Leg[] = [];
    /** Lights up once the ship is this far down the track. */
    let lamps: { el: HTMLElement; at: number; lit?: boolean; sparks: number }[] = [];
    let ticks: { el: HTMLElement; at: number; lit?: boolean; pushed: number }[] = [];
    let end = 0;
    let height = 0;
    let heatHeight = 0;
    let raf = 0;
    let then = 0;
    let y = -1;
    let scrolled = window.scrollY;
    let drift = 0;
    let turned = 0;
    let turn = 0;
    let thrust = 0;
    let nextSpark = 0;

    const measure = () => {
      // "arming" shows the first picture without playing anything: you may have reloaded halfway down
      track.dataset.flight = calm.matches ? "still" : "arming";
      const base = track.getBoundingClientRect();
      const place = (el: Element) => {
        const box = el.getBoundingClientRect();
        return { x: box.left - base.left + box.width / 2, top: box.top - base.top, bottom: box.bottom - base.top };
      };
      const lanes = jobs.map(({ lane }) => place(lane));
      height = parseFloat(getComputedStyle(holder).top);
      heatHeight = heat.offsetHeight;
      const leads = lanes.map(({ top, bottom }) => Math.min((height / LINE) * DRIFT, (bottom - top) * 0.24));
      legs = [];
      lanes.forEach((lane, i) => {
        const before = lanes[i - 1] ?? { x: base.width - lane.x, bottom: 0 };
        legs.push({ top: before.bottom, bottom: lane.top, from: before.x, to: lane.x, lead: leads[i - 1] ?? leads[0] });
        legs.push({ top: lane.top, bottom: lane.bottom, from: lane.x, to: lane.x, lead: -leads[i] });
      });
      end = lanes[lanes.length - 1].bottom;
      track.style.setProperty("--end", `${end.toFixed(1)}px`);
      track.style.setProperty("--at", `${lanes[0].top.toFixed(1)}px`);
      const course = drawCourse(legs);
      courses.forEach((path) => path.setAttribute("d", course));

      lamps = jobs.flatMap(({ letters, rows, gates, item }, i) => {
        const crossing = legs[i * 2];
        const ahead = Math.sign(crossing.to - crossing.from);
        return [
          ...letters.map((el) => {
            const { x, top } = place(el);
            // Lit as the nose touches it. The first letters wait until the ship has come down to them.
            const reached = crossingAt(crossing, x - ahead * el.offsetWidth * 0.55);
            return { el, at: Math.max(reached, top - 36 + Math.abs(x - crossing.from) * 0.05), sparks: 3 };
          }),
          ...rows.map((el) => ({ el, at: Math.min(place(el).top + 20, end - 1), sparks: 0 })),
          ...gates.map((el, k) => ({ el, at: k ? end - 2 : lanes[i].top - 6, sparks: 12 })),
          { el: item, at: lanes[i].top - 6, sparks: 0 },
        ];
      });
      ticks = jobs.flatMap(({ ticks: marks, months }, i) =>
        marks.map((el, k) => ({
          el,
          at: lanes[i].top + (months > 1 ? k / (months - 1) : 0) * (lanes[i].bottom - lanes[i].top),
          pushed: -1,
        }))
      );
      y = -1;
    };

    const spark = (x: number, top: number, count: number, heading: number) => {
      for (let i = 0; i < count; i++) {
        const el = sparks[nextSpark++ % sparks.length];
        // A gate throws them out through its six corners, a letter back along the trail
        const angle = count > 6 ? (i * Math.PI) / 3 + (i >= 6 ? 0.16 : 0) : heading + Math.PI + (Math.random() - 0.5) * 1.9;
        const reach = count > 6 ? (i >= 6 ? 66 : 108) : 50 + Math.random() * 90;
        const from = count > 6 ? 30 : 6;
        const at = (distance: number, length: number) =>
          `translate(${(x + Math.cos(angle) * distance).toFixed(1)}px, ${(top + Math.sin(angle) * distance).toFixed(1)}px) rotate(${angle.toFixed(2)}rad) scaleX(${length})`;
        el.animate(
          [
            { transform: at(from, 1), opacity: 1 },
            { opacity: 0.9, offset: 0.5 },
            { transform: at(reach, 0.2), opacity: 0 },
          ],
          { duration: 520 + Math.random() * 420, easing: "cubic-bezier(0.12, 0.7, 0.3, 1)" }
        );
      }
    };

    /** Turns the reels toward the month the ship is passing. Returns true once they have stopped. */
    const turnReels = (dt: number, atOnce: boolean) => {
      let settled = true;
      jobs.forEach((job, i) => {
        const { last, months, monthStrip, yearStrips } = job;
        const lane = legs[i * 2 + 1];
        const goal = calm.matches
          ? months - 1
          : Math.round(clamp((y - lane.top) / (lane.bottom - lane.top || 1)) * (months - 1));
        if (job.shown === goal) return;
        const gap = goal - job.shown;
        job.shown = atOnce || Math.abs(gap) < 0.006 ? goal : job.shown + gap * ease(dt, 75);
        settled &&= job.shown === goal;
        monthStrip.style.translate = `0 ${((-100 * job.shown) / months).toFixed(3)}%`;
        const yearsBack = (back: number) => Math.floor(last / 12) - Math.floor((last - back) / 12);
        const passed = Math.floor(job.shown);
        const years = yearsBack(passed) + (yearsBack(passed + 1) - yearsBack(passed)) * (job.shown - passed);
        yearStrips.forEach((strip) => {
          strip.style.translate = `0 ${((-100 * years) / strip.children.length).toFixed(3)}%`;
        });
      });
      return settled;
    };

    const update = (now: number) => {
      raf = 0;
      // Browsers do not always announce a changed Reduce Motion setting
      if (calm.matches !== (track.dataset.flight === "still")) measure();
      const dt = Math.min(64, then ? now - then : 16);
      const still = calm.matches;
      const before = y;
      const first = before < 0;
      const box = track.getBoundingClientRect();
      const line = height - box.top;
      y = still ? legs[1].top : shipAt(legs, line);
      // Somewhere else on the page, with nothing left to change
      if (y === before && track.dataset.flight === "live" && (box.bottom < -300 || box.top > window.innerHeight + 300)) {
        scrolled = window.scrollY;
        then = 0;
        return;
      }
      /** What is left to move after CSS has held the element at its usual height. */
      const shift = (low: number, high: number) => (still ? 0 : clamp(y, low, high) - clamp(line, low, high)).toFixed(1);

      const moved = window.scrollY - scrolled;
      scrolled = window.scrollY;
      drift = Math.sign(moved) === Math.sign(drift) ? drift + moved : moved || drift;
      if (Math.abs(drift) > TURN_AFTER) turn = drift < 0 && !still ? 1 : 0;
      turned += (turn - turned) * ease(dt, 130);
      if (still) turn = turned = thrust = 0;
      const speed = still ? 0 : clamp((Math.abs(moved) / dt) * (1000 / FULL_THRUST));
      thrust += (speed - thrust) * ease(dt, speed > thrust ? 90 : 320);

      const x = xAt(legs, y);
      const heading = headingAt(legs, y);
      const bank = Math.abs(headingAt(legs, y + 26) - headingAt(legs, y - 26));
      const at = `translate(${x.toFixed(1)}px, ${shift(0, end)}px)`;
      ship.style.transform = `${at} rotate(${(heading + turned * 180).toFixed(2)}deg) scaleX(${(1 - Math.min(0.42, bank / 130)).toFixed(3)})`;
      flame.style.transform = `scaleY(${(0.28 + thrust * 1.1).toFixed(3)})`;
      light.style.transform = `${at} scale(${(0.82 + thrust * 0.3).toFixed(3)})`;

      heat.style.transform = `translateY(${shift(0, end)}px)`;
      readouts.forEach((readout, i) => {
        readout.style.transform = `translateY(${shift(legs[i * 2 + 1].top, legs[i * 2 + 1].bottom)}px)`;
      });

      if (y !== before) {
        flown.style.clipPath = `inset(-60px -60px ${still ? "-60px" : `calc(100% - ${y.toFixed(1)}px)`} -60px)`;
        heatCourse.style.transform = `translateY(${(heatHeight - y).toFixed(1)}px)`;
        const flying = !first && Math.abs(y - before) < JUMP;
        for (const lamp of lamps) {
          const lit = still || y >= lamp.at;
          if (lit === lamp.lit) continue;
          lamp.lit = lit;
          lamp.el.toggleAttribute("data-lit", lit);
          // Lit by the ship just now, not by a reload or a resize: only these flash
          lamp.el.toggleAttribute("data-fresh", lit && flying);
          if (lit && flying && lamp.sparks) {
            spark(xAt(legs, lamp.at), lamp.at, lamp.sparks, ((headingAt(legs, lamp.at) + 90) * Math.PI) / 180);
          }
        }
      }
      const reelsStopped = turnReels(dt, first || still);
      heat.style.opacity = (still ? 0 : (0.3 + thrust * 0.7) * (1 - turned)).toFixed(3);

      for (const tick of ticks) {
        const lit = still || y >= tick.at - 1;
        if (lit !== tick.lit) {
          tick.lit = lit;
          tick.el.toggleAttribute("data-lit", lit);
        }
        const away = (tick.at - y) / WAKE;
        const pushed = still || Math.abs(away) > 3 ? 0 : Math.exp(-away * away) * (0.55 + thrust * 0.45);
        if (Math.abs(pushed - tick.pushed) > 0.002) {
          tick.pushed = pushed;
          tick.el.style.setProperty("--push", pushed.toFixed(3));
        }
      }

      if (!still && !first) track.dataset.flight = "live";
      const busy = first || !reelsStopped || thrust > 0.004 || Math.abs(turn - turned) > 0.002;
      then = busy && !still ? now : 0;
      if (then) schedule();
    };
    const schedule = () => {
      raf ||= requestAnimationFrame(update);
    };
    const remeasure = () => {
      measure();
      schedule();
    };

    // Fonts arriving late and a narrower window both change the track
    const resized = new ResizeObserver(remeasure);
    resized.observe(track);
    jobs.forEach(({ lane }) => resized.observe(lane));
    // The track can also move without scrolling: the cockpit above it goes away without WebGL
    const shifted = new ResizeObserver(schedule);
    shifted.observe(document.body);
    window.addEventListener("resize", remeasure);
    window.addEventListener("scroll", schedule, { passive: true });
    calm.addEventListener("change", remeasure);
    return () => {
      cancelAnimationFrame(raf);
      resized.disconnect();
      shifted.disconnect();
      window.removeEventListener("resize", remeasure);
      window.removeEventListener("scroll", schedule);
      calm.removeEventListener("change", remeasure);
      delete track.dataset.flight;
    };
  }, [trackRef, plan]);
}
