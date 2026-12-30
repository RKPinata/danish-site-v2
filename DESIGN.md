---
name: Transit
colors:
  void: "#000000"
  ink: "#000000"
  paper: "#fff2f0"
  hot: "#ff3333"
  mid: "#cc1616"
typography:
  display: { fontFamily: WildWorld, fontWeight: 400, textTransform: uppercase }
  title: { fontFamily: Mona Sans, fontStretch: 125%, fontWeight: 780 }
  body: { fontFamily: Mona Sans, fontSize: 1.0625rem, lineHeight: 1.55 }
---

# Transit

Astronomers find planets by watching a star dim as something crosses it. Here the star is Danish and the planets are jobs. One star, one light, one page.

## Principles

- **The star is the page.** It is never a background picture. It moves, grows until you are inside it, and goes dark. Everything else reacts to it.
- **Data draws the visuals.** Planet size is time spent. Dip width is the dates, dip depth is the planet covering the star. If a visual does not come from content, question it.
- **One trick, used everywhere.** Type is light in space and dark on the star, and flips exactly at the edge. The cursor opens a sunspot that flips it back. The Moon does the same at the end. New features should use this before inventing another effect.
- **No costumes.** No dials, fake readouts, boot screens, glass panels, neon text or scroll locks.

## Colour

Black, red and a warm white. That is all of it, and it is Danish's own choice.

- **Black** is space, the Moon, and all text that sits on the star.
- **Red**, `#ff3333`, belongs to the star. It never appears as text, a border or an accent on black.
- **Warm white**, `#fff2f0`, is text in space, and the hottest points of the star. Any warmer and it reads pink next to the red.
- Planets are bone, ash and red.

Watch for drift. Red blended towards white turns pink, and dim warm white turns beige. Go through brighter red instead, and keep white for small, hot points.

Text colours are CSS variables in `app/globals.css`. The star reads `lib/cosmos/palette.ts`, and `--hot` and `--mid` repeat two of its values for the flat star that stands in when there is no WebGL. Black on `hot` is 5.8:1; black on `mid` is 3.5:1, so `mid` is for texture and never a ground for small text.

## Type

- **WildWorld** for the name, company names and section openers. Always uppercase, never below 1rem. It has no `@ & ( ) ' ,` or accents, so those fall back to Mona Sans at its heaviest and widest.
- **Mona Sans Expanded**, heavy, for project titles.
- **Mona Sans** for everything else.

## Layout

One gutter, `--gutter`, on both sides. Text sits left, the star sits right or centre. Small text stays clear of the star's edge, where the glow is brightest; large text is welcome to cross it.

## Motion

Scroll drives everything, and the same scroll position always gives the same picture. Two things move alone: the star's surface, and the sunrise through the name on load. Hover feedback stays under 350 ms. With reduced motion the scenes crossfade and nothing travels.
