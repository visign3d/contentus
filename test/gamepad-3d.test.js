import test from 'node:test';
import assert from 'node:assert/strict';
import { createThreeGamepadController } from '../ui/3d-viewer/gamepad3d.js';
import { createGamepadController } from '../ui/gamepadController.js';

function makeMockThree() {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
    setFromSpherical(s) {
      const sinPhiRadius = Math.sin(s.phi) * s.radius;
      this.x = sinPhiRadius * Math.sin(s.theta);
      this.y = Math.cos(s.phi) * s.radius;
      this.z = sinPhiRadius * Math.cos(s.theta);
      return this;
    }
    setFromMatrixColumn(m, col) {
      const idx = col * 4;
      this.x = m.elements[idx];
      this.y = m.elements[idx + 1];
      this.z = m.elements[idx + 2];
      return this;
    }
  }
  class Spherical {
    constructor(radius = 1, phi = 0, theta = 0) { this.radius = radius; this.phi = phi; this.theta = theta; }
    setFromVector3(v) {
      this.radius = Math.hypot(v.x, v.y, v.z);
      if (this.radius === 0) { this.theta = 0; this.phi = 0; }
      else {
        this.theta = Math.atan2(v.x, v.z);
        this.phi = Math.acos(Math.max(-1, Math.min(1, v.y / this.radius)));
      }
      return this;
    }
  }
  return { Vector3, Spherical };
}

function makePad() {
  return {
    connected: true,
    index: 0,
    id: 'Xbox Wireless Controller',
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0, 0, 0],
  };
}

function makeSlider(min, max, step, value) {
  const classes = new Set();
  const events = [];
  const row = {
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
    },
    scrollIntoView() {},
  };
  return {
    isConnected: true,
    disabled: false,
    min: String(min),
    max: String(max),
    step: String(step),
    value: String(value),
    closest: (sel) => (sel === '.param-row' ? row : null),
    dispatchEvent: (ev) => { events.push(ev.type); return true; },
    _row: row,
    _events: events,
  };
}

test('Three.js gamepad controller orbits, pans, zooms, adjusts sliders, and triggers toggles', () => {
  const saved = new Map(['window', 'document', 'navigator'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const pad = makePad();
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { addEventListener() {}, removeEventListener() {} } });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: false, addEventListener() {}, removeEventListener() {} } });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } });

  const THREE = makeMockThree();
  const camera = {
    position: new THREE.Vector3(0, 2, 6),
    matrix: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
    lookAt() {},
  };
  const controls = {
    target: new THREE.Vector3(0, 2, 0),
    autoRotate: true,
    minDistance: 0.5,
    maxDistance: 50,
  };

  const sliderA = makeSlider(1, 10, 0.5, 4);
  const sliderB = makeSlider(0, 5, 1, 2);
  const actions = [];
  let connectedEvents = 0;

  let gp;
  try {
    gp = createThreeGamepadController({
      THREE,
      camera,
      controls,
      getSliders: () => [sliderA, sliderB],
      onToggleWireframe: () => actions.push('wire'),
      onTogglePbr: () => actions.push('pbr'),
      onToggleParams: () => actions.push('params'),
      onToggleAutoRotate: () => actions.push('orbit'),
      onAutoRotateInterrupted: () => actions.push('orbit_interrupted'),
      onResetView: () => actions.push('reset_view'),
      onResetParams: () => actions.push('reset_params'),
      onBack: () => actions.push('back'),
      onConnectionChange: (conn) => { if (conn) connectedEvents += 1; },
    });

    assert.equal(gp.isConnected(), true);
    assert.equal(connectedEvents, 1);

    // Deadzone: tiny stick drift must not move camera or interrupt autoRotate
    pad.axes[0] = 0.08;
    gp.update(100);
    assert.equal(camera.position.x, 0);
    assert.equal(controls.autoRotate, true);

    // Left stick orbit moves camera azimuth and interrupts autoRotate
    pad.axes[0] = 1.0;
    gp.update(150);
    assert.ok(camera.position.x < 0, 'positive left stick X orbits azimuth');
    assert.equal(controls.autoRotate, false);
    assert.ok(actions.includes('orbit_interrupted'));
    pad.axes[0] = 0;

    // RT zoom in decreases distance to target
    const distBeforeZoom = camera.position.distanceTo(controls.target);
    pad.buttons[7] = { pressed: true, value: 1.0 };
    gp.update(200);
    assert.ok(camera.position.distanceTo(controls.target) < distBeforeZoom, 'RT zooms in');
    pad.buttons[7] = { pressed: false, value: 0 };

    // LT zoom out increases distance to target
    const distAfterIn = camera.position.distanceTo(controls.target);
    pad.buttons[6] = { pressed: true, value: 1.0 };
    gp.update(250);
    assert.ok(camera.position.distanceTo(controls.target) > distAfterIn, 'LT zooms out');
    pad.buttons[6] = { pressed: false, value: 0 };

    // Right stick pan moves camera and target together
    const targetXBefore = controls.target.x;
    const camXBefore = camera.position.x;
    pad.axes[2] = 1.0;
    gp.update(300);
    assert.ok(controls.target.x > targetXBefore, 'right stick pans target');
    assert.ok(Math.abs((camera.position.x - camXBefore) - (controls.target.x - targetXBefore)) < 1e-6);
    pad.axes[2] = 0;

    // D-Pad selects slider and adjusts value with repeat
    pad.buttons[13].pressed = true; // Down -> focus sliderA
    gp.update(350);
    assert.equal(sliderA._row.classList.contains('gp-param-focused'), true);
    pad.buttons[13].pressed = false;

    pad.buttons[15].pressed = true; // Right -> +0.5
    gp.update(400);
    assert.equal(sliderA.value, '4.5');
    assert.ok(sliderA._events.includes('input'));
    gp.update(500); // still before initial repeat delay
    assert.equal(sliderA.value, '4.5');
    gp.update(700); // after 280ms initial delay -> repeats
    assert.equal(sliderA.value, '5');
    pad.buttons[15].pressed = false;

    // Edge-triggered toggles (X, Y, LB, RB, L3, R3, B)
    for (const [idx, expected] of [[2, 'wire'], [3, 'pbr'], [4, 'params'], [5, 'orbit'], [10, 'reset_params'], [11, 'reset_view'], [1, 'back']]) {
      pad.buttons[idx].pressed = true;
      gp.update(800 + idx * 40);
      gp.update(820 + idx * 40); // held must not repeat
      pad.buttons[idx].pressed = false;
      assert.equal(actions.filter((a) => a === expected).length, 1, `button ${idx} triggers ${expected} once`);
    }
  } finally {
    gp?.destroy();
    for (const [k, d] of saved) {
      if (d) Object.defineProperty(globalThis, k, d);
      else delete globalThis[k];
    }
  }
});

test('parent gamepadController yields to 3d-viewer modal while keeping B to close and View fullscreen', () => {
  const saved = new Map(['window', 'document', 'navigator', 'requestAnimationFrame', 'cancelAnimationFrame'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const pad = makePad();
  let frame;
  const events = [];
  const modalEl = { classList: { contains: () => false } };
  const frameEl = { getAttribute: () => '/3d-viewer.html?element=doric_column', src: '/3d-viewer.html?element=doric_column' };
  const closeBtn = { click: () => events.push('close_modal') };
  const open3dBtn = { click: () => events.push('open_3d') };
  let modalOpen = true;
  let drawerOpen = false;

  const elements = {
    infographicModal: { classList: { contains: () => !modalOpen } },
    infographicModalFrame: frameEl,
    btnCloseInfographicModal: closeBtn,
    thumbInfoDrawer: { classList: { contains: () => !drawerOpen } },
    gridViewport: { scrollBy: () => events.push('grid_scroll') },
  };

  Object.defineProperty(globalThis, 'window', { configurable: true, value: { addEventListener() {} } });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      getElementById: (id) => elements[id] || null,
      querySelector: (sel) => (sel === '#tidBody [data-open-3d]' ? open3dBtn : null),
      addEventListener() {},
    },
  });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } });
  Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: (cb) => { frame = cb; return 1; } });
  Object.defineProperty(globalThis, 'cancelAnimationFrame', { configurable: true, value: () => {} });

  let controller;
  try {
    controller = createGamepadController({
      randomizeContent: () => events.push('randomize'),
      toggleCommand: () => events.push('command'),
      setViewDensity: () => events.push('density'),
      toggleTheme: () => events.push('theme'),
      toggleFullscreen: () => events.push('fullscreen'),
    });

    // While 3D viewer modal is open, X/Y/LB/RB/Menu/Right-Stick must NOT fire parent actions
    for (const idx of [0, 2, 3, 4, 5, 9]) controller.triggerButton(idx);
    pad.axes[3] = 0.9;
    frame(16);
    assert.deepEqual(events, []);

    // View (8) and B (1) still work to toggle fullscreen and close modal
    controller.triggerButton(8);
    controller.triggerButton(1);
    assert.deepEqual(events, ['fullscreen', 'close_modal']);

    // When Details drawer is open with a 3D item, A clicks [data-open-3d]
    modalOpen = false;
    drawerOpen = true;
    controller.triggerButton(0);
    assert.deepEqual(events, ['fullscreen', 'close_modal', 'open_3d']);
  } finally {
    controller?.destroy();
    for (const [k, d] of saved) {
      if (d) Object.defineProperty(globalThis, k, d);
      else delete globalThis[k];
    }
  }
});
