// The lantern keeper: smooth pixel movement with grid collision, so keys
// answer at once and sliding along a wall feels like brushing stone.
// Position is in cell units (x, y are the centre); radius is in cells.
export function createPlayer(startCell) {
  return {
    x: startCell.x + 0.5,
    y: startCell.y + 0.5,
    radius: 0.30,
    facing: 1,
    walkPhase: 0,
    moving: false,
    cellX: startCell.x,
    cellY: startCell.y,
    invulnerableUntil: 0,
    path: [],
  };
}

function circleHitsWall(maze, x, y, radius) {
  const minX = Math.floor(x - radius), maxX = Math.floor(x + radius);
  const minY = Math.floor(y - radius), maxY = Math.floor(y + radius);
  for (let cy = minY; cy <= maxY; cy++) {
    for (let cx = minX; cx <= maxX; cx++) {
      const cell = maze.at(cx, cy);
      if (!cell) return true;
      // Wall segments are the cell edges; test the circle against each one.
      const edges = [];
      if (cell.walls.n) edges.push([cx, cy, cx + 1, cy]);
      if (cell.walls.s) edges.push([cx, cy + 1, cx + 1, cy + 1]);
      if (cell.walls.w) edges.push([cx, cy, cx, cy + 1]);
      if (cell.walls.e) edges.push([cx + 1, cy, cx + 1, cy + 1]);
      for (const [x1, y1, x2, y2] of edges) {
        const dx = x2 - x1, dy = y2 - y1;
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
        const px = x1 + t * dx - x, py = y1 + t * dy - y;
        if (px * px + py * py < radius * radius) return true;
      }
    }
  }
  return false;
}

export function movePlayer(player, maze, dirX, dirY, dt, speedCellsPerSecond) {
  const length = Math.hypot(dirX, dirY);
  player.moving = length > 0.01;
  if (!player.moving) return false;
  const vx = (dirX / length) * speedCellsPerSecond * dt;
  const vy = (dirY / length) * speedCellsPerSecond * dt;
  // Axis-separated moves give wall sliding instead of sticking.
  if (!circleHitsWall(maze, player.x + vx, player.y, player.radius)) player.x += vx;
  if (!circleHitsWall(maze, player.x, player.y + vy, player.radius)) player.y += vy;
  if (Math.abs(dirX) > 0.1) player.facing = dirX > 0 ? 1 : -1;
  player.walkPhase += dt * 11;
  const newCellX = Math.floor(player.x), newCellY = Math.floor(player.y);
  const enteredNewCell = newCellX !== player.cellX || newCellY !== player.cellY;
  player.cellX = newCellX;
  player.cellY = newCellY;
  return enteredNewCell;
}

export function followPathStep(player, maze, dt, speed) {
  while (player.path.length) {
    const target = player.path[0];
    const tx = target.x + 0.5, ty = target.y + 0.5;
    const dx = tx - player.x, dy = ty - player.y;
    if (Math.hypot(dx, dy) < 0.09) { player.path.shift(); continue; }
    return movePlayer(player, maze, dx, dy, dt, speed);
  }
  player.moving = false;
  return false;
}
