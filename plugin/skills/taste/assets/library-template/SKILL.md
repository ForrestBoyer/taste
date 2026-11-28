---
name: {{name}}
description: The user's visual and interaction taste, for websites, native apps and games — the reasons behind their design choices and what they prefer for each topic, medium, platform and context, learned with the taste skill. Use before designing, building or reviewing any interface, interaction or game look and feel for the user.
---

<!-- Written by the taste skill (scripts/library.mjs sync). Change the
     template there, not this copy. -->

# {{title}}

This folder is a taste library: what one person has shown they like, and
why. It holds no method. The `taste` skill trains it and says how to design
from it.

The taste is kept in two layers. The ideas are why: true whatever the
design looks like. A profile is one complete set of concrete designs built
from them.

| Path | What it holds |
| --- | --- |
| `ideas/why.md` | The reasons behind the choices, shared by every profile. Read this first. |
| `profiles/current` | The name of the profile in use |
| `profiles/<name>/specifics.md` | What that profile settled on: components, values, icons, distances |
| `profiles/<name>/preferences/<topic>.md` | What is preferred for each topic, by medium, platform and context |
| `profiles/<name>/notes/` | What the person said about design outside rounds |
| `profiles/<name>/rounds/` | Every question asked and how it was answered: the evidence |
| `profiles/<name>/playground/` | Two small apps built from every settled decision |

## Designing from it

If the `taste` skill is available, load it and follow its Apply section,
passing `--library <this folder>` to its scripts.

Otherwise:

1. Read `ideas/why.md` in full.
2. Choose one profile: the one the user or the project names, otherwise
   the one in `profiles/current`. Read its `specifics.md`, and never mix
   the specifics of two profiles in one design.
3. Read the file in that profile's `preferences/` for each topic the work
   involves, and use the narrowest scope that fits: the context, then the
   medium and platform, then the medium, then **Everywhere**.
4. For a part the profile does not cover, do not copy the nearest
   component. Design it from the ideas, using each one's "For something
   new" line, and check it against each one's bad examples.
5. When reporting, name the ideas and specifics that shaped the work.

## Changing it

An installed copy is read-only. Training, condensing and resetting happen in
the Git checkout this library is published from, using the `taste` skill.
