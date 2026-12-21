---
name: VeloQL
description: A GraphQL client for the terminal, with an embedded Neovim editor, a Composer that builds queries from the schema, and a CLI for scripts and coding agents.
url: https://veloql.github.io
github: veloql/veloql
tags:
  - tools-and-libraries
  - tools
---

VeloQL introspects your endpoint and uses the schema everywhere: Query,
Variables and Headers are Neovim buffers with schema-aware completion and
diagnostics, and the Composer lets you browse the schema as a tree and tick
fields to add them to the query. Requests are grouped into workspaces and
tabs, with environments for values such as `{{endpoint}}` and `{{token}}`.

Install it on macOS or Linux:

```bash
curl -fsSL https://veloql.github.io/install.sh | sh
# or
brew install veloql/tap/veloql
```

The same workspaces work from the command line:

```bash
veloql check "Countries/By continent"
veloql send "Countries/By continent" --variables '{"continent": "SA"}' --json
```
