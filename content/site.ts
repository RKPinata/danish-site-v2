/**
 * Everything the site says lives in this file.
 *
 * Adding a job: put it at the top of `experience`. Its planet, its dip in the
 * light curve, its place in the scroll and the years-of-experience figure are
 * all worked out from the dates. Nothing else needs touching.
 */

import type { PlanetKind } from "@/lib/cosmos/planets";

type Month = "01" | "02" | "03" | "04" | "05" | "06" | "07" | "08" | "09" | "10" | "11" | "12";
/** Year, then month: "2025-03" */
export type YearMonth = `20${number}-${Month}`;
type Url = `https://${string}`;

export type Job = {
  company: string;
  role: string;
  start: YearMonth;
  /** Leave out while you still work there. */
  end?: YearMonth;
  /** One or two sentences. Optional. */
  summary?: string;
  url?: Url;
  /** Optional. Picked automatically when left out. */
  planet?: PlanetKind;
};

export type Project = {
  title: string;
  description: string;
  tech: string[];
  /** Leave out when there is nothing public to link to. */
  url?: Url;
};

export const profile = {
  name: "Danish",
  title: "Frontend engineer",
  tagline: "Building interfaces at the edge of the void.",
  description:
    "Danish is a frontend engineer who builds human-centered applications that look and feel good.",
  /** First professional role, used for years of experience. */
  careerStart: "2023-03" as YearMonth,
};

export const about = {
  statement:
    "I build human-centered applications that look and feel good. I believe in doing things the right way, but I prioritize getting things done even more.",
  body: [
    "Good software comes from good communication, and I care about clean architecture, performance, and the details that make interfaces feel alive.",
    "I explore design systems, typography, and animation when I'm not in the codebase. Always building, always learning.",
  ],
};

export const sections = {
  experience: {
    title: "Where I've shipped",
    note: "Every planet is a job. The star dims while one crosses, and the line below keeps the record.",
  },
  work: { title: "Selected projects" },
};

/** Newest first. */
export const experience: Job[] = [
  {
    company: "respond.io",
    role: "Frontend Developer",
    start: "2025-03",
    url: "https://respond.io",
    planet: "ringed",
  },
  {
    company: "Snappymob",
    role: "Software Engineer",
    start: "2023-07",
    end: "2025-02",
    planet: "gas",
  },
  {
    company: "Furtory",
    role: "Frontend Engineer",
    start: "2023-03",
    end: "2023-05",
    planet: "ocean",
  },
  {
    company: "Doctorate Support Group",
    role: "Web Dev Intern",
    start: "2022-02",
    end: "2022-04",
    planet: "ice",
  },
  {
    company: "UNS Electrical",
    role: "Frontend Dev Intern",
    start: "2021-08",
    end: "2021-12",
    planet: "lava",
  },
];

export const projects: Project[] = [
  {
    title: "AI Agents @ respond.io",
    description:
      "Led Test AI Agent feature for secure agent testing; delivered AI Agent management and conversation summarization. Resolved production issues with Sentry and backend collaboration; drove component consistency and JSDoc type documentation.",
    tech: ["Vue", "Pinia", "Tanstack Query", "Tailwind CSS"],
    url: "https://respond.io",
  },
  {
    title: "MoneyLion Instacash",
    description:
      "Core features for cash advance serving millions. Spearheaded performance and architecture improvements that reduced network requests and load times by over 50% with useSWR and Zustand.",
    tech: ["React", "useSWR", "Zustand"],
  },
  {
    title: "JBI Access & Auth (JAAS)",
    description:
      "Designed and implemented NestJS API modules with TypeORM and PostgreSQL; proposed and implemented feature flags for controlled rollouts and A/B testing.",
    tech: ["NestJS", "Vue", "TypeORM", "PostgreSQL"],
  },
  {
    title: "Vet on Call / Pet Mall",
    description:
      "Video call app with Alibaba Cloud and Vercel deployment; significantly reduced time to connect to a vet. Pet Mall: React Native e-commerce with mobile team.",
    tech: ["React Native", "WebRTC", "Vercel"],
  },
  {
    title: "BeyondGo / Snappymob",
    description:
      "Webflow-based pages for a crypto startup; layouts, image carousel, responsiveness, scroll animation. Snappymob: site revamp, interactions, and bug fixes from design.",
    tech: ["Webflow"],
  },
];

export const contact = {
  heading: "Get in touch",
  /** Fill this in and an email link appears first in the list. */
  email: "",
  links: [
    { label: "LinkedIn", url: "https://www.linkedin.com/in/danishteuku/" },
    { label: "GitHub", url: "https://github.com/RKPinata" },
  ],
};
