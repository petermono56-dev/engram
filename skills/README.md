# Engram · skills

Operator skill packs — original, ready-to-install knowledge that makes an AI reason
like a practitioner instead of a generalist. Each pack is a self-contained Claude
skill that also drops cleanly into an [Engram vault](../memory/) as priming material.

## Packs

| Pack | Use it for |
|---|---|
| **[`growth-fundamentals/`](growth-fundamentals/)** | Copy, positioning, acquisition, offers, and metrics — the durable growth fundamentals, so GTM work doesn't come out generic. |

## Two ways to install

**As a Claude skill** — copy a pack into your skills directory:

```bash
cp -r skills/growth-fundamentals ~/.claude/skills/     # global
# or into a project:
cp -r skills/growth-fundamentals .claude/skills/
```

The agent loads it automatically when a task matches the skill's `description`.

**As Engram memory** — put the pack's reference files in your vault and add a
`job-*` note that primes the right reference before each task type (see
[priming](../memory/docs/priming.md)). This makes the knowledge load automatically as
part of the memory loop rather than only when the skill trigger fires.

## Writing your own pack

A pack is a folder with a `SKILL.md` (YAML frontmatter: `name`, `description`) and a
`references/` folder of focused Markdown files. Keep `SKILL.md` short — it's the
router; the depth lives in the references. Follow `growth-fundamentals/` as the model:
principles up top, a task → reference table, one idea per reference file.
