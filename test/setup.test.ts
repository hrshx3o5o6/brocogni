import assert from "node:assert/strict";
import { test } from "node:test";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { writeJsonConfig, writeOpencodeConfig } from "../src/setup/index.js";

const block = { command: "npx", args: ["-y", "browser-cognition-mcp"] };

test("writeJsonConfig creates a valid mcpServers entry", () => {
  const cp = path.join(os.tmpdir(), `bc-${Date.now()}.json`);
  try {
    assert.equal(writeJsonConfig(cp, "brocogni", block), true);
    const cfg = JSON.parse(fs.readFileSync(cp, "utf8"));
    assert.deepEqual(cfg.mcpServers.brocogni, block);
  } finally {
    fs.rmSync(cp, { force: true });
  }
});

test("writeJsonConfig preserves existing siblings", () => {
  const cp = path.join(os.tmpdir(), `bc-${Date.now()}.json`);
  try {
    fs.writeFileSync(cp, JSON.stringify({ mcpServers: { other: { command: "x" } } }, null, 2));
    writeJsonConfig(cp, "brocogni", block);
    const cfg = JSON.parse(fs.readFileSync(cp, "utf8"));
    assert.deepEqual(cfg.mcpServers.other, { command: "x" });
    assert.deepEqual(cfg.mcpServers.brocogni, block);
  } finally {
    fs.rmSync(cp, { force: true });
  }
});

test("writeJsonConfig overwrites stale brocogni block without duplication", () => {
  const cp = path.join(os.tmpdir(), `bc-${Date.now()}.json`);
  try {
    writeJsonConfig(cp, "brocogni", { command: "old", args: [] });
    writeJsonConfig(cp, "brocogni", block);
    const cfg = JSON.parse(fs.readFileSync(cp, "utf8"));
    assert.equal(Object.keys(cfg.mcpServers).length, 1);
    assert.deepEqual(cfg.mcpServers.brocogni, block);
  } finally {
    fs.rmSync(cp, { force: true });
  }
});

test("writeOpencodeConfig uses config.mcp shape and adds $schema", () => {
  const cp = path.join(os.tmpdir(), `bc-${Date.now()}.json`);
  try {
    assert.equal(writeOpencodeConfig(cp, "brocogni", block), true);
    const cfg = JSON.parse(fs.readFileSync(cp, "utf8"));
    assert.deepEqual(cfg.mcp.brocogni, { type: "local", command: ["npx", "-y", "browser-cognition-mcp"] });
    assert.equal(cfg.$schema, "https://opencode.ai/config.json");
  } finally {
    fs.rmSync(cp, { force: true });
  }
});

test("writeJsonConfig returns false for empty path", () => {
  assert.equal(writeJsonConfig("", "brocogni", block), false);
});
