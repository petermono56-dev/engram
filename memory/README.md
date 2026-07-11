# Engram · memory system

Give your AI a memory it — and you — can actually read.

This folder is the no-code core of Engram. You can use it with any AI, with or
without the [MCP server](../mcp/). It is a set of Markdown conventions plus
starter templates. The whole system is legible: every memory is a file, the
index is a file, the rules are a file.

## The idea in one paragraph

An agent with no memory re-learns you every session. An agent with a *vector*
memory remembers, but neither of you can see what it remembers or why it surfaced.
Engram stores memory as typed Markdown files in a git repo. Retrieval happens by
**priming** — reading the right notes before a task — which the MCP server does
automatically, or which you point the agent at manually via the index.

## What's here

```
memory/
├── templates/          copy these to start a vault
│   ├── CLAUDE.md         boot config (lives in your working dir, not the vault)
│   ├── VAULT-INDEX.md    the operating manual (lives at the vault root)
│   ├── MEMORY.md         the generated index / native-memory redirect
│   ├── memory-entry.md   one typed memory
│   ├── job.md            a reusable task workflow
│   └── daily-note.md     a working log
├── schema/
│   └── memory-schema.md  the frontmatter contract (types, fields, rules)
└── docs/
    ├── architecture.md   why files-not-databases, and how retrieval scales
    ├── priming.md        the priming model, with worked examples
    └── faq.md            limits, sync, conflicts, big-vault behavior
```

## Set up a vault (no code)

```bash
cp -r memory/templates ~/my-vault
```

1. Open `~/my-vault/VAULT-INDEX.md` and fill in the `[FILL IN: …]` markers —
   or have your agent interview you and fill them in.
2. Put `CLAUDE.md` in the working directory where you run your agent, and set the
   vault path inside it.
3. Add memories as you go: copy `memory-entry.md`, follow `schema/memory-schema.md`.
4. Keep the index fresh — see [indexing](../mcp/README.md#indexing).

## Set up a vault (with the MCP server)

The server turns all of the above into live tools (`memory_recall`,
`memory_search`, `memory_write`, `memory_validate`) so the agent maintains its own
memory. See [`../mcp/README.md`](../mcp/README.md).

## Design docs

- [architecture.md](docs/architecture.md) — the five principles and the retrieval model.
- [priming.md](docs/priming.md) — how "read the right notes first" beats generic recall.
- [faq.md](docs/faq.md) — the honest limits (vault size, sync, conflicts).
