// Keyboard + mouse input. Tracks held keys and one-shot presses, and turns a
// mouse click into a world-space scan request.

export function makeInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // one-shot keys, consumed by the game loop each tick
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  let anyKey = false;

  function onKeyDown(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
    anyKey = true;
  }
  function onKeyUp(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    keys.delete(k);
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  }
  function onMouseDown(e) {
    onMouseMove(e);
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  // Losing focus (alt-tab, devtools) must never leave a key stuck down.
  window.addEventListener('blur', () => { keys.clear(); pressed.clear(); });

  return {
    // Held-state queries the flight code reads every tick.
    thrust() { return keys.has('w') || keys.has('arrowup'); },
    brake() { return keys.has('s') || keys.has('arrowdown'); },
    turnLeft() { return keys.has('a') || keys.has('arrowleft'); },
    turnRight() { return keys.has('d') || keys.has('arrowright'); },
    // One-shot presses, consumed once per tick.
    consume(key) {
      const k = key.length === 1 ? key.toLowerCase() : key;
      if (pressed.has(k)) { pressed.delete(k); return true; }
      return false;
    },
    consumeAny() { const v = anyKey; anyKey = false; return v; },
    // Mouse click this tick (screen pixels), or null.
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    mouse,
  };
}
