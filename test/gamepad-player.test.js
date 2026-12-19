import test from 'node:test';
import assert from 'node:assert/strict';
import { createGamepadController } from '../ui/gamepadController.js';

test('player consumes gamepad input before grid and command handlers, including held inputs', () => {
  const saved = new Map(['window', 'document', 'navigator', 'requestAnimationFrame', 'cancelAnimationFrame'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let frame, active = true;
  const events = [], background = [], directions = [];
  const pad = { connected: true, index: 0, id: 'Test standard gamepad', buttons: Array.from({ length: 16 }, () => ({ pressed: false })), axes: [0, 0, 0, 0] };
  const globals = {
    window: { addEventListener() {} },
    document: { getElementById: () => null, addEventListener() {} },
    navigator: { getGamepads: () => [pad] },
    requestAnimationFrame: callback => { frame = callback; return 1; },
    cancelAnimationFrame() {},
  };
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, value });
  let controller;
  try {
    controller = createGamepadController({
      playerButton: button => { if (!active) return false; events.push(['button', button]); return true; },
      playerDirection: (direction, source) => { if (!active) return false; directions.push([direction, source]); events.push(['direction', direction]); return true; },
      playerScroll: delta => { events.push(['scroll', delta]); return true; },
      isCommandOpen: () => { background.push('command'); return false; },
      randomizeContent: () => background.push('randomize'),
      toggleTheme: () => background.push('theme'),
    });
    pad.buttons[0].pressed = true;
    pad.buttons[15].pressed = true;
    pad.axes[3] = 0.8;
    frame(0);
    assert.deepEqual(events.slice(0, 2), [['button', 0], ['direction', 'right']]);
    assert.ok(events.some(([kind, delta]) => kind === 'scroll' && delta > 0));
    frame(100);
    assert.equal(events.filter(([kind]) => kind === 'button').length, 1, 'held A must not repeatedly toggle pause');
    assert.equal(events.filter(([kind]) => kind === 'direction').length, 1);
    frame(400);
    assert.equal(events.filter(([kind]) => kind === 'direction').length, 2, 'directions repeat after initial delay');
    pad.buttons[15].pressed = false;
    pad.axes[0] = 0.9;
    pad.axes[1] = 0.4;
    frame(410);
    assert.deepEqual(directions.at(-1), ['right', 'stick'], 'left stick routes control navigation separately from the D-pad');
    pad.axes[0] = 0.1;
    pad.axes[1] = 0.1;
    const count = directions.length;
    frame(900);
    assert.equal(directions.length, count, 'stick deadzone must not move focus');
    for (const index of [1, 2, 3, 4, 5, 8, 9, 10]) controller.triggerButton(index);
    assert.deepEqual(background, [], 'player input must never reach the grid behind the dialog');
    active = false;
    controller.triggerButton(2);
    controller.triggerButton(9);
    assert.deepEqual(background, ['randomize', 'theme'], 'normal grid shortcuts resume when the player closes');
  } finally {
    controller?.destroy();
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; }
  }
});
