// Keyboard and mouse: throttle discipline, pitch and roll, cargo, gear,
// flaps, camera, pause, help — controls that answer at every speed.

export function createInput(onAction) {
  const keys = new Set();
  const input = { throttle: 0, pitch: 0, roll: 0, mousePitch: 0, mouseRoll: 0 };
  let dragging = false, lastX = 0, lastY = 0;

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === ' ') onAction('cargo');
    else if (key === 'f') onAction('flaps');
    else if (key === 'g') onAction('gear');
    else if (key === 'c') onAction('camera');
    else if (key === 'h') onAction('hangar');
    else if (key === 'm') onAction('campaign');
    else if (key === 'p' || key === 'escape') onAction('pause');
    else if (key === 'n') onAction('mute');
    else if (key === 'r') onAction('restart');
    else if (key === 'enter') onAction('confirm');
    else if (key === '?') onAction('help');
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

  window.addEventListener('pointerdown', (event) => {
    dragging = true; lastX = event.clientX; lastY = event.clientY;
  });
  window.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    input.mouseRoll = Math.max(-1, Math.min(1, (event.clientX - lastX) / 90));
    input.mousePitch = Math.max(-1, Math.min(1, (lastY - event.clientY) / 90));
  });
  window.addEventListener('pointerup', () => {
    dragging = false; input.mouseRoll = 0; input.mousePitch = 0;
  });

  input.poll = function pollInput() {
    input.throttle = (keys.has('w') ? 1 : 0) + (keys.has('s') ? -1 : 0);
    input.pitch = (keys.has('arrowup') ? 1 : 0) + (keys.has('arrowdown') ? -1 : 0) + input.mousePitch;
    input.roll = (keys.has('arrowright') || keys.has('d') ? 1 : 0)
      + (keys.has('arrowleft') || keys.has('a') ? -1 : 0) + input.mouseRoll;
    input.pitch = Math.max(-1, Math.min(1, input.pitch));
    input.roll = Math.max(-1, Math.min(1, input.roll));
    return input;
  };
  return input;
}
