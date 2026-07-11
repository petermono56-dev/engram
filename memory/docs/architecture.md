# Architecture

Engram is a memory system built on one contrarian bet: **for an agent's working
memory, plain files beat a database.** This doc explains why, and how retrieval
stays fast as the vault grows.

## The five principles

1. **Files over databases.** If you can't `cat` your memory, inspect it, and
   `git blame` it, you don't own it — you rent it from whatever indexed it. Every
   Engram memory is a Markdown file with typed frontmatter. The "database" is the
   filesystem; the "schema" is [`schema/memory-schema.md`](../schema/memory-schema.md).

2. **Retrieval must be automatic, or it won't happen.** The failure mode of every
   manual "just prime it first" system is that humans forget. Engram's MCP server
   makes the agent do the priming: it calls `memory_search` before acting and
   `memory_write` after learning, without being told each time.

3. **One fact per file.** Small files link cleanly, merge cleanly in git, and rank
   cleanly in search. A note that needs the word "also" is two memories.

4. **The index is generated, never hand-maintained.** A hand-kept index drifts out
   of sync with reality within a week and then actively lies. Engram regenerates
   `MEMORY.md` from the frontmatter of every file, so the index is always a true
   projection of the vault.

5. **Structure where it pays, prose where it doesn't.** Frontmatter is typed and
   validated because that's what retrieval ranks on. The body is free Markdown
   because that's what humans and agents actually read.

## How retrieval works

There is no embedding step and no similarity search over vectors. Retrieval is a
two-stage funnel over the frontmatter and body:

```
query ─▶ 1. rank by frontmatter   ─▶ 2. rank survivors by body   ─▶ top-k notes
          (name, description,          (term frequency in prose)      returned in
           tags, type, recency)                                        full
```

1. **Frontmatter pass.** Cheap, structured signals: does a tag or the `name` match?
   Does the `description` — written specifically to be the recall handle — contain
   query terms? Newer and higher-`confidence` memories get a boost.
2. **Body pass.** Among survivors, score term overlap in the prose to break ties.
3. **Return whole files.** Unlike a chunked vector store, Engram hands back complete
   notes, because a memory only makes sense in one piece.

Because stage 1 runs on tiny frontmatter blocks, a vault of a few thousand notes
searches in milliseconds with no index server. See [faq.md](faq.md) for where that
stops being true and what to do about it.

## Why not a vector database?

Vector memory is the right tool for *unstructured recall over a large corpus you
didn't author* — a support archive, a document lake. It's the wrong tool for an
agent's working memory, where the corpus is small, you authored all of it, and you
need to see and edit exactly what the agent believes about you. Engram optimizes
for **legibility and ownership** at the scale a single operator's memory actually
reaches. If you later need semantic recall at corpus scale, keep Engram as the
authored core and add a vector index over the same files — the files are the source
of truth either way.

## Where the MCP server fits

The [MCP server](../../mcp/) is not a separate store — it's an *accessor* over the
same folder. Delete the server and your memory is intact, still readable, still in
git. The server only makes the priming loop automatic. That separation is
deliberate: the data outlives the tooling.
