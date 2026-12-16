# Rounds

A round is one taste question: one to eight options, of which the user picks
the best or rejects all, with optional feedback. A round of one option asks
the user to confirm something. A rating round shows one thing and asks only
what the user thinks of it, from 1 to 10. Each round is a folder in the
`rounds/` of the current area's current profile, named by its id, holding
`round.json` and one HTML file per option. `scripts/lib/store.mjs` validates
every round when it is read, against the guide of its area, and the server
refuses to run on an invalid one.

Write the option files first and `round.json` last. A folder with no
`round.json` is a round still being made, and the tab leaves it out until
the file is there.

The example below is a round of an area that uses the
[interfaces guide](guides/interfaces.md). A round records `medium` and
`platform` only where its area's guide has them.

## round.json

```json
{
  "id": "2026-11-25-003-toggle-thumb",
  "created": "2026-11-25T18:04:00.000Z",
  "instance": "settings-screens",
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
| `kind` | Optional. `"rating"` makes this a rating round: it has one option, and the answer is that option's score. Leave it out for a round of options to choose between. |
| `instance` | The [instance](../SKILL.md#instances) the round belongs to: the name of the training run of the agent that wrote it. Only that instance's tab on the training site shows it. |
| `medium` | Interfaces guide only. What is being designed: `web`, `ios`, `android`, `macos`, `windows` or `game`. Rounds from before media existed read as `web`. |
| `platform` | Interfaces guide only. The device class: `desktop`, `mobile`, `tablet`, `tv`, `console` or `watch`. |
| `context` | The setting the options appear in, or the kind of thing they are, such as `settings-list`, `checkout-form`, `birthday-letter` or `product-demo`. Reuse an existing context name when it means the same. |
| `topics` | What the round teaches about, each `<kind>/<name>`, with a kind its area's guide names; an area with no guide may use any kind. See [Topics](../SKILL.md#topics). A round may teach about several, such as a whole thing teaching its structure and the concept it varies. |
| `question` | What the user is choosing, as shown to them: one short, plain question about one thing, such as "Where should the verdict buttons go?". A round that asks two things, or needs a paragraph to explain, is two rounds or a worse one. |
| `varies` | Optional. A record of what differed between the options, for history. The page does not show it. |
| `viewport` | The size each option renders at: its whole page, every one of an option's `views` or `stacked` parts together. Optional where the guide has a default: by platform for interfaces (1280×800 desktop, 390×844 mobile, 820×1180 tablet, 1920×1080 tv and console, 205×251 watch), 360×640 for video. A default is one screen, so a `stacked` round left without a viewport gets that screen once for each part. Required in an area with no guide. |
| `timelineMs` | Optional. For a motion round, the length of one run of the sequence. When set, the page gives the user play, pause, speed and a scrubber over that span, and the options loop at its end. |
| `subject` | A few words naming what the round is about, such as `Motion bar`, shown in the bar under the page's tabs. Without it the page uses the last part of the first topic. |
| `tester` | Optional. `{ "file": "tester.html", "viewport": { "width", "height" } }`: one working copy of the whole component, shown to the left of the options when they show only a part of it. The page sets `data-option` on the tester's `<html>` to the id of the option the user picks, so style each variant under `[data-option="a"]` and so on. |
| `views` | Optional. The [ways of seeing](../SKILL.md#designing-rounds) each option is made of, top to bottom, as `[{ "label": "In the tray", "height": 716 }, …]`: 2 to 6 views, each a slice of the option's document with a name of its own, a word or two since the names share the bottom bar, and its height in whole pixels. No view is named `Whole`, the picker's own name for the whole option. The heights add up to exactly the viewport's height, or to half of it in a round stacked light above dark, where each half holds the views. Add no border or gap between views. A picker in the page's bottom bar, and the V key, shows each option whole or one view of every option, so the user can compare that view across the options. Shown alone, an option has its views side by side, each named above it. |
| `stacked` | Optional. A whole number from 2 to 4: the option is that many equal parts stacked top to bottom. With `2` the parts are light above dark: the page shows one at a time and the user switches with Light and Dark under the question, or Tab. The switch at the top right is the site's own and leaves the options alone. Give it on every round whose options stack light above dark. With 3 or 4, an option shown alone has its parts side by side; they are views without names, so give `views` instead, which names them and lets their heights differ. The parts must be exactly equal in height, so add no border or gap between them. The `viewport` holds them all: two desktop screens of 1280×800 are a viewport of 1280×1600. |
| `controls` | Optional. Toggles the page shows under the question, which change every option at once, so the user can judge the options in several situations without a round for each: `[{ "id": "density", "label": "Density", "values": ["sparse", "dense"], "default": "sparse" }]`. One to six controls, each with two to eight values; a value is an id, or `{ "id", "label" }` when its name needs more than the id. Each option gets the settings before its own scripts run, as `window.tasteControls` and as a `data-control-<id>` attribute on `<html>`, and a `taste-controls` event on `window` whenever the user changes one; style by the attributes, or listen for the event and redraw. The answer records the settings the user had when they answered, under `controls`. Use controls for what the question should hold across, such as the amount of content, its scale or the situation, never for the thing being compared. |
| `autoplay` | Optional, with `timelineMs`. `true` starts the round playing instead of paused. Use it when the motion being judged never stops, such as a spinner or a pulse. |
| `ideas` | Optional. The ideas the options were built from, as their headings in the `ideas.md` of the area or of any area it is within, in lowercase words joined by hyphens, such as `a-label-sits-on-the-thing-it-names`. Give it on every round that [tests the ideas](../SKILL.md#rounds-that-test-the-ideas). |
| `isolates` | Optional. For a round that isolates one idea: that idea, in the same form as `ideas`. See [Rounds that test the ideas](../SKILL.md#rounds-that-test-the-ideas). |
| `ordered` | Optional. `true` shows the options in the order listed instead of shuffled. Use it when the options are steps along one scale, such as durations or sizes, and comparing neighbours matters more than a blind pick. |
| `options[].label` | A short name for what the option is, such as `120ms` or `Crossfade`, shown at the top middle of the option, beside its number. Give every option one. |
| `options[].traits` | The measurable choices the option embodies, keyed by the concept they express. Condensing compares traits across rounds, so name the same concept the same way each time. |
| `options[].note` | Optional. A short description of the option's approach, for the agent; the user does not see it. |
| `priority` | Optional. A number; pending rounds with a higher one are shown first, before the usual id order. Use it when the user asks for certain rounds next. Leave it out otherwise. |
| `improves` | Optional. For a round that puts part of existing work up against alternatives: `{ "app": "<the work>", "part": "<what>" }`, such as `{ "app": "taste-training-site", "part": "score-row" }`. The work may be an app, a template, a document or anything else that exists. In a tab opened for a [work record](work.md), `part` is the part's id in that record. See [Existing work](existing-work.md). |
| `options[].source` | Optional. For an option made from a file, such as a video: where it came from and the part used, as `scripts/video-option.mjs` prints it. |
| `options[].current` | Optional. `true` on the one option that shows the part as it is now, in a round with `improves`. The page shows it first and marks it "Current". |
| `answer` | `null` until the user answers. |

Topics name the thing, not its scope: `components/radio-button`, not
`components/ios-radio-button`. Context, and the scopes a guide adds, are
their own fields so the same topic can be compared across them.

## Option files

Each option is a complete HTML document rendered in a sandboxed frame at the
round's viewport. Scripts run, so interactive components can be tried, but
the frame has no network access to rely on: inline styles, scripts, fonts and
images. Show the topic inside its context, with realistic surrounding content,
rather than alone on a blank page, and open every option on a full, real screen, never on an empty one. When the topic is a part of a screen, show
the whole screen it sits on, so the user sees where it fits: a part shown on
its own is hard to judge and may not be understood at all.

Make the page exactly its viewport. The page shows the viewport and no
more, scaled down to fit the room it has, so a page wider or taller than the
viewport is cut off, and one laid out narrower than it shows as a strip
with empty space around. Lay the screen out to the viewport's full width and
height, and when an option holds frames of its own, such as a real app in
an `<iframe>`, size each frame to the screen it shows. The frame of an
option with `views` or `stacked` parts never scrolls. A `stacked` page
taller than the viewport is shown at its own height so each part stays
whole; still give the viewport that holds every part. A round with `views`
is always shown at its viewport, since the views' heights are measured in
it. Check each option
with a headless screenshot at the viewport's size: what that shows is what
the page shows.

An option the user can pan or zoom, such as a map, a canvas or a graph,
shares where it is looking with the round's other options, so a spot zoomed
to in one is where the user finds themselves in the next. When the user
moves the view, post `parent.postMessage({ optionView: view }, '*')`, once
the movement settles; the page passes it to every other option. Each option
starts with the latest as `window.tasteView` (`null` until one is shared),
and a `taste-view` event on `window` carries each new one: open on it, and
move to it when it arrives. What `view` holds is up to the options. Describe
the place by the content, so options laid out differently still agree, such
as the item nearest the middle of the screen, where it sits, and the zoom
against each option's own fitted view. The graphs kit does this already.

The user can draw on an option where it is, at the zoom it is at, and keep
zooming while drawing: the page passes the wheel on as a `wheel` event at
the same point. So that a drawing moves with what it was drawn over, an
option that zooms posts `parent.postMessage({ optionTransform: { k, x, y } },
'*')` whenever its content moves, where a point of the content at `(px, py)`
sits on screen at `(px * k + x, py * k + y)`. The graphs kit does this too.

### Pictures, video and sound

A picture, video or sound file placed in the round's folder is used from an
option's HTML by its bare file name, such as `<video src="a.mp4">`. The
server serves `.mp4`, `.m4v`, `.mov`, `.webm`, `.m4a`, `.mp3`, `.wav`,
`.jpg`, `.png`, `.webp`, `.gif` and `.vtt` files this way, and nothing else
from the folder. Commit them with the round, so it shows the same on every
machine.

In a round that holds video or sound, the page starts every option playing
silently. The option the pointer is over is heard, and an option shown
alone starts from its beginning with sound; an option that is off screen
stops. A browser gives no sound until the person has pressed something on
the page, so until then the option that would be heard says "Click for
sound". So leave `autoplay` and `muted` off the element, and give it `loop`
and `controls`. The [video guide](guides/video.md) has a script that
writes such an option from a source video.

An option that shows motion or a timed state, such as a transition or a
loading sequence, starts it when the document loads. The page restarts it by
reloading the document when the user presses Replay. An option whose body
holds nothing but video or sound starts again at once, with no reload.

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
    "sketchAt": { "b": 1360 },
    "view": { "scale": "whole", "node": "git", "x": 0.42, "y": 0.55, "zoom": 3.2 }
  }
}
```

A rating round is answered `rated`, with the thing's score in `scores`,
`unknown` (the user does not know the thing) or `skipped`, and `chosen` is
empty. On the page its score row is the one control under the thing, the
number keys give the score, and Enter sends it.

For a round of options, `verdict` is `chosen`, `none` (no option is
acceptable) or `skipped` (no judgment; the user submitted without choosing,
so read the feedback). `chosen` lists the options the user chose: one or more for a
`chosen` verdict, and empty otherwise. Several chosen options are joint
favorites. `shownOrder` is the left-to-right order the page displayed, which
it shuffles for each round unless the round is `ordered`. The page numbers options by position, so when
feedback refers to options by number, `shownOrder` says which they are;
`scripts/history.mjs` prints each option's position. `scores` holds the 1–10 scores the user gave,
by option; scoring is optional, so any option may lack one. Options the user did not choose are kept: what
was left behind is as much evidence as what was chosen.

`feedback.sketches` names the drawings the user made, if any: over an option,
by its id, or on a blank page, as `overall`. The pen's colors carry meaning:
red marks what is wrong, green what is right, and black only shows, such
as a path or a shape the user means. Read a ring or a cross in red as a
fault, and one in green as something to keep. Drawings made before the
colors had meaning used blue, and the user has said that blue meant right. Each is an SVG in the round's
folder, in the option's own pixels, and a drawing over an option is also
saved as `sketch-<id>.html`: the option with the drawing laid over it. In a
motion round, `sketchAt` gives the moment of the sequence the drawing was
made over. `view`, when the options share one, is where they were looking
when the round was answered; a drawing is saved as it sat at that view, and
`sketch-<id>.html` opens there.

## Asking a round again

The page numbers options by position and shows each option's `label` beside
its number. The user can step back to an answered round and change it until
it is processed; submitting again keeps the answer it replaces under
`earlier`, so read `earlier` as well as `answer`. Once an answer is
recorded and acted on, run
`node scripts/processed.mjs <round-id> --instance <name>` and the round
leaves the page.

To ask a round again after changing its options, act on its answer first,
then move `answer` into `earlier` and set `answer` to `null`. It comes up
clean, with nothing from before filled in.
