# Priming

Priming is the whole trick: **read the right notes before you act.** It sounds
obvious, but it is the difference between an agent that sounds like it knows you
and one that actually does.

## Generic recall vs. priming

- **Generic recall** answers "what do I know about X?" and dumps whatever's close.
- **Priming** answers "for *this job*, what must I load first?" and pulls a curated,
  job-specific set.

A vector store is good at the first. Engram is built for the second — because for
an operator's work, the useful question is almost always job-shaped.

## Jobs are the unit of priming

In Engram a **job** is a reusable workflow note (see
[`templates/job.md`](../templates/job.md)). It declares the memories to prime with,
the steps, and the definition of done. Your [`VAULT-INDEX.md`](../templates/VAULT-INDEX.md)
maps job → notes.

Worked example — the job "write a launch email":

```
Job: write-launch-email
Prime with:
  - voice            (how we sound)
  - icp              (who we're talking to)
  - primary-launch-metric   (what the email must drive)
  - job-log/last-launch     (what worked / flopped last time)
Steps:
  1. Recall the four notes above.
  2. Draft against the ICP's top pain, not our feature list.
  3. One CTA, tied to the launch metric.
Done when:
  - A stranger in the ICP would know what to do and why, in under 20 seconds.
```

With the MCP server connected, the agent resolves that list with `memory_recall`
before writing a single line — automatically.

## The write-back half

Priming is only half the loop. After a job, the agent should **write back** what it
learned so the next run is smarter:

```
prime  ─▶  do the job  ─▶  write back  ─▶  (next time) prime with more
```

If the launch email's A/B result comes in, that's a new `project` or `decision`
memory — not a line buried in a chat log. The vault compounds only if the loop
closes.

## Priming without the server

No MCP? The loop still works, just manually:

1. Open `VAULT-INDEX.md`, find the job, read the notes it lists.
2. Do the job.
3. Add a new memory file for anything durable, then re-run the indexer.

Slower, and it relies on you remembering step 3 — which is exactly why the server
exists.
