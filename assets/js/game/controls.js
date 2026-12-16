export const ACTIONS = [
  { id: 'up', label: 'Up', hint: 'Move up' },
  { id: 'down', label: 'Down', hint: 'Move down' },
  { id: 'left', label: 'Left', hint: 'Move left' },
  { id: 'right', label: 'Right', hint: 'Move right' },
  { id: 'start', label: 'Start', hint: 'Start a run and restart' },
  { id: 'pause', label: 'Pause', hint: 'Pause or resume' }
];

export const TOUCH_SCHEMES = {
  play: [
    { key: 'drag', label: 'Drag' },
    { key: 'follow', label: 'Follow finger' }
  ]
};

export const DEFAULT_TOUCH = { play: 'drag' };

export const TOUCH_ROWS = [{ mode: 'play', label: 'Steering', hint: 'How to move your ship on a touchscreen' }];

export const TOUCH_NOTE = 'Drag: slide a finger anywhere and the ship moves the same amount. Follow finger: the ship flies to just above your finger.';

export const DEFAULT_KEYS = {
  up: ['ArrowUp', 'KeyW', ''],
  down: ['ArrowDown', 'KeyS', ''],
  left: ['ArrowLeft', 'KeyA', ''],
  right: ['ArrowRight', 'KeyD', ''],
  start: ['Space', '', ''],
  pause: ['KeyP', 'Escape', '']
};

export const DEFAULT_PAD = {
  up: [12, -1],
  down: [13, -1],
  left: [14, -1],
  right: [15, -1],
  start: [0, -1],
  pause: [9, -1]
};

const DEADZONE = 0.3;

export function stickActions(p) {
  const x = p.axes[0] || 0;
  const y = p.axes[1] || 0;
  const out = [];
  if (x < -DEADZONE) out.push('left');
  else if (x > DEADZONE) out.push('right');
  if (y < -DEADZONE) out.push('up');
  else if (y > DEADZONE) out.push('down');
  return out;
}

export const PAD_NOTE = 'The left stick also moves the ship. Your ship fires on its own. In menus the D-pad moves, A selects and B goes back.';