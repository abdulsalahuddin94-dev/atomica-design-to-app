// The design gate for screens (.claude/hooks/design_gate.cjs), run through the real hooks on a temporary project.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HOOKS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", ".claude", "hooks");

function setup({ installed = true, role = "screens" } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-gate-"));
  fs.cpSync(HOOKS, path.join(root, ".claude", "hooks"), { recursive: true });
  const project = path.join(root, "My Projects", "Demo");
  const put = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(project, rel)), { recursive: true });
    fs.writeFileSync(path.join(project, rel), text);
  };
  put("status.json", JSON.stringify({ figma: {
    design_system: { name: "Demo Design System", file_key: "DS1" },
    design_files: [{ name: "Demo", file_key: "SC1", role, figma_file_match: "Demo –" }] } }));
  put("Project_Brief.md", "| 2.1 | Greenfield / Brownfield | Greenfield |\n");
  const config = path.join(root, "config");
  fs.mkdirSync(path.join(config, "plugins"), { recursive: true });
  fs.writeFileSync(path.join(config, "plugins", "installed_plugins.json"), installed ? '{"impeccable@impeccable":[]}' : "{}");
  const run = (hook, args, input) => {
    const r = spawnSync(process.execPath, [path.join(root, ".claude", "hooks", hook), ...args], {
      input: JSON.stringify({ session_id: "s", cwd: root, ...input }), encoding: "utf8",
      env: { ...process.env, CLAUDE_CONFIG_DIR: config } });
    assert.equal(r.stderr, "");
    return r.stdout ? JSON.parse(r.stdout) : null;
  };
  return { root, project, put, run };
}

const SCRIPT = "const f = figma.createFrame(); f.name = 'Panel'; page.appendChild(f); return await DS.readBack([f]);";
const heredoc = (code) => `export FIGMA_FILE="Demo –"; cat > run.js <<'EOF'\n${code}\nEOF\nnode src/index.js eval -f "run.js"`;
const write = (code = SCRIPT) => ({ tool_name: "Bash", tool_input: { command: heredoc(code) } });
const skill = { tool_name: "Skill", tool_input: { skill: "impeccable:impeccable" } };
const ask = (question) => ({ tool_name: "AskUserQuestion", tool_input: { questions: [{ question, header: "Direction 1" }] } });
const reason = (r) => r?.hookSpecificOutput?.permissionDecisionReason || "";
const LINKS = [1, 2, 3, 4].map((n) => `- https://example.com/${n}`).join("\n");

function ready(t) {
  t.put("audits/2026-01-01-shape-home.md", "# Home\n## Shape\n");
  t.put("Inputs/Inspiration/references.md", LINKS);
  t.run("design_gate.cjs", ["mark"], skill);
}

test("a write without skill, plan and references is stopped, and names all three", () => {
  const t = setup();
  const r = reason(t.run("guard_figma.cjs", [], write()));
  assert.match(r, /Impeccable/);
  assert.match(r, /shape-<screen>/);
  assert.match(r, /references\.md has 0/);
});

test("the write passes once all three exist", () => {
  const t = setup();
  ready(t);
  assert.equal(t.run("guard_figma.cjs", [], write()), null);
});

test("a locked direction or a Skipped line needs no references", () => {
  const t = setup();
  ready(t);
  t.put("Inputs/Inspiration/references.md", "Skipped: the user has a brand book");
  assert.equal(t.run("guard_figma.cjs", [], write()), null);
  t.put("Inputs/Inspiration/references.md", "");
  assert.match(reason(t.run("guard_figma.cjs", [], write())), /references\.md/);
  t.put("Planning/08-direction.md", "# Direction\n\nStatus: Locked (user)\n");
  assert.equal(t.run("guard_figma.cjs", [], write()), null);
});

test("Impeccable is not asked for when it is not installed", () => {
  const t = setup({ installed: false });
  assert.doesNotMatch(reason(t.run("guard_figma.cjs", [], write())), /Load the Impeccable/);
});

test("small marked fixes, read-only scripts, DS files and unknown files pass", () => {
  const t = setup();
  assert.equal(t.run("guard_figma.cjs", [], write("// allow: design-gate rename one layer\n" + SCRIPT)), null);
  assert.equal(t.run("guard_figma.cjs", [], write("return figma.root.name;")), null);
  for (const name of ["Demo Design System", "Other"]) {
    const w = write();
    w.tool_input.command = w.tool_input.command.replace("Demo –", name);
    assert.equal(t.run("guard_figma.cjs", [], w), null);
  }
});

test("the approval question waits for a critique saved after the last write", () => {
  const t = setup();
  ready(t);
  assert.equal(t.run("design_gate.cjs", ["ask"], ask("Which direction should we keep?")), null);
  t.run("session_gate.cjs", ["mark"], write());
  assert.match(reason(t.run("design_gate.cjs", ["ask"], ask("Which direction should we keep?"))), /critique/);
  assert.equal(t.run("design_gate.cjs", ["ask"], ask("Where should the photos come from?")), null);
  assert.equal(t.run("session_gate.cjs", ["stop"], {}).decision, "block");
  assert.equal(t.run("session_gate.cjs", ["stop"], {}), null); // once per batch of writes
  const plan = path.join(t.project, "audits/2026-01-01-shape-home.md");
  fs.writeFileSync(plan, "# Home\n## Shape\n## Critique\nFixed.\n");
  const later = new Date(Date.now() + 1000);
  fs.utimesSync(plan, later, later);
  assert.equal(t.run("design_gate.cjs", ["ask"], ask("Approve this screen?")), null);
});

test("quality rules also read `eval -f` scripts written in the same command", () => {
  const t = setup();
  ready(t);
  assert.match(reason(t.run("guard_figma.cjs", [], write("const f = figma.createFrame(); f.name = 'Frame 12';"))), /layer-names/);
});
