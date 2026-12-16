# Ideas and specifics

The format of an area's `ideas.md` and a profile's `specifics.md`.
[Ideas and specifics](../SKILL.md#ideas-and-specifics) says what each layer
holds. The rounds and notes stay the source of truth; both files are
derived from them and cite them.

The examples show the format only. Their content is made up, and is not a
preference to follow.

## ideas.md

The reasons that explain the user's choices in one area. A specific says
what they chose; an idea says why, and so predicts what they will like in
something no round has shown. Every piece of work in the area, and in every
area within it, starts by reading this file in full, so it holds only what
changes what gets made.

```markdown
---
consolidated: 2026-01-05T09:30:00.000Z
evidence:
  - one/notes/2026-01-04-map-labels
  - one/2026-01-03-012-legend-place
  - recipes/one/2026-01-06-004-step-names
---

# Ideas for diagrams

## A label sits on the thing it names

The name of a thing is written on or beside it, never in a key the reader
has to look away to.

- **Good:** each line of a chart named at its end; a map pin with its name
  under it.
- **Bad:** a legend in the corner; numbered markers with a list below.
- **For something new:** find every place the reader looks away to learn
  what something is, and move the name to the thing.
- **Read** from five choices across charts, maps and diagrams. Strong.

## Unsettled

- Whether a label inside a small shape beats one beside it.
```

- Order the ideas by how much of what gets made each one decides.
- The heading states the idea as a short sentence; the line under it says
  it in full, with any limit on where it holds.
- **Good** and **Bad** describe following and breaking the idea as kinds
  of thing, not as one profile's parts. The bad examples are what new work
  is checked against. No value, color, measurement, timing or wording is
  given as the thing to make; those are specifics.
- **For something new** turns the idea into an instruction for a thing no
  round has shown.
- The last line says **Said**, quoting the user, or **Read**, when it was
  inferred from choices, then how much stands behind it and how strong it
  is. Never present a read idea as said. An idea that has held in a
  second profile or a second area is proven; one seen once is partly a
  guess.
- An exception to a wider area's idea is an idea here that names the one
  it limits and says where it stops.
- **Unsettled** lists choices no idea explains yet and ideas a choice has
  gone against. These are the next rounds.
- `evidence` lists the rounds and notes the file accounts for: the area's
  own as `<profile>/<round>` or `<profile>/notes/<name>`, and a narrower
  area's with the area first. `consolidated` is written by
  `scripts/consolidate.mjs`.

## specifics.md

One profile's answer to the ideas: every concrete thing it settled on,
under the idea it carries out.

```markdown
# Specifics of profile one

## A label sits on the thing it names

- Chart lines are named at their right end in 12px medium, in the line's
  own color. (012)
- Map pins carry their name under them on a white pill. (019)

## Not under an idea yet

- 8px gaps between cards. (031)
```

- One heading per idea the profile carries out, worded as the idea is.
- Give the values: sizes, distances, timings, counts, colors, type, words.
  Where a specific holds only in one context, say which.
- Cite the rounds that settled each.
- **Not under an idea yet** holds specifics no idea explains. They are the
  first place to look for a missing idea.
