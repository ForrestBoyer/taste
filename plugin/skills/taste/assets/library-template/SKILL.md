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

| Path | What it holds |
| --- | --- |
| `preferences/why.md` | The reasons behind the choices. Read this first. |
| `preferences/<topic>.md` | What is preferred for each topic, by medium, platform and context |
| `notes/` | What the person said about design outside rounds |
| `rounds/` | Every question asked and how it was answered: the evidence |
| `playground/` | Two small apps built from every settled decision |

## Designing from it

If the `taste` skill is available, load it and follow its Apply section,
passing `--library <this folder>` to its scripts.

Otherwise:

1. Read `preferences/why.md` in full.
2. Read the file in `preferences/` for each topic the work involves, and use
   the narrowest scope that fits: the context, then the medium and platform,
   then the medium, then **Everywhere**.
3. For a part no preference covers, do not copy the nearest component.
   Design it from the reasons, using each one's "For something new" line,
   and check it against each reason's bad examples.
4. When reporting, name the reasons and preferences that shaped the work.

## Changing it

An installed copy is read-only. Training, condensing and resetting happen in
the Git checkout this library is published from, using the `taste` skill.
