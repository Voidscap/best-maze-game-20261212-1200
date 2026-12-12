// The parchment map in the sidebar. It starts blank and fills in amber as
// the keeper explores: explored corridors are inked, walls are drawn only
// where the lantern has been, and the dawn gate is always marked so the
// way out is worth finding even before the route to it is known.
import { cellKey } from "./maze-generator.js";

export function exploredPercent(state) {
  return Math.round((state.explored.size / state.maze.cells.length) * 100);
}

export function markExploredAround(state, centreX, centreY, radiusCells) {
  const r = Math.ceil(radiusCells);
  for (let y = centreY - r; y <= centreY + r; y++) {
    for (let x = centreX - r; x <= centreX + r; x++) {
      const cell = state.maze.at(x, y);
      if (!cell) continue;
      if (Math.hypot(x + 0.5 - state.player.x, y + 0.5 - state.player.y) <= radiusCells) {
        state.explored.add(cellKey(x, y));
      }
    }
  }
}

export function drawParchmentMap(ctx, state, rect) {
  const { maze } = state;
  ctx.save();
  // Parchment panel.
  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  grad.addColorStop(0, "#f0dcb2");
  grad.addColorStop(1, "#dfc48d");
  ctx.fillStyle = grad;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = "#8a6b3a";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#4a3418";
  ctx.font = "bold 16.5px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("MAP · FILLS AS YOU GO", rect.x + 16, rect.y + 30);
  ctx.font = "bold 16.5px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(`${exploredPercent(state)}% inked`, rect.x + rect.w - 16, rect.y + 30);

  const mapX = rect.x + 16, mapY = rect.y + 44;
  const mapW = rect.w - 32, mapH = rect.h - 58;
  const cell = Math.min(mapW / maze.cols, mapH / maze.rows);
  const ox = mapX + (mapW - cell * maze.cols) / 2;
  const oy = mapY + (mapH - cell * maze.rows) / 2;

  ctx.fillStyle = "#cbb27f";
  ctx.fillRect(ox, oy, cell * maze.cols, cell * maze.rows);

  // Inked corridors.
  for (const c of maze.cells) {
    if (!state.explored.has(cellKey(c.x, c.y))) continue;
    ctx.fillStyle = state.visited.has(cellKey(c.x, c.y)) ? "#fff3cf" : "#f7e3ac";
    ctx.fillRect(ox + c.x * cell, oy + c.y * cell, cell, cell);
  }
  // Walls of inked cells.
  ctx.strokeStyle = "#5a4020";
  ctx.lineWidth = Math.max(1.4, cell * 0.16);
  ctx.beginPath();
  for (const c of maze.cells) {
    if (!state.explored.has(cellKey(c.x, c.y))) continue;
    const px = ox + c.x * cell, py = oy + c.y * cell;
    if (c.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (c.walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (c.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (c.walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();

  // Chalk marks the keeper dropped.
  ctx.fillStyle = "#7a4fd0";
  for (const k of state.chalk) {
    const [cx, cy] = k.split(",").map(Number);
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, Math.max(2, cell * 0.18), 0, Math.PI * 2);
    ctx.fill();
  }
  // Keys appear on the map once their corridor is inked.
  for (const key of state.keys) {
    if (key.taken || !state.explored.has(cellKey(key.x, key.y))) continue;
    ctx.fillStyle = "#b8860b";
    ctx.beginPath();
    ctx.arc(ox + (key.x + 0.5) * cell, oy + (key.y + 0.5) * cell, Math.max(2.6, cell * 0.24), 0, Math.PI * 2);
    ctx.fill();
  }
  // The dawn gate: always marked, a teal star with a ring.
  const ex = ox + (state.exit.x + 0.5) * cell, ey = oy + (state.exit.y + 0.5) * cell;
  ctx.strokeStyle = "#0b7a6e";
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(6, cell * 0.55), 0, Math.PI * 2); ctx.stroke();
  drawStar(ctx, ex, ey, Math.max(5, cell * 0.45), "#0b9a8a");
  // Keeper dot with white halo.
  const px = ox + state.player.x * cell, py = oy + state.player.y * cell;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(px, py, Math.max(5, cell * 0.42), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.4, cell * 0.30), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawStar(ctx, cx, cy, radius, colour) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
