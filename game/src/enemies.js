// Ember sprites: patrol a route between two far cells and drift toward the
// keeper when the lantern light is close. Touching one costs time and
// knocks the keeper back, so a wrong turn into their corridor has a price.
import { findPath } from "./pathfinding.js";

export function createEmber(maze, homeCell, patrolCell, speed) {
  return {
    x: homeCell.x + 0.5,
    y: homeCell.y + 0.5,
    home: homeCell,
    patrol: patrolCell,
    route: findPath(maze, homeCell, patrolCell),
    routeIndex: 1,
    headingHome: false,
    speed,
    flickerSeed: Math.random() * 100,
  };
}

export function updateEmber(ember, maze, player, dt, nowSeconds) {
  const dx = player.x - ember.x, dy = player.y - ember.y;
  const playerDistance = Math.hypot(dx, dy);
  let tx, ty, pace = ember.speed;
  if (playerDistance < 2.6) {
    // The ember smells lantern oil and gives chase, a little faster.
    tx = player.x; ty = player.y; pace = ember.speed * 1.35;
  } else {
    if (ember.routeIndex >= ember.route.length) {
      ember.headingHome = !ember.headingHome;
      const from = ember.headingHome ? ember.patrol : ember.home;
      const to = ember.headingHome ? ember.home : ember.patrol;
      ember.route = findPath(maze, from, to);
      ember.routeIndex = 1;
    }
    const target = ember.route[Math.min(ember.routeIndex, ember.route.length - 1)] || ember.home;
    tx = target.x + 0.5; ty = target.y + 0.5;
    if (Math.hypot(tx - ember.x, ty - ember.y) < 0.1) ember.routeIndex++;
  }
  const vx = tx - ember.x, vy = ty - ember.y;
  const len = Math.hypot(vx, vy) || 1;
  // Embers are spirits: they drift through corners but stay near corridors
  // because their routes follow the maze graph.
  ember.x += (vx / len) * pace * dt;
  ember.y += (vy / len) * pace * dt;
  ember.flicker = 0.85 + 0.15 * Math.sin(nowSeconds * 9 + ember.flickerSeed);
  return playerDistance;
}

export function emberTouchesPlayer(ember, player) {
  return Math.hypot(ember.x - player.x, ember.y - player.y) < 0.52;
}
