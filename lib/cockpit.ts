import { EXPERIENCE, NAV_SECTIONS, getYearsOfExperience } from "@/lib/constants";

/**
 * Everything written on the cockpit screens. Nothing here is a made-up number:
 * live readouts come from the flight state, the rest is real copy.
 */

export const MISSION = {
  employer: EXPERIENCE[0].company,
  role: "Frontend",
  sector: "KL",
  timeZone: "Asia/Kuala_Lumpur",
  years: getYearsOfExperience,
};

/** From the technical skills in docs/Muhammad_Danish_Product_Frontend_CV.pdf */
export const STACK = [
  {
    group: "FRONTEND",
    items: ["Vue 3", "React", "Next.js", "TypeScript", "JavaScript", "Pinia", "TanStack Query", "Zustand", "Vite"],
  },
  {
    group: "TESTING & DELIVERY",
    items: ["Playwright", "CI/CD", "Vercel", "Sentry", "PostHog", "Claude Code"],
  },
  {
    group: "BACKEND & APIS",
    items: ["Node.js", "NestJS", "PostgreSQL", "REST", "WebSockets", "OAuth"],
  },
];

export const FLIGHT_LOG = EXPERIENCE;

/** Radar contacts: the sections ahead of you. The first one (the hero) is where you are sitting. */
export const SECTORS_AHEAD = NAV_SECTIONS.slice(1).map(({ label }) => label.replace("// ", ""));
