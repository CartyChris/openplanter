import { describe, expect, it } from "vitest";
import { connectionCounts, shortestEvidencePath } from "./brainAnalysis";
import type { GraphData } from "../api/types";
const graph: GraphData = {
  nodes: ["a", "b", "c", "d", "isolated"].map(id => ({ id, label: id, path: "", category: "test" })),
  edges: [{ source: "a", target: "b", label: "cites" }, { source: "b", target: "c", label: null }, { source: "a", target: "d", label: null }, { source: "d", target: "c", label: null }],
};
describe("brain graph analysis", () => {
  it("finds shortest recorded paths through cycles", () => {
    const path = shortestEvidencePath(graph, "a", "c")!;
    expect(path).toHaveLength(2); expect(path[0].from).toBe("a"); expect(path[1].to).toBe("c");
  });
  it("preserves original edge directions when walking backwards", () => {
    const path = shortestEvidencePath(graph, "b", "a")!;
    expect(path[0].reversed).toBe(true); expect(path[0].edge.label).toBe("cites"); expect(path[0].edge.source).toBe("a");
  });
  it("handles missing, same and disconnected nodes", () => {
    expect(shortestEvidencePath(graph, "a", "isolated")).toBeNull();
    expect(shortestEvidencePath(graph, "missing", "missing")).toBeNull();
    expect(shortestEvidencePath(graph, "a", "a")).toEqual([]);
  });
  it("ignores dangling edges and counts distinct neighbors only", () => {
    const data = { ...graph, edges: [...graph.edges, graph.edges[0], { source: "a", target: "missing", label: null }, { source: "a", target: "a", label: null }] };
    expect(connectionCounts(data).get("a")).toBe(2); expect(connectionCounts(data).get("isolated")).toBe(0);
    expect(shortestEvidencePath(data, "a", "missing")).toBeNull();
  });
});
