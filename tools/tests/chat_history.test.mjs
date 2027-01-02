// Earlier conversations above a new one (dashboard/chat-history.mjs; Abdul, 2027-01-02).
import test from "node:test";
import assert from "node:assert/strict";
import { keepRows, earlierRows, readableEvents } from "../../dashboard/chat-history.mjs";

const row = (id, started, project = "Sanad", more = {}) => ({ claudeSessionId: id, started, project, ...more });
const rows = [row("d", 4), row("c", 3), row("other", 2.5, "Beta"), row("b", 2, "Sanad", { hidden: true }), row("a", 1)];
const ids = (r) => r.map((x) => x.claudeSessionId);

test("only this project's earlier conversations, newest first, without the open and removed ones", () => {
  assert.deepEqual(ids(earlierRows(rows, { project: "Sanad", current: "d" })), ["c", "a"]);
  assert.deepEqual(ids(earlierRows(rows, { project: "Sanad", current: "c" })), ["a"]);
  assert.deepEqual(ids(earlierRows(rows, { project: "Sanad", current: "d", before: "c" })), ["a"]);
});

test("a conversation with no Claude session yet uses its start time; no project means nothing", () => {
  assert.deepEqual(ids(earlierRows(rows, { project: "Sanad", currentStarted: 5 })), ["d", "c", "a"]);
  assert.deepEqual(earlierRows(rows, { current: "d" }), []);
});

test("project conversations are kept for good, the others keep the newest", () => {
  const many = [...Array(60)].map((_, i) => row(`p${i}`, i)).concat([...Array(60)].map((_, i) => row(`n${i}`, i, null)));
  const kept = keepRows(many, 40);
  assert.equal(kept.filter((r) => r.project).length, 60);
  assert.equal(kept.filter((r) => !r.project).length, 40);
});

test("messages, steps and answers are readable; the dashboard's own prompt is not shown", () => {
  const ev = readableEvents([
    { type: "user", text: "AUTO start" }, { type: "tool", name: "Read", detail: "x" }, { type: "text", text: "Hi" },
    { type: "question", requestId: "1", questions: [{ question: "Go on?" }] }, { type: "answered", requestId: "1", answers: { "Go on?": "Yes" } },
    { type: "question", requestId: "2", questions: [{ question: "Left open?" }] }, { type: "limit" }, { type: "user", text: "typed" },
  ], (t) => t.startsWith("AUTO"));
  assert.deepEqual(ev.map((e) => e.type), ["tool", "text", "question", "question", "user"]);
  assert.equal(ev[2].answer, "Yes");
  assert.equal(ev[3].answer, "");
  assert.deepEqual(readableEvents([{ type: "tool", name: "Read" }]), []);
});
