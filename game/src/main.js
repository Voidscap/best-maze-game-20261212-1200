// Lantern Labyrinth — main game state and loop.
// Carry a lantern through five procedurally generated halls: find every
// gold key to unlock the teal dawn gate, ink the parchment map as you
// explore, spend lantern flares to reveal corridors, drop chalk at dead
// ends, and mind ember sprites and cracked tiles — wrong turns cost time.
import { generateMaze, cellKey, deadEndCells, openNeighbours } from "./maze-generator.js";
import { distanceFieldFrom, findPath, farthestCells, spreadOutPicks } from "./pathfinding.js";
import { levelConfig } from "./levels.js";
import { createPlayer, movePlayer, followPathStep } from "./player.js";
import { createEmber, updateEmber, emberTouchesPlayer } from "./enemies.js";
import { createInput } from "./input.js";
import { drawScene, canvasPointToCell } from "./render.js";
import { markExploredAround } from "./minimap.js";
import { sounds, unlockAudio } from "./audio.js";
import { requestedShot, applyShotState } from "./shots.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const { shot, seed } = requestedShot();

const state = {
  screen: "title",
  seed,
  levelIndex: 0,
  config: levelConfig(0),
  maze: null,
  player: null,
  embers: [],
  keys: [],
  oils: [],
  traps: new Set(),
  chalk: new Set(),
  explored: new Set(),
  visited: new Set(),
  exit: { x: 0, y: 0 },
  start: { x: 0, y: 0 },
  time: 0,
  steps: 0,
  keysHeld: 0,
  flares: 2,
  flareUntil: 0,
  message: "",
  messageUntil: 0,
  totalTime: 0,
  totalSteps: 0,
  lastTrapCell: "",
};

function say(message, seconds = 3.2) {
  state.message = message;
  state.messageUntil = performance.now() / 1000 + seconds;
}

export function startLevel(levelIndex) {
  state.levelIndex = levelIndex;
  state.config = levelConfig(levelIndex);
  const cfg = state.config;
  const maze = generateMaze(cfg.cols, cfg.rows, state.seed + levelIndex * 7919, cfg.braid);
  state.maze = maze;
  const start = maze.at(0, cfg.rows - 1);
  state.start = { x: start.x, y: start.y };
  state.player = createPlayer(start);

  // Exit at the farthest cell; keys spread among other far cells so the
  // route must cover the hall instead of beelining to the gate.
  const excluded = new Set([cellKey(start.x, start.y)]);
  const far = farthestCells(maze, start, 60, excluded);
  const exitCell = far[0];
  state.exit = { x: exitCell.x, y: exitCell.y };
  excluded.add(cellKey(exitCell.x, exitCell.y));
  const keyCells = spreadOutPicks(far.slice(2), cfg.keys, 6);
  state.keys = keyCells.map((c) => ({ x: c.x, y: c.y, taken: false }));
  for (const k of state.keys) excluded.add(cellKey(k.x, k.y));

  const random = maze.random;
  const deadEnds = deadEndCells(maze).filter((c) => !excluded.has(cellKey(c.x, c.y)));
  const shuffled = deadEnds.sort(() => random() - 0.5);
  state.oils = shuffled.slice(0, cfg.oil).map((c) => ({ x: c.x, y: c.y, taken: false }));
  for (const o of state.oils) excluded.add(cellKey(o.x, o.y));

  const dist = distanceFieldFrom(maze, start);
  const trapCandidates = maze.cells.filter((c) =>
    !excluded.has(cellKey(c.x, c.y)) && (dist.get(cellKey(c.x, c.y)) || 0) > 6);
  state.traps = new Set(
    spreadOutPicks(trapCandidates.sort(() => random() - 0.5), cfg.traps, 5)
      .map((c) => cellKey(c.x, c.y)),
  );

  state.embers = [];
  const emberHomes = spreadOutPicks(far.slice(4), cfg.embers, 7);
  for (const home of emberHomes) {
    const patrol = farthestCells(maze, home, 8, excluded)[3] || home;
    state.embers.push(createEmber(maze, home, patrol, 1.55 + levelIndex * 0.18));
  }

  state.chalk = new Set();
  state.explored = new Set();
  state.visited = new Set();
  state.time = 0;
  state.steps = 0;
  state.keysHeld = 0;
  state.flares = 2;
  state.flareUntil = 0;
  state.lastTrapCell = "";
  enterCell(start, true);
  say(`${cfg.name} — find ${cfg.keys} key${cfg.keys === 1 ? "" : "s"}, then reach the EXIT gate`, 4);
}

function enterCell(cell, isStart = false) {
  const k = cellKey(cell.x, cell.y);
  const firstVisit = !state.visited.has(k);
  state.visited.add(k);
  if (!isStart) state.steps++;
  if (!state.traps.has(k)) state.lastTrapCell = "";
  // A dead end you can feel: the lantern gutters and the game names it,
  // unless the dead end held a prize (keys and oil live there on purpose).
  const holdsPrize = state.keys.some((key) => key.x === cell.x && key.y === cell.y)
    || state.oils.some((oil) => oil.x === cell.x && oil.y === cell.y);
  if (firstVisit && !isStart && !holdsPrize && openNeighbours(state.maze, cell).length === 1
      && !(cell.x === state.exit.x && cell.y === state.exit.y)) {
    say("Dead end — chalk it with C and turn back", 2.2);
  }
  markExploredAround(state, cell.x, cell.y, currentLanternRadius());

  for (const key of state.keys) {
    if (!key.taken && key.x === cell.x && key.y === cell.y) {
      key.taken = true;
      state.keysHeld++;
      sounds.key();
      if (state.keysHeld >= state.keys.length) {
        sounds.gateOpen();
        say("★ All keys found — the EXIT gate is OPEN!", 4);
      } else {
        say(`🗝 Key ${state.keysHeld}/${state.keys.length} — the gate needs ${state.keys.length - state.keysHeld} more`);
      }
    }
  }
  for (const oil of state.oils) {
    if (!oil.taken && oil.x === cell.x && oil.y === cell.y) {
      oil.taken = true;
      state.flares++;
      sounds.oil();
      say("🧪 Lantern oil — +1 flare (press Space to reveal)");
    }
  }
  if (state.traps.has(k) && state.lastTrapCell !== k) {
    state.lastTrapCell = k;
    state.time += 8;
    sounds.trap();
    say("✕ Cracked tile! +8 seconds — chalk it with C so you remember");
  }
  if (cell.x === state.exit.x && cell.y === state.exit.y && state.screen === "playing") {
    if (state.keysHeld >= state.keys.length) {
      state.screen = "won";
      state.totalTime += state.time;
      state.totalSteps += state.steps;
      sounds.win();
    } else if (!isStart) {
      sounds.locked();
      say(`🔒 The gate is locked — ${state.keys.length - state.keysHeld} key(s) still hidden`);
    }
  }
}

function currentLanternRadius() {
  const flaring = performance.now() / 1000 < state.flareUntil;
  return state.config.lantern + (flaring ? 2.2 : 0);
}

function cellAtFraction(fraction) {
  // A cell roughly `fraction` of the way (by maze distance) to the exit.
  const start = state.maze.at(state.start.x, state.start.y);
  const exit = state.maze.at(state.exit.x, state.exit.y);
  const route = findPath(state.maze, start, exit);
  return route[Math.min(route.length - 2, Math.max(1, Math.floor(route.length * fraction)))];
}

const input = createInput(canvas, {
  onAnyGesture: unlockAudio,
  onFlare() {
    if (state.screen !== "playing") return;
    if (state.flares <= 0) { say("No flares left — find a 🧪 oil flask"); return; }
    state.flares--;
    state.flareUntil = performance.now() / 1000 + 4;
    markExploredAround(state, state.player.cellX, state.player.cellY, currentLanternRadius());
    sounds.flare();
    say("✨ Lantern flare — corridors revealed, embers notice you");
  },
  onChalk() {
    if (state.screen !== "playing") return;
    const k = cellKey(state.player.cellX, state.player.cellY);
    if (state.chalk.has(k)) state.chalk.delete(k); else state.chalk.add(k);
    sounds.chalk();
  },
  onRestart() {
    if (state.screen === "playing" || state.screen === "won") startLevel(state.levelIndex);
  },
  onAdvance() { advanceScreen(); },
  onCanvasClick(px, py) {
    if (state.screen !== "playing") { advanceScreen(); return; }
    const target = canvasPointToCell(state, px, py);
    if (!target) return;
    const from = state.maze.at(state.player.cellX, state.player.cellY);
    const route = findPath(state.maze, from, target);
    if (route.length > 1) state.player.path = route.slice(1);
  },
});

function advanceScreen() {
  if (state.screen === "title") {
    state.screen = "playing";
    startLevel(0);
  } else if (state.screen === "won") {
    if (state.levelIndex >= 4) {
      state.screen = "complete";
    } else {
      state.screen = "playing";
      startLevel(state.levelIndex + 1);
    }
  } else if (state.screen === "complete") {
    state.totalTime = 0;
    state.totalSteps = 0;
    state.screen = "playing";
    startLevel(0);
  }
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  const now = timestamp / 1000;
  if (state.screen === "playing") updatePlaying(dt, now);
  drawScene(ctx, state, now);
  requestAnimationFrame(frame);
}

function updatePlaying(dt, now) {
  state.time += dt;
  const dir = input.direction();
  let entered = false;
  if (dir.x !== 0 || dir.y !== 0) {
    state.player.path = [];
    entered = movePlayer(state.player, state.maze, dir.x, dir.y, dt, 4.6);
  } else if (state.player.path.length) {
    entered = followPathStep(state.player, state.maze, dt, 4.6);
  } else {
    state.player.moving = false;
  }
  if (entered) {
    sounds.step();
    enterCell(state.maze.at(state.player.cellX, state.player.cellY));
  }
  markExploredAround(state, state.player.cellX, state.player.cellY, currentLanternRadius());

  for (const ember of state.embers) {
    updateEmber(ember, state.maze, state.player, dt, now);
    if (emberTouchesPlayer(ember, state.player) && now >= state.player.invulnerableUntil) {
      state.player.invulnerableUntil = now + 1.6;
      state.time += 10;
      sounds.emberHit();
      // Knocked back toward the hall entrance side of the corridor.
      const back = findPath(state.maze, state.maze.at(state.player.cellX, state.player.cellY), state.maze.at(state.start.x, state.start.y));
      const retreat = back[Math.min(3, back.length - 1)];
      if (retreat) {
        state.player.x = retreat.x + 0.5;
        state.player.y = retreat.y + 0.5;
        state.player.cellX = retreat.x;
        state.player.cellY = retreat.y;
        state.player.path = [];
      }
      say("🔥 Ember touch! +10 seconds and knocked back");
    }
  }
}

startLevel(0);
if (shot) {
  applyShotState(state, shot, {
    startLevel,
    enterCell: (cell) => enterCell(cell),
    cellAtFraction,
    now: () => performance.now() / 1000,
    markExplored: (radius) => markExploredAround(state, state.player.cellX, state.player.cellY, radius),
  });
}
requestAnimationFrame(frame);
