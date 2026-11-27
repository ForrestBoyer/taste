# Taste

A Claude Code plugin holding one skill, `taste`. It learns a person's visual
and interaction taste by showing them design options, recording what they
choose and why, and then designs from those reasons.

The skill is only the method. A person's taste lives in a taste library: a
separate Git repository that the skill creates, trains and can reset. This
repository contains no one's taste.

## Install

```sh
claude plugin marketplace add ForrestBoyer/taste
claude plugin install taste@taste
```

## Start

Ask Claude to run a taste training session. With no library yet, the skill
starts an empty one where you choose (`library.mjs init <folder>`), then
serves the training site at `http://127.0.0.1:4747`. Training needs that
local site, so it runs on a machine you sit at.

## Use your taste elsewhere

A library is itself an installable plugin and skill. Push it to its own
repository and install it wherever your taste should apply. A cloud session
needs access to both repositories, this one and the library's. For
claude.ai chat, where skills are uploaded by hand, `library.mjs bundle`
builds a zip.

## Start over

`library.mjs reset --confirm <name>` empties the library. The taste as it was stays in
the library's Git history under a tag.
