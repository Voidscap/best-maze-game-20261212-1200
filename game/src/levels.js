// Level table for Lantern Labyrinth. Each hall grows for a stated reason:
// bigger halls hide more keys, later halls add ember patrols and cracked
// trap tiles, and the lantern radius shrinks so the filling map matters more.
export const LEVELS = [
  { name: "Hall I · First Wick", cols: 17, rows: 11, keys: 1, embers: 1, traps: 2, oil: 2, lantern: 4.6, braid: 0.10 },
  { name: "Hall II · Two Locks", cols: 21, rows: 13, keys: 2, embers: 2, traps: 4, oil: 2, lantern: 4.2, braid: 0.12 },
  { name: "Hall III · Ember Choir", cols: 25, rows: 15, keys: 2, embers: 3, traps: 6, oil: 3, lantern: 3.9, braid: 0.14 },
  { name: "Hall IV · The Long Dark", cols: 29, rows: 17, keys: 3, embers: 4, traps: 8, oil: 3, lantern: 3.6, braid: 0.16 },
  { name: "Hall V · Gate of Dawn", cols: 33, rows: 19, keys: 3, embers: 5, traps: 10, oil: 4, lantern: 3.4, braid: 0.18 },
];

export function levelConfig(index) {
  return LEVELS[Math.min(index, LEVELS.length - 1)];
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
