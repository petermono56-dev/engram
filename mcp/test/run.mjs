// Engram vault library tests — no framework, no dependencies.
// Run: node test/run.mjs   (or: npm test)

import { mkdtempSync, rmSync, writeFileSync, readFileSync, cpSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import {
  parseFrontmatter,
  serializeMemory,
  validateMemory,
  writeMemory,
  searchMemories,
  reindex,
  recall,
  listMemories,
  today,
} from "../src/vault.mjs";

const __dir = dirname(fileURLToPath(import.meta.url));
let pass = 0,
  fail = 0;

function ok(cond, msg) {
  if (cond) {
    pass++;
    console.log(`  ✓ ${msg}`);
  } else {
    fail++;
    console.error(`  ✗ ${msg}`);
  }
}

function eq(a, b, msg) {
  ok(JSON.stringify(a) === JSON.stringify(b), `${msg}${a === b ? "" : `  (got ${JSON.stringify(a)})`}`);
}

// fresh temp vault seeded from the real templates
const vault = mkdtempSync(join(tmpdir(), "engram-test-"));
cpSync(join(__dir, "..", "..", "memory", "templates"), vault, { recursive: true });

try {
  console.log("frontmatter");
  {
    const { frontmatter, body } = parseFrontmatter(
      "---\nname: x\ntags: [a, b]\nlinks:\n- p\n- q\n---\nhello world"
    );
    eq(frontmatter.name, "x", "parses scalar");
    eq(frontmatter.tags, ["a", "b"], "parses inline array");
    eq(frontmatter.links, ["p", "q"], "parses block array");
    eq(body, "hello world", "extracts body");
    const round = parseFrontmatter(serializeMemory({ frontmatter, body }));
    eq(round.frontmatter.tags, ["a", "b"], "round-trips through serialize");
  }

  console.log("validation");
  {
    eq(validateMemory({ name: "a", description: "d", type: "user", created: "2026-07-10", updated: "2026-07-10" }), [], "clean memory has no errors");
    ok(validateMemory({ name: "Bad Name", description: "d", type: "user", created: "2026-07-10", updated: "2026-07-10" }).length > 0, "rejects non-kebab name");
    ok(validateMemory({ name: "a", description: "d", type: "nope", created: "2026-07-10", updated: "2026-07-10" }).length > 0, "rejects bad type");
    ok(validateMemory({ name: "a", description: "d", type: "user", created: "07/10/2026", updated: "2026-07-10" }).length > 0, "rejects non-ISO date");
  }

  console.log("write + reindex");
  {
    const r1 = writeMemory(vault, {
      name: "pricing-decision",
      description: "Usage-based pricing with a flat platform fee.",
      type: "decision",
      body: "We price on a flat fee plus metered usage.\n\n**Because:** our [[icp]] buys tools not seats.",
      tags: ["pricing", "gtm"],
    });
    eq(r1.status, "created", "first write creates");
    const created = listMemories(vault).find((m) => m.name === "pricing-decision").frontmatter.created;
    eq(created, today(), "created date set to today");

    const r2 = writeMemory(vault, {
      name: "pricing-decision",
      description: "Usage-based pricing, revised.",
      type: "decision",
      body: "Updated body.",
    });
    eq(r2.status, "updated", "second write updates in place (no duplicate)");
    eq(listMemories(vault).filter((m) => m.name === "pricing-decision").length, 1, "still exactly one file for that name");

    writeMemory(vault, {
      name: "primary-launch-metric",
      description: "We measure launch by activated teams, not signups.",
      type: "project",
      body: "North star is activated teams.",
      tags: ["metrics", "launch"],
    });

    const idx = readFileSync(join(vault, "MEMORY.md"), "utf8");
    ok(idx.includes("pricing-decision"), "index lists pricing memory");
    ok(idx.includes("primary-launch-metric"), "index lists launch memory");
    ok(idx.includes("<!-- INDEX:START -->"), "index markers preserved");
  }

  console.log("search");
  {
    const hits = searchMemories(vault, "how do we price things");
    ok(hits.length > 0, "finds a result for a pricing query");
    eq(hits[0].name, "pricing-decision", "ranks the pricing memory first");
    const typed = searchMemories(vault, "launch metric", { type: "project" });
    ok(typed.every((h) => h.frontmatter.type === "project"), "type filter restricts results");
    const none = searchMemories(vault, "quantum entanglement pizza");
    eq(none.length, 0, "irrelevant query returns nothing");
  }

  console.log("write rejects invalid input");
  {
    let threw = false;
    try {
      writeMemory(vault, { name: "Bad Name!!", description: "d", type: "user", body: "x" });
    } catch {
      threw = true;
    }
    ok(threw, "writeMemory throws on invalid name");
  }

  console.log("recall");
  {
    const text = recall(vault);
    ok(text.includes("VAULT-INDEX.md"), "recall includes the operating manual");
    ok(text.includes("pricing-decision"), "recall lists memories");
  }
} finally {
  rmSync(vault, { recursive: true, force: true });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
