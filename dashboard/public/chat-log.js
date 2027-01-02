// The chat log's scrolling and the project's earlier conversations above it (Abdul, 2027-01-02).
// Loaded before app.js; el, icon, api, markdown and lightbox come from there at run time.

// Keeps the log at its end whenever anything in it grows (streamed text, screenshots, tool steps, the wizard view), until
// the user scrolls up to read; back at the end it follows again. One place, so no new kind of content can forget to scroll.
function followLog(log, onChange = () => {}) {
  let on = true, last = 0;
  const gap = () => log.scrollHeight - log.scrollTop - log.clientHeight;
  const toEnd = () => { log.scrollTop = log.scrollHeight; last = log.scrollTop; };
  const changed = () => { if (on) toEnd(); onChange(); };
  log.addEventListener("scroll", () => {
    if (log.scrollTop < last - 1 && gap() > 8) on = false;
    else if (gap() < 40) on = true;
    last = log.scrollTop;
    onChange();
  }, { passive: true });
  // the wheel counts at once: while text streams, new content can land before the browser reports the scroll
  log.addEventListener("wheel", (ev) => { if (ev.deltaY < 0 && log.scrollTop > 0) { on = false; onChange(); } }, { passive: true });
  log.addEventListener("load", changed, true); // pictures get their height when they load
  const content = new MutationObserver(changed);
  content.observe(log, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden"] });
  const box = new ResizeObserver(changed); // the message box grows, the window is resized
  box.observe(log);
  return {
    get on() { return on; },
    pin() { on = true; toEnd(); onChange(); },
    stop() { content.disconnect(); box.disconnect(); },
  };
}

// The project's earlier conversations, oldest on top, read-only. The newest one loads at once, older ones when the user
// scrolls to the top (or presses the button). onFirst: called once when there is anything to show.
function earlierChats(log, { project, current, started, onFirst } = {}) {
  const list = el("div", { class: "past-list" });
  const more = el("button", { type: "button", class: "ghost sm past-more", hidden: true, onclick: () => load() }, icon("i-clock"), "Show the conversation before this");
  const box = el("section", { class: "past", "aria-label": "Earlier conversations of this project", hidden: true }, more, list);
  log.prepend(box);
  let before = null, busy = false, left = true;
  const day = (at) => new Date(at).toLocaleString([], { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  const sep = (text) => el("div", { class: "sys time-sep" }, text);
  function draw(events) {
    const nodes = [];
    let tools = null, shots = null;
    for (const e of events) {
      if (e.type !== "tool") tools = null;
      if (e.type !== "image") shots = null;
      const title = e.at ? new Date(e.at).toLocaleString() : null;
      if (e.type === "user") nodes.push(el("div", { class: "msg user", dir: "auto", title }, e.text, e.images.map((src) => el("img", { src, alt: "Attached image" }))));
      else if (e.type === "text") nodes.push(el("div", { class: "msg claude" + (e.agent === "gemini" ? " gemini" : ""), dir: "auto", title, html: markdown(e.text) }));
      else if (e.type === "question") nodes.push(el("div", { class: "qcard done", title }, el("div", { class: "q" }, el("h4", { dir: "auto" }, e.question)),
        el("div", { class: "picked" }, e.answer ? ["Your answer: ", el("b", { dir: "auto" }, e.answer)] : "Not answered")));
      else if (e.type === "image") {
        if (!shots) nodes.push(shots = el("div", { class: "shots" }));
        shots.append(el("figure", { class: "shot", onclick: () => lightbox(e.src) }, el("img", { src: e.src, alt: "Screenshot from Claude" })));
        shots.classList.toggle("compare", shots.children.length === 2);
      } else if (e.type === "tool") {
        if (!tools) {
          const steps = el("div", { class: "tools", hidden: true });
          const btn = el("button", { type: "button", class: "textbtn past-steps", "aria-expanded": "false", onclick: () => {
            steps.hidden = !steps.hidden; btn.setAttribute("aria-expanded", String(!steps.hidden));
          } });
          nodes.push(el("div", {}, btn, steps));
          tools = { btn, steps };
        }
        tools.steps.append(el("span", { class: "t", title: `${e.name} ${e.detail || ""}` }, el("b", {}, e.name), e.detail ? ` ${e.detail}` : ""));
        const n = tools.steps.children.length;
        tools.btn.textContent = `${n} step${n > 1 ? "s" : ""}`;
      }
    }
    return nodes;
  }
  async function load() {
    if (busy || !left || !project) return;
    busy = true; more.disabled = true;
    try {
      const q = new URLSearchParams({ project });
      if (current) q.set("current", current);
      if (started) q.set("started", String(started));
      if (before) q.set("before", before);
      const r = await api(`/api/history?${q}`);
      if (!box.isConnected) return;
      left = r.more;
      if (r.conversation) {
        const first = !before;
        before = r.conversation.claudeSessionId;
        // keep the line the user is reading where it is while older messages go in above it
        const mark = first ? box.nextElementSibling : list.firstElementChild;
        const y = mark?.getBoundingClientRect().top;
        if (first) list.append(sep(current || started ? "This conversation starts here" : "A new conversation starts here"));
        list.prepend(sep(day(r.conversation.started)), ...draw(r.conversation.events));
        box.hidden = false;
        if (mark && log.scrollTop + log.clientHeight < log.scrollHeight - 1) log.scrollTop += mark.getBoundingClientRect().top - y;
        if (first) onFirst?.();
      }
      more.hidden = !left;
    } catch { more.hidden = false; } // the button stays, so it can be tried again
    finally { busy = false; more.disabled = false; }
  }
  const onScroll = () => {
    if (!box.isConnected) { log.removeEventListener("scroll", onScroll); return; }
    if (before && log.scrollTop < 60 && log.scrollHeight - log.clientHeight > 200) load();
  };
  log.addEventListener("scroll", onScroll, { passive: true });
  return load();
}
