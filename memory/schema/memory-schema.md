# Engram memory schema

Every memory in an Engram vault is a single Markdown file: typed frontmatter for retrieval, free prose for the body. This is the contract the [validator](../../mcp/README.md#validation) and the [auto-indexer](../../mcp/README.md#indexing) enforce.

## Frontmatter fields

```yaml
---
name: primary-launch-metric          # required · kebab-case · unique · = filename minus .md
description: We measure launch by activated teams, not raw signups.  # required · one line · used for recall ranking
type: project                        # required · one of the types below
tags: [metrics, launch, north-star]  # optional · lowercase · aids search
created: 2026-07-10                  # required · ISO date · convert relative dates before saving
updated: 2026-07-10                  # required · ISO date · bump on every edit
confidence: high                     # optional · high | medium | low
links: [pricing-decision, icp]       # optional · other memory `name`s this relates to
---
```

## Memory types

| `type` | Holds | Body convention |
|---|---|---|
| `user` | Who the person is — role, expertise, standing preferences. | Plain statement of fact. |
| `feedback` | Guidance on *how to work* — corrections and confirmed approaches. | Fact, then `**Why:**` and `**How to apply:**` lines. |
| `project` | Ongoing work, goals, constraints not derivable from code or history. | Fact; convert relative dates to absolute. |
| `decision` | A choice that was made, and the reasoning that fixed it. | Decision, then `**Because:**`, then `**Revisit if:**`. |
| `reference` | Pointers to external resources — URLs, dashboards, tickets. | Link plus one line on what it is. |

## Body rules

- **One fact per file.** If a note needs the word "also," it's two memories.
- **Link liberally.** In the body, reference related memories with `[[their-name]]`. A `[[link]]` to a memory that doesn't exist yet is fine — it marks something worth writing later.
- **Write the durable version.** "Next Tuesday" rots; `2026-07-14` does not.
- **Don't record what the repo already records.** Code structure, past fixes, and git history are not memories.

## Example

```markdown
---
name: pricing-decision
description: Landed on usage-based pricing with a flat platform fee; rejected pure seats.
type: decision
tags: [pricing, gtm]
created: 2026-07-10
updated: 2026-07-10
confidence: high
links: [primary-launch-metric, icp]
---

We price on a flat platform fee plus metered usage.

**Because:** our [[icp]] buys tools, not seats — seat-based pricing punished
exactly the multi-user adoption we want to reward.

**Revisit if:** median account usage stops correlating with retained value,
or a competitor makes flat-fee the category default.
```

That file is `pricing-decision.md`. Its `name` matches the filename. The indexer will add one line for it to `MEMORY.md`, and `memory_search` will surface it for a query like *"how do we price?"*.
