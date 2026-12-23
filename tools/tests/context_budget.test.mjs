import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const { measure, importsOf, DEFAULT_MAX } = createRequire(import.meta.url)("../context_budget.cjs");
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("the repo's own rule files are inside the budget, complete and indexed", () => {
  const r = measure(repo);
  assert.deepEqual(r.missing, []);
  assert.deepEqual(r.unlisted, []);
  assert.ok(r.tokens <= DEFAULT_MAX, `about ${r.tokens} tokens`);
  assert.ok(!r.files.some((f) => f.file === "memory/lessons.md"), "lessons.md is read on demand, not imported");
});

test("imports in code are ignored", () => {
  assert.deepEqual(importsOf("@a.md\nuse `@b.md` here\n```\n@c.md\n```\nsee @d/e.md"), ["a.md", "d/e.md"]);
});

test("nested imports count, missing imports and unlisted topics are reported", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "budget-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "memory/decisions"), { recursive: true });
  fs.writeFileSync(path.join(root, "CLAUDE.md"), "@memory/decisions.md\n");
  fs.writeFileSync(path.join(root, "memory/decisions.md"), "`one.md`\n@gone.md\n");
  fs.writeFileSync(path.join(root, "memory/decisions/one.md"), "x");
  fs.writeFileSync(path.join(root, "memory/decisions/two.md"), "x");
  const r = measure(root);
  assert.equal(r.files.length, 2);
  assert.deepEqual(r.missing, ["memory/gone.md"]);
  assert.deepEqual(r.unlisted, ["two.md"]);
});
