// Keyboard and mouse input. WASD/arrows move, Space flares the lantern,
// C drops a chalk mark, R restarts the hall, Enter advances screens.
// Clicking a corridor sets a click-to-walk route along the maze graph.
export function createInput(canvas, handlers) {
  const held = new Set();
  const keyMap = {
    ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  };
  window.addEventListener("keydown", (event) => {
    if (keyMap[event.code]) { held.add(keyMap[event.code]); event.preventDefault(); }
    if (event.code === "Space") { handlers.onFlare(); event.preventDefault(); }
    if (event.code === "KeyC") handlers.onChalk();
    if (event.code === "KeyR") handlers.onRestart();
    if (event.code === "Enter") handlers.onAdvance();
    handlers.onAnyGesture();
  });
  window.addEventListener("keyup", (event) => {
    if (keyMap[event.code]) held.delete(keyMap[event.code]);
  });
  canvas.addEventListener("pointerdown", (event) => {
    handlers.onAnyGesture();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    handlers.onCanvasClick(x, y);
  });
  return {
    direction() {
      return {
        x: (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0),
        y: (held.has("down") ? 1 : 0) - (held.has("up") ? 1 : 0),
      };
    },
    anyHeld() { return held.size > 0; },
  };
}
