// Earlier conversations of a project, shown above a new one (Abdul, 2027-01-02). Pure functions; server.mjs does the I/O.

// Conversations on a project are kept for good (the chat shows them above every new one); others keep the newest `max`.
export function keepRows(rows, max = 40) {
  let loose = 0;
  return rows.filter((r) => r.project || ++loose <= max);
}

// The project's other conversations, newest first. current: the open conversation (left out, with everything started
// after it); before: the oldest one already shown.
export function earlierRows(rows, { project, current, currentStarted, before } = {}) {
  if (!project) return [];
  const own = current && rows.find((r) => r.claudeSessionId === current);
  const shown = before && rows.find((r) => r.claudeSessionId === before);
  const limit = Math.min(own?.started ?? currentStarted ?? Infinity, shown?.started ?? Infinity);
  return rows
    .filter((r) => r.project === project && r.claudeSessionId && !r.hidden && r.claudeSessionId !== current && r.started < limit)
    .sort((a, b) => b.started - a.started);
}

// What is worth reading again: messages, screenshots, tool steps and answered questions. isAuto: the dashboard's own
// start prompts, which the user never typed.
export function readableEvents(events, isAuto = () => false) {
  const answers = new Map();
  for (const e of events) if (e.type === "answered") answers.set(e.requestId, e);
  const out = [];
  for (const e of events) {
    if (e.type === "user" && (e.images?.length || (e.text && !isAuto(e.text)))) out.push({ type: "user", text: isAuto(e.text || "") ? "" : e.text, images: e.images || [], at: e.at });
    else if (e.type === "text" && e.text) out.push({ type: "text", text: e.text, agent: e.agent, at: e.at });
    else if (e.type === "image") out.push({ type: "image", src: e.src, at: e.at });
    else if (e.type === "tool") out.push({ type: "tool", name: e.name, detail: e.detail, at: e.at });
    else if (e.type === "question") {
      const a = answers.get(e.requestId);
      for (const q of e.questions || []) out.push({ type: "question", question: q.question, answer: a && !a.cancel ? a.answers?.[q.question] || "" : "", at: e.at });
    }
  }
  return out.some((e) => e.type !== "tool") ? out : [];
}
