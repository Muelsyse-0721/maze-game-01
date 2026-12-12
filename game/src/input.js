// Keyboard and mouse input. Held directions are reported every frame so the
// player glides smoothly; discrete keys (pulse, pause, restart…) fire once.
import { DIRS } from './maze.js';

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

export function attachInput(canvas, handlers) {
  const held = new Set();
  let lastDir = null;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (KEY_DIRS[event.code]) event.preventDefault();
      return;
    }
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      held.add(event.code);
      lastDir = dir;
      handlers.onDirection(dir);
      return;
    }
    if (event.code === 'Space') { event.preventDefault(); handlers.onPulse(); }
    else if (event.code === 'KeyC') handlers.onChalkMode();
    else if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPause();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMute();
    else if (event.code === 'KeyH') handlers.onHelp();
    else if (event.code === 'Enter') handlers.onConfirm();
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (lastDir && ![...held].some((code) => KEY_DIRS[code] === lastDir)) {
      const still = [...held].map((code) => KEY_DIRS[code]).filter(Boolean);
      lastDir = still.length ? still[still.length - 1] : null;
    }
  });
  window.addEventListener('blur', () => { held.clear(); lastDir = null; });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    handlers.onPointer(event.clientX, event.clientY, event.button === 2);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    heldDirection() { return lastDir; },
    dashing(keys) { return keys.shift; },
  };
}

export function shiftHeld(event) { return Boolean(event && event.shiftKey); }
