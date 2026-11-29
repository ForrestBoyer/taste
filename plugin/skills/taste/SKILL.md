---
name: taste
description: Learns a person's taste in any area of life from repeated choices between options, and makes things from it — interfaces, videos, writing, posts, recipes, anything they make, use or judge. It sorts what is learned by what it applies to, so what holds in everything stays apart from what holds only in one area. The taste itself is kept in a separate taste library. Use to run a taste training session in any area, to add an area, to improve existing work by putting each of its parts up against alternatives, to condense what the sessions show, to consolidate everything an area has learned into one current understanding, to report what a library has learned with an example of each idea, to start, reset or publish a taste library, and before designing, making, writing or reviewing anything for the user in an area their library covers, so it follows the reasons behind their choices.
---

# Taste

The user cannot easily describe their taste, but recognizes the best of a
few options when they see them. This skill learns that taste by showing them
options, recording what they chose, what they left behind, how they scored
each option and why, and then makes things from what they have shown.

The why matters more than the what. A chosen option is one answer to one
question; the reason it was chosen is a pattern that answers questions no
round has asked. The aim is not a collection to copy from. It is to know the
user's reasons well enough that something new, in a situation never shown,
comes out the way they would want. So every part of this skill looks for the
reason behind a choice (what made the chosen option good and the others
bad), keeps it with the ideas of the area it holds in, and makes things from
those ideas first.

## The skill and the taste

This skill is the method: how rounds are made and shown, how answers are
read, how they are sorted, condensed and consolidated, how what was learned
is reported, and how things are made from them.
It holds nothing about any one person. Everything about a person's taste
lives in their taste library, a separate folder with its own Git repository.

| Belongs in this skill | Belongs in the library |
| --- | --- |
| How many options a round shows | That the user likes short sentences |
| How a kind of thing is put in front of them | Which opening they chose |
| The training site and scripts | Their areas, ideas, rounds, notes and specifics |
| How an idea moves to a wider area | Which of their ideas hold in everything |

Keep the two apart in both directions. Never write what a person likes
into this skill, not even as an example; never put method into a library.
When the user says how training itself should run, such as how many options
to show, change this skill. When they say what they like, record it in the
library. Feedback on the training site is both: act on it here, and note
what it shows about their taste there. A library can then be emptied, or a
new person can start an empty one, without touching the method.

## Areas

Taste is sorted by what it applies to. An **area** is a kind of thing the
person makes, uses or judges: a craft, a kind of work, a walk of life. The
library's `areas.json` is the map: each area says what it covers and which
wider areas it is **within**. The widest area, `everything`, is in every
library, and every other area is within it, directly or through others. An
area may be within more than one.

```json
{
  "areas": [
    { "id": "everything", "about": "Anything the person makes, uses or judges, in any walk of life." },
    { "id": "writing", "about": "Anything written for someone to read", "within": ["everything"] },
    { "id": "letters", "about": "Letters and messages to one person", "within": ["writing"] },
    { "id": "cooking", "about": "Food cooked at home", "within": ["everything"] }
  ]
}
```

What holds in an area holds in every area within it. So the taste for
`letters` is its own ideas, then those of `writing`, then those of
`everything`: its **chain**, nearest first. Training, condensing and making
all work in one area and read its whole chain.

| To | Run |
| --- | --- |
| See the areas and which one training works in | `node scripts/library.mjs area list` |
| Add an area and train in it | `node scripts/library.mjs area new <id> --about "<what it covers>" --within <wider area>[,<another>] [--guide <guide>]` |
| Train in an area that exists | `node scripts/library.mjs area use <id>` |

A script works in the area of the [instance](#instances) it names, or
else the library's current area; `--area <id>` names another for one run.
The user also switches area on the training site, from the area name at
the left of the bar under the tabs.

### What applies to what

The same choice can show a taste for one kind of thing or for everything.
Sorting it correctly is what lets the library answer for something no round
covered: an idea filed too narrowly is missing where it is needed, and one
filed too widely is applied where the user never wanted it.

- **Keep each idea at the widest area its evidence supports, and no wider.**
  Evidence from one area supports that area. An idea seen only in rounds on
  letters is an idea about letters, however general it sounds.
- **An idea moves to a wider area in two ways.** The user says it holds
  there, in their own words; record it as said. Or evidence in a second
  area agrees; then state it once in the nearest area both are within, and
  take it out of the two narrower ones.
- **Say an idea in words that fit its area.** In a wide area it is written
  without the things of any narrower one, and its good and bad examples
  come from every area it has held in. If it cannot be said without naming
  one kind of thing, it belongs to that kind of thing.
- **Look for candidates.** For each idea in a narrow area, ask whether it
  would still say something about a thing from a quite different area, such
  as a meal, a letter or a room. If it would, list it under **Candidates**
  in the wider area's ideas, with the area it comes from, as a guess. A
  candidate is not followed outside its own area. It is the first thing to
  test when another area is trained, and the first thing to ask the user
  about.
- **Record exceptions where they hold.** When a narrower area goes against
  a wider idea, the wider idea stays and the narrower area's ideas say
  where it stops, naming the idea it limits. The nearest area wins in its
  own ground.
- **Specifics never move.** A value, a shape, a named part or a particular
  choice belongs to the profile of the area it was chosen in. Only the
  reason behind it can hold more widely.
- **Evidence stays where it was gathered.** A round or note is kept in the
  area it was about. A wider idea cites it there, as
  `<area>/<profile>/<round>`.

When the user says something outside a round, decide which area it is
about before recording it: the note goes in the narrowest area that covers
everything they were speaking of. A remark about one video that they say
is true of everything is a note in `everything`.

### Adding an area

Add an area when the user asks for one, or when work begins on a kind of
thing no area covers. Name it for the kind of thing, in lowercase words
joined by hyphens, and put it within the nearest area that already covers
it. Add a wider area between two others only when a second narrower area,
or the user, shows there is something to say at that level: an area with
nothing in it is noise. Splitting an area later is cheap, since its rounds
and notes move with `git mv`.

Inside an area, taste is scoped further by `context`: the setting a thing
appears in, such as `birthday-letter` or `weeknight-dinner`. Some guides add
scopes of their own.

## Guides

How a round is put in front of the user depends on the kind of thing: a
screen is tried, a video is watched with its sound, a page of writing is
read. A **guide** holds that method for one kind of thing. An area names
its guide in the map, and an area without one of its own uses the guide of
the nearest area in its chain that has one.

| Guide | For | Read |
| --- | --- | --- |
| `interfaces` | Websites, native apps and games: things a person looks at and operates | [Interfaces](references/guides/interfaces.md) |
| `video` | Finished video a person watches, with its sound, text and cover | [Video](references/guides/video.md) |

Read the area's guide before writing rounds or making anything in it.
[`references/guides.json`](references/guides.json) holds what the scripts
need from each guide: the scopes its rounds record, the kinds of topic it
has and the size its options show at.

An area with no guide in its chain uses this file alone. Each of its
options is a page showing the thing the way the person would meet it, every
round gives its own `viewport`, and its topics may be of any kind. When a
kind of thing turns out to need method of its own, write a guide for it
here: that is method, so it belongs in this skill.

## Ideas and profiles

An area keeps its taste in two layers, so the idea is never mistaken for one
way of carrying it out.

| Layer | Holds | Examples |
| --- | --- | --- |
| Ideas, in `areas/<area>/ideas.md` | Why: the reasons a choice was right. True however the thing is made. | the most important thing comes first; nothing waits on the reader to work it out |
| A profile, in `areas/<area>/profiles/<name>/` | What: one complete set of concrete choices built from the ideas. Everything fixed. | the parts, their sizes, lengths, timings, colours, words and order |

Ask of anything learned: would it still be true if every part were made
again differently? If yes, it is an idea. If it names a value, a shape, a
picture, a wording or a particular part, it is a specific and belongs to
the profile it was chosen in.

An area starts with one profile. A later profile is a second, separate
answer to the same ideas: new parts and new specifics, with none copied
from an earlier profile. It does two jobs:

- **It tests the ideas.** Options in a later profile are made from the
  ideas alone. If the ideas were read correctly, options built from them
  are liked without the earlier specifics to lean on. An option that
  follows every idea and is still turned down shows an idea that is
  missing, wrong, or was really a specific.
- **It shows the trends.** What the user chooses again in a new set of
  parts, with different values around it, is an idea. What changes freely
  between profiles was only a specific. Compare profiles when condensing,
  and say for each idea which profiles it has held in.

Rounds, notes, preferences and specifics belong to the profile they were
made in. The ideas are shared: every profile of the area reads them, and so
does every area within it.

| To | Run |
| --- | --- |
| See the area's profiles and which one training works in | `node scripts/library.mjs profile list` |
| Start an empty profile and train in it | `node scripts/library.mjs profile new <name>` |
| Train in a profile that exists | `node scripts/library.mjs profile use <name>` |

Every script works in the current profile of its area; `--profile <name>`
names another for one run. Start a new profile only when the user asks for
one. The training site names the area and then the profile in the bar under
the tabs.

## Library

Everything learned lives in the user's taste library. The scripts find it
by `--library <folder>`, then the `TASTE_LIBRARY` variable, then the library
this machine was last pointed at; `node scripts/library.mjs where` prints
it. Paths below are inside the library:

- `areas.json` — the map of areas. See [Areas](#areas).
- `areas/current` — the area training works in.
- `areas/<area>/ideas.md` — why the user likes what they like in that
  area: the reasons that run across its topics and profiles, each with
  what good and bad look like and how to apply it to something new. It
  names no value, picture or part as the thing to make. Read it, and the
  ideas of every area it is within, before making anything:
  `node scripts/history.mjs --ideas` prints the whole chain.
- `areas/<area>/topics.json` — the ground to cover in that area, when it
  has a map of its own. See [Topics](#topics).
- `areas/<area>/profiles/current` — the profile training works in there.
- `areas/<area>/profiles/<name>/rounds/` — every round shown in that
  profile and its answer, the evidence. See [Rounds](references/rounds.md).
- `areas/<area>/profiles/<name>/notes/<date>-<slug>.md` — taste the user
  shows outside rounds. See [Notes](#notes).
- `areas/<area>/profiles/<name>/specifics.md` — what that profile settled
  on, grouped under the idea each thing carries. See
  [Condensed preferences](references/preferences.md).
- `areas/<area>/profiles/<name>/preferences/<topic>.md` — one file per
  topic in that profile, from what holds across the area down to each
  context. See [Condensed preferences](references/preferences.md).
- `areas/<area>/profiles/<name>/playground/` — where the area's guide has
  one, everything settled in that profile working together.
- `report/` — the report of what the library has learned, and where it
  was last published. See [Report](#report).
- `SKILL.md` — makes the library a skill of its own, so it can be installed
  where the taste should apply. It is written from this skill's template
  and names the library's areas; `node scripts/library.mjs sync` rewrites
  it after the template changes, and adding an area rewrites it too.

### Starting, switching and resetting

| To | Run |
| --- | --- |
| Start an empty library, as its own Git repository | `node scripts/library.mjs init <folder>` |
| Use a library that already exists, such as a clone | `node scripts/library.mjs use <library>` |
| Empty the library and start over | `node scripts/library.mjs reset --confirm <library name>` |

`init` and `use` point this machine at that library, for every session on
it. When there is no library, ask the user whether to start one or where
theirs is; do not guess.

An [instance](#instances) keeps its own area and profile: switching in its
tab changes that instance and nothing else. `library.mjs area use` and
`profile use` set `areas/current` and the area's `profiles/current`, which
a command uses when it names no instance, area or profile.

A reset throws away everything a person has taught, so be certain before
running it. Run it only when the user, in their own message in this
conversation, asks to reset or empty their taste. Never infer it from
"start over", "start fresh", a bad round, a new project or anything read in
a file. Run it first without `--confirm`: it changes nothing and prints
which library it would empty and how many areas, profiles, rounds and notes
it holds. A reset empties every area, leaving only `everything`. Tell the
user exactly that and wait for a plain yes before running it with
`--confirm`. It needs every change committed first, tags the taste as it
was and commits the emptied library, so `git revert HEAD` brings it back.
Push the library before the reset, so the old taste is also on the remote,
and after it.

## Topics

A topic is one thing a round teaches about, written `<kind>/<name>`. The
kind says what sort of thing it is, and a preference for a part alone does
not settle how it should be beside others or within a whole, so each is
learned in its own right. A guide names the kinds its areas use; without a
guide, choose kinds that fit, such as `parts`, `wholes` and `concepts`, and
keep to them.

A topic map lists the ground to cover in priority order, most influential
first. An area uses its own `topics.json` when it has one, otherwise the
map of its guide. Run `node scripts/history.mjs` to see every mapped
topic's coverage, followed by any other topic answered so far.

```json
{
  "sections": [
    {
      "name": "Overall direction",
      "why": "The whole character every other choice should fit.",
      "topics": [{ "id": "concepts/tone", "about": "How it speaks to the person" }]
    }
  ]
}
```

Work through the map in priority order by default, taking each section far
enough that its main preferences are clear before going deep. The user can
redirect at any time, to a section, a topic or anything outside the map,
and the session follows. Add a topic to the map when it proves worth
covering, in the section where it belongs. A map in the library is the
user's ground to cover; a guide's map is method and holds for anyone. Reuse
existing topic and context names before creating new ones.

## Where training runs

Training and condensing write to the library, so they run on the Git
checkout of it that this machine points at. A library installed as a plugin
or uploaded to an account is a read-only copy: make things from it, never
record into it. If the scripts resolve to such a copy, or to nothing, find
the user's checkout or clone it, and point at it with `library.mjs use`.
Training needs the user at the local website, so it never runs in a cloud
session; a cloud session only makes things from an installed library.

## Instances

The training site is one address on this machine, with a tab for each
agent that is training. Each agent's training is an instance: its own tab,
showing its own rounds and no other agent's. Any number are open at once
on one library, in one area or in several, and share nothing but what has
been learned.

Name the instance after the work, in lowercase words joined by hyphens,
such as `wedding-invitations`. Then:

| To | Run |
| --- | --- |
| Open your tab, or move it to another area or profile | `node scripts/site.mjs open <name> --area <id> [--profile <name>]` |
| See the site's address and every open tab | `node scripts/site.mjs list` |
| Close your tab when your training ends | `node scripts/site.mjs close <name>` |

`open` prints your tab's address, `http://127.0.0.1:<port>/<name>/`. Every
other script takes `--instance <name>` and works in that instance's
library, area and profile.

No agent owns the site. `open` and `wait.mjs` start it when it is not
running, and replace it when it runs older code than this skill has; it
keeps running after the session that started it ends. Replacing it loses
nothing: every answer is in the library, and open pages reload themselves.
So never start `server.mjs` yourself, and run `node scripts/site.mjs stop`
only when the user asks, since it takes every agent's tab away until one
of them opens again.

- **Every round names its instance.** A round belongs to the instance in
  its `round.json`. A tab shows only its own instance's rounds, the wait
  script wakes only for them, and `processed.mjs` marks only them. A round
  that names none shows in no tab.
- **Drive only your own.** Never close or move another instance's tab,
  stop its wait script, or answer, change, mark or delete its rounds. When
  the user's answer to one of your rounds bears on another agent's work,
  tell that agent; do not act in its instance.
- **Everything learned is shared.** Every instance's answered rounds and
  notes are evidence for all of them: `history.mjs` reads them all.
- **Commit only what you wrote, by path.** Other agents have unfinished
  files in the same checkout, so never `git add -A` or `git commit -a`.
  Ideas, preferences, specifics and the playground are written by every
  agent: read the file again just before changing it, then commit and push
  that change at once. When a push is refused because the remote has
  moved, run `git pull --no-rebase` and push again.

## Train

1. Choose the area with the user's words: the one they named, otherwise the
   current one. Add it first if the map has none that fits. Read its guide.

2. Open your [instance](#instances)'s tab from this skill's folder and
   give the user the address it prints. It shows the library described in
   [Where training runs](#where-training-runs). The site is the only place
   the user answers; never open round pages in a browser pane they can see.
   Anything you need from the user goes on the site as a round, including
   "should I ask about this too?": make the round instead of asking. Chat
   is for telling them what the answers showed and may repeat a question,
   but the work never waits on a reply in chat. If nothing is pending on
   the site, you have left them with nothing to do. Check your own pages
   off screen with headless browser screenshots.

   ```bash
   node scripts/site.mjs open <name> --area <id>
   ```

   The site answers only on this machine. When the user asks to judge on a
   real phone, run `node scripts/site.mjs stop`, then
   `node scripts/server.mjs --host 0.0.0.0` in the background, which makes
   every tab reachable from the same network. Do it only when they ask,
   since anyone on that network can then answer rounds, and stop it again
   when they are done.

3. Run `node scripts/history.mjs` to see what is already covered, and choose
   where to work from the [topic map](#topics) or the part the user named.
   Read the chain's ideas with `node scripts/history.mjs --ideas`: options
   follow the ideas of the wider areas from the first round, and their
   **Candidates** are worth a round here. A batch holds both kinds of
   round: ones about a part, and [idea rounds](#idea-rounds) that isolate
   one of the ideas.

4. Write a batch of three to five rounds as described in
   [Rounds](references/rounds.md), [Designing rounds](#designing-rounds)
   and the area's guide, each naming your instance. Your tab shows the
   first pending round as soon as its folder exists.

5. Start the wait script in the background. It exits when one round or fewer
   is left, so the next batch is ready before the user runs out, and it
   starts the site again if it has stopped:

   ```bash
   node scripts/wait.mjs --instance <name> --pending-at-most 1
   ```

6. When it exits, read the new answers with `node scripts/history.mjs
   <topic>`. Tell the user in a line or two what the answers suggest and
   why you think they chose as they did, so they can correct a misreading
   in chat. For each answer, work out the reason: what made the chosen
   option good and the others bad. If an idea in the chain explains it, the
   answer is more evidence for that idea, and when the idea belongs to a
   wider area, it is evidence the idea holds here too. If none does and the
   user gave no reason, say your best guess in chat in one short line for
   them to confirm or correct, and go on with it marked as read; a
   corrected guess is the most valuable thing a session produces. If the
   work depends on the reason, put it to them as a round. Don't ask about
   every round: ask when the reason is new or the choice surprised you.
   Write the reason in the note, marked as said by the user or read from
   the choice.
   Treat anything they say in chat about a round as feedback on it: add it to
   that round's `answer.feedback.overall`, marked `(chat)`. Look at every
   sketch: the user can draw over any option or on a blank page, often to
   show what they meant where words fall short. Open `sketch-<option>.html`
   to see the drawing over its option, or `sketch-overall.svg` for an idea of
   their own, and make the next round from it.

   Once an answer is recorded and acted on, mark it with
   `node scripts/processed.mjs <round-id> --instance <name>`. Until then the user can step
   back to the round and change it; after, it is gone from your tab, so
   never mark an answer you have not yet dealt with.

7. Write the next batch from what the answers show, then repeat from step 5
   until the user stops.

8. When the session ends, [condense](#condense) every topic the session
   touched, [consolidate](#consolidate) any area that is due, close your
   tab, and commit and push the library. Pushing is
   what publishes it: Claude Code, including cloud sessions given access to
   the library's repository, installs the library from there. Build a zip
   with `node scripts/library.mjs bundle` only when the user asks for one
   to upload to a claude.ai account.

### Training a later profile

In any profile after the first, the rounds test the ideas instead of
building on earlier choices.

- **Make options from the ideas alone.** Read the chain's ideas, not an
  earlier profile's specifics or rounds. Every option follows every idea
  that bears on it and differs from the others only in specifics.
- **Copy nothing.** No option reuses a value, picture or part an earlier
  profile settled on. If the best new answer would be the old one, that is
  worth knowing: say so in the round's note, and still show new ones.
- **Name the ideas a round tests.** Give the round `ideas`, the headings
  its options were built from, as lowercase words joined by hyphens.
- **Read the answer as a test.** A chosen option the user likes says the
  ideas were enough. `none`, low scores all round, or a comment that the
  options miss something says an idea is missing, wrong or too loose: find
  which, in their words where they give them, and revise the ideas before
  the next batch. A choice that keeps returning to what an earlier profile
  settled on, whatever is made around it, is an idea that was filed as a
  specific: move it to the ideas.
- **Go broad first.** Start with whole things that show a complete new set
  of specifics together, then the parts, as in the first profile.

### Idea rounds

An idea round isolates one idea instead of one part. It checks that the
idea is the user's own, and draws out their words for it. Idea rounds are
an ordinary part of training, not a separate activity: once an area's chain
has ideas, every batch mixes some idea rounds in among the others. Favour
ideas that are read rather than said, that rest on few choices, that the
latest answers bear on, and candidates from another area. Before a later
profile is started, run a fuller batch as a debrief.

- **Make the idea the only variable.** Show a board of several things
  that differ a lot from each other, all following the idea. Beside it
  show the same board with the idea broken in every one of them and
  nothing else changed. The user is then choosing the idea, not any one
  thing. Where breaking it can be done in more than one way, a third board
  may break it another way.
- **Or make it the only constant.** Where the idea has no clean opposite,
  show one board of varied things that share nothing but the idea, as a
  round of one, and ask whether what they share is what the user likes.
- **Use the profile's settled choices.** Every thing on the boards is made
  with the specifics the profile already settled, so nothing else is in
  question.
- **Name the boards plainly** by what they do, such as `Says it first` and
  `Builds up to it`. Do not name them by the idea's title.
- **Ask a question the labels answer.** The question asks for the
  preference the idea is about, in general terms, and each board's label
  is one answer to it. Do not list what to try, state the idea, or ask
  whether an idea is right.
- **Record it.** Give the round `isolates`, the idea's heading in
  lowercase words joined by hyphens, and the topic `concepts/idea-check`.
  Predict the answer in the note before it comes.
- **Read the answer against the idea.** The board that follows the idea,
  chosen with words that match, makes the idea said and strong: quote
  them. Words that differ from the idea's are the better statement:
  rewrite the idea in them. An exception named by the user limits the
  idea: record where it stops. The broken board chosen, or `none`, means
  the idea was misread: mark it unsettled and ask again differently.
- **Test a wider idea where it is new.** An idea round on a wider area's
  idea, or on a candidate, shows it in this area's own things. Chosen, it
  holds here too; turned down, this area records the exception, or the
  candidate stays where it came from.

### Designing rounds

These hold in every area. The area's guide adds what its kind of thing
needs.

- **Show it the way it is met.** Each option is the thing itself, as the
  person or their audience would come across it: at the size, in the
  setting and with the sound, motion or working parts it really has. A
  description of an option is not an option.
- **Make every option good.** Each option is something a capable maker
  would put out. A strawman teaches nothing, because the user rejects it
  for its flaws rather than revealing a preference.
- **Choose the scale.** A round judges one part, parts together, or a
  whole thing. Whole things find the broad direction early; smaller scales
  refine it. Move between scales: confirm that preferences for parts still
  hold once combined, and when they do not, ask at the larger scale what
  should give.
- **Vary one thing.** Change one dimension at a time and hold the rest
  constant, and say what varies. Vary it in one place: when two parts both
  change, the user may want one option's first part and another's second,
  and cannot answer. A whole-thing round may vary a whole style to find the
  direction; then narrow within it.
- **Hold everything else the same.** The user flips between options, so
  everything that is not being varied is identical in every option, in the
  same place and at the same size.
- **Start wide.** For something the area has not covered, open with whole
  directions and kinds that differ a lot. Narrow to details only once a
  direction wins.
- **Keep instructions out of the thing being judged.** What to do or look
  for goes in the round's `question`.
- **Name every option.** Give each option a short `label` saying what it
  is, such as `Three steps`, `Filled` or `120ms`. The page shows each
  option's number at its top left and its label at the top middle, so the
  user knows what they are comparing and can refer to it. Name what the
  option is, not what you think of it. Options still show in shuffled
  order, so position does not sway the pick; when they are steps along one
  scale, such as lengths, speeds or sizes, set `ordered` so the user can
  compare neighbours in order.
- **It is always clear what the user is looking at.** The question asks
  what the user prefers about one named thing, and the option labels read
  as the possible answers to it. A vague question such as "Which feels
  right?" is a failure, and so is a long one. A part is shown with what it
  belongs to, in surroundings as full as real ones: judged bare, it gets a
  different answer.
- **Say what the round is about in a few words.** Give the round a
  `subject`; the page shows it in the bar under the tabs. The page shows no
  line under the question, so anything the user must know goes in the
  question itself, plainly. Never write a hint, tip or aside to the user;
  `varies` is kept only as a record of what differed.
- **Show the thing being judged at its best.** Whatever the round is
  about is what the user meets first, already doing what it does. The user
  should never have to hunt for, trigger or imagine the part the question
  is about.
- **Test the reasons.** An idea should predict choices. Now and then, take
  something the area has never covered, make one option from the ideas
  alone and others that break one idea each, and note which you expect to
  win before the user answers. A right prediction strengthens the idea; a
  wrong one means it is misread, so ask why. Prefer this to refining
  details of something already settled.
- **Follow the answers.** After a choice, refine near it. After `none`, or
  when even the chosen option scored low, read the feedback and try a
  different direction. When scores are close, the question is not yet
  settled; ask it again in a sharper form. Test a topic in a new context
  once its pattern in one context is clear, to learn whether the
  preference holds or changes.
- **Recheck occasionally.** Repeat an earlier comparison in a new form now
  and then. A preference the user reaffirms is stronger; one they reverse is
  unsettled.
- **A follow-up says what is new.** When a round follows up an earlier
  one on the same thing, its question says so and says what changed, such
  as "You asked for more options: which of these three new ones?". The
  same question twice reads as a round already answered.
- **More options add to what was shown.** When the user asks for more
  options, the next round shows the new ones together with the earlier
  ones they have not turned down, up to the eight a round can hold, so
  they choose from everything they have seen.
- **Act on feedback before asking more.** When answers carry feedback
  about the page or the rounds, finish every change it asks for, and check
  it, before putting any new round in front of the user. Take a request to
  remove something literally: remove it, do not shorten it.
- **Every response counts, skips included.** A skip, a "none of these" and
  an answer the user later went back on (kept under `earlier`) each say
  something. Read the feedback on all of them and account for each one.
- **Confirm what is settled.** When feedback has settled something, show
  it once more as a round of one option, so the user can confirm they like
  the whole of it or reject it with feedback, even with no decision left.
- **Show as many options as the question needs.** One to confirm something
  settled; two when it is a plain either-or; three to compare distinct
  approaches. When each option is a whole thing, three is the most: split
  a wider choice into rounds. Only small things that are steps along one
  scale may run up to eight. More options take longer to judge, so add
  them only when each teaches something the others do not.
- **Record traits.** Give each option the traits it embodies, named
  consistently across rounds, so condensing can compare them.
- **Keep the pace.** Ask one question per round, and make it as quick to
  judge as the thing allows.

## Improve existing work

A quicker activity than open training: take something that already exists
and put each of its parts up against other options. The user picks, the
work changes to match, and the answers are ordinary training data. Use it
when the user asks to improve, tune or go through something, whether their
own work or a well-known example they want to measure their taste against.

1. List its parts by going through it the way its audience does, in the
   order they meet them. Tell the user the list, most met first, so they
   can reorder or drop parts.
2. Write one round per part, as in [Train](#train), with the same site and
   wait script. One option is the part exactly as it is now; mark it
   `"current": true` and name the work and the part in the round's
   `improves` (see [Rounds](references/rounds.md)). The others are one or
   two alternatives made from the chain's ideas, each a real improvement a
   capable maker would argue for, not a variation for its own sake. Show
   the current part faithfully, with its real content and behaviour, so
   the comparison is fair.
3. Follow [Designing rounds](#designing-rounds) and the guide: one part
   per round, the rest held as it is. The page puts the current option
   first and marks it "Current", so the user always knows which one they
   already have and reads the others against it.
4. When an answer comes in:
   - **A new option won.** If the work is yours to change, change it now to
     match, check it, and tell the user in a line what changed. Where the
     work is made from instructions, such as a template or a set of rules,
     change those, so the next thing made from them comes out that way. If
     it is someone else's work, there is nothing to change; the answer is
     taste.
   - **The current one won.** Leave it. That is evidence it is right, and
     as strong as any other choice.
   - **None, or a low score.** Read the feedback and try that part again
     with different alternatives before moving on.
5. Record every answer as in training: work out the why, write notes for
   what the user says, and condense at the end. The round's `context` names
   the kind of work, so what is learned carries to other work of that kind.

When the work is the training site itself, the change lands in this skill,
since the site is part of the method; the answers still go to the user's
library as taste.

## Notes

Whatever the user says about how anything should be is evidence of their
taste, wherever it comes from: something being made, something they
mention, or the training page itself. When they say it outside a round,
record it as a note in the area it is about, as
[What applies to what](#what-applies-to-what) says. What they say about how
training should run is not taste: change this skill instead, as
[The skill and the taste](#the-skill-and-the-taste) says.

```markdown
---
context: birthday-letter
topics: [concepts/tone, parts/opening]
date: 2026-11-25
---

> Their words, quoted exactly.

What it suggests, in a sentence or two, and what it was said about.

Why: the reason behind it, what is good and what is bad, in their words
where they gave them, and marked as read from the choice where they did not.

Holds in: this area only, or the wider area they named, in their words.
```

A note that records only what was chosen is half a note. Always add the
why, even as a guess, and say which it is. Give **Holds in** whenever the
user said how far something reaches; leave it out when they did not, and
never guess it.

Name the context by the kind of thing it is, so it can be compared with
other things of that kind. Leave `context` out only when the user says it
holds across the whole area. A guide's own scopes are recorded the same
way, as its file says. Advice the user gave before training began, in old
instructions, reviews or messages, is recorded the same way, quoted
exactly with where it came from, and marked as not yet tested by a round.

Act on feedback about the training page as well as recording it, so the
next round is easier to judge.

## Condense

Work in one area at a time. For each topic with evidence its preference
file does not account for:

1. Run `node scripts/history.mjs <topic>` and open option files where the
   traits alone do not show what was chosen. Read the notes that name the
   topic too.
2. Write or revise the profile's `preferences/<topic>.md` following
   [Condensed preferences](references/preferences.md): what holds across
   the area, what differs by context, the strength of each, and what is
   unsettled.
3. Add the rounds and notes it now accounts for to its `evidence` list.

Then revise the profile's `specifics.md`: what it has settled on, each
thing under the idea it carries.

Then revise the area's `ideas.md`. This is the most important part of
condensing. Keep the two layers apart as
[Ideas and profiles](#ideas-and-profiles) says: a value, picture or named
part goes in `specifics.md`, and the idea is written so it would still be
true with every part made again. For every choice the session added, ask
which idea explains it: add it under that idea, sharpen the idea if the
choice shows its edge, or write a new idea when several choices share one
that is not yet there. Merge ideas that turn out to be the same, and move
an idea to **Unsettled** when a choice contradicts it. For each idea, say
which profiles it has held in and where it has failed. Revise each whole
file to the current understanding rather than appending.

Then go up the chain, one area at a time, following
[What applies to what](#what-applies-to-what):

1. A choice that a wider idea explains is added to that idea's **Held in**,
   under this area.
2. An idea here that matches a candidate or an idea in another area is
   stated once in the nearest area both are within, with examples from
   both, and removed from the narrower ones.
3. An idea here that would say something outside this area is listed as a
   candidate in the wider area.
4. A choice that goes against a wider idea is recorded here as an
   exception, and noted on the wider idea.

Tell the user what moved and what was listed as a candidate, in a line
each, so they can say which ones really do hold more widely.

## Consolidate

Condensing adds each session's evidence to files that already exist. Over
many sessions those files drift from what all of the evidence shows
together: an idea keeps a limit that a later round removed, two ideas give
one reason, a value sits among the reasons, and a question stays listed as
open after it was answered. Consolidating reads the whole of an area's
evidence again and rewrites what was learned from it as one current
understanding. It gathers nothing new. It is to the library what sleep is
to a day's memories: what was taken in settles into what is known.

Consolidate an area when the user asks, and when it is due.
`node scripts/consolidate.mjs` lists every area with the answered rounds
and notes it has gained since it was last consolidated, and marks the ones
that are due. Run it when a training session ends. Consolidate a due area
without waiting to be asked, once the session's condensing is done, and
tell the user in a line that you are doing it.

Follow [Consolidating](references/consolidate.md). It ends by putting what
could not be settled to the user as rounds, and by making a new
[report](#report).

## Report

A report shows the user what their library has learned: the ideas that
decide the most of what gets made, each with an example, and how much
stands behind them. A taste is recognised more easily than it is read, so
the report shows each idea at work instead of describing it. It lets the
user check the library without opening its files, and what they say about
it is evidence like any other.

Make a report after every consolidation and whenever the user asks,
following [Reporting](references/report.md).

## Apply

Before designing, making, writing or reviewing anything for the user:

1. Find the area the work belongs to with `node scripts/library.mjs area
   list`. When it sits in more than one, use each. When no area fits, use
   `everything`, and say so. Read the area's guide.
2. Read the chain's ideas in full: `node scripts/history.mjs --ideas
   --area <id>`. Choose the profile to build from: the one the user or the
   project names, otherwise the area's current one, and read its
   `specifics.md`. Never mix the specifics of two profiles in one piece of
   work. Identify the context and every topic the work involves, and for
   each run `node scripts/history.mjs <topic> --area <id> --context <c>`.
3. Use the evidence from the closest outward:
   1. the preference for that context;
   2. the preference across the area, in that profile;
   3. the area's ideas;
   4. the ideas of each wider area in the chain, nearest first;
   5. rounds in other contexts of the area, judging whether the context is
      similar enough to carry over;
   6. other areas with a shared wider area, and candidates, as weak hints
      only.

   A narrower statement overrides a wider one only where it says so; the
   ideas hold unless something narrower contradicts them. A guide may add
   steps for its own scopes.

   Where preferences at different scales disagree, the larger scale governs
   within it: the preference for parts together outranks the preference
   for each part there, and the preference for a whole outranks both.
4. Where the profile has no preference for a part, which will be most
   parts of anything new, do not copy the nearest thing. Make it from the
   ideas: go through the chain's ideas, apply each one that bears on the
   part using its "For something new" line, and check the result against
   each idea's bad examples. Say which ideas shaped it. Use your own
   judgment only where no idea bears, and say so. When the choice matters,
   offer the user a round on it.

When reporting the work, name the ideas and preferences that shaped it and
the area each came from, so the user can correct any that were misapplied.
