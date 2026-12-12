// Input abstraction: the game asks for ACTIONS ("dash", "flare", a move
// vector), never raw keys, so keyboard and mouse stay interchangeable and
// the controls legend on screen always matches what the code reads.

const KEY_ACTIONS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'dash', ShiftRight: 'dash',
  Space: 'flare',
  KeyP: 'pause', Escape: 'pause',
  KeyR: 'restart', KeyM: 'mute', Enter: 'confirm',
  Digit1: 'choice1', Digit2: 'choice2', Digit3: 'choice3',
};

export function createInput(canvas, onClick) {
  const held = new Set();
  const pressedQueue = [];
  window.addEventListener('keydown', (event) => {
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'flare'].includes(action)) event.preventDefault();
    if (!event.repeat) pressedQueue.push(action);
    held.add(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEY_ACTIONS[event.code];
    if (action) held.delete(action);
  });
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    onClick(x, y, event.button);
  });
  return {
    held: (action) => held.has(action),
    // One-shot actions (pause, flare, confirm) drain once per frame.
    drainPressed() {
      const out = pressedQueue.slice();
      pressedQueue.length = 0;
      return out;
    },
    moveVector() {
      let x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      let y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      const len = Math.hypot(x, y);
      if (len > 0) { x /= len; y /= len; }
      return { x, y };
    },
  };
}
