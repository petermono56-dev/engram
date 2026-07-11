# Engram MCP server

A zero-dependency [Model Context Protocol](https://modelcontextprotocol.io) server
that turns an Engram vault into live tools. This is what makes memory *automatic*:
the agent recalls before it acts and writes after it learns, without you priming by hand.

- **No runtime dependencies.** Pure Node (≥18). Nothing to `npm install` for it to run.
- **Transport:** newline-delimited JSON-RPC 2.0 over stdio — the standard MCP local transport.
- **Data:** your Markdown vault. The server is an accessor, not a store; delete it and your memory is intact.

## Tools

| Tool | What it does |
|---|---|
| `memory_recall` | Returns `VAULT-INDEX.md` + the list of all memories. Call at task start to prime. |
| `memory_search` | Ranks memories against a natural-language query and returns matches in full. |
| `memory_write` | Creates or updates a memory (updates in place by `name`), validates it, refreshes the index. |
| `memory_validate` | Checks every memory against the schema; reports problems or confirms the vault is clean. |

## Quick check (no client needed)

```bash
cd mcp
node src/index.mjs --vault ~/my-vault            # prints the manifest + memory count
node src/index.mjs --vault ~/my-vault --reindex  # regenerates ~/my-vault/MEMORY.md
npm test                                         # runs the vault-library test suite
```

Run over stdio with stdin piped and it becomes the MCP server instead of printing the manifest.

## Register with Claude Code

Point Claude Code at the server with a `.mcp.json` in your project (or your global
config). Use an absolute path to `index.mjs` and set your vault:

```json
{
  "mcpServers": {
    "engram": {
      "command": "node",
      "args": ["/absolute/path/to/engram/mcp/src/index.mjs", "--vault", "/absolute/path/to/my-vault"]
    }
  }
}
```

Equivalent one-liner:

```bash
claude mcp add engram -- node /absolute/path/to/engram/mcp/src/index.mjs --vault /absolute/path/to/my-vault
```

## Register with Claude Desktop

Add the same block to `claude_desktop_config.json` (Settings → Developer → Edit Config),
then restart the app. The `engram` tools appear in the tools menu.

You can also set the vault once via the environment instead of `--args`:

```json
{ "mcpServers": { "engram": { "command": "node", "args": ["/abs/path/engram/mcp/src/index.mjs"], "env": { "ENGRAM_VAULT": "/abs/path/my-vault" } } } }
```

## Validation

`memory_write` validates before it writes, and `memory_validate` audits the whole
vault, against [`../memory/schema/memory-schema.md`](../memory/schema/memory-schema.md):
required fields, kebab-case names matching filenames, ISO dates, known `type`, and
allowed `confidence`. Invalid writes are rejected with the exact reasons, so the
agent can fix and retry.

## Indexing

`MEMORY.md` is generated, never hand-edited. Every `memory_write` refreshes it, and
`--reindex` rebuilds it on demand (e.g. after you edit files by hand or `git pull`
someone else's memories). The index is written between `<!-- INDEX:START -->` and
`<!-- INDEX:END -->` markers so any surrounding prose you add is preserved.

## How search ranks (no black box)

Structured signals first, prose second — all inspectable in
[`src/vault.mjs`](src/vault.mjs):

1. name match +5, tag +4, description +3, type +2, body term frequency +1 (capped).
2. Terms match on equality or a shared ≥4-char prefix, so `price`/`pricing` and
   `metric`/`metrics` unify without a heavy stemmer.
3. Only memories that matched a term then get a small recency and `confidence` boost —
   so an unrelated query returns nothing rather than "whatever's newest."

## Tests

`npm test` runs [`test/run.mjs`](test/run.mjs): 23 assertions over frontmatter
parsing/serialization round-trips, schema validation, create-vs-update semantics,
index generation, ranking, and recall — no framework, no network.
