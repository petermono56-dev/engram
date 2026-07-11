# FAQ & honest limits

The things a "just works" README usually skips.

### How big can a vault get before search slows down?

The MCP server reads and scores frontmatter in-process. On a normal laptop that's
comfortable into the low thousands of notes (a few thousand files still scores in
well under a second, because stage-1 ranking only touches the small frontmatter
block of each file). Past roughly 5–10k notes you'll want the optional on-disk
index cache (`--reindex` writes it) so cold searches don't re-read every file. If
you're heading past tens of thousands, you've outgrown "one operator's memory" and
should add a vector index over the same files — Engram stays the authored source
of truth.

### What about sync across machines?

Use git. The vault is just files, so `git push` / `git pull` is your sync, your
backup, and your history all at once. For real-time sync, put the folder in any
file-sync tool (Dropbox, iCloud, Syncthing); memories are small and rarely conflict
because of the one-fact-per-file rule.

### What happens on a merge conflict?

Because each memory is its own file, two machines editing *different* memories never
conflict. If both edit the *same* memory, git shows a normal text conflict in one
small file — trivial to resolve by hand, and the `updated:` date tells you which is
newer. This is a direct benefit of not sharing one big database file.

### Does the agent ever write bad or duplicate memories?

It can. Three guards:
1. **The schema + `memory_validate`** reject malformed frontmatter before a write.
2. **`memory_write` checks for an existing `name`** and updates in place instead of
   duplicating.
3. **Everything is in git.** A bad memory is one `git revert` away, and you can
   read exactly what changed. This is the ownership dividend — you can audit your
   agent's beliefs.

### Do I have to use the MCP server?

No. The [templates](../templates/) and [schema](../schema/memory-schema.md) work
with any AI by hand. The server only automates the priming loop. Data first,
tooling second — by design.

### Does this lock me into Claude or Obsidian?

No. Memories are ordinary Markdown; open them in any editor. `[[wikilinks]]` render
in Obsidian but are just text everywhere else. The MCP server speaks the open
Model Context Protocol, so any MCP-capable client can use it.

### Is my memory sent anywhere?

The server runs locally and only touches the vault folder you point it at. It makes
no network calls. Whatever your AI client does with the notes it reads is governed
by that client, not by Engram.
