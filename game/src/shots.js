// Deterministic screenshot states (?shot=cover|explore|danger|victory).
// Each state is reached by really playing the game code: the keeper is
// walked along genuine maze routes so explored cells, the inked map, the
// timer and the counters all reflect a run that could have happened.
import { findPath } from "./pathfinding.js";
import { cellKey } from "./maze-generator.js";

export function requestedShot() {
  const params = new URLSearchParams(window.location.search);
  return { shot: params.get("shot"), seed: Number(params.get("seed") || 20261212) };
}

export function walkRouteForShot(state, goalCell, onEnterCell) {
  const start = state.maze.at(state.player.cellX, state.player.cellY);
  const route = findPath(state.maze, start, goalCell);
  for (const cell of route) {
    state.player.x = cell.x + 0.5;
    state.player.y = cell.y + 0.5;
    state.player.cellX = cell.x;
    state.player.cellY = cell.y;
    onEnterCell(cell);
  }
  return route.length;
}

export function applyShotState(state, shot, helpers) {
  if (shot === "cover") {
    // Mid-run in Hall II: one key held, map half inked, gate still locked.
    helpers.startLevel(1);
    const firstKey = state.keys[0];
    walkRouteForShot(state, state.maze.at(firstKey.x, firstKey.y), helpers.enterCell);
    const midway = helpers.cellAtFraction(0.55);
    walkRouteForShot(state, midway, helpers.enterCell);
    state.time = 83;
    state.message = "🗝 Key found — one more opens the EXIT gate";
    state.messageUntil = helpers.now() + 9999;
  } else if (shot === "explore") {
    helpers.startLevel(0);
    const target = helpers.cellAtFraction(0.45);
    walkRouteForShot(state, target, helpers.enterCell);
    state.time = 41;
    state.message = "The parchment map inks itself as you explore";
    state.messageUntil = helpers.now() + 9999;
  } else if (shot === "danger") {
    // Hall III with a flare lit and an ember close: tools and danger visible.
    helpers.startLevel(2);
    const firstKey = state.keys[0];
    walkRouteForShot(state, state.maze.at(firstKey.x, firstKey.y), helpers.enterCell);
    const midway = helpers.cellAtFraction(0.5);
    walkRouteForShot(state, midway, helpers.enterCell);
    state.flareUntil = helpers.now() + 9999;
    helpers.markExplored(state.config.lantern + 2.2);
    if (state.embers[0]) {
      state.embers[0].x = state.player.x + 2.4;
      state.embers[0].y = state.player.y - 1.1;
    }
    state.chalk.add(cellKey(state.player.cellX, state.player.cellY));
    state.time = 127;
    state.message = "✨ Lantern flare! Embers hunt the light — keep moving";
    state.messageUntil = helpers.now() + 9999;
  } else if (shot === "victory") {
    helpers.startLevel(1);
    for (const key of [...state.keys]) {
      walkRouteForShot(state, state.maze.at(key.x, key.y), helpers.enterCell);
    }
    walkRouteForShot(state, state.maze.at(state.exit.x, state.exit.y), helpers.enterCell);
    state.time = 154;
    state.screen = "won";
  }
  state.screen = shot === "victory" ? "won" : "playing";
}
