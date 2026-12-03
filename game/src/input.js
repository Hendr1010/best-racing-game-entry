// Keyboard (and click-to-start) input. One job: turn keys into a
// driving input the race step understands.

export function createInput() {
  return {
    keys: new Set(),
    throttle: 0, brake: 0, steer: 0, drift: false, nitro: false,
    pausePressed: false, restartPressed: false, mutePressed: false,
    anyKey: false,
  };
}

export function attachKeyboard(input, element) {
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!input.keys.has(k)) {
      if (k === 'p') input.pausePressed = true;
      if (k === 'r') input.restartPressed = true;
      if (k === 'm') input.mutePressed = true;
    }
    input.keys.add(k);
    input.anyKey = true;
    refresh(input);
  };
  const up = (e) => {
    input.keys.delete(e.key.toLowerCase());
    refresh(input);
  };
  element.addEventListener('keydown', down);
  element.addEventListener('keyup', up);
  element.addEventListener('blur', () => { input.keys.clear(); refresh(input); });
  return () => {
    element.removeEventListener('keydown', down);
    element.removeEventListener('keyup', up);
  };
}

function refresh(input) {
  const k = input.keys;
  input.throttle = (k.has('arrowup') || k.has('w')) ? 1 : 0;
  input.brake = (k.has('arrowdown') || k.has('s')) ? 1 : 0;
  input.steer = (k.has('arrowleft') || k.has('a') ? -1 : 0) + (k.has('arrowright') || k.has('d') ? 1 : 0);
  input.drift = k.has('shift');
  input.nitro = k.has(' ');
}

export function readDrivingInput(input) {
  return {
    throttle: input.throttle, brake: input.brake, steer: input.steer,
    drift: input.drift, nitro: input.nitro,
  };
}
