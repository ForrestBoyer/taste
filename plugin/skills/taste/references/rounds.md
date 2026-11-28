# Rounds

A round is one taste question: one to eight options, of which the user picks
the best or rejects all, with optional feedback. A round of one option asks
the user to confirm a settled design. Each round is a folder in
the current profile's `rounds/`, named by its id, holding `round.json` and one HTML file per
option. `scripts/lib/store.mjs` validates every round when it is read, and the
server refuses to run on an invalid one.

## round.json

```json
{
  "id": "2026-11-25-003-toggle-thumb",
  "created": "2026-11-25T18:04:00.000Z",
  "medium": "ios",
  "platform": "mobile",
  "context": "settings-list",
  "topics": ["components/toggle", "concepts/corner-radius"],
  "question": "Which toggle fits this settings list?",
  "subject": "Switch track",
  "viewport": { "width": 390, "height": 844 },
  "options": [
    {
      "id": "a",
      "file": "a.html",
      "traits": { "track-shape": "pill", "thumb-inset": "2px" },
      "note": "iOS-like pill with inset thumb"
    }
  ],
  "answer": null
}
```

| Field | Meaning |
| --- | --- |
| `id` | Date, a sequence number for the day and a short slug, in lowercase words joined by hyphens. Ids sort in the order rounds are shown. |
| `medium` | What is being designed: `web`, `ios`, `android`, `macos`, `windows` or `game`. Rounds from before media existed read as `web`. |
| `platform` | The device class: `desktop`, `mobile`, `tablet`, `tv`, `console` or `watch`. |
| `context` | The setting the options appear in, such as `settings-list`, `checkout-form`, `dense-data-table` or `marketing-hero`. Reuse an existing context name when it means the same setting. |
| `topics` | What the round teaches about, each `<kind>/<name>` with a kind from the [topic table](../SKILL.md#library). A round may teach about several, such as a whole screen teaching its layout and the concept it varies. |
| `question` | What the user is choosing, as shown to them. |
| `varies` | Optional. A record of what differed between the options, for history. The page does not show it. |
| `viewport` | Optional. The size each option renders at. Defaults by platform: 1280×800 desktop, 390×844 mobile, 820×1180 tablet, 1920×1080 tv and console, 205×251 watch. |
| `timelineMs` | Optional. For a motion round, the length of one run of the sequence. When set, the page gives the user play, pause, speed and a scrubber over that span, and the options loop at its end. |
| `subject` | A few words naming what the round is about, such as `Motion bar`, shown first in the page's top bar. Without it the page uses the last part of the first topic. |
| `tester` | Optional. `{ "file": "tester.html", "viewport": { "width", "height" } }`: one working copy of the whole component, shown to the left of the options when they show only a part of it. The page sets `data-option` on the tester's `<html>` to the id of the option the user picks, so style each variant under `[data-option="a"]` and so on. |
| `stacked` | Optional. A whole number from 2 to 4: the option is that many equal parts stacked top to bottom. With `2` the parts are light above dark: the page shows one at a time and the user switches with the button at its top right, or Tab. Give it on every round whose options stack light above dark. With 3 or 4, an option shown alone has its parts side by side. The parts must be exactly equal in height, so add no border or gap between them. |
| `autoplay` | Optional, with `timelineMs`. `true` starts the round playing instead of paused. Use it when the motion being judged never stops, such as a spinner or a pulse. |
| `ideas` | Optional. The ideas the options were built from, as the headings in `ideas/why.md` in lowercase words joined by hyphens, such as `feedback-happens-where-the-action-happened`. Give it on every round of a profile after the first, where the round is a test of those ideas. |
| `testing` | What the round is finding out, in one plain sentence, shown above the question after "Testing:". For an idea round it states the idea itself, such as `Anything you move should follow your hand, in proportion to what you put in.` Give it on every round. |
| `isolates` | Optional. For an idea round: the one idea from `ideas/why.md` that the options isolate, in the same form as `ideas`. See [Idea rounds](../SKILL.md#idea-rounds). |
| `ordered` | Optional. `true` shows the options in the order listed instead of shuffled. Use it when the options are steps along one scale, such as durations or sizes, and comparing neighbours matters more than a blind pick. |
| `options[].label` | A short name for what the option is, such as `120ms` or `Crossfade`, shown at the top middle of the option, beside its number. Give every option one. |
| `options[].traits` | The measurable choices the option embodies, keyed by the concept they express. Condensing compares traits across rounds, so name the same concept the same way each time. |
| `options[].note` | Optional. A short description of the option's approach, for the agent; the user does not see it. |
| `priority` | Optional. A number; pending rounds with a higher one are shown first, before the usual id order. Use it when the user asks for certain rounds next. Leave it out otherwise. |
| `improves` | Optional. For a round that puts part of an existing app up against alternatives: `{ "app": "<name>", "part": "<what>" }`, such as `{ "app": "taste-training-site", "part": "score row" }`. |
| `options[].current` | Optional. `true` on the one option that shows the part as it is now, in a round with `improves`. The page shows it first and marks it "Current". |
| `answer` | `null` until the user answers. |

Topics name the thing, not the medium, platform or context:
`components/radio-button`, not `components/ios-radio-button`. Medium,
platform and context are their own fields so the same topic can be compared
across them.

## Option files

Each option is a complete HTML document rendered in a sandboxed frame at the
round's viewport. Scripts run, so interactive components can be tried, but
the frame has no network access to rely on: inline styles, scripts, fonts and
images. Show the topic inside its context, with realistic surrounding content,
rather than alone on a blank page.

An option that shows motion or a timed state, such as a transition or a
loading sequence, starts it when the document loads. The page restarts it by
reloading the document when the user presses Replay.

In a round with `timelineMs`, the page opens paused at the start, so the
demonstration's timers wait while the user tries the real controls; motion
and timers they trigger run at once. Play runs the demonstration. The page runs each option's timers and CSS
animations on a shared clock it controls, so it can slow, pause and scrub
them in step. Drive the sequence with `setTimeout`, `setInterval` and CSS
transitions or animations; motion driven by `requestAnimationFrame` or
`Date.now()` does not follow the clock. Run the sequence once within
`timelineMs`; the page loops it. Every motion option must also be
something the user can do: include the real control that starts the
motion, such as the button that opens a dialog, and the way to undo it,
such as Cancel, so they can trigger it and feel it themselves. Start the
demonstration after a short pause; the user stops the clock at the start
to try it, and anything they trigger while it is stopped runs in real time.
Say in the `question` what to click or hover, if it is not plain.

## answer

The server writes the answer when the user submits:

```json
{
  "answeredAt": "2026-11-25T18:06:12.000Z",
  "verdict": "chosen",
  "chosen": ["b"],
  "shownOrder": ["c", "a", "b"],
  "scores": { "a": 4, "b": 7 },
  "feedback": {
    "overall": "All a bit heavy",
    "options": { "a": "Too round for this list" },
    "sketches": { "b": "sketch-b.svg", "overall": "sketch-overall.svg" },
    "sketchAt": { "b": 1360 }
  }
}
```

`verdict` is `chosen`, `none` (no option is acceptable) or `skipped` (no
judgment; the user submitted without choosing, so read the feedback). `chosen` lists the options the user chose: one or more for a
`chosen` verdict, and empty otherwise. Several chosen options are joint
favorites. `shownOrder` is the left-to-right order the page displayed, which
it shuffles for each round unless the round is `ordered`. The page numbers options by position, so when
feedback refers to options by number, `shownOrder` says which they are;
`scripts/history.mjs` prints each option's position. `scores` holds the 1–10 scores the user gave,
by option; scoring is optional, so any option may lack one. Options the user did not choose are kept: what
was left behind is as much evidence as what was chosen.

`feedback.sketches` names the drawings the user made, if any: over an option,
by its id, or on a blank page, as `overall`. Each is an SVG in the round's
folder, in the option's own pixels, and a drawing over an option is also
saved as `sketch-<id>.html`: the option with the drawing laid over it. In a
motion round, `sketchAt` gives the moment of the sequence the drawing was
made over.

## What the page does with a round

Each option shows its number at the top left and its `label` at the top
middle, with "Current" in colour on the one marked `current`. The bar along
the bottom never goes away. Its All, 1, 2, 3 buttons, and the number keys,
show every option or one alone at its real size in the space between the
bars; an option is only ever shrunk there, never enlarged. Its Highlight
toggle rings every element marked `data-subject`. The previous and next arrows step through the rounds that are there: the ones answered but not yet processed, in the order they were first answered, then the ones waiting. Once an answer is recorded and acted on, run `node scripts/processed.mjs` (with round ids, or none for every answered round) and its round is gone from the page. When nothing is waiting, the page shows each round that can still be changed as a small picture; pressing one goes back to it. A round seen again shows everything entered on it, with the options where they were; nothing is saved until Submit, and submitting an answered round again keeps the answer it replaces under `earlier`. To ask a round again after changing its options, move its `answer` into `earlier` and set `answer` to `null`; it then comes up clean, with nothing from before filled in. Read the answer in full before doing so, and act on what it says first. So read `earlier` as well as `answer`: what changed between them is evidence too. Shown alone, a `stacked` option has its parts side by side. A `tester` sits to the
left of the options and takes on the option picked above it, or the one
shown alone.
