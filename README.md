# Danish

A portfolio in which one star runs through the whole page. Every job is a planet crossing its face, the star dims a little each time, and the page ends in a total eclipse.

## Changing the content

Everything the site says is in [`content/site.ts`](content/site.ts).

**Adding a job.** Put it in `experience`:

```ts
{
  company: "New Place",
  role: "Senior Frontend Engineer",
  start: "2027-01",
  // end: "2028-06",         leave out while you work there
  // summary: "One or two sentences.",
  // url: "https://example.com",
}
```

Remember to give the previous job an `end`. A date in the wrong format, or an end before its start, stops the build with a message. The rest follows from the dates: the planet and its size (longer job, bigger planet), the dip in the light curve, the length of the scroll, "Present", and the job named under your name at the top.

The planet is picked for you. To choose one, add `planet: "ringed"`, or `"gas"`, `"ocean"`, `"ice"`, `"lava"`, `"rock"`.

**Adding an email.** Fill in `contact.email` and it becomes the first link in the eclipse.

## Running it

```bash
pnpm install
```

```bash
pnpm dev
```

This serves over HTTPS, so the first run may ask for your password to install a local certificate. `npx next dev` skips that.

## How it works

| File | Job |
| --- | --- |
| `lib/cosmos/career.ts` | Turns job dates into planets, and works out how much light each one blocks |
| `lib/cosmos/lightcurve.ts` | Draws that as the timeline |
| `lib/cosmos/choreography.ts` | Where the star, planet and Moon are at any scroll position |
| `lib/cosmos/shaders/` | The star, its corona and the planets, drawn in one full-screen WebGL pass |
| `lib/cosmos/flips.ts` | Makes text change colour exactly at the star's edge |
| `lib/cosmos/engine.ts` | The frame loop: scroll, cursor, layout, fallbacks |
| `lib/cosmos/quality.ts` | Finds the sharpest resolution the machine can keep up with |
| `lib/cosmos/palette.ts`, `planets.ts` | The colours |
| `lib/display.ts` | Sizes the big type so any name fits |

Wrap any new text in `<Flip>` so it stays readable both on the star and off it.

The renderer lowers its resolution on slow machines. `?best` in the address turns that off, which is handy for screenshots. Reduced-motion visitors get crossfades instead of travel, browsers without WebGL get a flat star, and the page reads normally without JavaScript.

The page rebuilds once a day so that "Present" and the years of experience stay true.
