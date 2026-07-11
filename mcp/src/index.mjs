#!/usr/bin/env node
// Engram MCP server — exposes an Engram vault as Model Context Protocol tools.
// Zero runtime dependencies. Transport: newline-delimited JSON-RPC 2.0 over stdio.
//
// Usage:
//   node src/index.mjs --vault <path>            print the tool manifest & vault status, then exit
//   node src/index.mjs --vault <path> --reindex  regenerate MEMORY.md, then exit
//   node src/index.mjs --vault <path>            (with stdin piped) run as an MCP server
//
// The vault path may also come from the ENGRAM_VAULT environment variable.

import { createInterface } from "node:readline";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { listMemories, searchMemories, writeMemory, reindex, recall, validateMemory, parseFrontmatter, MEMORY_TYPES } from "./vault.mjs";

const NAME = "engram";
const VERSION = "1.0.0";
const DEFAULT_PROTOCOL = "2024-11-05";

// --- args ------------------------------------------------------------------

function parseArgs(argv) {
  const args = { vault: process.env.ENGRAM_VAULT || null, reindex: false, manifest: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--vault") args.vault = argv[++i];
    else if (argv[i] === "--reindex") args.reindex = true;
    else if (argv[i] === "--manifest") args.manifest = true;
  }
  if (args.vault) args.vault = resolve(args.vault);
  return args;
}

// --- tool definitions ------------------------------------------------------

const TOOLS = [
  {
    name: "memory_recall",
    description:
      "Load the vault's operating manual (VAULT-INDEX.md) and the list of all memories. Call this at the start of a task to prime yourself before acting.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "memory_search",
    description:
      "Search the vault for memories relevant to a query and return the matching notes in full. Use before doing a task to pull in what you already know.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "What to look for, in natural language." },
        type: { type: "string", enum: MEMORY_TYPES, description: "Optional: restrict to one memory type." },
        limit: { type: "integer", description: "Max results (default 5).", minimum: 1, maximum: 25 },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "memory_write",
    description:
      "Create or update a memory. If a memory with the same name exists it is updated in place (created date preserved). Frontmatter is validated before writing and the index is refreshed automatically.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "kebab-case unique slug; becomes the filename." },
        description: { type: "string", description: "One line summarizing the memory; used for recall ranking." },
        type: { type: "string", enum: MEMORY_TYPES },
        body: { type: "string", description: "The fact. One fact per memory. Markdown; use [[name]] to link others." },
        tags: { type: "array", items: { type: "string" } },
        links: { type: "array", items: { type: "string" }, description: "names of related memories" },
        confidence: { type: "string", enum: ["high", "medium", "low"] },
      },
      required: ["name", "description", "type", "body"],
      additionalProperties: false,
    },
  },
  {
    name: "memory_validate",
    description:
      "Validate every memory in the vault against the schema. Returns the list of files with problems, or confirms the vault is clean.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
];

// --- tool implementations --------------------------------------------------

function runTool(vault, name, args) {
  switch (name) {
    case "memory_recall":
      return recall(vault);
    case "memory_search": {
      const results = searchMemories(vault, args.query, { type: args.type, limit: args.limit });
      if (!results.length) return `No memories matched "${args.query}".`;
      return results
        .map(
          (r) =>
            `## ${r.name}  (${r.frontmatter.type}, score ${r.score})\n` +
            `${r.frontmatter.description}\n\n${r.body}`
        )
        .join("\n\n---\n\n");
    }
    case "memory_write": {
      const res = writeMemory(vault, args);
      return `${res.status} memory "${res.name}" at ${res.path}. Index now lists ${res.indexed} memories.`;
    }
    case "memory_validate": {
      const problems = [];
      for (const m of listMemories(vault)) {
        const errs = validateMemory(m.frontmatter, m.name);
        if (errs.length) problems.push(`- ${m.file}: ${errs.join("; ")}`);
      }
      return problems.length ? `Found problems:\n${problems.join("\n")}` : "Vault is clean — all memories valid.";
    }
    default:
      throw new Error(`unknown tool: ${name}`);
  }
}

// --- JSON-RPC server -------------------------------------------------------

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

function handle(vault, req) {
  const { id, method, params } = req;
  const isRequest = id !== undefined && id !== null;
  try {
    let result;
    switch (method) {
      case "initialize":
        result = {
          protocolVersion: params?.protocolVersion || DEFAULT_PROTOCOL,
          capabilities: { tools: {} },
          serverInfo: { name: NAME, version: VERSION },
        };
        break;
      case "tools/list":
        result = { tools: TOOLS };
        break;
      case "tools/call": {
        const text = runTool(vault, params.name, params.arguments || {});
        result = { content: [{ type: "text", text }] };
        break;
      }
      case "ping":
        result = {};
        break;
      case "notifications/initialized":
      case "notifications/cancelled":
        return; // notifications get no response
      default:
        if (isRequest) send({ jsonrpc: "2.0", id, error: { code: -32601, message: `method not found: ${method}` } });
        return;
    }
    if (isRequest) send({ jsonrpc: "2.0", id, result });
  } catch (err) {
    if (method === "tools/call" && isRequest) {
      // tool errors are reported in-band so the model can react
      send({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true } });
    } else if (isRequest) {
      send({ jsonrpc: "2.0", id, error: { code: -32603, message: err.message } });
    }
  }
}

function serve(vault) {
  const rl = createInterface({ input: process.stdin });
  rl.on("line", (line) => {
    const s = line.trim();
    if (!s) return;
    let req;
    try {
      req = JSON.parse(s);
    } catch {
      return; // ignore non-JSON lines
    }
    handle(vault, req);
  });
  process.stderr.write(`[engram] MCP server ready · vault ${vault}\n`);
}

// --- CLI -------------------------------------------------------------------

function printManifest(vault) {
  const ok = vault && existsSync(vault);
  const count = ok ? listMemories(vault).length : 0;
  const out = [
    `Engram MCP server v${VERSION}`,
    `Vault: ${vault || "(none — pass --vault <path> or set ENGRAM_VAULT)"}${ok ? ` · ${count} memories` : ok === false && vault ? " · NOT FOUND" : ""}`,
    "",
    "Tools:",
    ...TOOLS.map((t) => `  • ${t.name} — ${t.description.split(".")[0]}.`),
    "",
    "Register with an MCP client by running this file over stdio. See README.md.",
  ];
  process.stdout.write(out.join("\n") + "\n");
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.reindex) {
    if (!args.vault) throw new Error("--reindex requires --vault <path>");
    const res = reindex(args.vault);
    process.stdout.write(`Reindexed ${res.count} memories → ${res.path}\n`);
    return;
  }
  // A TTY on stdin (or explicit --manifest) means a human ran it: show status.
  if (args.manifest || process.stdin.isTTY) {
    printManifest(args.vault);
    return;
  }
  if (!args.vault) throw new Error("no vault: pass --vault <path> or set ENGRAM_VAULT");
  serve(args.vault);
}

main();
