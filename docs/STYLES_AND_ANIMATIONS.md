# Styles and animations: the proposed split

**Looking for everything that is in the app? It is all in [Every style and animation](ANIMATIONS.md), with pictures.**

This page is only a proposal, and the table below is an example with three animations, not the full list.

Status: **proposal, waiting for a yes.** Three styles have been drawn as a sample. Asked for on 2026-12-20.

Until now one list mixed two things. They become two:

- A **style** is a whole world: its materials, shapes, letters, people, background, and how things arrive, move and leave.
- An **animation** shows one kind of content: a route, a bar chart, a quote, a person reacting.

Every style can draw every animation, each in its own way. You pick one style for a project. The storyboard then picks the animations.

| | In Vox | In Kurzgesagt | On the chalkboard | In PS2 |
| --- | --- | --- | --- | --- |
| **Map route** | paper map, pins, red yarn | flat planet, glowing arc | coastline sketched in chalk | radar and checkpoints |
| **Bars** | strips of cut paper | glowing towers on a planet | hatched with the side of the chalk | car stats in the garage |
| **Person** | photo cut out, moved by hand | round flat figure | stick person in chalk | low-poly character |

## What happens to the 48 entries of today

**40 stay styles**

- Drawn and made of paper: Vox, Paper clip desk, Cartoon story, Whiteboard, Chalkboard lesson, Comic book, Stick figure, Pop-up book,
  One-line drawing, Ink wash, Dark story, History I guess
- Games and 3D worlds: PS2, Sims, Roblox, Minecraft, Low-poly, Pixel game, Isometric blocks, Soft clay, Zack D. Films
- Flat and clean: Clean motion, Kurzgesagt, Flat landscape, Minimalistic graphics, Dan Koe, Anthropic, Magazine, Kallaway, Frosted glass
- Print, screens and eras: Neon signs, Retro VHS, Synthwave, Terminal, Blueprint, Dark graph paper, Halftone print, Neo-brutalism,
  Bauhaus, Art deco

A style can also be kept on one PC only, outside the repository.

**6 become animations that every style can draw**

| Today a style | Becomes the animation |
| --- | --- |
| Map route | **Map route** and **World map** |
| Graph | **Line graph** (the one there is gets its climbing line and dot) |
| Breakdown | **Exploded parts** |
| 3D cutaway | **Cutaway** |
| Kinetic type | **Moving words** |
| Split-flap board | **Departure board** |

**2 are merged into the style they belong to**

| Today a style | Goes into | And leaves behind the animation |
| --- | --- | --- |
| Vox 2 | Vox | **Pin trail**: the camera travels from clue to clue |
| Kurzgesagt 2 | Kurzgesagt | **Size line-up**: things in a row, small to huge |

A project that uses one of these eight keeps working. It moves to the nearest style, and the app says so.

## The animations: 40 to start with

- **Words (6):** title, statement, quote, moving words, departure board, news headline
- **Numbers (9):** counter, before and after value, bars, line graph, share of a whole, so many out of, size line-up, meter, table
- **Order (8):** list, steps, cycle, timeline, calendar and countdown, formula, family tree or decision tree, layers of a pyramid
- **Comparing and connecting (4):** side by side, overlapping circles, network, pin trail
- **Places (3):** map route, world map, dive to a place
- **Things and people (6):** person who reacts, conversation, app or phone screen, exploded parts, cutaway, free drawing
- **Pictures (4):** image or clip, several images, before and after images, web page

21 of these exist as scenes today, 6 come out of the styles above, and 13 are new: news headline, meter, table, cycle, calendar and
countdown, tree, pyramid, overlapping circles, network, dive to a place, person who reacts, conversation, app or phone screen.

The 38 reference skills are sorted the same way. A look becomes one of our own styles, a trick becomes an animation. All of it is
written from scratch, and the README names what inspired it.

## How it is built

40 styles with 40 animations is 1,600 pairs, so nothing is written per pair.

1. **An animation knows the content**: what is shown, when each part arrives with the voice, and its 16:9 and 9:16 layout.
2. **A style supplies the pieces**: surface, line, connector, marker, label, number, bar, dot, person, place, land, picture, background,
   and how each arrives, moves and leaves. A Vox connector is yarn with a shadow, a chalk one is a dusty stroke, a PS2 one is a lit road.
   These are different drawings and different movement, not the same ones in other colours.
3. **A style can have its own version of an animation** where the pieces are not enough. The six styles already rebuilt supply many of
   these, so that work stays.
4. A test draws every pair in both shapes and fails on empty frames, cut-off text or overlaps.

## New animations for a project

1. After the script or the transcript, the AI marks the lines that no animation in the library explains well.
2. It designs a new one for each: the pieces, the layout for both shapes, the movement, and which word starts what.
3. The new ones are drawn in the project's style and appear in the storyboard with a **New** mark. They are approved or changed with a note,
   like any other scene.
4. **Save to library** keeps one for later, and every style can draw it.

They are saved as a description of pieces and movement, not as program code. So one answer of the AI can never break the app, and a saved
animation works in every style. The limit: something that needs a real new 3D model still has to be built by hand.

## In the app

- **Styles** keeps the preview that plays and shows how each style is done. Below it comes a grid: this style drawing every animation.
- **Animations** is a new page in the Library: every animation, playing in the style you choose, with your saved ones on top.

## Order of work

1. A yes on this page.
2. Three styles times all animations, as one sheet: **Vox** (paper), **Kurzgesagt** (flat) and **PS2** (3D). They differ most, so they
   show whether the idea holds.
3. New animations for a project, with Save to library.
4. The other styles, in groups, with a sheet for each group.

## To confirm

1. Are the eight right? The doubtful ones are **Kinetic type** and **Split-flap board**: they can be an animation in every style, or stay
   styles. Proposed: animations.
2. Is anything in the list of 40 styles really an animation to you?
