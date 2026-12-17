# What the user asked the taste skill to do

Every request the user has made of the method, and where the skill carries
it. This file is not part of the installed skill: it is read only when the
skill itself is changed, so a new rule can be checked against it and a cut
cannot drop something the user asked for. Where the user later asked for
the opposite of an earlier request, only the later one is listed.

`SKILL` means `plugin/skills/taste/SKILL.md`; other paths are under
`plugin/skills/taste/`. "Site" means the training site's code.

## Purpose

| Request | Carried by |
| --- | --- |
| Draw out a taste the user cannot describe but recognizes among a few options | SKILL intro, Train |
| Make new things, on the fly, that the user will most likely like | SKILL intro, Apply |
| Learn why the user chose, not only what | SKILL intro, Train step 6, Condense |
| Keep the method apart from any one person's taste, so a library can be reset or a new person can start | SKILL: The skill and the library |
| The user does not manage the skill's internals or upkeep | SKILL: Condense (consolidation runs when due), Other uses |

## What taste applies to

| Request | Carried by |
| --- | --- |
| Hold taste for any area of life, not only interfaces | SKILL: Areas, Guides |
| Sort taste by what it applies to, narrow areas within wider ones | SKILL: Areas |
| Let a lesson from a narrow area apply to wider ones | SKILL: Areas (moving up, testing elsewhere) |
| Separate mobile from desktop, and web from native and games | `references/guides/interfaces.md` Scopes |
| The same part can be wanted differently in different contexts | SKILL: Ideas and specifics, Apply step 3 |
| Learn parts, parts together and whole screens, each in its own right | SKILL: Designing rounds (Move between scales) |
| Keep ideas apart from specifics, so a second profile can test the ideas | SKILL: Ideas and specifics |
| Motion values are specifics; what a movement must do is an idea | `references/ideas.md`, interfaces guide |

## Rounds

| Request | Carried by |
| --- | --- |
| Every option is good; none is a strawman | SKILL: Designing rounds |
| Every option keeps to the ideas already settled | SKILL: Designing rounds |
| Vary one thing, on one element, and hold the rest the same | SKILL: Designing rounds |
| Show as many options as the question needs | SKILL: Designing rounds |
| One plain question per round, which the option labels answer | SKILL: Designing rounds |
| Label every option; show steps along a scale in order | SKILL: Designing rounds |
| Always clear what the user is looking at; the part judged is met first, already working | SKILL: Designing rounds |
| Show a part on its whole, real screen; a mark of state beside what it applies to | interfaces guide |
| Show small things at their own size, and an icon or drawing large | interfaces guide |
| Light and dark in one option, one shown at a time, switched with Tab | interfaces guide, site |
| Controls work; motion can be triggered, slowed, paused and scrubbed | interfaces guide, `references/rounds.md`, site |
| A tester holds the whole component when a round shows one part | interfaces guide, site |
| A follow-up says what changed; more options add to those shown | SKILL: Designing rounds |
| Act on feedback before asking more of the same | SKILL: Designing rounds |
| Questions for the user go on the site; chat never blocks the work | SKILL: Train step 2 |
| A round's priority puts it ahead in the queue | SKILL: Train step 8 |
| Graph rounds use real graphs, with controls for scale | `references/guides/graphs.md` |
| Video options are played at their size, with sound | `references/guides/video.md` |

## Testing the ideas

| Request | Carried by |
| --- | --- |
| Idea rounds are an ordinary part of training | SKILL: Rounds that test the ideas |
| An idea round never states the idea or asks if it is right | SKILL: Rounds that test the ideas |
| Rating rounds: one thing, scored 1 to 10, mixed into training | SKILL: Rounds that test the ideas |
| Recheck earlier preferences now and then | SKILL: Designing rounds (Follow the answers) |

## Answers

| Request | Carried by |
| --- | --- |
| Optional 1–10 scores per option, more than one choice, or none | `references/rounds.md`, site |
| Sketch over an option where it is, at its zoom, without opening another page, and the drawing stays on what it was drawn over | `references/rounds.md`, site, `assets/graphs/kit.js` |
| An idea can be sketched on a blank page | site |
| Pen colors mean the same everywhere: red is wrong, green is right | SKILL: Train step 6; `references/rounds.md`, site |
| Record taste the user shows outside rounds, as notes | SKILL: Notes |
| Step back through rounds and change an answer until it is processed | `references/rounds.md`, site |

## Training and the site

| Request | Carried by |
| --- | --- |
| Each training agent has its own tab on one shared site, trained by one agent end to end | SKILL: Instances; site |
| Keep a backlog of rounds so the user is never left waiting | SKILL: Train step 8; `scripts/wait.mjs` |
| A playground and component library of everything settled, kept current | interfaces guide, `references/playground.md`, site |
| Score or comment on anything in the playground by right-clicking it | interfaces guide, site |
| Judge on a real phone when asked | SKILL: Instances; `references/remote.md` |
| Answer from a phone away from home, or another computer, when asked; local stays the default | SKILL: Instances; `references/remote.md`, `scripts/lib/remote.mjs` |
| Remote use needs no app on the phone and no hosted copy of the site: whichever computer runs the site serves it, and only the user can sign in | `references/remote.md`, `scripts/lib/remote.mjs` |
| Move between machines without losing open tabs, waiting rounds, their video and sound, or answers | SKILL: Instances, Train step 4; `references/existing-work.md`; `scripts/lib/sync.mjs`, site |
| Options that pan or zoom share the view, so the next option opens where the last one was zoomed to | `references/rounds.md`, site, `assets/graphs/kit.js` |
| Nodes can't be dragged by hand unless arranging them is the point | graphs guide, `assets/graphs/kit.js` |
| Hovering an edge lights it and the two nodes it joins, as hovering a node does | graphs guide, `assets/graphs/kit.js` |
| No length limit on the skill's files: each takes what it needs to work | SKILL: Changing this skill step 5 |

## Library

| Request | Carried by |
| --- | --- |
| Consolidate what an area learned on its own, later evidence replacing earlier | SKILL: Condense |
| Report the most important lessons regularly, as a visual page with examples | SKILL: Condense, Other uses; `references/report.md` |
| Publish a library by pushing it; build a zip only on request | SKILL: Library |
| Installed plugins follow every push, and only the Git checkouts are changed | SKILL: Library; `assets/library-template/plugin.json` (no version) |
| Reset only on the user's own request, naming the library, with their yes | SKILL: Other uses |
| Change existing work to the user's taste, part by part, on the site | SKILL: Other uses; `references/existing-work.md` |
