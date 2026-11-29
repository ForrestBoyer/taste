# Condensed preferences

Condensed preferences state what the evidence — rounds and notes — shows
about the user's taste, from the most general to the most specific. The
evidence stays the source of truth; every preference is derived from it and
cites it.

Taste is scoped in widening rings. Inside an area the rings are the
contexts and whatever scopes its guide adds; beyond it they are the areas
it is within:

| Scope | Example |
| --- | --- |
| Context | letters · birthday-letter |
| A guide's own scopes | for interfaces, a platform within a medium: web · desktop |
| The whole area | every context of letters |
| Each wider area | writing, then everything |

A preference is stated at the widest scope its evidence supports, and no
wider. Something seen only in one context is a preference for that
context, even when it seems general, until rounds or notes in another
agree or the user says it holds more widely. Preferences and specifics
stay inside their area; only ideas are stated in a wider one, as
[What applies to what](../SKILL.md#what-applies-to-what) says.

In an area's own files, **Everywhere** means everywhere in that area.

The examples below show the format only. Their content is made up, and is
not a preference to follow.

There are three kinds of file:

- [`areas/<area>/ideas.md`](#ideas) — the reasons behind the user's choices
  in that area, shared by its profiles and by every area within it. The
  chain's ideas are the first thing to read before making anything, and
  what new things are made from.
- [`areas/<area>/profiles/<name>/specifics.md`](#specifics) — what one
  profile settled on, under the idea each thing carries.
- [`areas/<area>/profiles/<name>/preferences/<topic>.md`](#topic-files) —
  one file per topic in that profile, such as `components/toggle.md` or
  `concepts/corner-radius.md`.

## Ideas

An area's `ideas.md` holds the reasons that explain the user's choices
there. A preference says what they chose; a reason says why, and so
predicts what they will choose for something no round has shown.

```markdown
---
consolidated: 2026-01-05T09:30:00.000Z
evidence:
  - one/notes/2026-01-04-map-labels
  - one/2026-01-03-012-legend-place
---

# Ideas for diagrams

## Everywhere

### A label sits on the thing it names

The name of a thing is written on or beside it, not in a key somewhere
else.

- **Good:** each line of a chart named at its end; a map pin with its name
  under it.
- **Bad:** a legend in the corner; numbered markers with a list below.
- **Held in:** one — chart legends (012); map labels (019); diagram
  callouts (023). Not yet tested in another profile.
- **For something new:** find every place the reader has to look away to
  learn what something is, and move the name to the thing.
- **Read** from five choices across charts, maps and diagrams. Strong.

## Web · desktop

### ...

## Candidates

- **Nothing is explained twice** — from `recipes`, where a step never
  repeats what the ingredient list said. Would mean here: a diagram's
  caption does not restate its labels. Not yet shown here.

## Unsettled

- ...
```

- `consolidated` is when the area was last
  [consolidated](../SKILL.md#consolidate). `consolidate.mjs` writes it;
  an area never consolidated has none.
- `evidence` cites rounds and notes of the area's own profiles as
  `<profile>/<round>` and `<profile>/notes/<name>`, and those of a
  narrower area with the area first, as `<area>/<profile>/<round>`.
- The heading states the reason as a short sentence, and the line under it
  says it in full.
- **Good** and **Bad** say what following and breaking the reason looks
  like, as kinds of thing rather than one profile's components. The bad
  examples matter as much as the good: they are what to check new work
  against. No value, colour, picture or measurement is given as the thing
  to make; those are in each profile's `specifics.md`. That includes
  timing and motion: the idea says what a movement or a pace must do, and
  the durations, distances and curves that do it are specifics. In a wide
  area the examples come from each area the reason has held in, and name
  nothing that belongs to only one of them.
- **Held in** lists, profile by profile, the choices the reason accounts
  for, by topic and round, and any profile where it failed. In a wider
  area it lists them area by area, and says where an area made an
  exception. A reason that has held in two profiles with different
  specifics, or in two areas, is proven; one seen in a single profile is
  still partly a guess. A reason earns its place by
  explaining choices across several topics; one that concerns a single
  topic belongs in that topic's file, beside the preference it explains.
- **For something new** turns the reason into an instruction that works on
  a component the library has never seen.
- The last line says **Said**, quoting the user, or **Read**, when it is
  inferred from choices, and how strong it is. Never present a read reason
  as said.
- Scope reasons like preferences, from **Everywhere** in the area down to
  the guide's scopes, at the widest scope the evidence supports.
- **Candidates** lists reasons from narrower areas that might hold here,
  each with the area it comes from and what it would mean here. They are
  guesses: not followed outside their own area until a round or the user
  confirms them, and then moved up among the reasons.
- An exception to a wider area's reason is written as a reason of its own
  here, saying which one it limits and where that one stops.
- **Unsettled** names choices no reason explains yet and reasons that a
  choice has contradicted. These are the first things to ask about.

## Specifics

`specifics.md` is one profile's answer to the ideas: everything hard-coded
that the profile settled on. It is what makes two profiles look different
while following the same ideas.

```markdown
# Specifics of profile one

## A label sits on the thing it names

- Chart lines are named at their right end in 12px medium, in the line's
  own colour. (012)
- Map pins carry their name under them on a white pill. (019)

## Not under an idea yet

- 8px gaps between cards. (031)
```

- One heading per idea the profile carries out, from its area's `ideas.md`
  or a wider area's, worded the same, with the things this profile chose
  under it and the rounds that settled each.
- Give the values: sizes, distances, lengths, timings, counts, colours,
  type, names.
- **Not under an idea yet** holds settled specifics no idea explains. They
  are the first place to look for an idea that is missing.

## Topic files

```markdown
---
topic: concepts/corner-radius
evidence:
  - 2026-01-02-004-card-corners
  - 2026-01-02-007-phone-corners
---

# Corner radius

## Everywhere

- Nothing yet holds across media.

## Web · desktop

- Round: 12–16px cards, 10px controls. Chosen 2 of 2, though the second
  was hard to tell apart. Why: square corners read as severe (said).
  (2026-01-02-004, 2026-01-02-006)

## Web · mobile

- Rounder than desktop: 24px cards, pill buttons. (2026-01-02-007,
  2026-01-02-009)

### settings-page

- 24px groups over 16px and 32px. Tentative: one round. (2026-01-02-009)

## Unsettled

- Whether the extra roundness on mobile follows the context or was noise
  between 24 and 32px.
```

- Headings run from **Everywhere**, meaning the whole area, to contexts
  (`## birthday-letter`). In an interface area they run through each
  medium and its platforms (`## Web · desktop`), with contexts beneath
  them (`### settings-page`), as in the example. Omit a heading that has
  nothing under it, except **Everywhere**.
- `evidence` lists every round id and note (as `notes/<name>`) of its
  profile the file
  accounts for. `scripts/history.mjs` reports evidence not yet accounted for.
- Each statement says how strong its evidence is — how many rounds, how
  consistent, the scores where given — and cites it. Scores show margin and
  absolute liking: a 9 chosen over 3s is a strong preference, a 6 chosen over
  a 5 a weak one, and a chosen option scored 5 is the best of a weak set,
  not a liked design.
- Each statement gives its why where one is known: the user's words where
  they carry the reason, or the idea in the chain it follows from, marked
  as read when the user did not say it. A statement with no why is worth a
  question to the user.
- When two scopes agree, state it once at the wider scope. When a narrower
  scope differs, say so under it, as an exception.
- **Unsettled** names splits and contradictions, which are candidates for
  the next rounds. When newer evidence contradicts older, prefer the newer and
  say so.
