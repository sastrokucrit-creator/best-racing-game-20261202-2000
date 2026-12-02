// DUSK RUSH — keyboard + mouse input. Tracks held keys, translates them into
// a drive input, and reports menu clicks (track cards, buttons). One job:
// what the player is pressing, nothing about what the game does with it.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    clicked: null, // {x, y} in canvas pixels, consumed by the menu
    touch: { up: false, down: false, left: false, right: false },
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    state.clicked = {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  });
  return state;
}

export function driveInput(input) {
  const k = input.keys;
  const steer = (k.has('ArrowLeft') || k.has('a') || input.touch.left ? -1 : 0)
    + (k.has('ArrowRight') || k.has('d') || input.touch.right ? 1 : 0);
  return {
    throttle: k.has('ArrowUp') || k.has('w') || input.touch.up,
    brake: k.has('ArrowDown') || k.has('s') || input.touch.down,
    steer,
    handbrake: k.has(' ') || k.has('Shift'),
  };
}

export function pressed(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

// A click inside a rectangle; consumes the click.
export function clickIn(input, x, y, w, h) {
  if (!input.clicked) return false;
  const c = input.clicked;
  const hit = c.x >= x && c.x <= x + w && c.y >= y && c.y <= y + h;
  if (hit) input.clicked = null;
  return hit;
}

export function consumeClick(input) {
  const c = input.clicked;
  input.clicked = null;
  return c;
}
