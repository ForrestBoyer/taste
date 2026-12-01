---
name: {{name}}
description: The user's taste, what they like and why, {{covers}}. It keeps what holds in everything they make, use or judge apart from what holds only in one area. Learned with the taste skill. Use before designing, making, writing or reviewing anything for the user in one of those areas, and for anything else, to follow the ideas that hold in everything.
---

<!-- Written by the taste skill (scripts/library.mjs sync). Change the
     template there, not this copy. -->

# {{title}}

This folder is a taste library: what one person has shown they like, and
why. It holds no method. The `taste` skill trains it and says how to make
things from it.

## Areas

The taste is sorted by what it applies to. Each area holds what is true of
that kind of thing, and everything true of an area it is within is true of
it too. `areas.json` is the map:

| Area | Covers | Within |
| --- | --- | --- |
{{areas}}

Inside an area the taste is kept in two layers. The ideas are why: true
however the thing is made. A profile is one complete set of concrete
choices built from them.

| Path | What it holds |
| --- | --- |
| `areas.json` | The areas, what each covers and which areas it is within |
| `areas/current` | The area training works in |
| `areas/<area>/ideas.md` | The reasons behind the choices in that area, shared by its profiles. Read this first, for the area and every area it is within. |
| `areas/<area>/topics.json` | The ground to cover in that area, when it has a map of its own |
| `areas/<area>/profiles/current` | The name of the profile in use in that area |
| `areas/<area>/profiles/<name>/specifics.md` | What that profile settled on: the concrete choices and their values |
| `areas/<area>/profiles/<name>/preferences/<topic>.md` | What is preferred for each topic, from the whole area down to each context |
| `areas/<area>/profiles/<name>/notes/` | What the person said outside rounds |
| `areas/<area>/profiles/<name>/rounds/` | Every question asked and how it was answered: the evidence |
| `areas/<area>/profiles/<name>/playground/` | Where the area has one, everything settled working together |
| `areas/<area>/profiles/<name>/components/` | Where the area has one, each settled component on a page of its own |

## Making something from it

If the `taste` skill is available, load it and follow its Apply section,
passing `--library <this folder>` to its scripts.

Otherwise:

1. Find the area the work belongs to in the table above. When none fits,
   use `everything`.
2. Read `ideas.md` of that area and of every area it is within, out to
   `everything`. Where a narrower area says something different from a
   wider one, the narrower one holds in its own area.
3. Choose one profile of the area: the one the user or the project names,
   otherwise the one in its `profiles/current`. Read its `specifics.md`,
   and never mix the specifics of two profiles in one piece of work.
4. Read the file in that profile's `preferences/` for each topic the work
   involves, and use the narrowest scope that fits.
5. For a part the profile does not cover, do not copy the nearest thing.
   Make it from the ideas, using each one's "For something new" line, and
   check it against each one's bad examples.
6. When reporting, name the ideas and specifics that shaped the work, and
   the area each came from.

## Changing it

An installed copy is read-only. Training, condensing and resetting happen in
the Git checkout this library is published from, using the `taste` skill.
