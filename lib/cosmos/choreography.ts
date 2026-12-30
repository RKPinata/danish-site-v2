import { CHORD_OFFSET, monthAt, type Career, type Transit } from "./career";
import { MOON, type PlanetLook } from "./planets";

/** Scroll given to each job, and to the plunge into the star after the last one, in screens. */
export const JOB_SCREENS = 0.9;
export const DIVE_SCREENS = 1;
export const ECLIPSE_SCREENS = 1.4;
/** Where in the eclipse the Contact link lands: just inside totality. */
export const TOTALITY_AT = 0.8;

export type Layout = {
  vw: number;
  vh: number;
  about: number;
  experience: number;
  work: number;
  contact: number;
  /** Scroll position where each job begins, then where the plunge begins and ends. */
  jobs: number[];
  dive: [number, number];
  eclipse: [number, number];
  /** Free height between the section title and the text below the company name. */
  clear: [number, number];
  /** Bottom left corner of the menu. */
  menu: [number, number];
};

export type Circle = { x: number; y: number; r: number };

export type Scene = {
  star: Circle;
  /** Alpha 0 when nothing is in front of the star. */
  body: Circle & { alpha: number; seed: number; look: PlanetLook };
  surface: number;
  glow: number;
  totality: number;
  job: number;
  /** Position of the light-curve cursor, in months. */
  month: number;
  /** 0..1 through the plunge. */
  dive: number;
  section: "top" | "about" | "experience" | "work" | "contact";
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

type Pose = Circle & { surface: number; glow: number };

function mixPose(a: Pose, b: Pose, t: number): Pose {
  // Radius in log space, so flying towards the star feels like constant speed.
  return {
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
    r: Math.exp(mix(Math.log(a.r), Math.log(b.r), t)),
    surface: mix(a.surface, b.surface, t),
    glow: mix(a.glow, b.glow, t),
  };
}

function poses(l: Layout) {
  const { vw, vh } = l;
  const tall = vw < vh * 0.85;
  const cover = Math.hypot(vw, vh);
  // On a phone the star has to fit between the title and the job's details.
  const [clearTop, clearBottom] = l.clear;
  // On a wide screen it stays a little way off the menu.
  const offMenu = Math.hypot(l.menu[0] - vw * 0.63, l.menu[1] - vh * 0.47) - 20;
  const room = Math.max(70, Math.min(vw * 0.44, vh * 0.25, (clearBottom - clearTop) / 2));
  return {
    hero: tall
      ? { x: vw * 0.5, y: vh * 0.43, r: Math.min(vw * 0.43, vh * 0.3), surface: 1, glow: 1 }
      : { x: vw * 0.5, y: vh * 0.5, r: Math.min(vh * 0.41, vw * 0.3), surface: 1, glow: 1 },
    about: tall
      ? { x: vw * 0.98, y: vh * 0.3, r: vw * 0.6, surface: 1, glow: 0.8 }
      : { x: vw * 0.86, y: vh * 0.52, r: Math.min(vh * 0.62, vw * 0.4), surface: 1, glow: 0.9 },
    experience: tall
      ? { x: vw * 0.5, y: Math.max(clearTop + room, Math.min(vh * 0.36, clearBottom - room)), r: room, surface: 1, glow: 0.9 }
      : { x: vw * 0.63, y: vh * 0.47, r: Math.min(vh * 0.44, vw * 0.33, offMenu), surface: 1, glow: 0.9 },
    inside: { x: vw * 0.5, y: vh * 0.5, r: cover * 1.7, surface: 0.35, glow: 0.8 },
    eclipse: {
      x: vw * 0.5,
      y: vh * 0.46,
      r: Math.min(vh * 0.33, vw * 0.42),
      surface: 0.42,
      glow: 0.8,
    },
  } satisfies Record<string, Pose>;
}

/** Everything on screen, worked out from the scroll position alone. */
export function direct(l: Layout, career: Career, scroll: number): Scene {
  const { vh } = l;
  const p = poses(l);
  const jobs = career.transits;
  const [diveStart, diveEnd] = l.dive;
  const starts = [...l.jobs, diveStart];

  let pose: Pose;
  const pan = clamp((scroll - diveEnd) / Math.max(1, l.contact - diveEnd));
  const inside = { ...p.inside, y: p.inside.y + (0.5 - pan) * vh * 1.1 };
  if (scroll < l.about) {
    pose = mixPose(p.hero, p.about, smoother(clamp(scroll / Math.max(1, l.about))));
  } else if (scroll < l.experience) {
    pose = mixPose(p.about, p.experience, smoother(clamp((scroll - (l.experience - vh)) / vh)));
  } else if (scroll < diveEnd) {
    const t = clamp((scroll - diveStart) / (diveEnd - diveStart));
    pose = mixPose(p.experience, inside, t * t * (3 - 2 * t));
  } else {
    const leave = clamp((scroll - (l.contact - vh)) / vh);
    pose = mixPose(inside, p.eclipse, smoother(leave));
  }

  // The surface calms down while the smaller About text passes over it.
  const reading =
    smooth(l.about, l.about + vh * 0.3, scroll) *
    (1 - smooth(l.experience - vh * 0.6, l.experience - vh * 0.1, scroll));
  pose.surface *= 1 - 0.58 * reading;

  let job = 0;
  while (job < jobs.length - 1 && scroll >= starts[job + 1]) job++;
  const through = (scroll - starts[job]) / Math.max(1, starts[job + 1] - starts[job]);

  const scene: Scene = {
    star: { x: pose.x, y: pose.y, r: pose.r },
    body: { x: 0, y: 0, r: 0, alpha: 0, seed: 0, look: MOON },
    surface: pose.surface,
    glow: pose.glow,
    totality: 0,
    job,
    month: scroll < diveStart ? career.now : career.from,
    dive: clamp((scroll - diveStart) / (diveEnd - diveStart)),
    section:
      scroll < l.about - vh * 0.45
        ? "top"
        : scroll < l.experience - vh * 0.5
          ? "about"
          : scroll < l.work - vh * 0.5
            ? "experience"
            : scroll < l.contact - vh * 0.4
              ? "work"
              : "contact",
  };

  if (jobs.length && scroll > l.experience - vh && scroll < diveStart + 0.02 * vh) {
    placePlanet(scene, l, jobs[job], through, job === 0);
  }
  if (scroll > l.contact - vh * 0.2) placeMoon(scene, l, scroll);
  return scene;
}

function placePlanet(scene: Scene, l: Layout, t: Transit, f: number, newest: boolean) {
  const { star } = scene;
  const reach = t.look.ring ? 2.4 : 1.1;
  const enter = (l.vw - star.x) / star.r + t.size * reach;
  const exit = -(star.x / star.r + t.size * reach);
  // The current job is already halfway across when you arrive.
  const from = newest && t.ongoing ? 0.3 : enter;
  const s = f < 0 ? mix(from, enter, clamp(-f / 0.9)) : mix(from, exit, f);
  scene.body = {
    x: star.x + s * star.r,
    y: star.y - CHORD_OFFSET * star.r,
    r: t.size * star.r,
    alpha: 1,
    seed: t.seed,
    look: t.look,
  };
  scene.month = Math.min(scene.month, monthAt(t, s));
}

function placeMoon(scene: Scene, l: Layout, scroll: number) {
  const { star } = scene;
  const [from, to] = l.eclipse;
  const e = clamp((scroll - from) / Math.max(1, to - from));
  const t = clamp(e / (TOTALITY_AT - 0.06));
  // Eases into place, so the last bead of light lingers.
  const distance = (1 - t) ** 1.7 * 2.6;
  scene.body = {
    x: star.x + distance * 0.86 * star.r,
    y: star.y - distance * 0.51 * star.r,
    r: star.r * 1.03,
    alpha: 1,
    seed: 0,
    look: MOON,
  };
}

/** The usual layout, where the jobs and the eclipse are pinned to the screen. */
export function pinned(l: Pick<Layout, "vh" | "experience" | "contact">, jobs: number) {
  const { vh, experience, contact } = l;
  const diveStart = experience + jobs * JOB_SCREENS * vh;
  return {
    jobs: Array.from({ length: jobs }, (_, i) => experience + i * JOB_SCREENS * vh),
    dive: [diveStart, diveStart + DIVE_SCREENS * vh] as [number, number],
    eclipse: [contact, contact + ECLIPSE_SCREENS * vh] as [number, number],
  };
}

/** Totality depends on what is showing once the cursor has nudged the Moon. */
export function totalityOf(scene: Scene): number {
  const { star, body } = scene;
  if (body.look !== MOON || body.alpha === 0) return 0;
  const showing = (star.r + Math.hypot(star.x - body.x, star.y - body.y) - body.r) / star.r;
  return 1 - smooth(0.03, 0.42, showing);
}
