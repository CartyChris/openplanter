import type { GraphData } from "../api/types";
import { getNodeProvenance } from "../api/researchGraph";
import { connectionCounts, shortestEvidencePath } from "../graph/brainAnalysis";

export function openBrainExplorer(graph: GraphData, inspect: (id: string) => void): void {
  document.querySelector(".brain-explorer-backdrop")?.remove();
  const previousFocus = document.activeElement as HTMLElement | null;
  const backdrop = document.createElement("div"); backdrop.className = "brain-explorer-backdrop";
  const panel = document.createElement("section"); panel.className = "brain-explorer";
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-label", "Brain explorer");
  const header = document.createElement("header");
  const title = document.createElement("h2"); title.textContent = "Brain explorer";
  const close = document.createElement("button"); close.textContent = "Close";
  const dismiss = () => { backdrop.remove(); previousFocus?.focus(); };
  close.onclick = dismiss; header.append(title, close);
  const body = document.createElement("div"); body.className = "brain-explorer-body";
  const degrees = connectionCounts(graph);
  const nodes = [...graph.nodes].sort((a, b) => (degrees.get(b.id) || 0) - (degrees.get(a.id) || 0) || a.label.localeCompare(b.label));
  const byId = new Map(nodes.map(node => [node.id, node]));
  const summary = document.createElement("p"); summary.className = "brain-summary";
  summary.textContent = `${nodes.length} nodes · ${graph.edges.length} recorded links · ${nodes.filter(node => !degrees.get(node.id)).length} isolated nodes`;
  const notice = document.createElement("p"); notice.textContent = "Explore recorded connections, not proof of causation. Shared citations do not establish independent corroboration. This view is a snapshot; reopen after refreshing the graph.";
  const search = document.createElement("input"); search.type = "search"; search.placeholder = "Find a node, source or topic"; search.setAttribute("aria-label", "Search brain nodes");
  const isolated = document.createElement("input"); isolated.type = "checkbox";
  const isolatedLabel = document.createElement("label"); isolatedLabel.className = "brain-isolated"; isolatedLabel.append(isolated, " Only isolated nodes");
  const pathSection = document.createElement("details");
  const pathHeading = document.createElement("summary"); pathHeading.textContent = "Trace a connection";
  const start = document.createElement("select"); const end = document.createElement("select");
  for (const [select, label] of [[start, "Starting node"], [end, "Destination node"]] as const) {
    select.setAttribute("aria-label", label);
    select.append(new Option(label, ""));
    for (const node of nodes) select.append(new Option(`${node.label} — ${node.category}`, node.id));
  }
  const trace = document.createElement("button"); trace.textContent = "Find shortest path";
  const result = document.createElement("div"); result.className = "brain-path"; result.setAttribute("aria-live", "polite");
  const nodeButton = (id: string) => {
    const button = document.createElement("button"); button.textContent = byId.get(id)?.label || id;
    button.onclick = () => { dismiss(); inspect(id); }; return button;
  };
  trace.onclick = () => {
    result.replaceChildren();
    if (!start.value || !end.value) { result.textContent = "Select both nodes first."; return; }
    const path = shortestEvidencePath(graph, start.value, end.value);
    if (path === null) { result.textContent = "No recorded path connects these nodes. This does not prove they are unrelated."; return; }
    if (!path.length) { result.textContent = "Choose two different nodes to trace a connection."; return; }
    const note = document.createElement("p"); note.textContent = `${path.length} hops · links traversed in either direction. Labels below preserve the original recorded direction.`; result.append(note);
    for (const step of path) {
      const row = document.createElement("div"); row.className = "brain-path-step";
      const relation = document.createElement("span"); relation.textContent = `${step.reversed ? "←" : "→"} ${step.edge.label || "unlabeled link"}`;
      row.append(nodeButton(step.from), relation, nodeButton(step.to)); result.append(row);
    }
  };
  start.onchange = end.onchange = () => result.replaceChildren();
  pathSection.append(pathHeading, start, end, trace, result);
  const count = document.createElement("p"); count.setAttribute("role", "status");
  const list = document.createElement("div"); list.className = "brain-node-list";
  const more = document.createElement("button"); more.textContent = "Show more nodes";
  let limit = 40;
  function render() {
    const query = search.value.trim().toLowerCase();
    const filtered = nodes.filter(node => (!isolated.checked || !degrees.get(node.id)) && `${node.label} ${node.path} ${node.category}`.toLowerCase().includes(query));
    count.textContent = `${filtered.length} matching nodes · most connected first`;
    list.replaceChildren();
    for (const node of filtered.slice(0, limit)) {
      const card = document.createElement("article");
      const button = nodeButton(node.id);
      const meta = document.createElement("p"); meta.textContent = `${node.node_type || "entity"} · ${node.category} · ${degrees.get(node.id) || 0} connections`;
      const evidence = document.createElement("details"); const heading = document.createElement("summary"); heading.textContent = "Check linked evidence"; evidence.append(heading);
      let populated = false;
      evidence.ontoggle = () => {
        if (!evidence.open || populated) return; populated = true;
        const sources = getNodeProvenance(graph, node.id);
        const note = document.createElement("p"); note.textContent = sources.length ? `${sources.length} linked source nodes. Document-level provenance, not claim verification.` : "No linked source nodes. This is an evidence gap, not a falsehood rating.";
        evidence.append(note);
        for (const source of sources) evidence.append(nodeButton(source.id));
      };
      card.append(button, meta, evidence); list.append(card);
    }
    more.hidden = filtered.length <= limit;
  }
  search.oninput = () => { limit = 40; render(); }; isolated.onchange = () => { limit = 40; render(); };
  more.onclick = () => { limit += 40; render(); };
  body.append(summary, notice, pathSection, search, isolatedLabel, count, list, more);
  panel.append(header, body); backdrop.append(panel); document.body.append(backdrop); render(); close.focus();
  backdrop.onclick = event => { if (event.target === backdrop) dismiss(); };
  backdrop.onkeydown = event => {
    if (event.key === "Escape") { event.stopPropagation(); dismiss(); }
    if (event.key !== "Tab") return;
    const targets = [...panel.querySelectorAll<HTMLElement>("button, input, select, summary")].filter(element => element.getClientRects().length && !element.closest("[hidden]"));
    const first = targets[0], last = targets[targets.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };
}
