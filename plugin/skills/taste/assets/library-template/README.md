# {{title}}

A taste library: one person's taste in every area they have trained,
learned and applied with the [taste skill](https://github.com/ForrestBoyer/taste). The
library is in `plugin/skills/{{name}}/`; its `SKILL.md` says what each part
holds.

This repository is also a Claude Code plugin marketplace, so the taste can
be installed wherever it should apply:

```sh
claude plugin marketplace add <owner>/{{name}}
claude plugin install {{name}}@{{name}}
```

For a claude.ai account, run the taste skill's `library.mjs bundle` and
upload `dist/{{name}}.zip` as a skill.
