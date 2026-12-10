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
  dark version, so one choice covers both and dark mode is not left to
  guesswork. Stack them in exactly equal parts and say so with
  `stacked: 2`: the page shows one of the two at a time, and the user
  switches with the button at the top right of the page, or Tab. Each part
  is a whole screen, so the `viewport` is twice a screen's height, such as
  1280×1600 for a desktop; see [Option files](../rounds.md#option-files).
- **Make it work.** Whenever an option is a control or anything that
  reacts, it works in the page: clicks switch, menus open, hovers respond.
  A static picture is for things that are static. On an idea round's
  boards, each thing can be pressed, dragged or hovered.
- **Make the setting realistic.** Surround the topic with plausible content
  for the round's medium, platform and context, and make it behave like the
  real thing: the labels of buttons, rows, tabs and other things meant to be
  pressed cannot be selected as text, and controls respond when used.
  Mobile options are phone screens with touch-sized targets; desktop
  options use desktop density. Native options are drawn in HTML to the
  platform's conventions — its system type, controls, bars and spacing —
  so they read as that platform rather than as a website. Game options are
  small playable prototypes, usually a canvas with keyboard or pointer
  controls, held to one mechanic so the feel being compared is the only
  difference. Explainers and diagrams explain a real subject, and a
  walkthrough runs through its actual steps.
- **Show it at its own size.** For a small detail, such as a divider, a
  header shade or a control, show mostly the thing itself: a small
  `viewport` cropped to the element and a little of its surroundings, so the
  difference is plain. Show it on a whole screen only now and then, to
  judge how it feels in place. Larger topics, such as layouts and complete
  screens, are shown whole.
- **Vary it on one element.** Several elements may share a screen when
  they belong together, but then each is its own round.
- **Point to what varies.** Whenever an option shows more than the topic,
  point to the part being compared with a single small arrow in the margin
  beside it, on one option only. Never cover, outline or label the design
  itself; the marker must not get in the way of seeing it. Say in `varies`
  which part that is.
- **Mark the part being judged.** Put `data-subject` on the element the
  round is about, in every option and in the tester. The page's Highlight
  toggle rings it, so the user can always find what is being compared. An
  option that nests frames cannot be reached by the page's messages: pass
  the highlight message on to the inner frames yourself.
- **A mark of state is shown with what it applies to.** A selected or open
  row sits beside the thing it opens, a current tab above its page. Shown
  bare, the user cannot tell what "open" or "selected" means. The page
  around it has the colour and content a real page has.
- **A picture being judged is shown large.** When the round is about an
  icon, mark or drawing, the options show it large and on its own, with
  its name, not at its real size inside the screen it lives on. A set of
  them is shown together, so the user can judge them as a family.
- **Make time visible.** For motion and loading, the option is the movement
  over time: script a demonstration of the whole sequence (such as a
  two-second load that ends in content), and keep it short enough to judge
  quickly. Set `timelineMs` so the user can play, slow down and scrub
  through it, and include the real control that triggers the motion: the
  page waits at the start for the user to try it themselves, and runs the
  demonstration only when they press Play. When the motion being judged
  never stops, such as a spinner or a pulse, set `autoplay` as well, so it
  is running when the round opens. Hold everything but the motion
  constant, and record durations and easing curves as traits. A motion
  round has the motion tools, and a control works.
- **Keep the whole thing to try.** When the round is about a small part of
  a larger component, such as the spinner in a pull to refresh, do not crop
  the component away: the user still needs to use it. Add a `tester`, one
  working copy of the whole component, which the page puts to the left of
  the options with buttons that choose which option it uses. The options
  show the part close up; the tester shows how it feels in use.
- **Split behaviours that happen at different times.** When a part does one
  thing while the user is acting on it and another once they let go, such
  as a spinner during a pull and after release, ask about each in its own
  round and hold the other still.
- **How many options.** When each option is a full component, three is the
  most. Only small things that are steps along one scale, such as
  durations or radii, may run up to eight.
- **Test on the other platform.** Once a topic's pattern is clear in one
  context, test it in a new context and on the other platform, to learn
  whether the preference holds or changes.
- **Keep the pace.** A round should take seconds to judge.

## Playground

A profile of an interface area has a playground: a desktop app and a phone
app built from every settled decision, so the user can try them together.
The training site shows it under Playground in each instance's tab. See
[Playground](../playground.md).

It also has a component library: each component the profile has worked on,
alone on a page of its own. The site shows them under Library, all on one
page that scrolls, by category, with filters. Its pages are
the parts of the playground judged one at a time, at low, medium and high
volume where the component holds an amount of content, and the playground
takes the same volumes. See
[Component library](../playground.md#component-library).

Whenever an answer settles a decision or changes a settled one, update the
playground and the component library to match at once, so one always shows
every settled decision working together and the other every component as
it stands.

Feedback also comes straight from both. Right-clicking anything
there opens a menu with a score from 1 to 10 and Provide feedback, which
opens a box to type in. Each use is appended to the profile's
`playground/feedback.jsonl` with the page, the element (name, path, a
slice of its HTML), the colour scheme and the instance whose tab it was
given in, with the component, device and volume where they apply, and
that instance's `wait.mjs` ends as soon as one arrives. Treat an entry like an answer: a
score is evidence for that part's topics, and a low one is a reason to ask rounds on that part;
typed feedback is acted on in the playground and component library before
asking more. Find
the reason as for any answer. Set `handled` to `true` on an entry once it
is recorded and acted on.

## Existing apps

A round about an existing app names the kind of app in `context`, so what
is learned carries to other apps of that kind. When the app is the
training site itself, the context is `comparison-tool`.

## Applying

Identify the medium, the platform, the context of each screen, and every
topic the work involves: the layout, the combinations on it, its
components, and the concepts and patterns that run through them. Within
the area, use the evidence from the closest scope outward: that context,
then that medium and platform, then that medium, then **Everywhere** in the
profile and the area's ideas; other platforms and media are weak hints
only. A combination's preference outranks its components' in that
combination, and a layout's outranks both on that kind of screen.
