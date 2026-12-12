// Keyboard and mouse input. Held keys steer; tool keys are edge-triggered
// so one press is one pulse, one chalk mark, one dash.

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false };

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
    if (!e.repeat) pressed.add(key);
    held.add(key);
  });
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) / rect.width;
    mouse.y = (e.clientY - rect.top) / rect.height;
  });
  canvas.addEventListener('mousedown', () => { mouse.down = true; mouse.clicked = true; });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  function axis() {
    let x = 0, y = 0;
    if (held.has('a') || held.has('arrowleft')) x -= 1;
    if (held.has('d') || held.has('arrowright')) x += 1;
    if (held.has('w') || held.has('arrowup')) y -= 1;
    if (held.has('s') || held.has('arrowdown')) y += 1;
    return { x, y };
  }

  // Snapshot for one simulation step; consumes edge-triggered presses.
  function poll() {
    const { x, y } = axis();
    const snap = {
      x, y,
      dash: pressed.has('shift'),
      pulse: pressed.has(' '),
      chalk: pressed.has('c'),
      pause: pressed.has('p') || pressed.has('escape'),
      mute: pressed.has('m'),
      restart: pressed.has('r'),
      confirm: pressed.has('enter') || pressed.has(' ') || mouse.clicked,
      anyKey: pressed.size > 0 || mouse.clicked,
      mouse: { ...mouse },
    };
    pressed.clear();
    mouse.clicked = false;
    return snap;
  }

  return { poll, mouse };
}
