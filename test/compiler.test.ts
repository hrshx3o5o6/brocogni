import assert from "node:assert/strict";
import { test } from "node:test";
import { compileContext } from "../src/context/compiler.js";
import type { SemanticNode, SemanticPageState } from "../src/types/schema.js";

function node(id: string, role: string, enabled = true): SemanticNode {
  return {
    id,
    role,
    name: id,
    visible: true,
    enabled,
    confidence: 1,
    attributes: {},
    inShadowTree: false,
    source: "ax",
    selectors: []
  };
}

function state(nodes: SemanticNode[]): SemanticPageState {
  return {
    summary: { url: "", title: "", capturedAt: "", nodeCount: nodes.length, actionableCount: nodes.length },
    nodes
  };
}

test("compileContext action mode keeps only enabled nodes", () => {
  const s = state([node("a", "button", true), node("b", "button", false), node("c", "link", true)]);
  const out = compileContext(s, "action");
  assert.deepEqual(out.nodes.map((n) => n.id), ["a", "c"]);
});

test("compileContext extract mode drops buttons", () => {
  const s = state([node("a", "button"), node("b", "textbox"), node("c", "link")]);
  const out = compileContext(s, "extract");
  assert.deepEqual(out.nodes.map((n) => n.id), ["b", "c"]);
});

test("compileContext debug mode returns all nodes", () => {
  const s = state([node("a", "button", false), node("b", "link", true)]);
  const out = compileContext(s, "debug");
  assert.deepEqual(out.nodes.map((n) => n.id), ["a", "b"]);
});

test("compileContext respects budget", () => {
  const s = state(Array.from({ length: 10 }, (_, i) => node(`n${i}`, "link", true)));
  const out = compileContext(s, "extract", 3);
  assert.equal(out.nodes.length, 3);
  assert.equal(out.summary.nodeCount, 3);
});
