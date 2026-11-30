// Keyboard + mouse. The loop polls `down()` every frame; `pressed()` is an
// edge that fires once per key press and is cleared by `endFrame()`.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CRAFT = 4;
export const ACTION_USE = 8;
export const ACTION_GATHER = 16;

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

  function code(e) {
    return e.code;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!held.has(e.code)) pressed.add(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  });

  return {
    mouse,
    down(c) {
      return held.has(c);
    },
    pressed(c) {
      return pressed.has(c);
    },
    // WASD / arrows as a normalised direction vector.
    direction() {
      let x = 0;
      let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    takeActions() {
      let a = 0;
      if (pressed.has('Enter') || pressed.has('Space')) a |= ACTION_CONFIRM;
      if (pressed.has('KeyP') || pressed.has('Escape')) a |= ACTION_PAUSE;
      if (pressed.has('KeyC')) a |= ACTION_CRAFT;
      if (pressed.has('KeyQ')) a |= ACTION_USE;
      if (pressed.has('KeyE')) a |= ACTION_GATHER;
      return a;
    },
    // Digit keys 1..5 pressed this frame (hotbar select, or craft in the panel).
    digitPressed() {
      for (let i = 1; i <= 5; i += 1) {
        if (pressed.has(`Digit${i}`)) return i;
      }
      return 0;
    },
    consumeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    endFrame() {
      pressed.clear();
    },
  };
}
