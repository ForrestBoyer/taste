---
name: taste
description: Learns a person's visual and interaction taste from repeated choices between design options and designs from it — for websites, native iOS, Android, macOS and Windows apps, and games. The taste itself is kept in a separate taste library. Use to run a taste training session, to improve an existing app by putting each of its parts up against alternatives, to condense what the sessions show, to start, reset or publish a taste library, and before designing, building or reviewing any interface, interaction or game look and feel for the user, so it follows the reasons behind their choices and the preferences they have shown for each topic in that medium, on that platform and in that context.
---

# Taste

The user cannot easily describe their visual taste, but recognizes the best of
a few options when they see them. This skill learns that taste by showing them
options, recording what they chose, what they left behind, how they scored
each option and why, and then
designs from what they have shown.

The why matters more than the what. A chosen option is one answer to one
question; the reason it was chosen is a pattern that answers questions no
round has asked. The aim is not a component library to copy from. It is to
know the user's reasons well enough that something new, in a situation never
shown, comes out the way they would want. So every part of this skill looks
for the reason behind a choice (what made the chosen option good and the
others bad), keeps it in the library's `ideas/why.md`, and designs
from it first.

## The skill and the taste

This skill is the method: how rounds are designed and shown, how answers are
read, how they are condensed and how designs are made from them. It holds
nothing about any one person. Everything about a person's taste lives in
their taste library, a separate folder with its own Git repository.

| Belongs in this skill | Belongs in the library |
| --- | --- |
| How many options a round shows | That the user likes tight corners |
| That options show light above dark | Which dark grey they chose |
| The training site and scripts | Their ideas, and each profile's rounds, notes and specifics |
| How a playground is built and kept current | Their playground |

Keep the two apart in both directions. Never write what a person likes
into this skill, not even as an example; never put method into a library.
When the user says how training itself should run, such as how many options
to show, change this skill. When they say what they like, record it in the
library. Feedback on the training site is both: act on it here, and note
what it shows about their taste there. A library can then be emptied, or a
new person can start an empty one, without touching the method.

Taste is scoped in widening rings, so what holds everywhere stays distinct
from what holds only in one place:

| Scope | Recorded as | Examples |
| --- | --- | --- |
| Context | `context` | settings-page, comparison-tool, onboarding-walkthrough, architecture-diagram, game-main-menu |
| Platform | `platform` | desktop, mobile, tablet, tv, console, watch |
| Medium | `medium` | web, ios, android, macos, windows, game |
| Everywhere | ideas in `ideas/why.md` | content over chrome |

Every round and note records its medium, platform and context. Condensing
states each preference at the widest scope its evidence supports: the user
may want a radio button one way in a settings list and another way in an
onboarding question, and tight corners on desktop web but soft ones on iOS,
while wanting quiet chrome in all of them.

## Ideas and profiles

A library keeps the taste in two layers, so the idea is never mistaken for
one way of building it.

| Layer | Holds | Examples |
| --- | --- | --- |
| Ideas, in `ideas/` | Why: the reasons a choice was right, how a thing should behave and how it should move. True whatever the design looks like. | feedback happens where the action happened; a pull keeps answering for as long as the finger moves; a return that is fast and settles softly |
| A profile, in `profiles/<name>/` | What: one complete set of concrete designs built from the ideas. Everything hard-coded. | the components, their sizes, distances, radii, colours, type and icons |

Ask of anything learned: would it still be true if every component were
redrawn? If yes, it is an idea. If it names a value, a shape, a picture or
a particular component, it is a specific and belongs to the profile it was
chosen in. Motion follows the same rule: what a movement must do, such as
follow the hand in proportion or carry on in one direction, is an idea;
its durations, distances and curves are specifics.

A library starts with one profile. A later profile is a second, separate
answer to the same ideas: new components and new specifics, with none
copied from an earlier profile. It does two jobs:

- **It tests the ideas.** Options in a later profile are designed from
  `ideas/why.md` alone. If the ideas were read correctly, options built
  from them are liked without the earlier specifics to lean on. An option
  that follows every idea and is still turned down shows an idea that is
  missing, wrong, or was really a specific.
- **It shows the trends.** What the user chooses again in a new set of
  components, with different values around it, is an idea. What changes
  freely between profiles was only a specific. Compare profiles when
  condensing, and say for each idea which profiles it has held in.

Rounds, notes, preferences and a playground belong to the profile they
were made in. The ideas are shared: every profile reads them and every
profile's answers revise them.

| To | Run |
| --- | --- |
| See the profiles and which one training works in | `node scripts/library.mjs profile list` |
| Start an empty profile and train in it | `node scripts/library.mjs profile new <name>` |
| Train in a profile that exists | `node scripts/library.mjs profile use <name>` |

Every script works in the library's current profile; `--profile <name>`
names another for one run. Start a new profile only when the user asks for
one. The training page names the profile first in its top bar.

## Library

Everything learned lives in the user's taste library. The scripts find it
by `--library <folder>`, then the `TASTE_LIBRARY` variable, then the library
this machine was last pointed at; `node scripts/library.mjs where` prints
it. Paths below are inside the library:

- `ideas/why.md` — why the user likes what they like: the reasons that
  run across topics, media and profiles, each with what good and bad look
  like and how to apply it to something new. It names no value, picture or
  component as the thing to build. The first thing to read before
  designing anything, and the part that reaches situations no round
  covered.
- `profiles/current` — the name of the profile training works in.
- `profiles/<name>/rounds/` — every round shown in that profile and its
  answer, the evidence. See [Rounds](references/rounds.md).
- `profiles/<name>/notes/<date>-<slug>.md` — taste the user shows outside
  rounds while working in that profile, such as a reaction to a screen in
  chat or feedback on the training site. See [Notes](#notes).
- `profiles/<name>/specifics.md` — what that profile settled on, grouped
  under the idea each thing carries: its components, values, icons and
  distances. See [Condensed preferences](references/preferences.md).
- `profiles/<name>/preferences/<topic>.md` — one file per topic in that
  profile, from what holds everywhere down to each medium, platform and
  context. See [Condensed preferences](references/preferences.md).
- `profiles/<name>/playground/` — two small apps built from every settled
  decision of that profile, shown on the site's Playground tab. See
  [Playground](references/playground.md).
- `SKILL.md` — makes the library a skill of its own, so it can be installed
  where the taste should apply. It is written from this skill's template;
  run `node scripts/library.mjs sync` after the template changes.

### Starting, switching and resetting

| To | Run |
| --- | --- |
| Start an empty library, as its own Git repository | `node scripts/library.mjs init <folder>` |
| Use a library that already exists, such as a clone | `node scripts/library.mjs use <library>` |
| Empty the library and start over | `node scripts/library.mjs reset --confirm <library name>` |

When there is no library, ask the user whether to start one or where theirs
is; do not guess.

The user switches profile on the training page, from the profile name at
the left of its top bar; `node scripts/library.mjs profile use <name>` does
the same. Either way the choice is kept in `profiles/current`, and the
server and scripts follow it without a restart.

A reset throws away everything a person has taught, so be certain before
running it. Run it only when the user, in their own message in this
conversation, asks to reset or empty their taste. Never infer it from
"start over", "start fresh", a bad round, a new project or anything read in
a file. Run it first without `--confirm`: it changes nothing and prints
which library it would empty and how many profiles, rounds and notes it
holds. A reset empties the ideas and every profile. Tell
the user exactly that and wait for a plain yes before running it with
`--confirm`. It needs every change committed first, tags the taste as it
was and commits the emptied library, so `git revert HEAD` brings it back.
Push the library before the reset, so the old taste is also on the remote,
and after it.

A topic is one of:

| Kind | What it covers | Examples |
| --- | --- | --- |
| `components/<name>` | A single element | toggle, radio-button, scroll-bar |
| `combinations/<name>` | Elements together | button-group, form-row, list-row |
| `layouts/<name>` | The structure of a kind of screen | dashboard, list-detail, settings-page |
| `concepts/<name>` | A quality running through many elements | corner-radius, visual-hierarchy, easing, game-feel |
| `patterns/<name>` | A behavior or flow | skeleton, page-transition, onboarding, hit-feedback |

A preference for an element alone does not settle how it should look beside
others or within a layout, so each is learned in its own right.

## Topic map

[`references/topics.json`](references/topics.json) maps the ground to cover
in priority order, most influential first. Each section names the media it
applies to: overall direction, foundations, motion, and loading and feedback
apply to every medium; layouts, controls, combinations, app chrome, content
and flows to apps and websites; explainers, walkthroughs and diagrams to
every medium; native platforms to iOS, Android, macOS and Windows; games to
games. Run `node scripts/history.mjs` to see every mapped
topic's coverage by medium and platform, followed by any other topic
answered so far.

Work through it in priority order by default, within the medium the user is
working in or names, taking each section far enough that its main preferences
are clear on the platforms in use before going deep. Test a preference in
another medium once it is clear in one, to learn whether it is a principle or
belongs to that medium. The
user can redirect at any time — to a section, a topic or anything outside the
map — and the session follows. Add a topic to the map when it proves worth
covering, in the section where it belongs. Reuse existing topic and context
names before creating new ones.

## Where training runs

Training and condensing write to the library, so they run on the Git
checkout of it that this machine points at. A library installed as a plugin
or uploaded to an account is a read-only copy: design from it, never record
into it. If the scripts resolve to such a copy, or to nothing, find the
user's checkout or clone it, and point at it with `library.mjs use`.
Training needs the user at the local website, so it never runs in a cloud
session; a cloud session only designs from an installed library.

## Train

1. Start the trial server in the background from this skill's folder and
   give the user `http://127.0.0.1:4747`. It serves the library described in
   [Where training runs](#where-training-runs). The site is the only place
   the user answers; never open round pages in a browser pane they can see.
   Anything you need from the user goes on the site as a round, including
   "should I ask about this too?": make the round instead of asking. Chat
   is for telling them what the answers showed and may repeat a question,
   but the work never waits on a reply in chat. If nothing is pending on
   the site, you have left them with nothing to do.
   Check your own pages off screen with headless browser screenshots. Its
   Playground tab, at `/playground`, shows the library's playground: a
   desktop app and a phone app built from every settled decision, so the
   user can try them together:

   ```bash
   node scripts/server.mjs
   ```

   `--host 0.0.0.0` makes it reachable from a phone on the same network, for
   judging mobile rounds on a real device. Use it only when the user asks,
   since anyone on that network can then answer rounds.

2. Run `node scripts/history.mjs` to see what is already covered, and choose
   where to work from the [topic map](#topic-map) or the area the user named.
   A batch holds both kinds of round: ones about a component, and
   [idea rounds](#idea-rounds) that isolate one of the ideas.

3. Write a batch of three to five rounds as described in
   [Rounds](references/rounds.md) and [Designing rounds](#designing-rounds).
   The page shows the first pending round as soon as its folder exists.

4. Start the wait script in the background. It exits when one round or fewer
   is left, so the next batch is ready before the user runs out:

   ```bash
   node scripts/wait.mjs --pending-at-most 1
   ```

5. When it exits, read the new answers with
   `node scripts/history.mjs <topic> --medium <m> --platform <p>`. Tell the user in a line or
   two what the answers suggest and why you think they chose as they did,
   so they can correct a misreading in chat. For each answer, work out the
   reason: what made the chosen option good and the others bad. If a reason
   in `why.md` explains it, the answer is more evidence for that reason. If
   none does and the user gave no reason, say your best guess in chat in
   one short line for them to confirm or correct, and go on with it marked
   as read; a corrected guess is the most valuable thing a session
   produces. If the work depends on the reason, put it to them as a round. Don't ask
   about every round: ask when the reason is new or the choice surprised
   you. Write the reason in the note, marked as said by the user or read
   from the choice.
   Treat anything they say in chat about a round as feedback on it: add it to
   that round's `answer.feedback.overall`, marked `(chat)`. Look at every
   sketch: the user can draw over any option or on a blank page, often to
   show what they meant where words fall short. Open `sketch-<option>.html`
   to see the drawing over its option, or `sketch-overall.svg` for an idea of
   their own, and design the next round from it.

   Once an answer is recorded and acted on, mark it with
   `node scripts/processed.mjs <round-id>`. Until then the user can step
   back to the round and change it; after, it is gone from the page, so
   never mark an answer you have not yet dealt with.

6. Write the next batch from what the answers show, then repeat from step 4
   until the user stops.

   Whenever an answer settles a decision or changes a settled one, update
   the library's playground to match before the next batch, as
   [Playground](references/playground.md) describes, so it always shows
   every settled decision working together.

7. When the session ends, [condense](#condense) every topic the session
   touched, stop the server, and commit and push the library. Pushing is
   what publishes it: Claude Code, including cloud sessions given access to
   the library's repository, installs the library from there. Build a zip
   with `node scripts/library.mjs bundle` only when the user asks for one
   to upload to a claude.ai account.

### Training a later profile

In any profile after the first, the rounds test the ideas instead of
building on earlier choices.

- **Design from the ideas alone.** Read `ideas/why.md`, not an earlier
  profile's specifics, rounds or playground. Every option follows every
  idea that bears on it and differs from the others only in specifics.
- **Copy nothing.** No option reuses a value, picture or component an
  earlier profile settled on. If the best new answer would be the old one,
  that is worth knowing: say so in the round's note, and still show new
  ones.
- **Name the ideas a round tests.** Give the round `ideas`, the headings
  in `why.md` its options were built from, as lowercase words joined by
  hyphens.
- **Read the answer as a test.** A chosen option the user likes says the
  ideas were enough. `none`, low scores all round, or a comment that the
  options miss something says an idea is missing, wrong or too loose: find
  which, in their words where they give them, and revise `ideas/why.md`
  before the next batch. A choice that keeps returning to what an earlier
  profile settled on, whatever is drawn around it, is an idea that was
  filed as a specific: move it to the ideas.
- **Go broad first.** Start with whole screens that show a complete new
  set of specifics together, then the parts, as in the first profile.

### Idea rounds

An idea round isolates one idea from `ideas/why.md` instead of one
component. It checks that the idea is the user's own, and draws out their
words for it. Idea rounds are an ordinary part of training, not a separate
activity: once a profile has ideas in `why.md`, every batch mixes some idea
rounds in among the component rounds. Favour ideas that are read rather
than said, that rest on few choices, or that the latest answers bear on.
Before a later profile is started, run a fuller batch as a debrief.

- **Make the idea the only variable.** Show a board of several things
  that differ a lot from each other, such as a list, a chart, a form and a
  gesture, all following the idea. Beside it show the same board with the
  idea broken in every one of them and nothing else changed. The user is
  then choosing the idea, not any component. Where breaking it can be done
  in more than one way, a third board may break it another way.
- **Or make it the only constant.** Where the idea has no clean opposite,
  show one board of varied things that share nothing but the idea, as a
  round of one, and ask whether what they share is what the user likes.
- **Use the profile's settled look.** Every thing on the boards is drawn
  with the specifics the profile already settled, so nothing else is in
  question.
- **Everything on a board works.** The idea is usually about behaviour,
  so each thing can be pressed, dragged or hovered.
- **Name the boards plainly** by what they do, such as `Follows your
  hand` and `Plays on its own`. Do not name them by the idea's title.
- **Ask a question the labels answer.** The question asks for the
  preference the idea is about, in general terms, and each board's label
  is one answer to it: "What movement method do you prefer for interaction
  animations?" with `Follows your hand` and `Plays on its own`. Do not
  list what to try, state the idea, or ask whether an idea is right.
- **Record it.** Give the round `isolates`, the idea's heading in
  lowercase words joined by hyphens, and the topic `concepts/idea-check`.
  Predict the answer in the note before it comes.
- **Read the answer against the idea.** The board that follows the idea,
  chosen with words that match, makes the idea said and strong: quote
  them. Words that differ from the idea's are the better statement:
  rewrite the idea in them. An exception named by the user limits the
  idea: record where it stops. The broken board chosen, or `none`, means
  the idea was misread: mark it unsettled and ask again differently.

### Designing rounds

- **Make every option good.** Each option is something a capable designer
  would ship. A strawman teaches nothing, because the user rejects it for its
  flaws rather than revealing a preference.
- **Choose the scale.** A round judges one item, a combination, a layout or
  a whole screen. Whole screens find the broad direction early; smaller
  scales refine it. Move between scales: confirm that item preferences still
  hold once combined into layouts and screens, and when they do not, ask at
  the larger scale what should give.
- **Vary one thing.** Change one dimension at a time and hold the rest
  constant, and say what varies. Vary it on one element: when the button
  and the rows both change, the user may want one option's button and
  another's rows, and cannot answer. Several elements may share a screen
  when they belong together, but then each is its own round. A whole-screen round may vary a whole style
  to find the direction; then narrow within it.
- **Start wide.** For a component the library has not covered, open with
  whole directions and kinds that differ a lot. Narrow to details only once
  a direction wins.
- **Show light and dark.** Each option holds its light version above its
  dark version, so one choice covers both and dark mode is not left to
  guesswork. The page shows one of the two at a time; the user switches
  with the button at the top right of the page, or Tab.
- **Make it work.** Whenever an option is a control or anything that
  reacts, it works in the page: clicks switch, menus open, hovers respond.
  A static picture is for things that are static.
- **Keep instructions out of the design.** What to press or hover goes in
  the round's `question`, never inside the thing being judged.
- **Name every option.** Give each option a short `label` saying what it
  is, such as `Crossfade`, `Filled` or `120ms`. The page shows each option's
  number at its top left and its label at the top middle, so the user knows
  what they are comparing and can refer to it. Name what the option is, not
  what you think of it. Options still show in shuffled order, so position
  does not sway the pick; when they are steps along one scale, such as
  speeds, sizes or spacing, set `ordered` so the user can compare neighbours
  in order.
- **Show it at its own size.** For a small detail, such as a divider, a
  header shade or a control, show mostly the thing itself: a small
  `viewport` cropped to the element and a little of its surroundings, so the
  difference is plain. Show it on a whole screen only now and then, to
  judge how it feels in place. Larger topics, such as layouts and complete
  screens, are shown whole.
- **Point to what varies.** Whenever an option shows more than the topic,
  point to the part being compared with a single small arrow in the margin
  beside it, on one option only. Never cover, outline or label the design
  itself; the marker must not get in the way of seeing it. Say in `varies`
  which part that is.
- **Make the setting realistic.** Surround the topic with plausible content
  for the round's medium, platform and context, and make it behave like the
  real thing: the labels of buttons, rows, tabs and other things meant to be
  pressed cannot be selected as text, and controls respond when used. Mobile options are phone
  screens with touch-sized targets; desktop options use desktop density.
  Native options are drawn in HTML to the platform's conventions — its
  system type, controls, bars and spacing — so they read as that platform
  rather than as a website. Game options are small playable prototypes,
  usually a canvas with keyboard or pointer controls, held to one mechanic
  so the feel being compared is the only difference. Explainers and diagrams
  explain a real subject, and a walkthrough runs through its actual steps.
- **Test the reasons.** A reason in `why.md` should predict choices. Now
  and then, take a component the library has never covered, design one
  option from the reasons alone and others that break one reason each, and
  note which you expect to win before the user answers. A right prediction
  strengthens the reason; a wrong one means it is misread, so ask why.
  Prefer this to refining details of a component that is already settled.
- **Follow the answers.** After a choice, refine near it. After `none`, or
  when even the chosen option scored low, read the feedback and try a
  different direction. When scores are close, the question is not yet
  settled; ask it again in a sharper form. Test a topic in a new context
  once its pattern in one context is clear, and on the other platform, to
  learn whether the preference holds or changes.
- **Recheck occasionally.** Repeat an earlier comparison in a new form now
  and then. A preference the user reaffirms is stronger; one they reverse is
  unsettled.
- **Make time visible.** For motion and loading, the option is the movement
  over time: script a demonstration of the whole sequence (such as a
  two-second load that ends in content), and keep it short enough to judge
  quickly. Set `timelineMs` so the user can play, slow down and scrub
  through it, and include the real control that triggers the motion: the
  page waits at the start for the user to try it themselves, and runs the
  demonstration only when they press Play. When the motion being judged
  never stops, such as a spinner or a pulse, set `autoplay` as well, so it
  is running when the round opens and the user never has to start it to
  see it. Hold everything but the motion constant, and record durations and
  easing curves as traits.
- **Show the thing being judged at its best.** Whatever the round is
  about is what the user sees first, already doing what it does, with the
  tools that suit it: a motion round has the motion tools, a control works.
  The user should never have to hunt for, trigger or imagine the part the
  question is about.
- **Keep the whole thing to try.** When the round is about a small part of
  a larger component, such as the spinner in a pull to refresh, do not crop
  the component away: the user still needs to use it. Add a `tester`, one
  working copy of the whole component, which the page puts to the left of
  the options with buttons that choose which option it uses. The options
  show the part close up; the tester shows how it feels in use.
- **A follow-up says what is new.** When a round follows up an earlier
  one on the same thing, its question says so and says what changed, such
  as "You asked for more options: which of these three new ones?". The
  same question twice reads as a round already answered.
- **More options add to what was shown.** When the user asks for more
  options, the next round shows the new ones together with the earlier
  ones they have not turned down, up to the eight a round can hold, so
  they choose from everything they have seen.
- **A picture being judged is shown large.** When the round is about an
  icon, mark or drawing, the options show it large and on its own, with
  its name, not at its real size inside the screen it lives on. A set of
  them is shown together, so the user can judge them as a family.
- **It is always clear what the user is looking at.** The question asks
  what the user prefers about one named thing, and the option labels read
  as the possible answers to it. Asked "What movement method do you prefer
  for interaction animations?", the user sees `Follows your hand` and
  `Plays on its own` and knows what is being compared. A vague question
  such as "Which feels right?" is a failure, and so is a long one.
  A mark of state is shown with what it applies to: a selected or open
  row sits beside the thing it opens, a current tab above its page. Shown
  bare, the user cannot tell what "open" or "selected" means ("I need this
  menu, and the thing it applies to"). The page around it looks like a real
  one, with the colour and content a real page has: a mark judged on a
  bare page gets a different answer ("opposed to this only because the
  page is so colorless").
- **Say what the round is about in a few words.** Give the round a
  `subject`, such as `Motion bar` or `Loading spokes`; the page shows it
  first in the top bar. The page shows no line under the question, so
  anything the user must know goes in the question itself, plainly. Never
  write a hint, tip or aside to the user; `varies` is kept only as a record
  of what differed.
- **Mark the part being judged.** Put `data-subject` on the element the
  round is about, in every option and in the tester. The page's Highlight
  toggle rings it, so the user can always find what is being compared.
- **Act on feedback before asking more.** When answers carry feedback
  about the page or the rounds, finish every change it asks for, and check
  it, before putting any new round in front of the user. Take a request to
  remove something literally: remove it, do not shorten it.
- **Every response counts, skips included.** A skip, a "none of these" and
  an answer the user later went back on (kept under `earlier`) each say
  something. Read the feedback on all of them and account for each one.
- **Things stay in the same place from option to option.** The user flips
  between options, so everything that is not being varied sits at the same
  spot, at the same size, in every option.
- **Stack light above dark in equal parts and say so** with `stacked: 2`,
  so the page can show either one alone.
  An option that nests frames cannot be reached by the page's messages:
  pass the highlight message on to the inner frames yourself.
- **Split behaviours that happen at different times.** When a part does one
  thing while the user is acting on it and another once they let go, such
  as a spinner during a pull and after release, ask about each in its own
  round and hold the other still.
- **Confirm what is settled.** When feedback has settled a component, show
  it once more as a round of one option, so the user can confirm they like
  the whole of it or reject it with feedback, even with no decision left.
- **Show as many options as the question needs.** One to confirm a settled
  design; two when it is a plain either-or; three to compare distinct
  approaches. When each option is a full component, three is the most:
  split a wider choice into rounds. Only small things that are steps along
  one scale, such as durations or radii, may run up to eight. More options
  take longer to judge, so add them only when each teaches something the
  others do not.
- **Record traits.** Give each option the traits it embodies, named
  consistently across rounds, so condensing can compare them.
- **Keep the pace.** A round should take seconds to judge. Ask one question
  per round.

## Improve an existing app

A quicker activity than open training: take an app that already exists and
put each of its parts up against other options. The user picks, the app
changes to match, and the answers are ordinary training data. Use it when
the user asks to improve, tune or go through an app, whether the one being
worked on or a well-known one they want to measure their taste against.

1. List the app's parts by looking at it running: every bar, control, row,
   state and motion a person meets, in the order they meet them. Tell the
   user the list, most used first, so they can reorder or drop parts.
2. Write one round per part, as in [Train](#train), with the same site and
   wait script. One option is the part exactly as it is now; mark it
   `"current": true` and name the app and part in the round's `improves`
   (see [Rounds](references/rounds.md)). The others are one or two
   alternatives designed from the reasons in `why.md`, each a real
   improvement a designer would argue for, not a variation for its own
   sake. Rebuild the current part faithfully, with its real content and
   behaviour, so the comparison is fair.
3. Follow [Designing rounds](#designing-rounds): one part per round, the
   rest of the screen held as it is, working controls, light above dark.
   The page puts the current option first and marks it "Current", so the
   user always knows which one they already have and reads the others
   against it.
4. When an answer comes in:
   - **A new option won.** If the app is yours to change, change it now to
     match, check it, and tell the user in a line what changed. If it is
     someone else's app, there is nothing to change; the answer is taste.
   - **The current one won.** Leave it. That is evidence it is right, and
     as strong as any other choice.
   - **None, or a low score.** Read the feedback and try that part again
     with different alternatives before moving on.
5. Record every answer as in training: work out the why, write notes for
   what the user says, update the playground when a decision settles or
   changes, and condense at the end. The round's `context` names the kind
   of app, so what is learned carries to other apps of that kind.

When the app is the training site itself, the change lands in this skill,
since the site is part of the method; the answers still go to the user's
library as taste for a `comparison-tool`.

## Notes

Whatever the user says about how any interface looks or behaves is evidence
of their taste, wherever it comes from: a screen being built, a product they
mention, or the training page itself. When they say it outside a round,
record it as a note in the library. What they say about how training should
run is not taste: change this skill instead, as
[The skill and the taste](#the-skill-and-the-taste) says.

```markdown
---
medium: web
platform: desktop
context: comparison-tool
topics: [concepts/density, concepts/visual-hierarchy]
date: 2026-11-25
---

> Their words, quoted exactly.

What it suggests, in a sentence or two, and what it was said about.

Why: the reason behind it, what is good and what is bad, in their words
where they gave them, and marked as read from the choice where they did not.
```

A note that records only what was chosen is half a note. Always add the
why, even as a guess, and say which it is.

Name the context by the kind of thing it is, such as `comparison-tool` or
`game-main-menu`, so it can be compared with other things of that kind. Leave
out `medium` or `platform` only when the user says it holds for every one.
Feedback also comes straight from the playground. Right-clicking anything
there opens a menu with a score from 1 to 10 and Provide feedback, which
opens a box to type in. Each use is appended to the library's
`playground/feedback.jsonl` with the page, the element (name, path, a
slice of its HTML) and the colour scheme, and `wait.mjs` ends as soon as
one arrives. Treat an entry like an answer: a score is evidence for that
part's topics, and a low one is a reason to ask rounds on that part;
typed feedback is acted on in the playground before asking more. Find
the reason as for any answer. Set `handled` to `true` on an entry once it
is recorded and acted on.

Act on feedback about the training page as well as recording it, so the
next round is easier to judge.

## Condense

For each topic with evidence its preference file does not account for:

1. Run `node scripts/history.mjs <topic>` and open option files where the
   traits alone do not show what was chosen. Read the notes that name the
   topic too.
2. Write or revise the profile's `preferences/<topic>.md` following
   [Condensed preferences](references/preferences.md): what holds everywhere,
   what holds in each medium and platform, what differs by context, the
   strength of each, and what is unsettled.
3. Add the rounds and notes it now accounts for to its `evidence` list.

Then revise the profile's `specifics.md`: what it has settled on, each
thing under the idea it carries.

Then revise `ideas/why.md`. This is the most important part
of condensing. Keep the two layers apart as
[Ideas and profiles](#ideas-and-profiles) says: a value, picture or named
component goes in `specifics.md`, and the idea is written so it would
still be true with every component redrawn. For every choice the session added, ask which reason explains
it: add it under that reason, sharpen the reason if the choice shows its
edge, or write a new reason when several choices share one that is not yet
there. Merge reasons that turn out to be the same, and move a reason to
**Unsettled** when a choice contradicts it. For each reason, say which
profiles it has held in and where it has failed. Revise each whole file to the
current understanding rather than appending.

## Apply

Before designing, building or reviewing UI or UX for the user:

1. Identify the medium, the platform, the context of each screen, and every
   topic the work involves: the layout, the combinations on it, its
   components, and the concepts and patterns that run through them.
2. Read `ideas/why.md` in full. Choose the profile to build from: the one
   the user or the project names, otherwise the current one, and read its
   `specifics.md`. Never mix the specifics of two profiles in one design.
   For each topic, run
   `node scripts/history.mjs <topic> --medium <m> --platform <p> --context <c>`.
3. Use the evidence from the closest scope outward:
   1. the preference for that context;
   2. the preference for that medium and platform;
   3. the preference for that medium;
   4. **Everywhere** in that profile and the ideas in `ideas/why.md`;
   5. rounds in other contexts of that profile, judging whether the
      context is similar enough to carry over;
   6. other platforms and media, as weak hints only.

   A narrower preference overrides a wider one only where it says so; the
   reasons hold unless something narrower contradicts them.

   Where preferences at different scales disagree, the larger scale governs
   within it: a combination's preference outranks its components' in that
   combination, and a layout's outranks both on that kind of screen.
4. Where the profile has no preference for a part, which will be most
   parts of anything new, do not copy the nearest component. Design it from
   the reasons: go through `why.md`, apply each reason that bears on the
   part using its "For something new" line, and check the result against
   each reason's bad examples. Say which reasons shaped it. Use your own
   judgment only where no reason bears, and say so. When the choice
   matters, offer the user a round on it.

When reporting the work, name the reasons and preferences that shaped it,
so the user can correct any that were misapplied.
