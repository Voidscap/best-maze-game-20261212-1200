// Breadth-first search over the maze graph: click-to-walk routes, distance
// fields for placing keys/exit far from the start, and ember patrol routes.
import { openNeighbours, cellKey } from "./maze-generator.js";

export function distanceFieldFrom(maze, start) {
  const dist = new Map([[cellKey(start.x, start.y), 0]]);
  const queue = [start];
  while (queue.length) {
    const cell = queue.shift();
    const d = dist.get(cellKey(cell.x, cell.y));
    for (const next of openNeighbours(maze, cell)) {
      const k = cellKey(next.x, next.y);
      if (!dist.has(k)) { dist.set(k, d + 1); queue.push(next); }
    }
  }
  return dist;
}

export function findPath(maze, start, goal) {
  if (start.x === goal.x && start.y === goal.y) return [start];
  const cameFrom = new Map([[cellKey(start.x, start.y), null]]);
  const queue = [start];
  while (queue.length) {
    const cell = queue.shift();
    for (const next of openNeighbours(maze, cell)) {
      const k = cellKey(next.x, next.y);
      if (cameFrom.has(k)) continue;
      cameFrom.set(k, cell);
      if (next.x === goal.x && next.y === goal.y) {
        const path = [next];
        let cursor = cell;
        while (cursor) { path.unshift(cursor); cursor = cameFrom.get(cellKey(cursor.x, cursor.y)); }
        return path;
      }
      queue.push(next);
    }
  }
  return [];
}

export function farthestCells(maze, start, count, excluded) {
  const dist = distanceFieldFrom(maze, start);
  return maze.cells
    .filter((c) => !excluded.has(cellKey(c.x, c.y)))
    .sort((a, b) => (dist.get(cellKey(b.x, b.y)) || 0) - (dist.get(cellKey(a.x, a.y)) || 0))
    .slice(0, Math.max(count, 1));
}

export function spreadOutPicks(candidates, count, minGap) {
  const picks = [];
  for (const cell of candidates) {
    if (picks.length >= count) break;
    if (picks.every((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) >= minGap)) picks.push(cell);
  }
  for (const cell of candidates) {
    if (picks.length >= count) break;
    if (!picks.includes(cell)) picks.push(cell);
  }
  return picks;
}
