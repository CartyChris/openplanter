import type { GraphData, GraphEdge } from "../api/types";

export interface PathStep { from: string; to: string; edge: GraphEdge; reversed: boolean }

/** Traverse recorded edges in either direction, retaining their original direction. */
export function shortestEvidencePath(graph: GraphData, start: string, end: string): PathStep[] | null {
  const ids = new Set(graph.nodes.map(node => node.id));
  if (!ids.has(start) || !ids.has(end)) return null;
  if (start === end) return [];
  const adjacent = new Map<string, PathStep[]>();
  for (const edge of graph.edges) {
    if (!ids.has(edge.source) || !ids.has(edge.target)) continue;
    for (const step of [
      { from: edge.source, to: edge.target, edge, reversed: false },
      { from: edge.target, to: edge.source, edge, reversed: true },
    ]) {
      const list = adjacent.get(step.from) || [];
      list.push(step); adjacent.set(step.from, list);
    }
  }
  const queue = [start];
  const seen = new Set([start]);
  const previous = new Map<string, PathStep>();
  for (let i = 0; i < queue.length; i++) {
    for (const step of adjacent.get(queue[i]) || []) {
      if (seen.has(step.to)) continue;
      seen.add(step.to); previous.set(step.to, step);
      if (step.to === end) {
        const path: PathStep[] = [];
        let cursor = end;
        while (cursor !== start) { const part = previous.get(cursor)!; path.push(part); cursor = part.from; }
        return path.reverse();
      }
      queue.push(step.to);
    }
  }
  return null;
}

export function connectionCounts(graph: GraphData): Map<string, number> {
  const adjacent = new Map(graph.nodes.map(node => [node.id, new Set<string>()]));
  for (const edge of graph.edges) {
    if (edge.source === edge.target || !adjacent.has(edge.source) || !adjacent.has(edge.target)) continue;
    adjacent.get(edge.source)!.add(edge.target); adjacent.get(edge.target)!.add(edge.source);
  }
  return new Map([...adjacent].map(([id, neighbors]) => [id, neighbors.size]));
}
