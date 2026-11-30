# Consolidating

How to rewrite everything an area has learned as one current understanding.
[Consolidate](../SKILL.md#consolidate) says what this is for and when it
runs.

Work in one area at a time, the narrowest first, so that what an area sends
up the chain is settled before the wider area is rewritten. During
training each area is consolidated by its own agent, and every file has
one writer, as [The team](team.md) says. Consolidating with no team, you
are the agent of each area in turn: commit only what you wrote, by path.

## Read everything again

1. Read the chain's ideas: `node scripts/history.mjs --ideas --area <id>`.
2. Read all of the area's evidence, in every profile, oldest first: each
   round's question, what was chosen and passed over, the scores and every
   word the user wrote, and each note in full. Open option files where the
   traits do not show what was chosen. This includes rounds that have been
   answered but not yet processed.
3. Read the specifics and the topic files last. They are what is being
   checked, so the evidence is read before them, not through them.

While reading, keep for each reason you meet: what supports it, what limits
it, what goes against it, and when each of those was said or chosen.

## Decide from all of it together

- **Later evidence stands over earlier.** Where the user answered the same
  question differently later, the later answer is what is true. The
  earlier one is not an exception and is not mentioned; its round stays as
  evidence. Before treating two answers as the same question, look for a
  difference in what was shown: a different context, size or kind of thing
  means both may hold, each in its place.
- **A limit is written as a limit.** When choices that seem to disagree
  split along a line, say the idea and say where it stops. Do not weaken
  the idea to "usually", and do not keep two ideas that contradict each
  other.
- **One idea for one reason.** Merge ideas that give the same reason,
  keeping everything each was held in. Split an idea that gives two.
- **Look for reasons no idea states.** Choices filed under different topics
  that share a reason become an idea, marked as read until the user says
  it.
- **A settled question leaves Unsettled.** For each open item, look for the
  evidence that has answered it since. Sort what remains: asked and not yet
  answered, readings never put to the user, and ideas that may be forming.
- **Each layer holds only its own.** A value, picture, wording or named
  part found among the ideas moves to the specifics of the profile it was
  chosen in. A reason found among the specifics moves to the ideas.
- **Strength is restated from the evidence.** Say again, for each idea,
  whether it is said or read, how many kinds of thing and which profiles it
  has held in, and where it has failed.
- **Do not settle by guessing.** What the evidence cannot decide stays
  unsettled and becomes a question for the user.

The user's quoted words are never changed. Keep the quotes that carry an
idea best, and keep every limit they named.

## Rewrite

Rewrite each whole file as what is understood today, for a reader who never
saw the version before it or the order things were learned in. A file says
what is true; the rounds and notes keep how it came to be, and are never
edited.

1. The area's `ideas.md`, following
   [Condensed preferences](preferences.md#ideas).
2. Each profile's `specifics.md`, with one heading for each idea, worded as
   the idea is.
3. Any topic file whose statement no longer agrees with the ideas, and any
   topic with evidence its file does not account for, as
   [Condense](../SKILL.md#condense) says.
4. Go up the chain as Condense says, then consolidate the next wider area.

Then check, before committing:

- **Nothing known was lost.** Go through the version of each file from
  before the rewrite, statement by statement. Each is still there, merged
  into another, moved to the other layer, replaced by later evidence you
  can name, or dropped because no evidence supports it.
- **Every idea is still an idea.** It would be true with every part made
  again, and it has what the format asks for.
- **Every citation leads somewhere.** Each round and note named exists.

Record each area as done with `node scripts/consolidate.mjs done <area>`,
then commit and push.

## Ask, then tell

What could not be settled goes to the user as rounds on the training site,
made as [Train](../SKILL.md#train) describes, not as questions in chat:

- A reading many things rest on that the user has never confirmed, and an
  idea formed during this consolidation, each as an
  [idea round](../SKILL.md#idea-rounds).
- Two answers that still disagree, as a round that shows both in the same
  setting.
- A choice no idea explains, as a round that varies the likeliest reason.

Ask first about what the most depends on. Do not ask what the evidence
already answers.

Tell the user, in a line each: which ideas were merged, formed, limited or
replaced by later evidence, what moved up the chain or was listed as a
candidate, and what is now waiting for them on the site. Then make the
[report](report.md).
