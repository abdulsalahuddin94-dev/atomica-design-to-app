// Canvas for Planning diagrams (Plan page: the IA sitemap and each user flow). It reads the ```mermaid flowchart in
// the .md file, shows it as cards and arrows you can drag, add, rename, connect and delete, and Save writes the
// flowchart back into the same block (the server refuses when the file changed meanwhile). The file stays the
// source: Claude's edits show up here on their own, and "Ask Claude to update the file" brings the text around the
// diagram in line with what you changed. Parser and writer are pure (tested in tools/tests/flow_canvas.test.mjs);
// the UI part uses app.js helpers (el, api, icon, toast, askText, start, showError).
"use strict";

// ---------- Mermaid flowchart: parse and write (a subset: nodes, edges, subgraphs; anything else is kept as is) ----------
const FC_SHAPES = [["[[", "]]"], ["[(", ")]"], ["((", "))"], ["([", "])"], ["{{", "}}"], ["[/", "/]"], ["[\\", "\\]"], ["[", "]"], ["{", "}"], ["(", ")"], [">", "]"]];
const FC_ARROWS = /^(<-->|<==>|-\.->|==>|-->|---|===|--o|--x|-\.-)/;
const FC_TEXT_ARROWS = [/^--\s+(.+?)\s+(-->|---)/, /^==\s+(.+?)\s+(==>|===)/, /^-\.\s*(.+?)\s*(\.->|\.-)/];

function fcParse(src) {
  const g = { dir: "TD", header: "flowchart TD", nodes: [], edges: [], groups: [], raw: [] };
  const byId = new Map();
  const stack = [];
  const touch = (id, label, shape, quoted) => {
    let n = byId.get(id);
    if (!n) { n = { id, label: id, shape: ["[", "]"], quoted: false, group: stack.length ? stack[stack.length - 1].id : null, labelled: false }; byId.set(id, n); g.nodes.push(n); }
    if (label != null && !n.labelled) { n.label = label; n.shape = shape; n.quoted = quoted; n.labelled = true; }
    return n;
  };
  const lines = String(src).replace(/\r/g, "").split("\n");
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    let m;
    if ((m = t.match(/^(flowchart|graph)\s+(TD|TB|BT|LR|RL)\b/i))) { g.dir = m[2].toUpperCase(); g.header = t; continue; }
    if (/^(flowchart|graph)\s*$/i.test(t)) { g.header = t; continue; }
    if ((m = t.match(/^subgraph\s+(.+)$/))) {
      const rest = m[1].trim();
      const idm = rest.match(/^([\w-]+)\s*\[\s*"?(.*?)"?\s*\]$/);
      const id = idm ? idm[1] : rest.replace(/^"|"$/g, "");
      const grp = { id, title: idm ? idm[2] : id, header: t };
      g.groups.push(grp); stack.push(grp); continue;
    }
    if (t === "end") { stack.pop(); continue; }
    if (/^(%%|classDef\b|class\b|style\b|linkStyle\b|click\b|direction\b)/.test(t)) { g.raw.push({ line: t, group: stack.length ? stack[stack.length - 1].id : null }); continue; }
    const r = fcStatement(t);
    if (!r) { g.raw.push({ line: t, group: stack.length ? stack[stack.length - 1].id : null, unparsed: true }); continue; }
    const ids = r.nodes.map((x) => touch(x.id, x.label, x.shape, x.quoted).id);
    r.edges.forEach((e, i) => g.edges.push({ from: ids[i], to: ids[i + 1], label: e.label, arrow: e.arrow }));
  }
  for (const n of g.nodes) delete n.labelled;
  return g;
}
// One statement: a node, or a chain "A[..] --> B -->|x| C". Returns null when it is not that (kept as raw text).
function fcStatement(t) {
  let i = 0;
  const nodes = [], edges = [];
  const ws = () => { while (t[i] === " " || t[i] === "\t") i++; };
  const node = () => {
    ws();
    const idm = t.slice(i).match(/^[\w.-]*\w/);
    if (!idm) return null;
    i += idm[0].length;
    for (const [open, close] of FC_SHAPES) {
      if (!t.startsWith(open, i)) continue;
      let j = i + open.length, label, quoted = false;
      if (t[j] === '"') { const q = t.indexOf('"', j + 1); if (q < 0) return null; label = t.slice(j + 1, q); quoted = true; j = q + 1; if (!t.startsWith(close, j)) return null; }
      else { const c = t.indexOf(close, j); if (c < 0) return null; label = t.slice(j, c); j = c; }
      i = j + close.length;
      return { id: idm[0], label: label.replace(/#quot;/g, '"'), shape: [open, close], quoted };
    }
    return { id: idm[0], label: null };
  };
  const edge = () => {
    ws();
    const rest = t.slice(i);
    for (const re of FC_TEXT_ARROWS) { const m = rest.match(re); if (m) { i += m[0].length; return { label: m[1].replace(/^"|"$/g, ""), arrow: m[2] === ".->" ? "-.->" : m[2] === ".-" ? "-.-" : m[2] }; } }
    const m = rest.match(FC_ARROWS);
    if (!m) return null;
    i += m[0].length;
    ws();
    let label = "";
    if (t[i] === "|") { const c = t.indexOf("|", i + 1); if (c < 0) return null; label = t.slice(i + 1, c).replace(/^"|"$/g, ""); i = c + 1; }
    return { label, arrow: m[1] };
  };
  const first = node();
  if (!first) return null;
  nodes.push(first);
  for (;;) {
    ws();
    if (i >= t.length || t[i] === ";") break;
    const e = edge();
    if (!e) return null;
    const n = node();
    if (!n) return null;
    edges.push(e); nodes.push(n);
  }
  ws();
  if (t[i] === ";") i++;
  ws();
  return i >= t.length ? { nodes, edges } : null;
}
function fcLabel(n) {
  const needsQuote = n.quoted || /[()[\]{}<>|#;"]/.test(n.label) || /^\s|\s$/.test(n.label);
  const text = n.label.replace(/"/g, "#quot;");
  return `${n.shape[0]}${needsQuote ? `"${text}"` : text}${n.shape[1]}`;
}
function fcWrite(g) {
  const out = [g.header || `flowchart ${g.dir}`];
  const def = (n, pad) => out.push(`${pad}${n.id}${fcLabel(n)}`);
  for (const grp of g.groups) {
    out.push(`  ${grp.header}`);
    for (const n of g.nodes.filter((x) => x.group === grp.id)) def(n, "    ");
    for (const r of g.raw.filter((x) => x.group === grp.id)) out.push(`    ${r.line}`);
    out.push("  end");
  }
  for (const n of g.nodes.filter((x) => !x.group || !g.groups.some((y) => y.id === x.group))) def(n, "  ");
  for (const e of g.edges) {
    const arrow = e.arrow || "-->";
    out.push(`  ${e.from} ${arrow}${e.label ? `|${e.label.replace(/\|/g, "/")}|` : ""} ${e.to}`);
  }
  for (const r of g.raw.filter((x) => !x.group || !g.groups.some((y) => y.id === x.group))) out.push(`  ${r.line}`);
  return out.join("\n");
}

// ---------- layout: layers by longest path (back edges ignored), groups side by side ----------
const FC_W = 180, FC_H = 56, FC_GX = 36, FC_GY = 64, FC_PAD = 40, FC_GROUP_GAP = 80, FC_GROUP_HEAD = 34;
function fcLayout(g, keep = {}) {
  const horizontal = g.dir === "LR" || g.dir === "RL";
  const pos = {};
  const groupIds = [...g.groups.map((x) => x.id), null];
  let offset = FC_PAD;
  for (const gid of groupIds) {
    const members = g.nodes.filter((n) => (gid ? n.group === gid : !n.group || !g.groups.some((y) => y.id === n.group)));
    if (!members.length) continue;
    const ids = new Set(members.map((n) => n.id));
    const out = new Map(members.map((n) => [n.id, []]));
    for (const e of g.edges) if (ids.has(e.from) && ids.has(e.to) && e.from !== e.to) out.get(e.from).push(e.to);
    // drop back edges with a DFS, then longest path from the sources
    const color = new Map(), fwd = new Map(members.map((n) => [n.id, []]));
    const visit = (u) => { color.set(u, 1); for (const v of out.get(u)) { if (color.get(v) === 1) continue; fwd.get(u).push(v); if (!color.get(v)) visit(v); } color.set(u, 2); };
    const indeg = new Map(members.map((n) => [n.id, 0]));
    for (const [, vs] of out) for (const v of vs) indeg.set(v, indeg.get(v) + 1);
    for (const n of members) if (!indeg.get(n.id) && !color.get(n.id)) visit(n.id);
    for (const n of members) if (!color.get(n.id)) visit(n.id);
    const rank = new Map(members.map((n) => [n.id, 0]));
    for (let pass = 0; pass < members.length; pass++) {
      let changed = false;
      for (const [u, vs] of fwd) for (const v of vs) if (rank.get(v) < rank.get(u) + 1) { rank.set(v, rank.get(u) + 1); changed = true; }
      if (!changed) break;
    }
    const layers = [];
    for (const n of members) (layers[rank.get(n.id)] ||= []).push(n.id);
    const widest = Math.max(...layers.map((l) => (l ? l.length : 0)));
    layers.forEach((layer, r) => (layer || []).forEach((id, k) => {
      const across = k * (FC_W + FC_GX) + ((widest - layer.length) * (FC_W + FC_GX)) / 2;
      const along = r * (FC_H + FC_GY) + (gid ? FC_GROUP_HEAD : 0);
      pos[id] = horizontal ? { x: FC_PAD + along * 1.6, y: offset + across * 0.45 } : { x: offset + across, y: FC_PAD + along };
    }));
    offset += (horizontal ? widest * (FC_H + FC_GX) : widest * (FC_W + FC_GX) - FC_GX) + FC_GROUP_GAP;
  }
  for (const [id, p] of Object.entries(keep)) if (pos[id] && p && Number.isFinite(p.x) && Number.isFinite(p.y)) pos[id] = { x: p.x, y: p.y };
  return pos;
}

if (typeof globalThis !== "undefined") Object.assign(globalThis, { fcParse, fcWrite, fcLayout });

// ---------- the canvas dialog ----------
// openCanvas(project, file, block, onSaved): `block` is the n-th ```mermaid block of the Planning file.
async function openCanvas(p, file, block, onSaved) {
  const enc = encodeURIComponent(p.name);
  const url = `/api/project/${enc}/plan-canvas?f=${encodeURIComponent(file)}`;
  let data;
  try { data = await api(url); } catch (e) { showError(e); return; }
  if (data.blocks[block] == null) { toast("That diagram is no longer in the file."); return; }

  let g, pos, hash = data.hash, dirty = false, sel = null, original;
  const load = (d, keepPos) => {
    g = fcParse(d.blocks[block]);
    original = JSON.parse(JSON.stringify({ nodes: g.nodes, edges: g.edges }));
    pos = fcLayout(g, { ...(d.layout?.[block] || {}), ...(keepPos || {}) });
    hash = d.hash;
  };
  load(data);

  const dlg = el("dialog", { class: "canvas-dlg", "aria-label": `Edit diagram: ${file}` });
  const status = el("span", { class: "cv-status muted small", role: "status" });
  const banner = el("div", { class: "cv-banner", hidden: true });
  const board = el("div", { class: "cv-board" });
  const area = el("div", { class: "cv-area" }, board);
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "cv-edges");
  svg.innerHTML = `<defs><marker id="cv-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs>`;
  const delBtn = el("button", { type: "button", class: "ghost sm", disabled: true, onclick: () => removeSelected() }, icon("i-trash"), "Delete");
  const saveBtn = el("button", { type: "button", class: "primary sm", disabled: true, onclick: () => save() }, icon("i-check"), "Save");
  const unparsed = g.raw.filter((r) => r.unparsed).length;
  dlg.append(
    el("header", { class: "cv-head" },
      el("div", { class: "cv-title" }, el("b", {}, `${file} · diagram ${block + 1}`), status),
      el("div", { class: "cv-tools" },
        el("button", { type: "button", class: "ghost sm", onclick: () => addNode(["[", "]"]) }, icon("i-plus"), "Add screen"),
        el("button", { type: "button", class: "ghost sm", onclick: () => addNode(["{", "}"]) }, icon("i-plus"), "Add decision"),
        delBtn,
        el("button", { type: "button", class: "ghost sm", title: "Lay the cards out again from the arrows", onclick: () => { pos = fcLayout(g); setDirty(); draw(); } }, icon("i-grid"), "Tidy up"),
        el("button", { type: "button", class: "ghost sm", onclick: () => close() }, "Close"),
        saveBtn)),
    el("p", { class: "cv-help muted small" }, "Drag a card to move it. Drag the dot on a card onto another card to connect them, or onto empty space to add a connected card. Double-click a card or an arrow to rename it. Select one and press Delete to remove it.",
      unparsed ? el("span", {}, ` ${unparsed} line${unparsed > 1 ? "s" : ""} the canvas cannot edit stay as they are.`) : null),
    banner, area);
  document.body.append(dlg);
  dlg.showModal();
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });

  function setDirty(on = true) { dirty = on; saveBtn.disabled = !on; status.textContent = on ? "Unsaved changes" : status.textContent; }
  // Selection only changes classes (no redraw), so a double-click still lands on the same card or arrow.
  function select(s) {
    sel = s; delBtn.disabled = !s;
    board.querySelectorAll(".cv-node").forEach((c) => c.classList.toggle("on", s?.type === "node" && s.id === c.dataset.id));
    svg.querySelectorAll("g.e").forEach((x) => x.classList.toggle("on", s?.type === "edge" && String(s.k) === x.dataset.k));
  }
  const node = (id) => g.nodes.find((n) => n.id === id);
  const newId = () => { let k = g.nodes.length + 1; while (node(`N${k}`)) k++; return `N${k}`; };
  const isDecision = (n) => n.shape[0] === "{";

  function draw() {
    let w = 0, h = 0;
    for (const n of g.nodes) { const q = pos[n.id] || (pos[n.id] = { x: FC_PAD, y: FC_PAD }); w = Math.max(w, q.x + FC_W + FC_PAD); h = Math.max(h, q.y + FC_H + FC_PAD); }
    board.style.width = `${Math.max(w, area.clientWidth)}px`; board.style.height = `${Math.max(h, area.clientHeight)}px`;
    svg.setAttribute("width", board.style.width.replace("px", "")); svg.setAttribute("height", board.style.height.replace("px", ""));
    const kids = [svg];
    // groups behind the cards
    for (const grp of g.groups) {
      const ms = g.nodes.filter((n) => n.group === grp.id).map((n) => pos[n.id]);
      if (!ms.length) continue;
      const x0 = Math.min(...ms.map((q) => q.x)) - 16, y0 = Math.min(...ms.map((q) => q.y)) - FC_GROUP_HEAD, x1 = Math.max(...ms.map((q) => q.x)) + FC_W + 16, y1 = Math.max(...ms.map((q) => q.y)) + FC_H + 16;
      kids.push(el("div", { class: "cv-group", style: `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px` }, el("span", {}, grp.title)));
    }
    for (const n of g.nodes) {
      const q = pos[n.id];
      const card = el("div", { class: `cv-node${isDecision(n) ? " decision" : ""}${sel?.type === "node" && sel.id === n.id ? " on" : ""}`, "data-id": n.id, tabindex: "0", style: `left:${q.x}px;top:${q.y}px;width:${FC_W}px;height:${FC_H}px`, title: n.id },
        el("span", { class: "lbl", dir: "auto" }, n.label),
        el("span", { class: "handle", title: "Drag onto another card to connect" }));
      card.addEventListener("pointerdown", (e) => (e.target.classList.contains("handle") ? connectFrom(e, n) : dragNode(e, n, card)));
      card.addEventListener("dblclick", () => rename(n));
      kids.push(card);
    }
    board.replaceChildren(...kids);
    drawEdges();
  }
  // where the line from a card's center toward (tx, ty) leaves its box
  function exit(q, tx, ty) {
    const cx = q.x + FC_W / 2, cy = q.y + FC_H / 2, dx = tx - cx, dy = ty - cy;
    if (!dx && !dy) return { x: cx, y: cy };
    const s = Math.min(Math.abs((FC_W / 2 + 4) / (dx || 1e-9)), Math.abs((FC_H / 2 + 4) / (dy || 1e-9)));
    return { x: cx + dx * s, y: cy + dy * s };
  }
  function drawEdges(temp) {
    [...svg.querySelectorAll("g.e, line.temp")].forEach((x) => x.remove());
    g.edges.forEach((e, k) => {
      const a = pos[e.from], b = pos[e.to];
      if (!a || !b) return;
      const p1 = exit(a, b.x + FC_W / 2, b.y + FC_H / 2), p2 = exit(b, a.x + FC_W / 2, a.y + FC_H / 2);
      const on = sel?.type === "edge" && sel.k === k;
      const grp = document.createElementNS(svgNS, "g");
      grp.setAttribute("class", `e${on ? " on" : ""}${e.arrow && e.arrow.includes(".") ? " dotted" : ""}`);
      grp.dataset.k = String(k);
      const d = `M${p1.x},${p1.y} L${p2.x},${p2.y}`;
      grp.innerHTML = `<path class="hit" d="${d}"/><path class="ln" d="${d}" ${e.arrow === "---" || e.arrow === "===" ? "" : 'marker-end="url(#cv-arrow)"'}/>`;
      if (e.label) {
        const tx = document.createElementNS(svgNS, "text");
        tx.setAttribute("x", (p1.x + p2.x) / 2); tx.setAttribute("y", (p1.y + p2.y) / 2 - 4); tx.setAttribute("text-anchor", "middle");
        tx.textContent = e.label;
        grp.append(tx);
      }
      grp.addEventListener("click", (ev) => { ev.stopPropagation(); select({ type: "edge", k }); });
      grp.addEventListener("dblclick", (ev) => { ev.stopPropagation(); relabel(e); });
      svg.append(grp);
    });
    if (temp) {
      const l = document.createElementNS(svgNS, "line");
      l.setAttribute("class", "temp");
      Object.entries(temp).forEach(([k, v]) => l.setAttribute(k, v));
      svg.append(l);
    }
  }
  const point = (e) => { const r = board.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function dragNode(e, n, card) {
    if (e.button !== 0) return;
    e.preventDefault();
    const start = point(e), q0 = { ...pos[n.id] };
    let moved = false;
    card.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const p = point(ev);
      if (!moved && Math.hypot(p.x - start.x, p.y - start.y) < 3) return;
      moved = true;
      pos[n.id] = { x: Math.max(0, Math.round(q0.x + p.x - start.x)), y: Math.max(0, Math.round(q0.y + p.y - start.y)) };
      card.style.left = `${pos[n.id].x}px`; card.style.top = `${pos[n.id].y}px`;
      drawEdges();
    };
    const up = () => {
      card.removeEventListener("pointermove", move); card.removeEventListener("pointerup", up);
      if (moved) { setDirty(); draw(); } else select({ type: "node", id: n.id });
    };
    card.addEventListener("pointermove", move); card.addEventListener("pointerup", up);
  }
  function connectFrom(e, n) {
    e.preventDefault(); e.stopPropagation();
    const a = pos[n.id], cx = a.x + FC_W / 2, cy = a.y + FC_H / 2;
    const move = (ev) => { const p = point(ev); drawEdges({ x1: cx, y1: cy, x2: p.x, y2: p.y }); };
    const up = async (ev) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      drawEdges();
      const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".cv-node");
      if (target && target.dataset.id !== n.id) {
        if (!g.edges.some((x) => x.from === n.id && x.to === target.dataset.id)) { g.edges.push({ from: n.id, to: target.dataset.id, label: isDecision(n) ? (await askText({ title: "Arrow label", help: "Optional, e.g. yes / no for a decision. Leave empty for none.", okLabel: "Add", allowEmpty: true })) || "" : "", arrow: "-->" }); setDirty(); draw(); }
      } else if (!target && board.contains(document.elementFromPoint(ev.clientX, ev.clientY))) {
        const p = point(ev);
        addNode(["[", "]"], { from: n, at: { x: Math.round(p.x - FC_W / 2), y: Math.round(p.y - FC_H / 2) } });
      }
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  }
  async function addNode(shape, { from, at } = {}) {
    const decision = shape[0] === "{";
    const label = await askText({ title: decision ? "Add a decision" : "Add a screen", help: decision ? "The question the flow asks here, e.g. Signed in?" : "The screen or step name, e.g. Choose date and time.", okLabel: "Add" });
    if (!label) return;
    const base = from || (sel?.type === "node" ? node(sel.id) : null);
    const n = { id: newId(), label, shape, quoted: false, group: base ? base.group : null };
    g.nodes.push(n);
    if (at) pos[n.id] = at;
    else if (base) { const q = pos[base.id]; pos[n.id] = g.dir === "LR" ? { x: q.x + FC_W + 60, y: q.y } : { x: q.x, y: q.y + FC_H + FC_GY }; }
    else pos[n.id] = { x: area.scrollLeft + 60, y: area.scrollTop + 60 };
    if (base) g.edges.push({ from: base.id, to: n.id, label: "", arrow: "-->" });
    setDirty(); draw(); select({ type: "node", id: n.id });
  }
  async function rename(n) {
    const t = await askText({ title: "Rename card", help: `Card ${n.id}. The id stays, so links in the file keep working.`, okLabel: "Rename", value: n.label });
    if (t && t !== n.label) { n.label = t; setDirty(); draw(); }
  }
  async function relabel(e) {
    const t = await askText({ title: "Arrow label", help: "Leave empty to remove the label.", okLabel: "Save", value: e.label || "", allowEmpty: true });
    if (t != null && t !== (e.label || "")) { e.label = t; setDirty(); draw(); }
  }
  function removeSelected() {
    if (!sel) return;
    if (sel.type === "node") { g.nodes = g.nodes.filter((n) => n.id !== sel.id); g.edges = g.edges.filter((e) => e.from !== sel.id && e.to !== sel.id); delete pos[sel.id]; }
    else g.edges.splice(sel.k, 1);
    setDirty(); draw(); select(null);
  }
  area.addEventListener("click", (e) => { if (e.target === area || e.target === board || e.target === svg) select(null); });
  dlg.addEventListener("keydown", (e) => {
    if ((e.key === "Delete" || e.key === "Backspace") && sel && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || "")) { e.preventDefault(); removeSelected(); }
  });

  // What changed, in words, for the follow-up to Claude.
  function changes() {
    const was = new Map(original.nodes.map((n) => [n.id, n])), now = new Map(g.nodes.map((n) => [n.id, n]));
    const out = [];
    for (const n of g.nodes) if (!was.has(n.id)) out.push(`added "${n.label}"`); else if (was.get(n.id).label !== n.label) out.push(`renamed "${was.get(n.id).label}" to "${n.label}"`);
    for (const n of original.nodes) if (!now.has(n.id)) out.push(`removed "${n.label}"`);
    const key = (e) => `${e.from}>${e.to}`, lab = (id) => (now.get(id) || was.get(id))?.label || id;
    const ek = new Set(original.edges.map(key)), nk = new Set(g.edges.map(key));
    for (const e of g.edges) if (!ek.has(key(e))) out.push(`connected "${lab(e.from)}" to "${lab(e.to)}"${e.label ? ` (${e.label})` : ""}`);
    for (const e of original.edges) if (!nk.has(key(e))) out.push(`removed the arrow "${lab(e.from)}" to "${lab(e.to)}"`);
    return out;
  }
  async function save() {
    saveBtn.disabled = true; status.textContent = "Saving…";
    const what = changes();
    try {
      const r = await api(`/api/project/${enc}/plan/canvas`, { file, block, mermaid: fcWrite(g), positions: pos, hash });
      hash = r.hash; dirty = false; status.textContent = "Saved to the file";
      original = JSON.parse(JSON.stringify({ nodes: g.nodes, edges: g.edges }));
      onSaved?.();
      if (what.length) {
        banner.hidden = false;
        banner.replaceChildren(el("span", {}, el("b", {}, "Saved. "), "The text around the diagram (screen lists, states, the other flows) may need the same change."),
          el("button", { type: "button", class: "primary sm", onclick: () => {
            start({ prompt: `I edited a diagram in My Projects/${p.name}/Planning/${file} on the canvas (diagram ${block + 1}): ${what.join("; ")}. Keep the diagram exactly as I saved it. Update the rest of that file, and the other Planning files and screen specs that name these screens, to match; then set the file back to ready for review and list what you changed.`, project: p.name, title: `Plan: ${file}` }).catch(showError);
            dlg.close(); dlg.remove(); stopWatch();
          } }, icon("i-message"), "Ask Claude to update the file"),
          el("button", { type: "button", class: "ghost sm", onclick: () => { banner.hidden = true; } }, "Not now"));
      }
    } catch (e) {
      status.textContent = "Not saved";
      saveBtn.disabled = false;
      if (/changed since/i.test(e.message)) conflict(); else showError(e);
    }
  }
  function conflict() {
    banner.hidden = false;
    banner.replaceChildren(el("span", {}, el("b", {}, "The file changed outside the canvas "), "(Claude or you edited it). Reload it to see the new version; your unsaved changes here are lost."),
      el("button", { type: "button", class: "primary sm", onclick: () => reload() }, icon("i-refresh"), "Reload from the file"));
  }
  async function reload(quiet) {
    try { const d = await api(url); if (d.blocks[block] == null) { toast("That diagram is no longer in the file."); return close(true); } load(d, quiet ? pos : null); }
    catch (e) { showError(e); return; }
    dirty = false; saveBtn.disabled = true; sel = null; delBtn.disabled = true; banner.hidden = true;
    status.textContent = quiet ? "Updated from the file" : "Reloaded";
    draw();
  }
  // The file is the source: check it every 3 s; take changes in at once when nothing is unsaved here.
  const watch = setInterval(async () => {
    if (!dlg.isConnected) return stopWatch();
    try {
      const r = await api(`${url}&hashOnly=1`);
      if (r.hash === hash) return;
      if (dirty) conflict(); else reload(true);
    } catch {}
  }, 3000);
  function stopWatch() { clearInterval(watch); }
  function close(force) {
    if (dirty && !force && !confirm("Close without saving your changes?")) return;
    stopWatch(); dlg.close(); dlg.remove();
  }
  status.textContent = `${g.nodes.length} cards · ${g.edges.length} arrows`;
  requestAnimationFrame(draw);
}
