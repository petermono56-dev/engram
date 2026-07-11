# Engram

**Persistent memory and operator skills for AI agents — in plain Markdown, with a live MCP server.**

> An *engram* is the physical trace a memory leaves behind in the brain. This gives your AI one.

Most AI tools forget everything the moment a session ends. Engram fixes that without a vector database, without a cloud service, and without lock-in. Your agent's memory is a folder of Markdown files you own, read, edit, and version in git — plus a Model Context Protocol server so any MCP-aware client (Claude Code, Claude Desktop, and others) can read and write that memory *automatically*, mid-task.

```
you ──▶ AI agent ──▶ Engram MCP server ──▶ your vault (Markdown + git)
                          │
              memory_recall · memory_search · memory_write
```

---

## Why Engram

| | Freeform "just prime it" notes | Vector-DB memory | **Engram** |
|---|---|---|---|
| You own the data | ✅ | ❌ (opaque embeddings) | ✅ |
| Human-readable | ✅ | ❌ | ✅ |
| Git-versioned | ✅ | ❌ | ✅ |
| Retrieval is automatic | ❌ (manual) | ✅ | ✅ (**MCP tools**) |
| Typed / validated | ❌ | ⚠️ | ✅ (**schema + validator**) |
| Index stays fresh | ❌ (rots) | ✅ | ✅ (**auto-indexer**) |
| License | usually non-commercial | varies | **MIT** |

Engram keeps everything a plain-Markdown system gives you — ownership, readability, git history — and adds the three things such systems always lack: **automatic retrieval, structure, and a self-healing index.**

---

## The suite

Engram is a small monorepo. Each piece stands on its own.

| Package | What it is |
|---|---|
| **[`memory/`](memory/)** | The memory system: templates, a typed frontmatter schema, and the priming model. Works with any AI, no code required. |
| **[`mcp/`](mcp/)** | A zero-dependency Node MCP server that exposes your vault as live `memory_*` tools. This is what makes retrieval automatic. |
| **[`skills/`](skills/)** | Original, ready-to-install operator skill packs (start with `growth-fundamentals`). Drop into `.claude/skills/` or into your vault. |
| **[`site/`](site/)** | A self-contained terminal-themed landing page. Open `site/index.html` — no build step. |

---

## 60-second quickstart

```bash
git clone https://github.com/petermono56-dev/engram
cd engram

# 1. Create a vault from the templates
cp -r memory/templates ~/my-vault

# 2. Point an MCP client at it
cd mcp && npm install   # (no runtime deps — this just wires up the CLI)
node src/index.mjs --vault ~/my-vault   # sanity check: prints the tool manifest

# 3. Register the server with Claude Code
#    (see mcp/README.md for the exact config block)
```

Then, in any session:

- *"Remember that our primary launch metric is activated teams, not signups."* → the agent calls `memory_write`.
- *"What did we decide about pricing?"* → the agent calls `memory_search` and answers from your vault.

No copy-paste. No re-explaining yourself every morning.

---

## Design principles

1. **Files over databases.** If you can't `cat` your memory, you don't own it.
2. **Retrieval must be automatic, or it won't happen.** Humans forget to prime; tools shouldn't.
3. **One fact per file.** Small, linkable, mergeable, greppable.
4. **The index is generated, never hand-maintained.** Stale indexes are worse than none.
5. **Structure where it pays, prose where it doesn't.** Typed frontmatter for recall; plain Markdown for the body.

Read the full rationale in [`memory/docs/architecture.md`](memory/docs/architecture.md).

---

## License

MIT © 2026 — see [LICENSE](LICENSE). Use it commercially. Fork it. Sell what you build with it.
