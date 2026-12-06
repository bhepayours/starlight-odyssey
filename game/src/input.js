// Keyboard and pointer input. Held keys give a steering direction; one-shot
// presses (start, pause, mine, map, ship choice) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost and never
// counted twice. Clicks land on the canvas and are read as a point.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MINE = 4;
export const ACTION_MAP = 8;
export const ACTION_SHIP1 = 16;
export const ACTION_SHIP2 = 32;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MINE = new Set(['KeyE']);
const MAP = new Set(['KeyM']);

export function createInput(target) {
  const keys = { left: false, right: false, up: false, down: false, mine: false };
  let actions = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) keys.left = true;
    else if (RIGHT.has(event.code)) keys.right = true;
    else if (UP.has(event.code)) keys.up = true;
    else if (DOWN.has(event.code)) keys.down = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (MINE.has(event.code)) { keys.mine = true; if (!event.repeat) actions |= ACTION_MINE; }
    else if (MAP.has(event.code)) { if (!event.repeat) actions |= ACTION_MAP; }
    else if (event.code === 'Digit1') { if (!event.repeat) actions |= ACTION_SHIP1; }
    else if (event.code === 'Digit2') { if (!event.repeat) actions |= ACTION_SHIP2; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) keys.left = false;
    else if (RIGHT.has(event.code)) keys.right = false;
    else if (UP.has(event.code)) keys.up = false;
    else if (DOWN.has(event.code)) keys.down = false;
    else if (MINE.has(event.code)) keys.mine = false;
  });
  window.addEventListener('blur', () => {
    keys.left = keys.right = keys.up = keys.down = keys.mine = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (1280 / rect.width),
      y: (event.clientY - rect.top) * (720 / rect.height),
    };
    actions |= ACTION_CONFIRM;
  });

  return {
    thrust() {
      return {
        x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
        y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0),
      };
    },
    mineHeld() { return keys.mine; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
