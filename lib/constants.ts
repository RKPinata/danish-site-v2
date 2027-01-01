export const THEME = {
  spaceBlack: "#0a0404",
  spaceDark: "#1a0a0d",
  nebulaRed: "#4e1a1a",
  nebulaCrimson: "#691b2d",
  starWhite: "#ffe8e8",
  glowRed: "#ff3333",
  glowOrange: "#ff6b35",
} as const;

export const PARTICLE_COUNT_DESKTOP = 8000;
export const PARTICLE_COUNT_MOBILE = 3000;

/** Career start date (first professional role from LinkedIn). Update when needed. */
export const CAREER_START_DATE = "2023-03-01";

export function getYearsOfExperience(): string {
  const start = new Date(CAREER_START_DATE);
  const now = new Date();
  const years =
    (now.getTime() - start.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
  const fullYears = Math.floor(years);
  return fullYears + "+";
}

export type Project = {
  id: string;
  title: string;
  /** Shown instead of the title. Put the file in `public/projects`. */
  logo?: { src: string; width: number; height: number };
  tagline: string;
  description: string;
  tech: string[];
  links: { label: string; href: string }[];
  /** Code to show side by side. The last one is the highlight. */
  code?: { label: string; source: string }[];
};

/** Shown in this order. To add a project, add an entry: `code` is optional. */
export const PROJECTS: Project[] = [
  {
    id: "xeno",
    title: "xeno",
    logo: { src: "/projects/xeno.svg", width: 184, height: 64 },
    tagline: "Game UI that updates itself",
    description:
      "My open source addon for Godot 4. You write what a health bar, a label or a menu shows, and xeno keeps it up to date. There are no setters or signals to wire up, and it runs about as fast as updating the label by hand.",
    tech: ["Godot 4.5+", "GDScript", "Native core", "MIT license"],
    links: [
      { label: "Visit the xeno site", href: "https://xeno-gd.vercel.app" },
      { label: "Read the code on GitHub", href: "https://github.com/RKPinata/xeno-gd" },
    ],
    code: [
      {
        label: "By hand",
        source: `# enemy.gd
signal health_changed

var health := 100:
	set(new_health):
		health = new_health
		health_changed.emit()

# health_bar.gd
func _ready():
	enemy.health_changed.connect(_update)
	_update()

func _update():
	value = enemy.health`,
      },
      {
        label: "With xeno",
        source: `# enemy.gd
var health := X.state(100)

# health_bar.gd
func _ready():
	X.effect(func():
		value = enemy.health.value)`,
      },
    ],
  },
];

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Months counted from year 0, so the distance between two dates is a subtraction. */
export function monthIndex(yearMonth: string): number {
  const [year, month] = yearMonth.split("-").map(Number);
  return year * 12 + month - 1;
}

export function monthParts(index: number) {
  return { month: MONTH_NAMES[index % 12], year: Math.floor(index / 12) };
}

function formatMonth(yearMonth: string): string {
  const { month, year } = monthParts(monthIndex(yearMonth));
  return `${month} ${year}`;
}

type Job = {
  company: string;
  role: string;
  /** "YYYY-MM" */
  start: string;
  /** "YYYY-MM", the last month there. Leave it out for the current job. */
  end?: string;
  summary?: string;
  highlights: { title: string; text: string }[];
};

/** Newest first. The facts come from docs/Muhammad_Danish_Product_Frontend_CV.pdf. */
const JOBS: Job[] = [
  {
    company: "respond.io",
    role: "Frontend Developer",
    start: "2025-03",
    summary: "A customer messaging platform with AI agents that chat, call and book meetings.",
    highlights: [
      {
        title: "AI Agents and Workflows",
        text: "I own the frontend. I've been shipping it since the first launch, and have led releases from technical plan to deployment.",
      },
      {
        title: "Release quality",
        text: "I set how frontend and QA share testing, and built a team of Claude Code agents that plan, write and review the tests.",
      },
      {
        title: "Feature flags",
        text: "I redesigned them to run on the backend instead of the browser, and now lead the rollout to every product team.",
      },
      {
        title: "Calendars",
        text: "I built one shared frontend for Google Calendar, Calendly and Cal.com, each with its own sign-in and meeting data.",
      },
    ],
  },
  {
    company: "Snappymob",
    role: "Software Engineer",
    start: "2023-07",
    end: "2025-02",
    highlights: [
      {
        title: "Cash advance",
        text: "I led core features of MoneyLion's cash advance product with React, Next.js and TypeScript.",
      },
      {
        title: "Access and feature flags",
        text: "I built authentication and access control APIs with NestJS and PostgreSQL, and introduced feature flags.",
      },
    ],
  },
  {
    company: "Furtory",
    role: "Frontend Engineer",
    start: "2023-03",
    end: "2023-05",
    highlights: [
      { title: "Video calling", text: "I built it with React and Sendbird." },
      { title: "Pet store app", text: "I co-developed it in React Native." },
    ],
  },
];

export const EXPERIENCE = JOBS.map((job) => ({
  ...job,
  period: `${formatMonth(job.start)} – ${job.end ? formatMonth(job.end) : "Present"}`,
}));

export const NAV_SECTIONS = [
  { id: "hero", label: "Cockpit" },
  { id: "about", label: "About" },
  { id: "projects", label: "Work" },
  { id: "contact", label: "Contact" },
];
