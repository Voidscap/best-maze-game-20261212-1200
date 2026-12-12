// Procedural maze generation: recursive backtracker for a perfect maze,
// then braiding (knocking out extra walls) so loops give route choices and
// a wrong turn is a detour rather than a dead stop. All randomness comes
// from a seeded generator so a hall is reproducible from its seed.

export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export const DIRECTIONS = [
  { name: "north", dx: 0, dy: -1, wall: "n", opposite: "s" },
  { name: "east", dx: 1, dy: 0, wall: "e", opposite: "w" },
  { name: "south", dx: 0, dy: 1, wall: "s", opposite: "n" },
  { name: "west", dx: -1, dy: 0, wall: "w", opposite: "e" },
];

export function cellKey(x, y) { return `${x},${y}`; }

export function generateMaze(cols, rows, seed, braidChance) {
  const random = makeSeededRandom(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];

  // Recursive backtracker, iterative so big halls never overflow the stack.
  const stack = [at(0, rows - 1)];
  stack[0].visited = true;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = DIRECTIONS
      .map((d) => ({ d, next: at(current.x + d.dx, current.y + d.dy) }))
      .filter((o) => o.next && !o.next.visited);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(random() * options.length)];
    current.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braid: remove a share of remaining interior walls to create loops.
  for (const cell of cells) {
    for (const d of DIRECTIONS) {
      const next = at(cell.x + d.dx, cell.y + d.dy);
      if (next && cell.walls[d.wall] && random() < braidChance) {
        cell.walls[d.wall] = false;
        next.walls[d.opposite] = false;
      }
    }
  }
  for (const cell of cells) cell.visited = false;
  return { cols, rows, cells, at, random };
}

export function openNeighbours(maze, cell) {
  const result = [];
  for (const d of DIRECTIONS) {
    if (!cell.walls[d.wall]) {
      const next = maze.at(cell.x + d.dx, cell.y + d.dy);
      if (next) result.push(next);
    }
  }
  return result;
}

export function deadEndCells(maze) {
  return maze.cells.filter((cell) => openNeighbours(maze, cell).length === 1);
}
