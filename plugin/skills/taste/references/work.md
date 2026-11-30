# Work records

A tab can be opened for a piece of existing work that its rounds improve,
such as an app, a template or a document. The work's record is a folder
that says which parts the work is made of and what has been decided for
each. It is kept outside the library, because it is about the work and not
about anyone's taste. The site shows it on the tab's Work page.

This file is the record's format. How existing work is improved, and who
writes the record, is said by the skill doing the improving, not here.

## Opening a tab for the work

```bash
node scripts/site.mjs open <name> --area <id> --work <folder>
```

The folder must hold a valid `work.json`. The tab then has two sections,
Rounds and Work, in place of Training and Playground.

## work.json

```json
{
  "name": "Trail map",
  "about": "The printed map handed out at the gate",
  "changes": "Branch improve-this of the trail-map repository",
  "width": 420,
  "parts": [
    {
      "id": "legend",
      "name": "Legend",
      "group": "Front",
      "before": "legend-before.png",
      "outcome": "changed",
      "change": "Symbols drawn at the size they have on the map",
      "after": "legend-after.png"
    },
    { "id": "distances", "name": "Distances between junctions", "group": "Front" }
  ],
  "left": ["The fold lines still need moving for the wider legend"]
}
```

| Field | Meaning |
| --- | --- |
| `name` | What the work is, as the user calls it. |
| `about` | Optional. One line saying what kind of thing it is. |
| `changes` | Optional. Where the changed work is, such as a branch, in one line. |
| `width` | Optional. The width, in the work's own units, that its pictures show at, so a picture taken at a higher density still shows at real size. A part may give its own. |
| `parts` | Every part of the work, in the order a person meets them. |
| `parts[].id` | Lowercase words joined by hyphens. A round is about this part when its `improves.part` is this id. |
| `parts[].name` | The part's name as the user would say it. |
| `parts[].group` | Optional. Where the part is, such as the screen or page it sits on. Parts that follow each other with the same group are shown together under it. |
| `parts[].before` | Optional. A picture or video of the part as it was, a file in the folder. |
| `parts[].outcome` | Absent until the part is decided. `changed`: the work was changed. `kept`: the part stays as it was. `left-out`: the part is not being looked at. |
| `parts[].change` | With `changed`: what changed, in one line. |
| `parts[].after` | Optional. A picture or video of the part as it is now. |
| `left` | Optional. What is still to do before the changed work can be delivered, a line each. |

Pictures and video are `.png`, `.jpg`, `.webp`, `.gif`, `.mp4`, `.m4v`,
`.mov` or `.webm` files in the folder, named by file name alone. Take the
before and the after of a part the same way, at the same size and in the
same state, so only the change differs.

The site reads the file each time the page asks, and refuses a record that
does not follow this table, saying what is wrong on the page.

## What the Work page shows

- Every part in order, grouped, each with how it stands: nothing yet, the
  number of its rounds waiting, Open once a round about it is answered and
  nothing is decided, Changed, Kept or Left out.
- For the part picked: its picture now, or before and after side by side
  at real size, what changed, and each round asked about it with how it
  was answered.
- What is left to do, and where the changes are.

A part's rounds are found by `improves.part`, so the page needs nothing
written when a round is made or answered.

## What the user asks for there

On a part, the user can press **Ask next**, to have that part's round made
before the others, and **Leave out** or bring a part back. Each press is
added to `requests.jsonl` in the folder and shows on the page at once.
`wait.mjs` ends when one arrives and prints it.

| To | Run |
| --- | --- |
| See the work as the page shows it, with what the user has asked for | `node scripts/work.mjs --instance <name>` |
| Mark what they asked for as acted on | `node scripts/work.mjs handled --instance <name>` |

Act on a request before marking it: give a part left out the outcome
`left-out`, take that outcome off a part brought back, and have the round
made for a part asked for next.
