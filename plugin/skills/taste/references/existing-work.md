# Existing work

How to change something that already exists so it is the way the user
likes: an app, a screen, a flow, a template, a video, a document.
[Apply to existing work](../SKILL.md#apply-to-existing-work) says what this
is for and how it differs from training.

The user never has to say what is wrong or describe a fix. This process
finds what could be better, shows each improvement beside the part as it is
now, changes the real work to match what the user picks, and shows the
result.

It runs on the training site with the [team](team.md), in a tab of its own,
and adds one agent: the [work agent](#the-work-agent).

## Start

This is the coordinator's procedure, on top of [Train](../SKILL.md#train).

1. Follow Train's first step: the site has one coordinator.
2. Work out what is being improved, and how much of it. When the user
   pointed at one thing, it is that thing and what it touches. When they
   asked to go through or improve a whole piece of work, it is every part.
   Ask only when you cannot tell which work or which part they mean. Do not
   ask what is wrong with it.
3. Choose the area the work belongs to, as Train says.
4. Start the work agent. It writes the [work's record](#the-works-record).
5. Open a tab for the work and give the user its address:

   ```bash
   node scripts/site.mjs open <name> --area <id> --work <the record's folder>
   ```

   The tab's Work page shows every part and how it stands, and the user
   can ask for a part next or leave one out there.
6. Start the round maker and the area's agent, or tell the ones already
   running about the tab, and listen, as Train says from its fourth step.

## The work's record

The record is a folder with a `work.json` that lists the parts of the work,
in the format [Work records](work.md) gives, and a picture or video of each
part. The work agent is its only writer.

Keep it outside the library and outside the work itself: it is working
material for one exercise, and what lasts is the changed work and the
taste. Use the place the project or environment keeps working files that
need not last, or else `~/.config/taste/work/<work>/`, beside the site's
own records.

## The work agent

One agent for each piece of work. It knows the work, keeps its record, and
makes every change to it.

### Know the work first

- **Use it the way its audience does.** Run it and go through it in the
  order they meet it. Read how it is made only after that, since what is
  wrong with it is found by meeting it.
- **Find what every option must respect.** These are the limits a good idea
  breaks without knowing: the largest and smallest amounts the work must
  handle, where and at what sizes it is used, what other parts depend on,
  and what the user has already said must stay. Write them at the top of
  your first report, for the round maker.
- **List the parts.** A part is one thing a person meets and could judge on
  its own: a bar, a control, a row, a state such as empty or loading, a
  motion, a step of a task. Give each a plain name and the place it sits
  as its group, in the order met. For a whole piece of work, list them all,
  the most met first. For one thing the user pointed at, list it, the parts
  inside it, and what it touches.
- **Show each part as it is.** Take its `before` from the real work, in
  the state and at the size a person meets it: a picture, or a video when
  the part is a motion or a task done in steps.

Write the record as soon as the parts are named, so the tab can open and
the first rounds can be made, and add each picture as it is taken. Add a
part when one turns up later.

### Change the work

When an [answer](#when-an-answer-arrives) picks something other than the
part as it is:

1. Make the change in the real work: everything the chosen option showed,
   and nothing it did not. Where the work is made from instructions, such
   as a template or a set of rules, change those, so the next thing made
   from them comes out that way. Where the same part appears in other
   places, change them all.
2. Check it in the real thing: run it, use the changed part in each of its
   states and at each size, and run the tests that cover it.
3. Take the part's `after` the same way its `before` was taken, set its
   outcome to `changed` with one line saying what changed, and commit and
   push that part's change on its own, so one part can be undone without
   the others.
4. Put anything the change leaves undone, such as a test that still uses
   the old control, in the record's `left`.
5. Report in a line what changed. If the real result differs from what the
   round showed in a way the user would notice, say how, so it is put in
   front of them as a round of one before the part counts as settled.

Changes go on one branch for the exercise, in a checkout nobody else is
working in. Being picked is leave to change the work on that branch and
nothing more: merging, releasing and publishing wait until the user asks.

### What the user asks for on the Work page

`node scripts/work.mjs --instance <name>` prints the work as its page shows
it, with what the user has asked for there. Give a part they left out the
outcome `left-out`, and take that outcome off a part they brought back. A
part they asked for next is the round maker's to make. Mark what they asked
for as acted on, as [Work records](work.md) says, once it is.

## Rounds

The round maker follows [Designing rounds](../SKILL.md#designing-rounds),
[Rounds](rounds.md) and the guide of the tab's area. For a work's tab these
hold too:

- **One part per round, beside the part as it is.** One option is the part
  exactly as it is now, with its real content and behaviour: mark it
  `"current": true`. The round's `improves` names the work, and its `part`
  is the part's id in the record. Everything around the part stays as it
  is in every option.
- **Every other option is an improvement someone would argue for.** Make
  each from the user's taste, as [Apply](../SKILL.md#apply) says, and say
  in the option's `note` which idea it follows. Look through every lens
  that could matter: which component is used, what is most prominent,
  colour, size, spacing, layout, how it answers a press, how it moves, how
  fast it is, and how many steps the task takes. A change may be a small
  adjustment or a full rework. These are lenses, not a list to work
  through.
- **Ask nothing when the part is already right.** Where the ideas say the
  part is as it should be and you see no real improvement, say so in your
  report. The work agent records it as kept, and the user can still ask
  for it on the Work page. A round made to fill a place teaches nothing.
- **Start with the whole when the trouble has no name.** When the user
  pointed at an area and could not say what is wrong, the first round
  shows that whole area as it is beside one or two reworks that differ a
  lot, to find where the trouble lies. Then go to its parts.
- **A change to how a task is done is shown as the whole task.** Each
  option can be gone through from the first step to the result.
- **Every option respects what the work agent found.** Show each one with
  the largest amount the work must handle as well as a small one, at the
  sizes it is really used, and with controls that work, by mouse as well
  as by finger.
- **What a page cannot show truthfully is recorded from the real thing.**
  For how something native moves, or how fast something is, ask for each
  option to be built for real and recorded the same way as the current
  one, and show the recordings. For speed, measure each the same way and
  put the measurement in the option's label.
- **The parts list is the backlog.** Rounds for the parts further down the
  list do not rest on the last answer, so make them ahead. A follow-up on
  a part, and a part the user asked for next, go to the front.

## When an answer arrives

| The user | Then |
| --- | --- |
| Picked a new option | The work agent [changes the work](#change-the-work). |
| Picked the part as it is | The work agent records it as `kept`. That is evidence the part is right, as strong as any other choice. |
| Picked one option with something from another, or with a change put in words | The work agent makes exactly what they said, and the result is shown as a round of one for them to confirm. |
| Picked none, skipped, or scored the one they picked low | The part stays open. The round maker reads what they said and tries the part again with different options. After two tries with nothing chosen, ask about the whole area the part sits in instead. |

Every answer is also evidence of taste, and the area's agent records it as
it does any other. What happened to the work goes in the work's record and
never in the library.

## Finish

When every part is changed, kept or left out, or the user stops:

1. The work agent checks the changed work as a whole, since parts changed
   one at a time must still work together, and brings `left` up to date.
2. Each agent finishes as [Train](../SKILL.md#train) says.
3. Tell the user in a few lines: how many parts were changed and kept,
   what is left to do, and where the changes are. The Work page shows the
   rest, so do not describe it.

Delivering the changes is separate work that starts when the user asks for
it, through the project's own way of delivering. Further work on the same
thing starts from the changed work.
