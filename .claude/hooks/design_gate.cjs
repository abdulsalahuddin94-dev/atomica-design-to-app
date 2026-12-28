// Design quality gate for screens (Abdul, 2026-12-28: screens were built without the design skills and
// without references, and looked generic). Works for any project with a registered Design file; files that
// belong to no project (quick mode), DS files and Code to Design (fidelity gate) are not checked.
//
//   beforeWrite()              called by guard_figma.cjs before a write to a project's Design file. Needs:
//                              - Impeccable loaded in this session (only when the plugin is installed);
//                              - a design plan: <project>/audits/*shape*.md;
//                              - Greenfield, direction not locked yet: Inputs/Inspiration/references.md
//                                with 4 or more links, or a line "Skipped: <the user's reason>".
//   node design_gate.cjs mark  PostToolUse on Skill: remembers that Impeccable was loaded.
//   node design_gate.cjs ask   PreToolUse on AskUserQuestion: a direction or screen is not shown for
//                              approval until a "## Critique" section was saved after the last write.
//
// A small fix that is not design work starts its script with `// allow: design-gate <reason>`.
// State: .claude/.state/session-<id>.json, shared with session_gate.cjs.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { readInput } = require("./_common.cjs");

const STATE = path.join(__dirname, "..", ".state");
const MIN_REFERENCES = 4;
const APPROVAL = /which direction|lock this (design )?direction|approve (this|the) (screen|direction)|is this (screen|direction) approved/i;
const ALLOW = /\/\/\s*allow:\s*design-gate\s+\S/i;

const read = (p) => { try { return fs.readFileSync(p, "utf8"); } catch (e) { return ""; } };
const stateFile = (id) => path.join(STATE, `session-${String(id || "default")}.json`);
function load(id) { try { return JSON.parse(read(stateFile(id))) || {}; } catch (e) { return {}; } }
function save(id, s) {
  fs.mkdirSync(STATE, { recursive: true });
  fs.writeFileSync(stateFile(id), JSON.stringify(s), "utf8");
}

function impeccableInstalled() {
  const home = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");
  return /"impeccable@/.test(read(path.join(home, "plugins", "installed_plugins.json"))) ||
    fs.existsSync(path.join(home, "skills", "impeccable", "SKILL.md"));
}

function plans(folder) {
  const dir = path.join(folder, "audits");
  let files = [];
  try { files = fs.readdirSync(dir); } catch (e) { return []; }
  return files.filter((f) => /shape/i.test(f) && /\.md$/i.test(f)).map((f) => path.join(dir, f));
}

// Writes this gate looks at: a project's Design file, not Code to Design, not a marked small fix.
const applies = (project, code) => !!project && project.role === "screens" && !project.codeToDesign && !ALLOW.test(code);

// Returns the reason to stop the script, or null.
function beforeWrite(project, code, sessionId) {
  if (!applies(project, code)) return null;
  const missing = [];
  if (impeccableInstalled() && !(load(sessionId).design || {}).impeccable) {
    missing.push("Load the Impeccable skill (Skill tool: impeccable:impeccable) and plan the screen with `shape`.");
  }
  if (!plans(project.folder).length) {
    missing.push("Save the design plan as audits/<date>-shape-<screen>.md in the project folder.");
  }
  const greenfield = /^\|\s*2\.1\s*\|.*\|\s*Greenfield/im.test(read(path.join(project.folder, "Project_Brief.md")));
  const locked = /^Status:\s*\**\s*Locked/im.test(read(path.join(project.folder, "Planning", "08-direction.md")));
  if (greenfield && !locked) {
    const refs = read(path.join(project.folder, "Inputs", "Inspiration", "references.md"));
    const links = new Set(refs.match(/https?:\/\/[^\s)|>\]]+/g) || []).size;
    if (links < MIN_REFERENCES && !/^Skipped:\s*\S/im.test(refs)) {
      missing.push(`Find references first (screens.md 7e step 0b.1b): Inputs/Inspiration/references.md has ${links} link(s), ` +
        `it needs ${MIN_REFERENCES} or more real products, or a "Skipped: <reason>" line when the user skips it.`);
    }
  }
  if (!missing.length) return null;
  return "Atomica design gate stopped this write to the Design file:\n- " + missing.join("\n- ") +
    "\nThen run the script again. Only for a small fix that is not design work, start the script with " +
    "`// allow: design-gate <reason>`.";
}

// Folders whose screens changed after the last saved critique.
function uncritiqued(s) {
  const w = (s.design || {}).writes || {};
  return Object.keys(w).filter((folder) => !plans(folder).some((p) => {
    try { return fs.statSync(p).mtimeMs >= w[folder] && /^#+\s*Critique/im.test(read(p)); } catch (e) { return false; }
  }));
}

const CRITIQUE = (folders) =>
  `Screens changed in ${folders.map((f) => path.basename(f)).join(", ")} and no critique was saved after the last change. ` +
  "Capture the screen, run Impeccable `critique` and `polish` on the capture, fix what it finds, then write the result " +
  "under \"## Critique\" in the screen's audits/*shape*.md (Design_System_Intake_Skill/steps/screens.md 7e).";

function main() {
  const mode = process.argv[2] || "";
  const data = readInput() || {};
  const ti = data.tool_input || {};
  if (mode === "mark") {
    if (!/impeccable/i.test(String(ti.skill || ""))) return 0;
    const s = load(data.session_id);
    s.design = Object.assign({}, s.design, { impeccable: Date.now() });
    save(data.session_id, s);
  }
  if (mode === "ask") {
    if (!(ti.questions || []).some((q) => APPROVAL.test(String(q.question || "")))) return 0;
    const open = uncritiqued(load(data.session_id));
    if (open.length) {
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse",
        permissionDecision: "deny", permissionDecisionReason: "Atomica design gate: " + CRITIQUE(open) } }) + "\n");
    }
  }
  return 0;
}

module.exports = { applies, beforeWrite, uncritiqued, CRITIQUE };

if (/design_gate\.cjs$/.test(process.argv[1] || "")) {
  try { process.exitCode = main(); } catch (e) { process.exitCode = 0; }
}
