# Notes for the next agent

## What the owner wants
A **polish of the existing spaceship concept**, not a redesign. In their words,
the 3D and assets feel clunky, so the vision comes across weak. Make the same
idea look great.

- Keep the concept: you sit in a cockpit, systems boot, you press LAUNCH, you
  fly forward into the content. Keep the section structure too.
- Keep the black and red palette. They like it.
- Visuals first. They will correct the copy later, so jobs and projects must
  stay easy to edit.
- Work in small steps and show a preview before going further. Keep token use low.
- `main` deploys to the live site. Ask before pushing to it.

## What went wrong last time
An earlier agent replaced the whole site with a different concept (a red star
with planets crossing it). The owner said it changed too much, and it was
reverted. Do not bring it back. It is in git history at `e16fe58`.

## Work to show
- **Showcase project for now: xeno-gd**, https://github.com/RKPinata/xeno-gd. It
  **replaces** the whole project list in `lib/constants.ts` (owner's decision, not
  done yet). They have more projects to add later, so keep the list easy to extend.
  Reactive state for Godot 4, site at https://xeno-gd.vercel.app. Read its README
  before writing about it.
- **The CV is the source of truth for jobs**: `docs/Muhammad_Danish_Product_Frontend_CV.pdf`.
  The site's copy has not been updated from it yet.
- **Snappymob ended in Feb 2025**, as the site already says. The owner was fairly
  but not fully sure. The CV says Mar 2025, so leave the site as it is.

Ask the owner:
- The CV leaves out the two internships the site lists. Keep them?
- Before putting the CV's company figures, phone number or email on the site itself.

## Where things are
- `components/sections/Hero.tsx`: boot lines, scroll lock, launch sequence
- `components/three/`: `CockpitView` (stars, streaks, sun), `ScrollZoomCamera`, `Effects` (bloom)
- `components/ui/CockpitSVG.tsx`: the whole dashboard, one flat SVG
- `components/ui/LaunchButton.tsx`: the hexagon button
- `lib/constants.ts`: jobs, projects, career start date. The current employer is
  also written by hand in `Hero.tsx` and `CockpitSVG.tsx`.

## Likely causes of the clunkiness
Found by reading the code. Not yet checked on screen, so look first.

- The cockpit never moves. Only the space behind it reacts to the cursor, so
  there is no depth between the ship and the view.
- The dashboard is static: the radar sweep, gauges and readouts do not animate
  or react to launch.
- Dashboard text is 5 to 13 units in a 1920-wide drawing, mostly at 15 to 60%
  opacity, so much of it will be unreadable.
- Green, blue and amber gauges break the black and red palette.
- The sun is a plain flat-coloured sphere with 16 segments.
- Star streaks are thin lines moved a fixed distance per frame, so they run
  faster on high refresh rate screens.
- Launch is a 0.6 s zoom followed by a scroll. After it, the spaceship is gone
  and the rest is standard glass cards.

## Also worth knowing
- The contact form does nothing when submitted, and four projects link to `#`.
- `public/textures/jupiter.jpg` and `lib/github.ts` are not used anywhere.
- `pnpm lint` already fails on `scripts/log-dev-url.js`.
