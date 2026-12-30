import type { Job, YearMonth } from "@/content/site";
import { PLANETS, pickPlanet, type PlanetLook } from "./planets";

/** How far above the star's centre the planets cross, in star radii. */
export const CHORD_OFFSET = 0.28;
const CHORD_HALF = Math.sqrt(1 - CHORD_OFFSET ** 2);

export type Transit = {
  id: string;
  company: string;
  role: string;
  summary?: string;
  url?: string;
  period: string;
  /** Months since year 0. Fractional for "now". */
  from: number;
  to: number;
  ongoing: boolean;
  /** Planet radius in star radii. Longer job, bigger planet. */
  size: number;
  seed: number;
  look: PlanetLook;
};

export type Career = {
  transits: Transit[];
  /** Edges of the light curve, in months. */
  from: number;
  to: number;
  now: number;
  /** Deepest dip, used to scale the curve. */
  depth: number;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthIndex(value: YearMonth): number {
  const [y, m] = value.split("-").map(Number);
  return y * 12 + m - 1;
}

function label(value: YearMonth): string {
  const [y, m] = value.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function nowInMonths(date: Date): number {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return y * 12 + m + (date.getUTCDate() - 1) / days;
}

export function yearsSince(start: YearMonth, date: Date): number {
  return Math.max(0, Math.floor((nowInMonths(date) - monthIndex(start)) / 12));
}

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function buildCareer(jobs: Job[], date: Date): Career {
  const now = nowInMonths(date);
  const transits = [...jobs]
    .sort((a, b) => monthIndex(b.start) - monthIndex(a.start))
    .map((job, i): Transit => {
      const from = monthIndex(job.start);
      const to = job.end ? monthIndex(job.end) + 1 : Math.max(now, from + 1);
      if (to <= from) {
        throw new Error(`content/site.ts: ${job.company} ends (${job.end}) before it starts (${job.start}).`);
      }
      const months = to - from;
      return {
        id: `job-${slug(job.company)}-${job.start}`,
        company: job.company,
        role: job.role,
        summary: job.summary,
        url: job.url,
        period: from > now ? `From ${label(job.start)}` : `${label(job.start)} – ${job.end ? label(job.end) : "Present"}`,
        from,
        to,
        ongoing: !job.end,
        size: Math.min(0.28, 0.062 + 0.032 * Math.sqrt(months)),
        seed: ((from * 7919) % 97) / 9.7,
        look: PLANETS[job.planet ?? pickPlanet(i, months)],
      };
    });

  const first = Math.min(now, ...transits.map((t) => t.from));
  const career: Career = { transits, from: first - 4, to: now + 2, now, depth: 0.01 };
  // Sampled rather than taken from the biggest planet, because jobs can overlap.
  for (const t of transits) {
    for (let i = 0; i <= 24; i++) {
      career.depth = Math.max(career.depth, lossAt(career, t.from + ((t.to - t.from) * i) / 24));
    }
  }
  return career;
}

/** Where Danish works today, if anywhere. */
export const currentJob = ({ transits, now }: Career) =>
  transits.find((t) => t.from <= now && (t.ongoing || t.to > now));

/**
 * Where a planet sits along its path at a given month: 0 is mid-transit,
 * negative is left of centre. A current job is mid-transit right now.
 */
export function pathAt(t: Transit, month: number): number {
  const reach = CHORD_HALF + t.size;
  return t.ongoing
    ? ((month - t.to) / (t.to - t.from)) * reach
    : ((month - (t.from + t.to) / 2) / ((t.to - t.from) / 2)) * reach;
}

/** The inverse, clamped to the job's own dates. */
export function monthAt(t: Transit, s: number): number {
  const reach = CHORD_HALF + t.size;
  const month = t.ongoing
    ? t.to + (s / reach) * (t.to - t.from)
    : (t.from + t.to) / 2 + (s / reach) * ((t.to - t.from) / 2);
  return Math.min(t.to, Math.max(t.from, month));
}

/** Fraction of the star's disc hidden by a planet: the overlap of two circles. */
export function dimming(size: number, s: number): number {
  const d = Math.hypot(s, CHORD_OFFSET);
  if (d >= 1 + size) return 0;
  if (d <= 1 - size) return size * size;
  const a = Math.acos((d * d + size * size - 1) / (2 * d * size));
  const b = Math.acos((d * d + 1 - size * size) / (2 * d));
  const kite =
    0.5 * Math.sqrt((-d + size + 1) * (d + size - 1) * (d - size + 1) * (d + size + 1));
  return (size * size * a + b - kite) / Math.PI;
}

/** Light missing from the star in a given month, 0 when nothing is crossing. */
export function lossAt(career: Career, month: number): number {
  let loss = 0;
  for (const t of career.transits) {
    if (month >= t.from && month <= t.to) loss += dimming(t.size, pathAt(t, month));
  }
  return loss;
}
