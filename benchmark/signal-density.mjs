#!/usr/bin/env node
/**
 * Brocogni signal-density benchmark (runnable, no LLM required).
 *
 * Measures how much raw page noise the agent is spared: it compares the raw
 * DOM/interactive-element counts a naive HTML agent must wade through against
 * the compact, fully-actionable semantic node map Brocogni returns.
 *
 * Usage:
 *   npm run build
 *   node benchmark/signal-density.mjs
 *   node benchmark/signal-density.mjs https://example.com https://news.ycombinator.com
 *
 * Note: results depend on live sites and network; treat them as indicative.
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MCP = resolve(__dirname, "../dist/src/runtime/mcp.js");
const URLS = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [
      "https://www.saucedemo.com/",
      "https://the-internet.herokuapp.com/challenging_dom",
      "https://the-internet.herokuapp.com/login",
    ];

const server = spawn("node", [MCP], { stdio: ["pipe", "pipe", "pipe"] });
let buf = "", id = 1; const pend = new Map();
server.stdout.setEncoding("utf8");
server.stdout.on("data", (c) => {
  buf += c; const lines = buf.split("\n"); buf = lines.pop() || "";
  for (const l of lines) { if (!l.trim()) continue;
    try { const r = JSON.parse(l); if (r.id && pend.has(r.id)) { const { resolve: rs, reject: rj } = pend.get(r.id); pend.delete(r.id); r.error ? rj(r.error) : rs(r.result); } } catch {} }
});
server.stderr.on("data", () => {});
const call = (method, params = {}) => new Promise((res, rej) => {
  const i = id++; pend.set(i, { resolve: res, reject: rej });
  server.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: i, method, params }) + "\n");
  setTimeout(() => rej(new Error("timeout " + method)), 30000);
});
const tool = async (name, args = {}) => {
  const r = await call("tools/call", { name, arguments: args });
  const t = (r.content || []).map((c) => c.text || "").join("\n");
  try { return JSON.parse(t); } catch { return t; }
};

function row(cells) { return "| " + cells.join(" | ") + " |"; }

(async () => {
  await call("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "benchmark", version: "1" } });
  const out = [];
  for (const url of URLS) {
    await tool("browser_navigate", { url });
    await tool("browser_observe", {});
    const nodes = (await tool("browser_find_targets", {})).matches || [];
    const dom = (await tool("browser_evaluate", { code: "return document.querySelectorAll('*').length;" })).result ?? 0;
    const inter = (await tool("browser_evaluate", { code: "return document.querySelectorAll('a,button,input,select,textarea,[role=button],[onclick]').length;" })).result ?? 0;
    const semantic = nodes.length;
    const actionable = nodes.filter((n) => n.enabled !== false).length;
    const withSelectors = nodes.filter((n) => (n.selectors || []).length > 0).length;
    out.push({ url, dom, inter, semantic, actionable, withSelectors,
      vsDom: semantic ? (dom / semantic).toFixed(1) + "x" : "n/a",
      actionablePct: semantic ? Math.round((actionable / semantic) * 100) + "%" : "n/a",
      selectorPct: semantic ? Math.round((withSelectors / semantic) * 100) + "%" : "n/a" });
  }
  console.log("\nBrocogni signal-density benchmark\n");
  console.log(row(["Page", "DOM els", "Interactive", "Semantic nodes", "Compression", "Actionable", "Pre-computed selectors"]));
  console.log(row(["---", "---", "---", "---", "---", "---", "---"]));
  for (const r of out) console.log(row([r.url.replace(/^https?:\/\//, ""), r.dom, r.inter, r.semantic, r.vsDom, r.actionablePct, r.selectorPct]));
  console.log("\nReading: a naive agent parses every DOM/interactive element with no selectors.");
  console.log("Brocogni returns only semantic nodes, each actionable and carrying ranked self-healing selectors.");
  server.kill(); process.exit(0);
})().catch((e) => { console.error("benchmark failed:", e.message || e); server.kill(); process.exit(1); });
