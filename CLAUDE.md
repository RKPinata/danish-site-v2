# Notes for the next agent

## What the owner wants
**Be ambitious and creative inside the existing spaceship concept.** An earlier
version of this file asked for a cautious polish. The owner corrected that: the
problem was changing the concept, never doing too much with it.

- Keep the concept: you sit in a cockpit, systems boot, you press LAUNCH, you
  fly forward into the content. Keep the section structure too.
- Keep the black and red palette. They like it.
- Controls should be tasteful: thin lines and quiet lettering, not arcade buttons.
- No made-up stats. Every cockpit readout is either true or a live instrument.
- Jobs and projects must stay easy to edit: `JOBS` and `PROJECTS` in `lib/constants.ts`.
- Show a preview before going further. Keep token use low.
- `main` deploys to the live site. Ask before pushing to it.

## What went wrong last time
An earlier agent replaced the whole site with a different concept (a red star
with planets crossing it). The owner said it changed too much, and it was
reverted. Do not bring it back. It is in git history at `e16fe58`.

## Work to show
- **xeno-gd is the only project shown**, https://github.com/RKPinata/xeno-gd, reactive
  state for Godot 4, site at https://xeno-gd.vercel.app. Show the project itself through
  its code. The owner does not want its example game on the site. More projects may come
  later: add them to `PROJECTS` in `lib/constants.ts`. Read a project's README before
  writing about it.
- **The CV is the source of truth for jobs**: `docs/Muhammad_Danish_Product_Frontend_CV.pdf`.
  The site leaves out its company figures (user counts, costs, percentages): ask first.
- **The two internships (UNS Electrical, Doctorate Support Group) were removed** at the owner's
  request. Do not add them back.
- **Snappymob ended in Feb 2025**, as the site already says. The owner was fairly
  but not fully sure. The CV says Mar 2025, so leave the site as it is.

Ask the owner:
- Before putting the CV's company figures, phone number or email on the site itself.

## Look of the page below the cockpit
- Wild World is for names only: DANISH, company names, the year beside the flight path.
  Everything else you read is Mona Sans, in three sizes: `statement`, `text-lead`, `text-copy`.
  JetBrains Mono is only for code and the cockpit's readouts, Space Grotesk only for LAUNCH.
- Nothing under 16px except code. No small labels above headings, no cards.
- Copy is 18px on phones, weight 450, with no joined letters (ligatures). Behind it the stars drop almost
  to black while the red clouds stay (`READING_STAR_DIM` in `space/uniforms.ts`). The owner found it hard to read before.
- About, xeno and Contact share the same two columns.
- Lime belongs to xeno's logo and its calls in the code sample. Use it nowhere else.
- The design skill `impeccable` is in `.claude/skills`: `/impeccable critique`, `polish` and so on.

## Where things are
- `lib/flight.ts`: the shared state of the trip (power, thrust, warp, flash, ship).
  Only `lib/hooks/useLaunchSequence.ts` writes it. Everything in 3D reads it per frame.
- `components/three/ship/`: the cockpit model. `structure.ts` is the hull,
  `controls.ts` the moving parts, `screens.ts` the displays (drawn on canvases).
- `lib/cockpit.ts`: what the cockpit screens say. Jobs come from `EXPERIENCE`, and
  the current employer is its first entry. It is still written by hand in `Hero.tsx`.
- `components/sections/WorkHistory.tsx`: the flight through the jobs, drawn from `JOBS`.
  `lib/hooks/useFlightPath.ts` steers the small ship. Lit and still is the CSS default, so
  it also works without JavaScript and with Reduce Motion.
- `components/three/space/`: sun, stars, dust and the warp tunnel.
- `components/three/CameraRig.tsx`: the pilot's head, in metres, eye at the origin.
- `components/three/Scene.tsx`: one fixed canvas behind the whole page. It lowers its
  own quality on slow machines, and drops to 30 fps without effects after arrival.
- `components/ui/LaunchButton.tsx`: the LAUNCH control, a real button over the scene.
- `lib/constants.ts`: jobs, projects, career start date.

Only colours above 1.0 glow (bloom threshold), which keeps the screen text sharp.

## Graphics on phones
- One invalid pixel (NaN) blurred by the glow blacks out the whole screen, and Apple
  chips produce them more easily. In shaders, never `pow()` a value that can dip below
  zero, and never call `smoothstep(high, low, x)`. `PictureGuard.tsx` filters what slips through.
- `Scene.tsx` also checks its own picture, and restarts after a lost graphics context.
  Its `data-picture` attribute says what it had to give up.
- LAUNCH always plays the full warp, even with the Reduce Motion setting on (owner's decision).
- iPhones show a popup before sharing tilt. Only the small phone icon may ask for it,
  never LAUNCH, or the popup covers the flight.

## Also worth knowing
- The contact form is not connected to anything. Submitting it says so and points to LinkedIn.
- `public/textures/jupiter.jpg` and `lib/github.ts` are not used anywhere.
- Smoothness has only been tested with software rendering, never on a real GPU or phone.
- `pnpm lint` already fails on `scripts/log-dev-url.js`.
