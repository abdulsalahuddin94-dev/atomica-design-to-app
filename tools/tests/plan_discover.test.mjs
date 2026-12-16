// Plan page (dashboard/project-api.mjs): Discover's files show under the right steps (Abdul, 2026-12-16).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { planState, planFile } from "../../dashboard/project-api.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "plan-"));
fs.mkdirSync(path.join(dir, "Planning", "07-flows"), { recursive: true });
fs.writeFileSync(path.join(dir, "Planning", "06-ia.md"), "# Sanad - IA\n\nStatus: Ready for review.\n\n```mermaid\nflowchart TD\n A-->B\n```\n");
fs.writeFileSync(path.join(dir, "Planning", "06-usability.md"), "---\nstatus: draft\n---\n# Usability\n");
fs.writeFileSync(path.join(dir, "Planning", "07-flows", "01-book.md"), "# Flow 1: Book\n\nStatus: Approved 2026-11-25.\n");

test("06-ia.md shows under Information architecture, not Usability pre-check", () => {
  const st = planState(dir);
  const ia = st.steps.find((s) => s.no === "02");
  assert.deepEqual(ia.docs.map((d) => d.file), ["06-ia.md"]);
  assert.equal(ia.docs[0].status, "waiting");
  assert.deepEqual(st.steps.find((s) => s.no === "06").docs.map((d) => d.file), ["06-usability.md"]);
});

test("07-flows files show under Flows and open", () => {
  const flows = planState(dir).steps.find((s) => s.no === "03");
  assert.deepEqual(flows.docs.map((d) => d.file), ["07-flows/01-book.md"]);
  assert.equal(flows.docs[0].status, "done");
  assert.equal(planFile(dir, "07-flows/01-book.md").name, "07-flows/01-book.md");
  assert.equal(planFile(dir, "07-flows/../06-ia.md"), null);
  assert.equal(planFile(dir, "../secrets.md"), null);
});
