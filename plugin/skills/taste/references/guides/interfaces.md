# Interfaces

The guide for areas whose things are looked at and operated: websites,
native iOS, Android, macOS and Windows apps, and games. It adds to the
general method in [the skill](../../SKILL.md); where the two differ for an
interface, this file holds.

## Scopes

Inside an interface area, taste is scoped in widening rings, so what holds
across the area stays distinct from what holds only in one place:

| Scope | Recorded as | Examples |
| --- | --- | --- |
| Context | `context` | settings-page, comparison-tool, onboarding-walkthrough, architecture-diagram, game-main-menu |
| Platform | `platform` | desktop, mobile, tablet, tv, console, watch |
| Medium | `medium` | web, ios, android, macos, windows, game |
| The whole area | ideas in the area's `ideas.md` | content over chrome |

Every round and note records its medium, platform and context. Condensing
states each preference at the widest scope its evidence supports: the user
may want a radio button one way in a settings list and another way in an
onboarding question, and tight corners on desktop web but soft ones on iOS,
while wanting quiet chrome in all of them. Something seen only in web
rounds is a web preference until another medium agrees or the user says it
holds across the area. Leave `medium` or `platform` out of a note only when
the user says it holds for every one.

A note here begins:

```markdown
---
medium: web
platform: desktop
context: comparison-tool
topics: [concepts/density, concepts/visual-hierarchy]
date: 2026-11-25
---
```

Motion follows the rule for ideas and specifics: what a movement must do,
such as follow the hand in proportion or carry on in one direction, is an
idea; its durations, distances and curves are specifics.

## Topics

| Kind | What it covers | Examples |
| --- | --- | --- |
| `components/<name>` | A single element | toggle, radio-button, scroll-bar |
| `combinations/<name>` | Elements together | button-group, form-row, list-row |
| `layouts/<name>` | The structure of a kind of screen | dashboard, list-detail, settings-page |
| `concepts/<name>` | A quality running through many elements | corner-radius, visual-hierarchy, easing, game-feel |
| `patterns/<name>` | A behavior or flow | skeleton, page-transition, onboarding, hit-feedback |

Topics name the thing, not the medium, platform or context:
`components/radio-button`, not `components/ios-radio-button`.

[`../topics/interfaces.json`](../topics/interfaces.json) maps the ground to
cover in priority order. Each section names the media it applies to:
overall direction, foundations, motion, and loading and feedback apply to
every medium; layouts, controls, combinations, app chrome, content and
flows to apps and websites; explainers, walkthroughs and diagrams to every
medium; native platforms to iOS, Android, macOS and Windows; games to
games. Work through it within the medium the user is working in or names,
on the platforms in use. Test a preference in another medium once it is
clear in one, to learn whether it holds across the area or belongs to that
medium. Read history for one scope with `node scripts/history.mjs <topic>
--medium <m> --platform <p> --context <c>`.

## Designing rounds

- **Show light and dark.** Each option holds its light version above its
  dark version, so one choice covers both. Stack them as exactly equal
  whole screens and set `stacked: 2`, with a `viewport` twice a screen's
  height, such as 1280×1600 for a desktop; the page shows one at a time and
  the user switches with Tab. See [Option files](../rounds.md#option-files).
- **Make it work.** Anything that reacts works in the page: clicks switch,
  menus open, hovers respond. Labels of things meant to be pressed cannot be
  selected as text.
- **Make it real for its platform.** Mobile options are phone screens with
  touch-sized targets; desktop options use desktop density. Native options
  are drawn in HTML to the platform's conventions, so they read as that
  platform rather than as a website. Game options are small playable
  prototypes held to one mechanic.
- **Show a part on its whole screen**, with the colors and content a real
  screen has, so the user sees where it fits. A mark of state, such as a
  selected row, sits beside what it applies to. Put `data-subject` on the
  part being judged in every option, so the page's Highlight toggle can
  ring it.
- **Show a picture being judged large.** An icon, mark or drawing is shown
  large and on its own, a set of them together as a family.
- **Make time visible.** For motion and loading, the option is the movement
  over time. Script a short demonstration of the whole sequence, set
  `timelineMs` so the user can play, slow and scrub it, and include the
  real control that triggers the motion so they can feel it themselves.
  Set `autoplay` for motion that never stops, such as a spinner. Record
  durations and easing curves as traits.
- **Keep the whole thing to try.** When the round is about a small part of
  a larger component, show the part close up and add a `tester`, one
  working copy of the whole component.
- **Test on the other platform.** Once a topic's pattern is clear in one
  context, test it in another and on another platform, to learn whether it
  holds across them.

## Playground

A profile of an interface area can have a playground, a desktop and a phone
app built from every settled specific, and a component library with each
component on a page of its own. Build them when the user asks. Where a
profile has them, keep them current whenever an answer settles something,
following [Playground](../playground.md).

The user can score or comment on anything there by right-clicking it;
`wait.mjs` reports it like an answer. Read it as one, and set `handled` on
its entry in `playground/feedback.jsonl` once it is recorded and acted on.

## Existing apps

A round about an existing app names the kind of app in `context`, so what
is learned carries to other apps of that kind. When the app is the
training site itself, the context is `comparison-tool`.

## Applying

Identify the medium, the platform, the context of each screen, and every
topic the work involves. Within the area, the narrowest scope that has a
specific wins: that context, then that medium and platform, then that
medium. Where a combination or layout has settled something, it outranks
its components there.
