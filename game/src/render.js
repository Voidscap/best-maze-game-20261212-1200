// Canvas rendering for Lantern Labyrinth. The whole hall is visible so the
// maze reads at a glance, but only lantern-lit corridors glow warm: the
// explored floor turns amber, the unknown stays cold slate, and the dawn
// gate burns teal so the exit is findable in every screenshot.
import { cellKey } from "./maze-generator.js";
import { drawParchmentMap, exploredPercent, roundRect } from "./minimap.js";
import { formatClock } from "./levels.js";

export const VIEW = {
  width: 1280, height: 720,
  hud: { x: 0, y: 0, w: 1280, h: 68 },
  maze: { x: 24, y: 84, w: 872, h: 612 },
  sidebar: { x: 920, y: 84, w: 336, h: 612 },
};

export function mazeGeometry(state) {
  const { cols, rows } = state.maze;
  const cell = Math.min(VIEW.maze.w / cols, VIEW.maze.h / rows);
  return {
    cell,
    ox: VIEW.maze.x + (VIEW.maze.w - cell * cols) / 2,
    oy: VIEW.maze.y + (VIEW.maze.h - cell * rows) / 2,
  };
}

export function canvasPointToCell(state, px, py) {
  const g = mazeGeometry(state);
  const x = Math.floor((px - g.ox) / g.cell);
  const y = Math.floor((py - g.oy) / g.cell);
  return state.maze.at(x, y);
}

export function drawScene(ctx, state, nowSeconds) {
  drawBackdrop(ctx);
  drawMazeHall(ctx, state, nowSeconds);
  drawSidebar(ctx, state);
  drawHudBar(ctx, state);
  if (state.message && nowSeconds < state.messageUntil) drawMessageBanner(ctx, state.message);
  if (state.screen === "title") drawTitleOverlay(ctx, state);
  if (state.screen === "won") drawHallClearedOverlay(ctx, state);
  if (state.screen === "complete") drawDawnOverlay(ctx, state);
}

function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, "#171b30");
  grad.addColorStop(1, "#10131f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawMazeHall(ctx, state, nowSeconds) {
  const g = mazeGeometry(state);
  const { maze } = state;
  ctx.save();
  ctx.fillStyle = "#0c0f1c";
  roundRect(ctx, VIEW.maze.x - 6, VIEW.maze.y - 6, VIEW.maze.w + 12, VIEW.maze.h + 12, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(243,229,195,.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Floors: cold slate unknown, warm amber explored, pale where walked.
  for (const c of maze.cells) {
    const k = cellKey(c.x, c.y);
    const px = g.ox + c.x * g.cell, py = g.oy + c.y * g.cell;
    if (state.visited.has(k)) ctx.fillStyle = "#6b5433";
    else if (state.explored.has(k)) ctx.fillStyle = "#4d4230";
    else ctx.fillStyle = "#232842";
    ctx.fillRect(px, py, g.cell + 0.5, g.cell + 0.5);
    // Chequered stone hint.
    if ((c.x + c.y) % 2 === 0) {
      ctx.fillStyle = "rgba(255,255,255,.045)";
      ctx.fillRect(px, py, g.cell, g.cell);
    }
  }

  drawTrapsAndChalk(ctx, state, g);
  drawPickups(ctx, state, g, nowSeconds);
  drawDawnGate(ctx, state, g, nowSeconds);
  drawClickPath(ctx, state, g);
  drawWalls(ctx, state, g);
  for (const ember of state.embers) drawEmberSprite(ctx, ember, g, nowSeconds);
  drawLanternKeeper(ctx, state, g, nowSeconds);
  drawLanternGlow(ctx, state, g, nowSeconds);
  ctx.restore();
}

function drawWalls(ctx, state, g) {
  ctx.save();
  ctx.lineCap = "round";
  // Soft shadow pass, then pale stone pass: walls read instantly.
  for (const pass of [
    { colour: "rgba(0,0,0,.45)", width: g.cell * 0.30, dy: 2 },
    { colour: "#c9b18a", width: g.cell * 0.20, dy: 0 },
    { colour: "#f0dcb2", width: g.cell * 0.08, dy: -g.cell * 0.045 },
  ]) {
    ctx.strokeStyle = pass.colour;
    ctx.lineWidth = Math.max(2, pass.width);
    ctx.beginPath();
    for (const c of state.maze.cells) {
      const px = g.ox + c.x * g.cell, py = g.oy + c.y * g.cell + pass.dy;
      if (c.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + g.cell, py); }
      if (c.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + g.cell); }
      if (c.y === state.maze.rows - 1 && c.walls.s) { ctx.moveTo(px, py + g.cell); ctx.lineTo(px + g.cell, py + g.cell); }
      if (c.x === state.maze.cols - 1 && c.walls.e) { ctx.moveTo(px + g.cell, py); ctx.lineTo(px + g.cell, py + g.cell); }
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrapsAndChalk(ctx, state, g) {
  ctx.save();
  for (const k of state.traps) {
    const [cx, cy] = k.split(",").map(Number);
    if (!state.explored.has(k)) continue;
    const px = g.ox + cx * g.cell, py = g.oy + cy * g.cell;
    ctx.fillStyle = "rgba(150,80,220,.30)";
    ctx.fillRect(px + 2, py + 2, g.cell - 4, g.cell - 4);
    ctx.strokeStyle = "#c39bff";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(px + g.cell * 0.28, py + g.cell * 0.28);
    ctx.lineTo(px + g.cell * 0.72, py + g.cell * 0.72);
    ctx.moveTo(px + g.cell * 0.72, py + g.cell * 0.28);
    ctx.lineTo(px + g.cell * 0.28, py + g.cell * 0.72);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold ${Math.max(13, g.cell * 0.55)}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const k of state.chalk) {
    const [cx, cy] = k.split(",").map(Number);
    ctx.fillText("✕", g.ox + (cx + 0.5) * g.cell, g.oy + (cy + 0.52) * g.cell);
  }
  ctx.restore();
}

function drawPickups(ctx, state, g, nowSeconds) {
  ctx.save();
  for (const oil of state.oils) {
    if (oil.taken) continue;
    const cx = g.ox + (oil.x + 0.5) * g.cell, cy = g.oy + (oil.y + 0.5) * g.cell;
    ctx.fillStyle = "rgba(64,224,208,.25)";
    ctx.beginPath(); ctx.arc(cx, cy, g.cell * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#40e0d0";
    roundRect(ctx, cx - g.cell * 0.13, cy - g.cell * 0.20, g.cell * 0.26, g.cell * 0.40, 4);
    ctx.fill();
    ctx.fillStyle = "#0b5a52";
    ctx.fillRect(cx - g.cell * 0.07, cy - g.cell * 0.30, g.cell * 0.14, g.cell * 0.12);
  }
  for (const key of state.keys) {
    if (key.taken) continue;
    const bob = Math.sin(nowSeconds * 3 + key.x) * g.cell * 0.05;
    const cx = g.ox + (key.x + 0.5) * g.cell, cy = g.oy + (key.y + 0.5) * g.cell + bob;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, g.cell * 0.75);
    glow.addColorStop(0, "rgba(255,205,64,.55)");
    glow.addColorStop(1, "rgba(255,205,64,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, g.cell * 0.75, 0, Math.PI * 2); ctx.fill();
    drawKeyIcon(ctx, cx, cy, g.cell * 0.62, "#ffcd40");
  }
  ctx.restore();
}

export function drawKeyIcon(ctx, cx, cy, size, colour) {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = Math.max(2.4, size * 0.14);
  ctx.beginPath(); ctx.arc(cx - size * 0.22, cy, size * 0.24, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.02, cy);
  ctx.lineTo(cx + size * 0.44, cy);
  ctx.stroke();
  ctx.fillRect(cx + size * 0.26, cy, size * 0.10, size * 0.26);
  ctx.fillRect(cx + size * 0.42, cy, size * 0.10, size * 0.34);
  ctx.restore();
}

function drawDawnGate(ctx, state, g, nowSeconds) {
  const cx = g.ox + (state.exit.x + 0.5) * g.cell;
  const cy = g.oy + (state.exit.y + 0.5) * g.cell;
  const open = state.keysHeld >= state.keys.length;
  const pulse = 1 + Math.sin(nowSeconds * 4) * 0.08;
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, g.cell * 1.5 * pulse);
  glow.addColorStop(0, open ? "rgba(64,255,190,.75)" : "rgba(64,224,208,.50)");
  glow.addColorStop(1, "rgba(64,224,208,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, g.cell * 1.5 * pulse, 0, Math.PI * 2); ctx.fill();
  // Arched gate.
  ctx.fillStyle = open ? "#17b890" : "#0f766e";
  const w = g.cell * 0.72, h = g.cell * 0.92;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy - h * 0.08);
  ctx.arc(cx, cy - h * 0.08, w / 2, Math.PI, 0);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#a7f3ea";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = "#eafffa";
  ctx.font = `bold ${Math.max(15, g.cell * 0.52)}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(open ? "➜" : "🔒", cx, cy + h * 0.12);
  // EXIT label with backing pill so it survives shrinking.
  ctx.font = "bold 15px Georgia, serif";
  const label = open ? "EXIT · OPEN" : "EXIT";
  const tw = ctx.measureText(label).width + 18;
  const labelX = Math.max(VIEW.maze.x + tw / 2 + 4, Math.min(VIEW.maze.x + VIEW.maze.w - tw / 2 - 4, cx));
  const labelY = Math.max(VIEW.maze.y + 14, cy - g.cell * 0.98);
  ctx.fillStyle = "rgba(6,60,54,.92)";
  roundRect(ctx, labelX - tw / 2, labelY - 12, tw, 24, 12);
  ctx.fill();
  ctx.fillStyle = "#a7f3ea";
  ctx.fillText(label, labelX, labelY + 1);
  ctx.restore();
}

function drawClickPath(ctx, state, g) {
  if (!state.player.path.length) return;
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,.75)";
  for (const cell of state.player.path) {
    ctx.beginPath();
    ctx.arc(g.ox + (cell.x + 0.5) * g.cell, g.oy + (cell.y + 0.5) * g.cell, Math.max(2.4, g.cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEmberSprite(ctx, ember, g, nowSeconds) {
  const cx = g.ox + ember.x * g.cell, cy = g.oy + ember.y * g.cell;
  const r = g.cell * 0.34 * (ember.flicker || 1);
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 2.4);
  glow.addColorStop(0, "rgba(255,110,40,.65)");
  glow.addColorStop(1, "rgba(255,110,40,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.4, 0, Math.PI * 2); ctx.fill();
  // Flame teardrop.
  ctx.fillStyle = "#ff6b35";
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.5);
  ctx.quadraticCurveTo(cx + r, cy - r * 0.2, cx + r * 0.72, cy + r * 0.55);
  ctx.quadraticCurveTo(cx, cy + r * 1.05, cx - r * 0.72, cy + r * 0.55);
  ctx.quadraticCurveTo(cx - r, cy - r * 0.2, cx, cy - r * 1.5);
  ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.25, r * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#431407";
  ctx.beginPath(); ctx.arc(cx - r * 0.28, cy + r * 0.12, r * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.28, cy + r * 0.12, r * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawLanternKeeper(ctx, state, g, nowSeconds) {
  const p = state.player;
  const cx = g.ox + p.x * g.cell;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * g.cell * 0.06 : Math.sin(nowSeconds * 2.4) * g.cell * 0.02;
  const cy = g.oy + p.y * g.cell - bob;
  const r = g.cell * 0.44;
  ctx.save();
  if (nowSeconds < p.invulnerableUntil && Math.floor(nowSeconds * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shadow, cloak, hood, face.
  ctx.fillStyle = "rgba(0,0,0,.4)";
  ctx.beginPath(); ctx.ellipse(cx, g.oy + p.y * g.cell + r * 0.95, r * 0.85, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e4572e";
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.25);
  ctx.quadraticCurveTo(cx + r * 1.05, cy - r * 0.2, cx + r * 0.8, cy + r * 1.0);
  ctx.lineTo(cx - r * 0.8, cy + r * 1.0);
  ctx.quadraticCurveTo(cx - r * 1.05, cy - r * 0.2, cx, cy - r * 1.25);
  ctx.fill();
  ctx.fillStyle = "#ffe0bd";
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.45, r * 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#29304d";
  ctx.beginPath(); ctx.arc(cx - r * 0.18, cy - r * 0.48, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.18, cy - r * 0.48, r * 0.09, 0, Math.PI * 2); ctx.fill();
  // Lantern held out front.
  const lx = cx + p.facing * r * 1.15, ly = cy + r * 0.25;
  ctx.strokeStyle = "#f3e5c3";
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(cx + p.facing * r * 0.55, cy + r * 0.1); ctx.lineTo(lx, ly - r * 0.42); ctx.stroke();
  ctx.fillStyle = "#ffcd40";
  roundRect(ctx, lx - r * 0.34, ly - r * 0.42, r * 0.68, r * 0.84, 5);
  ctx.fill();
  ctx.strokeStyle = "#8a5a12";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fff7d6";
  ctx.beginPath(); ctx.arc(lx, ly, r * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawLanternGlow(ctx, state, g, nowSeconds) {
  const cx = g.ox + state.player.x * g.cell, cy = g.oy + state.player.y * g.cell;
  const flare = nowSeconds < state.flareUntil;
  const radius = g.cell * (state.config.lantern + (flare ? 2.2 : 0));
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
  glow.addColorStop(0, "rgba(255,190,80,.34)");
  glow.addColorStop(0.55, "rgba(255,160,60,.14)");
  glow.addColorStop(1, "rgba(255,160,60,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHudBar(ctx, state) {
  ctx.save();
  ctx.fillStyle = "#1d2242";
  ctx.fillRect(0, 0, VIEW.width, VIEW.hud.h);
  ctx.fillStyle = "rgba(243,229,195,.35)";
  ctx.fillRect(0, VIEW.hud.h - 2, VIEW.width, 2);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffcd40";
  ctx.font = "bold 27px Georgia, serif";
  ctx.fillText("🏮 LANTERN LABYRINTH", 24, 34);
  ctx.fillStyle = "#c9cdea";
  ctx.font = "16px Georgia, serif";
  ctx.fillText(state.config.name, 24, 56);

  const stats = [
    { label: "⏱ TIME", value: formatClock(state.time), x: 470 },
    { label: "👣 STEPS", value: String(state.steps), x: 620 },
    { label: "🗝 KEYS", value: `${state.keysHeld}/${state.keys.length}`, x: 770 },
    { label: "🗺 MAP", value: `${exploredPercent(state)}%`, x: 900 },
    { label: "✨ FLARE", value: `×${state.flares}`, x: 1030 },
    { label: "HALL", value: `${state.levelIndex + 1}/5`, x: 1150 },
  ];
  for (const s of stats) {
    ctx.fillStyle = "#9aa3c7";
    ctx.font = "bold 14px Georgia, serif";
    ctx.fillText(s.label, s.x, 20);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 30px Georgia, serif";
    ctx.fillText(s.value, s.x, 47);
  }
  ctx.restore();
}

function drawSidebar(ctx, state) {
  const s = VIEW.sidebar;
  drawParchmentMap(ctx, state, { x: s.x, y: s.y, w: s.w, h: 352 });
  ctx.save();
  const boxY = s.y + 366;
  ctx.fillStyle = "#1d2242";
  roundRect(ctx, s.x, boxY, s.w, 246, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(243,229,195,.25)";
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffcd40";
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText(state.keysHeld >= state.keys.length ? "★ GATE OPEN — RUN TO EXIT!" : `Find ${state.keys.length - state.keysHeld} more key${state.keys.length - state.keysHeld === 1 ? "" : "s"} to open the gate`, s.x + 16, boxY + 30);
  ctx.fillStyle = "#e8e4d8";
  ctx.font = "16.5px Georgia, serif";
  const lines = [
    "🗝 Gold keys unlock the teal EXIT gate",
    "🔥 Ember touch: +10s and knocked back",
    "✕ Cracked tile: +8s — mark it with chalk",
    "🧪 Oil flask: +1 lantern flare (Space)",
    "",
    "Move: WASD / arrows · Click: walk there",
    "Space: flare reveals · C: chalk mark",
    "R: restart hall · Enter: next screen",
  ];
  lines.forEach((line, i) => ctx.fillText(line, s.x + 16, boxY + 60 + i * 23));
  ctx.restore();
}

function drawMessageBanner(ctx, message) {
  ctx.save();
  let fontSize = 24;
  ctx.font = `bold ${fontSize}px Georgia, serif`;
  while (ctx.measureText(message).width > 760 && fontSize > 16) {
    fontSize -= 1;
    ctx.font = `bold ${fontSize}px Georgia, serif`;
  }
  const w = ctx.measureText(message).width + 44;
  const centreX = VIEW.maze.x + VIEW.maze.w / 2;
  ctx.fillStyle = "rgba(12,14,28,.92)";
  roundRect(ctx, centreX - w / 2, 78, w, 44, 22);
  ctx.fill();
  ctx.strokeStyle = "#ffcd40";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fff3cf";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(message, centreX, 101);
  ctx.restore();
}

function overlayPanel(ctx, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = "rgba(10,12,24,.55)";
  ctx.fillRect(VIEW.maze.x, VIEW.maze.y, VIEW.maze.w, VIEW.maze.h);
  const w = 620, h = 330, x = VIEW.maze.x + (VIEW.maze.w - w) / 2, y = VIEW.maze.y + (VIEW.maze.h - h) / 2;
  ctx.fillStyle = "rgba(24,28,52,.96)";
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = accent;
  ctx.font = "bold 44px Georgia, serif";
  ctx.fillText(title, x + w / 2, y + 66);
  ctx.fillStyle = "#f3e5c3";
  ctx.font = "21px Georgia, serif";
  lines.forEach((line, i) => ctx.fillText(line, x + w / 2, y + 116 + i * 34));
  ctx.restore();
}

function drawTitleOverlay(ctx, state) {
  overlayPanel(ctx, "🏮 Lantern Labyrinth", [
    "Five dark halls. One lantern. Every key counts.",
    "Explore to ink the parchment map, dodge the embers,",
    "mind the cracked tiles, and reach the teal EXIT gate.",
    "",
    `⏱ Timed & counted: steps, keys, map % and flares`,
    "Press ENTER or click to begin Hall I",
  ], "#ffcd40");
}

function drawHallClearedOverlay(ctx, state) {
  overlayPanel(ctx, "★ Hall Cleared!", [
    `${state.config.name} — the gate swings wide.`,
    `⏱ Time ${formatClock(state.time)}    👣 Steps ${state.steps}    🗺 Map ${exploredPercent(state)}% inked`,
    `🗝 Keys ${state.keysHeld}/${state.keys.length}    ✨ Flares left ×${state.flares}`,
    "",
    state.levelIndex >= 4 ? "Press ENTER for the dawn" : "Press ENTER for the next, darker hall",
  ], "#40e0d0");
}

function drawDawnOverlay(ctx, state) {
  overlayPanel(ctx, "🌅 Dawn Reached!", [
    "All five halls crossed, lantern still burning.",
    `⏱ Total time ${formatClock(state.totalTime)}    👣 Total steps ${state.totalSteps}`,
    "",
    "Press ENTER to walk the labyrinth again",
  ], "#ffcd40");
}
