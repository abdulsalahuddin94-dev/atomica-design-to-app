#!/usr/bin/env node
// Size of the rule files Claude Code loads in every session: CLAUDE.md plus everything it imports with @path.
// Fails (exit 1) when they are over the budget, an import is missing, or a memory/decisions/ file has no row in the index.
// Tokens are an estimate (characters / 4); the exact number is in the first call of a session log.
//
//   node tools/context_budget.cjs [--root <folder>] [--max <tokens>] [--json]
const fs = require("fs");
const path = require("path");

const DEFAULT_MAX = 8000;

// Imports are ignored inside code spans and code fences, as Claude Code does.
function importsOf(text) {
  const plain = text.replace(/^```[\s\S]*?^```/gm, "").replace(/`[^`\n]*`/g, "");
  return [...plain.matchAll(/(?:^|\s)@([\w./~-]+\.md)\b/g)].map((m) => m[1]);
}

function measure(root, entry = "CLAUDE.md") {
  const files = [], missing = [], seen = new Set();
  (function load(file) {
    if (seen.has(file)) return;
    seen.add(file);
    if (!fs.existsSync(file)) { missing.push(path.relative(root, file).replace(/\\/g, "/")); return; }
    const text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    files.push({ file: path.relative(root, file).replace(/\\/g, "/"), tokens: Math.round([...text].length / 4) });
    for (const target of importsOf(text)) load(path.resolve(path.dirname(file), target));
  })(path.resolve(root, entry));

  const index = path.join(root, "memory", "decisions.md");
  const topics = path.join(root, "memory", "decisions");
  const indexText = fs.existsSync(index) ? fs.readFileSync(index, "utf8") : "";
  const names = fs.existsSync(topics) ? fs.readdirSync(topics).filter((f) => f.endsWith(".md")) : [];
  const unlisted = names.filter((f) => !indexText.includes("`" + f + "`"));
  return { files, missing, unlisted, tokens: files.reduce((sum, f) => sum + f.tokens, 0) };
}

module.exports = { measure, importsOf, DEFAULT_MAX };

if (require.main === module) {
  const args = process.argv.slice(2);
  const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const root = path.resolve(value("--root") || path.join(__dirname, ".."));
  const max = Number(value("--max") || DEFAULT_MAX);
  const result = measure(root);
  const problems = [
    ...(result.tokens > max ? [`over the budget: about ${result.tokens} tokens, the limit is ${max}. Move detail into memory/decisions/`] : []),
    ...result.missing.map((f) => `imported file is missing: ${f}`),
    ...result.unlisted.map((f) => `no row in memory/decisions.md for memory/decisions/${f}`),
  ];
  if (args.includes("--json")) console.log(JSON.stringify({ ...result, max, problems }));
  else {
    for (const f of result.files) console.log(`${String(f.tokens).padStart(6)}  ${f.file}`);
    console.log(`${String(result.tokens).padStart(6)}  total (estimate, limit ${max})`);
    for (const p of problems) console.log(`PROBLEM: ${p}`);
  }
  process.exitCode = problems.length ? 1 : 0;
}
