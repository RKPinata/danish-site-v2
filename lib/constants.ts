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
    tagline: "Reactive state for Godot 4",
    description:
      "Write what a health bar, a label or a menu shows, and xeno keeps it up to date. No setters, no signals to wire up, and about as fast as updating the label by hand.",
    tech: ["Godot 4.5+", "GDScript", "Native core", "Open source"],
    links: [
      { label: "Website", href: "https://xeno-gd.vercel.app" },
      { label: "GitHub", href: "https://github.com/RKPinata/xeno-gd" },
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
	X.effect(func(): value = enemy.health.value)`,
      },
    ],
  },
];

export const EXPERIENCE = [
  {
    company: "respond.io",
    role: "Frontend Developer",
    period: "Mar 2025 – Present",
  },
  {
    company: "Snappymob",
    role: "Software Engineer",
    period: "Jul 2023 – Feb 2025",
  },
  {
    company: "Furtory",
    role: "Frontend Engineer",
    period: "Mar 2023 – May 2023",
  },
  {
    company: "Doctorate Support Group (DSG)",
    role: "Web Dev Intern",
    period: "Feb 2022 – Apr 2022",
  },
  {
    company: "UNS Electrical",
    role: "Frontend Dev Intern",
    period: "Aug 2021 – Dec 2021",
  },
];

export const NAV_SECTIONS = [
  { id: "hero", label: "// HERO" },
  { id: "about", label: "// ABOUT" },
  { id: "projects", label: "// WORK" },
  { id: "contact", label: "// CONTACT" },
];
