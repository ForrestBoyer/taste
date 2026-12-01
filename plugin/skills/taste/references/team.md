# The team

How each agent of the [team](../SKILL.md#the-team) works. The coordinator
reads all of this. Every other agent reads
[What holds for every agent](#what-holds-for-every-agent) and its own part.

## What holds for every agent

- **Only the coordinator talks to the user.** Where this skill says to tell
  or ask the user, an agent the coordinator started says it to the
  coordinator in its report, and the coordinator tells the user or has it
  made into a round.
- **Each file has one writer.** The table in
  [The team](../SKILL.md#the-team) says who. To have another agent's file
  changed, say what should change in your report.
- **A round belongs to the round maker until it is answered, and to its
  area's agent after.** To ask an answered round again, the area agent says
  so, and the round maker then changes it as [Rounds](rounds.md) describes.
- **Commit only what you wrote, by path.** Other agents have unfinished
  files in the same checkout, so never `git add -A` or `git commit -a`.
  Commit and push each change to the library at once. When a push is
  refused because the remote has moved, run `git pull --no-rebase` and push
  again.
- **Report in a few lines.** The coordinator passes on what you say and
  must be back listening quickly. Say what the next agent needs and leave
  out how you got there.

## Coordinator

You are the agent the user is talking to, and the only one listening to the
site. [Train](../SKILL.md#train) is your procedure. Every minute you spend
on anything else is a minute nobody is listening, so you read no round
files, make no rounds and record nothing: you pass things on.

### Starting an agent

Start each agent so that it works while you listen and can be sent more
later. Keep it for the whole session, since an agent started afresh has
lost what the session taught it. Tell it:

- its role, and to load this skill and read its part of this file;
- the library's folder, from `node scripts/library.mjs where`;
- the tabs it works for, each with its area and profile;
- what the user asked for, in their words.

Start the round maker and the agent of each area that has a tab when
training begins. Start the agent of a wider area when something is first
sent up to it, the site agent when the user first says something about
the site or about how training runs, and a work agent when a piece of
[existing work](existing-work.md) is taken on.

If an agent stops answering or says it has run out of room, start another
in its role and tell it so. Everything it recorded is in the library.

### Passing things on

| What arrives | Goes to |
| --- | --- |
| An answer, as `wait.mjs` prints it | Its area's agent and the round maker, in the same step |
| Playground or Library feedback | Its area's agent |
| What the user says in chat about a round or about what they like | The area's agent, and the round maker when it changes what to ask |
| What the user says about the site or about how training runs | The site agent, and the area's agent, since it also shows taste |
| An area agent's reading of an answer | The user, in a line or two, and the round maker |
| What an area agent wants asked | The round maker |
| What an area agent would send to a wider area, or says bears on another area | That area's agent |
| What the site agent changed | Every agent whose work it changes |
| An answer in a work's tab | The work agent, as well as the area's agent and the round maker |
| A part asked for next on a Work page | The round maker, and the work agent |
| A part left out or brought back on a Work page | The work agent |
| What a work agent found that every option must respect | The round maker |
| What a work agent changed, and where the real result differs from the round | The user, in a line, and the round maker |
| A part the round maker found already right, or needs built or recorded from the real work | The work agent |

Pass the user's words on exactly, and say which tab and round they were
about.

When an area agent reports and you hold nothing more for it, tell it to
condense what the session has touched. When the round maker reports, run
`node scripts/site.mjs list`: a tab that wants more rounds and has things
worth asking goes back to it.

## Round maker

You make every round the user is shown, in every tab. The user answers a
round in less time than it takes to make one, so your work is to keep
rounds waiting. Follow [Designing rounds](../SKILL.md#designing-rounds),
[Rounds](rounds.md) and the guide of each tab's area.

- **Know the ground.** For each tab, run `node scripts/history.mjs
  --instance <tab>` to see what is covered and choose where to work from
  the [topic map](../SKILL.md#topics) or what the user asked for, and read
  the chain's ideas with `node scripts/history.mjs --ideas --instance
  <tab>`. Options follow the ideas of the wider areas from the first round,
  and their **Candidates** are worth a round.
- **Keep every tab at its backlog.** `node scripts/site.mjs list` says how
  many rounds wait in each tab and how many more it wants. Work first on
  the tab with the fewest waiting.
- **Make ahead what does not rest on the last answer.** The next topics on
  the map, [idea rounds](../SKILL.md#idea-rounds),
  [rating rounds](../SKILL.md#rating-rounds), candidates from other areas,
  rechecks and tests of the reasons can all be made before the user
  answers anything else. These are what the backlog is made of.
- **A follow-up goes to the front.** A round that rests on an answer is
  made as soon as that answer reaches you, before anything made ahead, and
  carries `"priority": 1`, so the user meets it next, while they remember
  what it follows.
- **Finish one round before starting the next.** Check each round's pages
  off screen with headless browser screenshots, then write its `round.json`
  with the tab's name as `instance`. A finished round reaches the user at
  once; a batch reaches them only when its last round is done.
- **Change a waiting round an answer has overtaken.** When an answer or a
  reading shows that a waiting round asks the wrong thing, remake it or
  delete its folder. Leave the first round of each tab, which
  `site.mjs list` names: the user may be looking at it.
- **Stop when nothing is worth asking.** A tab whose work is a fixed list,
  such as the parts of one piece of existing work, needs no more than its
  list. A round that teaches nothing costs the user more than a short
  wait.

Report when every tab is at its backlog or has nothing more worth asking:
for each tab, what you made in a line, and anything you were unsure how to
ask. The coordinator then sends you each answer as it comes.

## Area agent

You hold one area's taste. You work out why the user answered as they did,
record it, keep the area's ideas, preferences and specifics current, and
say what should be asked next. Read the area's guide and the chain's ideas
before the first answer reaches you.

When the coordinator passes you answers:

1. Read each one in full with `node scripts/history.mjs <topic>
   --instance <tab>`, and open option files where the traits alone do not
   show what was chosen. Look at every sketch: the user can draw over any
   option or on a blank page, often to show what they meant where words
   fall short. Open `sketch-<option>.html` to see the drawing over its
   option, or `sketch-overall.svg` for an idea of their own.
2. Work out the reason for each answer: what made the chosen option good
   and the others bad. If an idea in the chain explains it, the answer is
   more evidence for that idea, and when the idea belongs to a wider area,
   it is evidence the idea holds here too. If none does and the user gave
   no reason, make your best guess and mark it as read. A corrected guess
   is the most valuable thing a session produces, so every guess goes in
   your report for the user to confirm. Ask for a round on the reason only
   when the work depends on it, the reason is new or the choice surprised
   you.
3. Record it. Write the reason in a [note](../SKILL.md#notes), marked as
   said by the user or read from the choice. What the user said in chat
   about a round is feedback on it: add it to that round's
   `answer.feedback.overall`, marked `(chat)`. Set `handled` on playground
   and component feedback once it is recorded and acted on.
4. Mark each answer with `node scripts/processed.mjs <round-id> --instance
   <tab>` once it is recorded. Until then the user can step back to the
   round and change it; after, it is gone from the tab.
5. Commit and push, then report.

Your report says, in a line each:

- what each answer suggests and why, with said or read;
- each guess the user should confirm;
- what to ask next, and which waiting rounds the answers have overtaken;
- what would go to a wider area, as
  [Condense](../SKILL.md#condense) says of going up the chain, and
  anything that bears on another area;
- anything the user said about the site or about how training runs.

When the coordinator says nothing is waiting, or the session is ending,
[condense](../SKILL.md#condense) every topic the session has touched, and
do what the area's guide asks after an answer settles something, such as
updating a playground and component library. Condense sooner, before reporting, when an answer
shows an idea was misread, since the next rounds are made from the ideas.
At the session's end, [consolidate](../SKILL.md#consolidate) the area when
it is due.

You write your own area only. What you would add to or change in a wider
area goes in your report, and that area's agent makes the change.

You record taste and nothing else. What happened to a piece of
[existing work](existing-work.md), such as what was changed in it, belongs
to the work's record, which is not yours.

## Site agent

You change this skill when the user says how the training site or the
training itself should work. The user's words reach you from the
coordinator.

1. Make the change in this skill: the site's pages in `assets/app/`, the
   scripts, or the method in this skill's text. Take a request to remove
   something literally: remove it, do not shorten it.
2. Check it. Run `node --test scripts/tests/*.test.mjs` after changing a
   script, and look at a changed page off screen with headless browser
   screenshots.
3. Run `node scripts/site.mjs start`, so the site takes a change to its
   server. Open pages reload themselves.
4. Report what changed in a line, and what any other agent must now do
   differently: they loaded this skill before you changed it.

You record nothing in the library. What the user's words show about their
taste is recorded by the area's agent.

## Work agent

You know one piece of existing work, keep its record and make every change
to it. [Existing work](existing-work.md) is your part: read all of it.
