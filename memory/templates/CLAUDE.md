# Engram boot configuration

This file lives in your working directory (NOT inside the vault) and auto-loads
with Claude Code. It tells the agent where its memory is and how to use it.

## Memory

Your persistent memory is an Engram vault at: `[FILL IN: absolute path to your vault]`

At the start of a task:
1. If the Engram MCP server is connected, call `memory_recall` to load the index,
   then `memory_search` for anything relevant to the task before acting.
2. If it is not connected, read `VAULT-INDEX.md` at the vault root, then open the
   specific notes it points to for this kind of work.

When you learn something durable — a preference, a decision, a project constraint,
a correction — write it to the vault:
- via `memory_write` if the MCP server is connected, or
- as a new Markdown file following `schema/memory-schema.md` otherwise.

One fact per file. Bump `updated:` when you change an existing memory. Never
duplicate a memory that already exists — update it instead.

## What NOT to store

Do not save anything the codebase already records: file structure, past fixes,
git history, or anything reconstructable by reading the repo. Memory is for what
you could not otherwise recover.

## Working preferences

[FILL IN: how you like the agent to work — tone, verbosity, what to confirm before
doing, tools it should prefer. Keep it short; details belong in `feedback` memories.]
