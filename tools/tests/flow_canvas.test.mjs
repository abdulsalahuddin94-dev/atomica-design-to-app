// Canvas for Planning diagrams: the Mermaid flowchart parser / writer (dashboard/public/flow-canvas.js) and the save
// that replaces only that block, refusing when the file changed meanwhile (dashboard/project-api.mjs) (Abdul, 2026-12-23).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { planCanvas, savePlanCanvas } from "../../dashboard/project-api.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(here, "../../dashboard/public/flow-canvas.js"), "utf8"), ctx);
const { fcParse, fcWrite, fcLayout } = ctx;

const IA = `flowchart TD
  subgraph Family
    H[Home: services + prices] --> SD[Service details]
    SD --> SL[Choose date and time]
  end
  subgraph Provider
    PS[Sign in] --> PI[Bookings inbox]
  end
  classDef hot fill:#f00`;
const FLOW = `flowchart TD
  S1["1 Home"] --> S2["2 Service details"]
  S2 --> DC{"District covered?"}
  DC -- no --> NA["Not in your area yet"]
  NA --> S2
  DC -->|yes| S4["4 Sign in (dialog)"]
  S4 --> S1`;
const shape = (g) => ({ nodes: g.nodes.map((n) => [n.id, n.label, n.shape.join(""), n.group]), edges: g.edges.map((e) => [e.from, e.to, e.label]) });

test("parses nodes, labels, shapes, groups and edge labels", () => {
  const g = fcParse(FLOW);
  assert.equal(g.nodes.length, 5);
  assert.equal(g.nodes.find((n) => n.id === "DC").shape.join(""), "{}");
  assert.equal(g.nodes.find((n) => n.id === "S4").label, "4 Sign in (dialog)");
  assert.equal(JSON.stringify(g.edges.filter((e) => e.label).map((e) => [e.from, e.label])), JSON.stringify([["DC", "no"], ["DC", "yes"]]));
  const ia = fcParse(IA);
  assert.equal(ia.groups.map((x) => x.id).join(), "Family,Provider");
  assert.equal(ia.nodes.find((n) => n.id === "PI").group, "Provider");
  assert.equal(ia.raw.length, 1);
});

test("write then parse gives the same diagram", () => {
  for (const src of [IA, FLOW]) {
    const g = fcParse(src);
    const again = fcParse(fcWrite(g));
    assert.deepEqual(shape(again), shape(g));
    assert.deepEqual(again.raw.map((r) => r.line), g.raw.map((r) => r.line));
  }
});

test("edits survive the round trip", () => {
  const g = fcParse(FLOW);
  g.nodes.find((n) => n.id === "S1").label = "Home (start)";
  g.nodes.push({ id: "N9", label: "Help", shape: ["[", "]"], quoted: false, group: null });
  g.edges.push({ from: "S1", to: "N9", label: "", arrow: "-->" });
  g.edges = g.edges.filter((e) => !(e.from === "NA"));
  const again = fcParse(fcWrite(g));
  assert.equal(again.nodes.find((n) => n.id === "S1").label, "Home (start)");
  assert.ok(again.edges.some((e) => e.from === "S1" && e.to === "N9"));
  assert.ok(!again.edges.some((e) => e.from === "NA"));
});

test("a line it does not understand is kept, not lost", () => {
  const g = fcParse("flowchart LR\n  A --> B\n  A & B --> C");
  assert.equal(g.raw.filter((r) => r.unparsed).length, 1);
  assert.match(fcWrite(g), /A & B --> C/);
});

test("layout places every card, cycles included, and keeps saved positions", () => {
  const g = fcParse(FLOW);
  const pos = fcLayout(g, { S1: { x: 500, y: 7 } });
  assert.equal(Object.keys(pos).length, g.nodes.length);
  assert.deepEqual({ ...pos.S1 }, { x: 500, y: 7 });
  assert.ok(pos.S2.y > pos.DC.y - 1000);
});

test("save replaces only that block and refuses a stale file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "canvas-"));
  fs.mkdirSync(path.join(dir, "Planning", "07-flows"), { recursive: true });
  const f = path.join(dir, "Planning", "07-flows", "01-book.md");
  fs.writeFileSync(f, `# Flow\n\nIntro.\n\n\`\`\`mermaid\n${FLOW}\n\`\`\`\n\n## States\n\n\`\`\`mermaid\nflowchart LR\n  X --> Y\n\`\`\`\n`);
  const c = planCanvas(dir, "07-flows/01-book.md");
  assert.equal(c.blocks.length, 2);
  const r = savePlanCanvas(dir, { file: "07-flows/01-book.md", block: 1, mermaid: "flowchart LR\n  X --> Y\n  Y --> Z", positions: { X: { x: 1, y: 2 } }, hash: c.hash });
  assert.equal(r.status, 200);
  const text = fs.readFileSync(f, "utf8");
  assert.match(text, /Y --> Z\n```\n$/);
  assert.ok(text.includes(FLOW) && text.includes("## States"));
  assert.deepEqual(planCanvas(dir, "07-flows/01-book.md").layout["1"], { X: { x: 1, y: 2 } });
  assert.equal(savePlanCanvas(dir, { file: "07-flows/01-book.md", block: 0, mermaid: "flowchart TD", hash: c.hash }).status, 409);
});
