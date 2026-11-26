# Condensed preferences

Condensed preferences state what the evidence — rounds and notes — shows
about the user's taste, from the most general to the most specific. The
evidence stays the source of truth; every preference is derived from it and
cites it.

Taste is scoped in four widening rings:

| Scope | Example |
| --- | --- |
| Context | iOS · mobile · settings-page |
| Platform within a medium | web · desktop |
| Medium | game; android |
| Everywhere | every medium, platform and context |

A preference is stated at the widest scope its evidence supports, and no
wider. Something seen only in web rounds is a web preference, even when it
seems general, until rounds or notes in another medium or platform agree or
the user says it holds everywhere.

The examples below show the format only. Their content is made up, and is
not a preference to follow.

There are two kinds of file in the library's `preferences/`:

- [`why.md`](#why) — the reasons behind the user's choices. This is the first thing to read before designing
  anything, and what new designs are made from.
- [`<topic>.md`](#topic-files) — one file per topic, such as
  `components/toggle.md` or `concepts/corner-radius.md`.

## Why

`why.md` holds the reasons that explain the user's choices. A preference
says what they chose; a reason says why, and so predicts what they will
choose for something no round has shown.

```markdown
---
evidence:
  - notes/2026-01-04-map-labels
  - 2026-01-03-012-legend-place
---

# Why

## Everywhere

### A label sits on the thing it names

The name of a thing is written on or beside it, not in a key somewhere
else.

- **Good:** each line of a chart named at its end; a map pin with its name
  under it.
- **Bad:** a legend in the corner; numbered markers with a list below.
- **Explains:** chart legends (012); map labels (019); diagram callouts (023).
- **For something new:** find every place the reader has to look away to
  learn what something is, and move the name to the thing.
- **Read** from five choices across charts, maps and diagrams. Strong.

## Web · desktop

### ...

## Unsettled

- ...
```

- The heading states the reason as a short sentence, and the line under it
  says it in full.
- **Good** and **Bad** give concrete examples from the evidence, both what
  was chosen and what was rejected. The bad examples matter as much as the
  good: they are what to check a new design against.
- **Explains** lists the choices the reason accounts for, by topic and
  round. A reason earns its place by explaining choices across several
  topics; one that concerns a single topic belongs in that topic's file,
  beside the preference it explains.
- **For something new** turns the reason into an instruction that works on
  a component the library has never seen.
- The last line says **Said**, quoting the user, or **Read**, when it is
  inferred from choices, and how strong it is. Never present a read reason
  as said.
- Scope reasons like preferences, from **Everywhere** down to a medium and
  platform, at the widest scope the evidence supports.
- **Unsettled** names choices no reason explains yet and reasons that a
  choice has contradicted. These are the first things to ask about.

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

- Headings run from **Everywhere**, through each medium and its platforms
  (`## Web · desktop`), to contexts beneath them (`### settings-page`). Omit
  a heading that has nothing under it, except **Everywhere**.
- `evidence` lists every round id and note (as `notes/<name>`) the file
  accounts for. `scripts/history.mjs` reports evidence not yet accounted for.
- Each statement says how strong its evidence is — how many rounds, how
  consistent, the scores where given — and cites it. Scores show margin and
  absolute liking: a 9 chosen over 3s is a strong preference, a 6 chosen over
  a 5 a weak one, and a chosen option scored 5 is the best of a weak set,
  not a liked design.
- Each statement gives its why where one is known: the user's words where
  they carry the reason, or the reason in `why.md` it follows from, marked
  as read when the user did not say it. A statement with no why is worth a
  question to the user.
- When two scopes agree, state it once at the wider scope. When a narrower
  scope differs, say so under it, as an exception.
- **Unsettled** names splits and contradictions, which are candidates for
  the next rounds. When newer evidence contradicts older, prefer the newer and
  say so.
