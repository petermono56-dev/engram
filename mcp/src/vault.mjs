// Engram vault library — zero dependencies.
// Reads, searches, writes and indexes a folder of typed Markdown memories.
// The MCP server (index.mjs) is a thin JSON-RPC wrapper over these functions;
// they are also directly unit-testable (see ../test/run.mjs).

import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, basename } from "node:path";

export const MEMORY_TYPES = ["user", "feedback", "project", "decision", "reference"];
const RESERVED = new Set(["MEMORY.md", "VAULT-INDEX.md", "CLAUDE.md"]);
const STOPWORDS = new Set(
  "the a an of to and or in on for with is are was were be been do does did what how why when who our their your my we i it this that".split(" ")
);

export function today() {
  return new Date().toISOString().slice(0, 10);
}

// --- frontmatter -----------------------------------------------------------

// Parse a tiny, predictable subset of YAML: `key: scalar`, `key: [a, b]`,
// and block lists (`key:` then `- item` lines). Enough for the Engram schema.
export function parseFrontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  if (!m) return { frontmatter: {}, body: text.trim() };
  const fm = {};
  const lines = m[1].split("\n");
  let key = null;
  for (const raw of lines) {
    if (!raw.trim()) continue;
    const block = /^\s*-\s+(.*)$/.exec(raw);
    if (block && key) {
      if (!Array.isArray(fm[key])) fm[key] = [];
      fm[key].push(unquote(block[1]));
      continue;
    }
    const kv = /^([A-Za-z0-9_]+):\s*(.*)$/.exec(raw);
    if (!kv) continue;
    key = kv[1];
    const val = kv[2].trim();
    if (val === "") {
      fm[key] = []; // maybe a following block list
    } else if (val.startsWith("[")) {
      fm[key] = val
        .replace(/^\[|\]$/g, "")
        .split(",")
        .map((s) => unquote(s.trim()))
        .filter(Boolean);
    } else {
      fm[key] = unquote(val);
    }
  }
  return { frontmatter: fm, body: m[2].trim() };
}

function unquote(s) {
  return s.replace(/^["']|["']$/g, "");
}

export function serializeMemory({ frontmatter, body }) {
  const order = ["name", "description", "type", "tags", "created", "updated", "confidence", "links"];
  const keys = [...order.filter((k) => k in frontmatter), ...Object.keys(frontmatter).filter((k) => !order.includes(k))];
  const lines = ["---"];
  for (const k of keys) {
    const v = frontmatter[k];
    if (Array.isArray(v)) lines.push(`${k}: [${v.join(", ")}]`);
    else if (v !== undefined && v !== null && v !== "") lines.push(`${k}: ${v}`);
  }
  lines.push("---", "", body.trim(), "");
  return lines.join("\n");
}

// --- validation ------------------------------------------------------------

export function validateMemory(fm, expectedName) {
  const errors = [];
  const req = ["name", "description", "type", "created", "updated"];
  for (const f of req) if (!fm[f]) errors.push(`missing required field: ${f}`);
  if (fm.type && !MEMORY_TYPES.includes(fm.type))
    errors.push(`type "${fm.type}" is not one of ${MEMORY_TYPES.join(", ")}`);
  if (fm.name && !/^[a-z0-9][a-z0-9-]*$/.test(fm.name))
    errors.push(`name "${fm.name}" must be kebab-case (lowercase, digits, hyphens)`);
  if (expectedName && fm.name && fm.name !== expectedName)
    errors.push(`name "${fm.name}" must equal filename "${expectedName}"`);
  for (const d of ["created", "updated"])
    if (fm[d] && !/^\d{4}-\d{2}-\d{2}$/.test(fm[d])) errors.push(`${d} "${fm[d]}" must be ISO date YYYY-MM-DD`);
  if (fm.confidence && !["high", "medium", "low"].includes(fm.confidence))
    errors.push(`confidence "${fm.confidence}" must be high, medium, or low`);
  return errors;
}

// --- loading ---------------------------------------------------------------

export function listMemories(vaultDir) {
  if (!existsSync(vaultDir)) throw new Error(`vault not found: ${vaultDir}`);
  const out = [];
  for (const file of readdirSync(vaultDir)) {
    if (!file.endsWith(".md") || RESERVED.has(file)) continue;
    const path = join(vaultDir, file);
    let parsed;
    try {
      parsed = parseFrontmatter(readFileSync(path, "utf8"));
    } catch {
      continue;
    }
    const nm = parsed.frontmatter.name;
    // A real memory has a valid kebab-case name. This also excludes the scaffolding
    // templates (memory-entry.md, job.md, daily-note.md) whose names are [FILL IN] placeholders.
    if (typeof nm !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(nm)) continue;
    out.push({ file, path, name: nm, frontmatter: parsed.frontmatter, body: parsed.body });
  }
  return out;
}

// --- search ----------------------------------------------------------------

function tokenize(s) {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

// A query term matches a token on equality or a shared prefix of >=4 characters,
// so "price"/"pricing" and "metric"/"metrics" match without a full stemmer.
function termMatches(term, token) {
  if (token === term) return true;
  let i = 0;
  const max = Math.min(term.length, token.length);
  while (i < max && term[i] === token[i]) i++;
  return i >= 4;
}
const anyMatch = (term, tokens) => tokens.some((tok) => termMatches(term, tok));

export function searchMemories(vaultDir, query, { type, limit = 5 } = {}) {
  const terms = tokenize(query);
  const now = Date.now();
  const scored = listMemories(vaultDir)
    .filter((m) => !type || m.frontmatter.type === type)
    .map((m) => {
      const fm = m.frontmatter;
      const nameTokens = tokenize(fm.name);
      const descTokens = tokenize(fm.description);
      const tagTokens = (fm.tags || []).map((t) => t.toLowerCase());
      const bodyLower = m.body.toLowerCase();
      let score = 0;
      for (const t of terms) {
        if (anyMatch(t, nameTokens)) score += 5;
        if (anyMatch(t, tagTokens)) score += 4;
        if (anyMatch(t, descTokens)) score += 3;
        if (fm.type === t) score += 2;
        const hits = bodyLower.split(t).length - 1;
        if (hits) score += Math.min(hits, 3);
      }
      // Boosts only apply to memories that actually matched a term, so an
      // irrelevant query can't surface notes on recency alone.
      if (score > 0) {
        // recency: up to +2 for something touched today, decaying over ~180 days
        const updated = Date.parse(fm.updated || fm.created || "");
        if (!Number.isNaN(updated)) score += Math.max(0, 2 - (now - updated) / 86400000 / 90);
        if (fm.confidence === "high") score += 1;
        else if (fm.confidence === "low") score -= 1;
      }
      return { ...m, score: Math.round(score * 100) / 100 };
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

// --- write -----------------------------------------------------------------

export function writeMemory(vaultDir, input) {
  if (!existsSync(vaultDir)) throw new Error(`vault not found: ${vaultDir}`);
  const name = input.name;
  const path = join(vaultDir, `${name}.md`);
  const exists = existsSync(path);
  const now = today();
  let created = now;
  if (exists) {
    const prev = parseFrontmatter(readFileSync(path, "utf8"));
    created = prev.frontmatter.created || now;
  }
  const frontmatter = {
    name,
    description: input.description,
    type: input.type,
    tags: input.tags || [],
    created,
    updated: now,
    confidence: input.confidence || "high",
    links: input.links || [],
  };
  const errors = validateMemory(frontmatter, name);
  if (errors.length) throw new Error(`validation failed:\n- ${errors.join("\n- ")}`);
  writeFileSync(path, serializeMemory({ frontmatter, body: input.body || "" }));
  const index = reindex(vaultDir);
  return { status: exists ? "updated" : "created", path, name, indexed: index.count };
}

// --- indexing --------------------------------------------------------------

export function reindex(vaultDir) {
  const dateOf = (m) => String(m.frontmatter.updated || m.frontmatter.created || "");
  const memories = listMemories(vaultDir).sort(
    (a, b) => dateOf(b).localeCompare(dateOf(a)) || a.name.localeCompare(b.name)
  );
  const lines = memories.length
    ? memories.map(
        (m) => `- [${m.name}](${m.file}) — ${m.frontmatter.description || ""} \`${m.frontmatter.type || "?"}\``
      )
    : ["_No memories yet._"];
  const block = lines.join("\n");
  const indexPath = join(vaultDir, "MEMORY.md");
  const header =
    "<!-- GENERATED FILE — do not edit by hand. Run the Engram indexer to refresh. -->\n\n# Memory index\n\n";
  let content;
  if (existsSync(indexPath)) {
    const cur = readFileSync(indexPath, "utf8");
    if (cur.includes("<!-- INDEX:START -->") && cur.includes("<!-- INDEX:END -->")) {
      content = cur.replace(
        /<!-- INDEX:START -->[\s\S]*<!-- INDEX:END -->/,
        `<!-- INDEX:START -->\n${block}\n<!-- INDEX:END -->`
      );
    } else {
      content = cur.trimEnd() + `\n\n<!-- INDEX:START -->\n${block}\n<!-- INDEX:END -->\n`;
    }
  } else {
    content = `${header}<!-- INDEX:START -->\n${block}\n<!-- INDEX:END -->\n`;
  }
  writeFileSync(indexPath, content);
  return { count: memories.length, path: indexPath };
}

// --- recall (priming bootstrap) -------------------------------------------

export function recall(vaultDir) {
  const parts = [];
  const vi = join(vaultDir, "VAULT-INDEX.md");
  if (existsSync(vi)) parts.push(`# VAULT-INDEX.md\n\n${readFileSync(vi, "utf8").trim()}`);
  const memories = listMemories(vaultDir);
  parts.push(
    `# Memories (${memories.length})\n\n` +
      (memories.length
        ? memories
            .map((m) => `- **${m.name}** (${m.frontmatter.type}) — ${m.frontmatter.description}`)
            .join("\n")
        : "_none yet_")
  );
  return parts.join("\n\n---\n\n");
}
