// Research page (dashboard/project-api.mjs): Discover's Research/ files as tabs, evidence counts and sources (Abdul, 2026-12-23).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { researchState, researchFile } from "../../dashboard/project-api.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "research-"));
fs.mkdirSync(path.join(dir, "Research"), { recursive: true });
fs.mkdirSync(path.join(dir, "Inputs", "Research"), { recursive: true });
const w = (f, t) => fs.writeFileSync(path.join(dir, f), t);
w("Research/04-users.md", "# Users\n\n## Personas\n### 1. The organiser (adult child) [A]\n- **Goal:** book [S1][A]\n");
w("Research/00-direction.md", "# Direction\n\n| # | Product |\n|---|---|\n| M1 | Sanar |\n");
w("Research/01-secondary.md", "# Desk\n\n## Sources\n- [S1] MOH guide: https://moh.gov.sa\n");
w("Research/research.md", "# Summary\n");
w("Research/notes.txt", "not a research doc");
w("Inputs/Research/meeting.md", "notes");

test("tabs in Discover order, summary first", () => {
  const st = researchState(dir);
  assert.deepEqual(st.docs.map((d) => d.tab), ["Summary", "Direction", "Secondary", "Users"]);
  assert.deepEqual(st.docs.find((d) => d.tab === "Users").tags, { S: 1, A: 2 });
  assert.deepEqual(st.inputs.map((f) => f.name), ["meeting.md"]);
});

test("evidence tags name their source", () => {
  const { sources } = researchState(dir);
  assert.equal(sources.M1, "Sanar");
  assert.equal(sources.S1, "MOH guide: https://moh.gov.sa");
});

test("only Research/*.md opens", () => {
  assert.equal(researchFile(dir, "04-users.md").name, "04-users.md");
  assert.equal(researchFile(dir, "../Inputs/Research/meeting.md"), null);
  assert.equal(researchFile(dir, "notes.txt"), null);
});

test("no Research folder: empty, not an error", () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), "research-none-"));
  assert.equal(researchState(empty).exists, false);
});
