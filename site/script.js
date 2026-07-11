/* Engram site — interactive demo terminal.
   A tiny in-browser shell over a mock Engram vault. No network, no deps. */

(function () {
  "use strict";

  // --- mock vault ----------------------------------------------------------
  const VAULT = [
    { name: "primary-launch-metric", type: "project", desc: "We measure launch by activated teams, not raw signups.",
      body: "North star is activated teams.\n\nSignups flatter us; activation predicts revenue. See [[pricing-decision]]." },
    { name: "pricing-decision", type: "decision", desc: "Usage-based pricing with a flat platform fee; rejected pure seats.",
      body: "Flat platform fee plus metered usage.\n\n**Because:** our [[icp]] buys tools, not seats.\n**Revisit if:** usage stops tracking value." },
    { name: "icp", type: "user", desc: "Our buyer is a solo operator or a lean 2-5 person team shipping fast.",
      body: "Ships weekly, allergic to bloat, will pay for time back — not for seats." },
    { name: "voice", type: "feedback", desc: "Write plain, specific, and confident. No hype words.",
      body: "**Why:** the ICP distrusts marketing gloss.\n**How to apply:** concrete numbers over adjectives; one CTA." },
  ];

  const BANNER = [
    '<span class="ok">engram</span> <span class="dim">v1.0.0</span> — persistent memory for AI agents',
    '<span class="dim">a live demo vault. type </span><span class="ok">help</span><span class="dim"> to explore.</span>',
    "",
  ].join("\n");

  // --- command handlers ----------------------------------------------------
  const COMMANDS = {
    help() {
      return [
        "available commands:",
        '  <span class="ok">ls</span>                 list memories in the vault',
        '  <span class="ok">recall</span>             load the vault index (what memory_recall returns)',
        '  <span class="ok">search</span> <q>         rank memories against a query (memory_search)',
        '  <span class="ok">cat</span> <name>         print a memory in full',
        '  <span class="ok">write</span>              (demo) what memory_write does for your agent',
        '  <span class="ok">whoami</span>             about engram',
        '  <span class="ok">clear</span>              clear the screen',
        "",
        '<span class="dim">everything here your agent does automatically via the MCP server.</span>',
      ].join("\n");
    },

    ls() {
      return VAULT.map(
        (m) => `<span class="file">${m.name}.md</span>  <span class="dim">${m.type.padEnd(9)}</span> ${m.desc}`
      ).join("\n");
    },

    recall() {
      return [
        '<span class="amber"># VAULT-INDEX.md</span>',
        "profile: solo operator · optimizing for activated teams",
        "",
        `<span class="amber"># memories (${VAULT.length})</span>`,
        ...VAULT.map((m) => `- <span class="ok">${m.name}</span> (${m.type}) — ${m.desc}`),
      ].join("\n");
    },

    search(args) {
      const q = args.join(" ").trim();
      if (!q) return '<span class="amber">usage:</span> search <query>   e.g. search how do we price';
      const terms = q.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((t) => t.length > 1);
      const match = (term, token) => {
        if (token === term) return true;
        let i = 0; const max = Math.min(term.length, token.length);
        while (i < max && term[i] === token[i]) i++;
        return i >= 4;
      };
      const tok = (s) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
      const scored = VAULT.map((m) => {
        const nameT = tok(m.name), descT = tok(m.desc), bodyT = tok(m.body);
        let s = 0;
        for (const t of terms) {
          if (nameT.some((x) => match(t, x))) s += 5;
          if (descT.some((x) => match(t, x))) s += 3;
          if (bodyT.some((x) => match(t, x))) s += 1;
          if (m.type === t) s += 2;
        }
        return { m, s };
      }).filter((r) => r.s > 0).sort((a, b) => b.s - a.s);

      if (!scored.length) return `<span class="dim">no memories matched "${escapeHtml(q)}".</span>`;
      return scored
        .map((r) => `<span class="ok">## ${r.m.name}</span> <span class="dim">(${r.m.type}, score ${r.s})</span>\n${r.m.desc}\n\n${r.m.body}`)
        .join("\n\n<span class=\"dim\">---</span>\n\n");
    },

    cat(args) {
      const name = (args[0] || "").replace(/\.md$/, "");
      const m = VAULT.find((x) => x.name === name);
      if (!m) return `<span class="amber">cat:</span> ${escapeHtml(args[0] || "")}: no such memory. try <span class="ok">ls</span>.`;
      return [
        '<span class="dim">---</span>',
        `name: <span class="ok">${m.name}</span>`,
        `type: ${m.type}`,
        `description: ${m.desc}`,
        '<span class="dim">---</span>',
        "",
        m.body,
      ].join("\n");
    },

    write() {
      return [
        '<span class="dim">in a real session you never type this — your agent calls it:</span>',
        "",
        '<span class="ok">memory_write</span>({',
        '  name: "q3-goal",',
        '  type: "project",',
        '  description: "Ship the MCP server and 3 skill packs by Q3.",',
        '  body: "..."',
        "})",
        "",
        '<span class="ok">✓ created</span> memory "q3-goal" · index refreshed · validated against schema',
      ].join("\n");
    },

    whoami() {
      return [
        "an <span class=\"amber\">engram</span> is the physical trace a memory leaves in the brain.",
        "this gives your AI one — as typed Markdown files you own, plus a live MCP server.",
        "",
        'no vector database · no lock-in · MIT-licensed · <span class="ok">github.com/petermono56-dev/engram</span>',
      ].join("\n");
    },
  };

  // --- terminal plumbing ---------------------------------------------------
  const output = document.getElementById("termOutput");
  const input = document.getElementById("termInput");
  const body = document.getElementById("termBody");
  const cursor = document.getElementById("cursor");
  const history = [];
  let histIdx = -1;

  function escapeHtml(s) {
    return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function print(html, echoCmd) {
    if (echoCmd !== undefined) {
      output.innerHTML += `<div class="term-line-done"><span class="prompt">you@vault<span class="tilde">~</span> %</span> <span class="cmd">${escapeHtml(echoCmd)}</span></div>`;
    }
    if (html) output.innerHTML += `<div class="term-block">${html}</div>`;
    body.scrollTop = body.scrollHeight;
  }

  function run(raw) {
    const line = raw.trim();
    if (!line) { print("", ""); return; }
    history.push(line); histIdx = history.length;
    const [cmd, ...args] = line.split(/\s+/);
    if (cmd === "clear") { output.innerHTML = BANNER_BLOCK(); return; }
    const fn = COMMANDS[cmd];
    print(fn ? fn(args) : `<span class="amber">command not found:</span> ${escapeHtml(cmd)} — try <span class="ok">help</span>`, line);
  }

  function BANNER_BLOCK() { return `<div class="term-block">${BANNER}</div>`; }

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { run(input.value); input.value = ""; syncCursor(); }
    else if (e.key === "ArrowUp") { if (histIdx > 0) { input.value = history[--histIdx]; e.preventDefault(); } }
    else if (e.key === "ArrowDown") { if (histIdx < history.length - 1) input.value = history[++histIdx]; else { histIdx = history.length; input.value = ""; } }
  });
  input.addEventListener("input", syncCursor);
  body.addEventListener("click", () => input.focus());

  // keep the blinking cursor glued to the end of the typed text
  const meas = document.createElement("span");
  meas.style.cssText = "position:absolute;visibility:hidden;white-space:pre;font:inherit;";
  function syncCursor() {
    meas.textContent = input.value;
    input.parentNode.appendChild(meas);
    const w = Math.min(meas.offsetWidth, input.offsetWidth - 4);
    cursor.style.transform = `translateX(${w - input.offsetWidth + 4}px)`;
  }

  // boot
  output.innerHTML = BANNER_BLOCK();
  COMMANDS.help && print(COMMANDS.help(), undefined);
  setTimeout(() => input.focus(), 300);
})();
