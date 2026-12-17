# Taste

A Claude Code plugin holding one skill, `taste`. It learns a person's taste
in any area, such as interfaces, videos or writing, by showing them
options, recording what they choose and why, and then makes things from
those reasons. It sorts what it learns by what it applies to, so a reason
that holds in everything is kept apart from one that holds only for one
kind of thing.

The skill is only the method. A person's taste lives in a taste library: a
separate Git repository that the skill creates, trains and can reset. This
repository contains no one's taste.

## Install

```sh
claude plugin marketplace add ForrestBoyer/taste
claude plugin install taste@taste
```

## Start

Ask Claude to run a taste training session in the area you name. With no
library yet, the skill starts an empty one where you choose
(`library.mjs init <folder>`), adds the area, then opens a tab for the work
on the training site, one local address shared by every agent that is
training, and gives you the tab's address.

## Train from your phone

The site runs on whichever computer you train from: a Mac, a PC or Linux.
To answer rounds from your phone anywhere, or from another computer, ask
Claude to make the site remote. It walks you through
[Tailscale](https://tailscale.com) (free for personal use) on that computer
and your phone, then serves the site at the computer's private address.
Only devices signed in to your Tailscale account can open it, and nothing
is hosted or open to the internet. The computer has to stay on.

## Improve something that exists

Point at something you are not happy with, such as an app, a screen or a
template, whether or not you can say why, or ask to go through a whole
piece of work. The skill shows better options beside each part as it is
now, changes the real work to match what you pick, and shows it before and
after. The work gets a tab of its own on the site, with a page listing
every part and what has been decided for each. Your answers there are
recorded as taste like any others.

## See what it has learned

Ask for a taste report. It shows the ideas that decide the most of what
gets made, each with a working example beside what it rules out, and how
much evidence each area has.

## Use your taste elsewhere

A library is itself an installable plugin and skill. Push it to its own
repository and install it wherever your taste should apply. A cloud session
needs access to both repositories, this one and the library's. For
claude.ai chat, where skills are uploaded by hand, `library.mjs bundle`
builds a zip.

## Start over

`library.mjs reset --confirm <name>` empties the library. The taste as it was stays in
the library's Git history under a tag.
