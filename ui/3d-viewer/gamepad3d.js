/**
 * Gamepad / Xbox Controller support for Contentus Procedural Three.js Viewers.
 * Uses the W3C Web Gamepad API (`navigator.getGamepads()`).
 *
 * Mapping (Standard / Xbox layout):
 *   Left Stick (axes 0, 1)  — Orbit camera around target
 *   Right Stick (axes 2, 3) — Pan camera & target in view plane
 *   LT / RT (buttons 6, 7)  — Smooth analog zoom out / zoom in
 *   D-Pad Up / Down (12/13) — Select procedural parameter slider
 *   D-Pad Left / Right (14/15) — Adjust focused parameter value
 *   X (2)                   — Toggle wireframe
 *   Y (3)                   — Toggle PBR textures / clay
 *   LB (4)                  — Toggle parameters panel (or Studio action)
 *   RB (5)                  — Toggle turntable auto-rotate
 *   L3 (10)                 — Reset procedural parameters
 *   R3 (11)                 — Reset camera view
 *   B (1)                   — Back / exit embedded viewer
 */

const STICK_DEADZONE = 0.16;
const TRIGGER_DEADZONE = 0.06;
const DPAD_REPEAT_INITIAL_MS = 280;
const DPAD_REPEAT_RATE_MS = 75;

const ORBIT_SPEED = 2.1; // rad/s at full stick deflection
const PAN_SPEED = 0.95; // target-distance units/s at full stick deflection
const ZOOM_SPEED = 1.65; // exponential zoom factor/s at full trigger press

function shapeAxis(raw, deadzone = STICK_DEADZONE) {
  const mag = Math.abs(raw || 0);
  if (mag <= deadzone) return 0;
  const norm = Math.min(1, (mag - deadzone) / (1 - deadzone));
  return Math.sign(raw) * Math.pow(norm, 1.55);
}

function readTrigger(button) {
  if (!button) return 0;
  const val = typeof button.value === 'number' ? button.value : (button.pressed ? 1 : 0);
  return val > TRIGGER_DEADZONE ? Math.min(1, (val - TRIGGER_DEADZONE) / (1 - TRIGGER_DEADZONE)) : 0;
}

function isPressed(button) {
  return Boolean(button && (button.pressed || button.value > 0.5));
}

function roundToStep(value, step, min) {
  if (!step || step <= 0) return value;
  const base = Number.isFinite(min) ? min : 0;
  const snapped = base + Math.round((value - base) / step) * step;
  const decimals = Math.max(0, Math.min(6, (String(step).split('.')[1] || '').length));
  return Number(snapped.toFixed(decimals));
}

export function createThreeGamepadController({
  THREE,
  camera,
  controls,
  getSliders = () => [],
  isActive = () => !document.hidden,
  isFlyMode = () => false,
  getFlySpeed = () => 7.0,
  onToggleFlyMode,
  onToggleWireframe,
  onTogglePbr,
  onToggleParams,
  onToggleAutoRotate,
  onAutoRotateInterrupted,
  onResetView,
  onResetParams,
  onBack,
  onOpenParams,
  onConnectionChange,
  minDistance = 0.35,
  maxDistance = 120,
}) {
  let connectedIndex = null;
  let connectedLabel = '';
  let prevButtons = [];
  let heldDpad = null;
  let nextRepeatAt = 0;
  let lastTime = 0;
  let focusedSlider = null;

  const offset = new THREE.Vector3();
  const spherical = new THREE.Spherical();
  const panRight = new THREE.Vector3();
  const panUp = new THREE.Vector3();
  const panDelta = new THREE.Vector3();
  const flyFwd = new THREE.Vector3();
  const flyEuler = typeof THREE.Euler === 'function' ? new THREE.Euler(0, 0, 0, 'YXZ') : null;

  function clearSliderFocus() {
    if (focusedSlider) {
      focusedSlider.closest?.('.param-row')?.classList.remove('gp-param-focused');
      focusedSlider = null;
    }
  }

  function focusSlider(input) {
    clearSliderFocus();
    if (!input || !input.isConnected) return;
    focusedSlider = input;
    const row = input.closest?.('.param-row');
    row?.classList.add('gp-param-focused');
    row?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }

  function getActiveSliders() {
    const list = getSliders() || [];
    return list.filter((el) => el && el.isConnected && !el.disabled);
  }

  function stepSliderFocus(delta) {
    onOpenParams?.();
    const sliders = getActiveSliders();
    if (!sliders.length) return;
    const idx = sliders.indexOf(focusedSlider);
    const nextIdx = idx === -1 ? (delta > 0 ? 0 : sliders.length - 1) : (idx + delta + sliders.length) % sliders.length;
    focusSlider(sliders[nextIdx]);
  }

  function adjustFocusedSlider(direction) {
    onOpenParams?.();
    const sliders = getActiveSliders();
    if (!sliders.length) return;
    if (!focusedSlider || !sliders.includes(focusedSlider)) {
      focusSlider(sliders[0]);
    }
    const input = focusedSlider;
    if (!input) return;
    const step = Number(input.step) || 1;
    const min = input.min !== '' && input.min !== undefined ? Number(input.min) : -Infinity;
    const max = input.max !== '' && input.max !== undefined ? Number(input.max) : Infinity;
    const current = Number(input.value);
    const rawNext = current + direction * step;
    const clamped = Math.max(min, Math.min(max, roundToStep(rawNext, step, min)));
    if (clamped === current) return;
    input.value = String(clamped);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function readPrimaryGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
    const pads = navigator.getGamepads();
    if (!pads) return null;
    if (connectedIndex !== null && pads[connectedIndex]?.connected) {
      return pads[connectedIndex];
    }
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]?.connected) {
        connectedIndex = i;
        return pads[i];
      }
    }
    return null;
  }

  function setConnected(gp) {
    const nextIndex = gp ? (gp.index ?? 0) : null;
    const nextLabel = gp ? (gp.id || 'Gamepad') : '';
    if (nextIndex === connectedIndex && nextLabel === connectedLabel) return;
    connectedIndex = nextIndex;
    connectedLabel = nextLabel;
    if (connectedIndex === null) {
      prevButtons = [];
      heldDpad = null;
      clearSliderFocus();
    }
    onConnectionChange?.(connectedIndex !== null, connectedLabel);
  }

  function handleButtonPress(idx) {
    switch (idx) {
      case 0:
        onToggleFlyMode?.();
        break;
      case 1:
        onBack?.();
        break;
      case 2:
        onToggleWireframe?.();
        break;
      case 3:
        onTogglePbr?.();
        break;
      case 4:
        onToggleParams?.();
        break;
      case 5:
        onToggleAutoRotate?.();
        break;
      case 10:
        onResetParams?.();
        break;
      case 11:
        onResetView?.();
        break;
      default:
        break;
    }
  }

  function handleDpad(dir) {
    if (dir === 'up') stepSliderFocus(-1);
    else if (dir === 'down') stepSliderFocus(1);
    else if (dir === 'left') adjustFocusedSlider(-1);
    else if (dir === 'right') adjustFocusedSlider(1);
  }

  function applyCameraMotion(gp, dt) {
    if (!camera || !controls || dt <= 0) return;

    const lx = shapeAxis(gp.axes?.[0]);
    const ly = shapeAxis(gp.axes?.[1]);
    const rx = shapeAxis(gp.axes?.[2]);
    const ry = shapeAxis(gp.axes?.[3]);
    const lt = readTrigger(gp.buttons?.[6]);
    const rt = readTrigger(gp.buttons?.[7]);

    const hasOrbit = lx !== 0 || ly !== 0;
    const hasPan = rx !== 0 || ry !== 0;
    const hasZoom = lt !== 0 || rt !== 0;
    if (!hasOrbit && !hasPan && !hasZoom) return;

    // Pause turntable auto-rotate when user manually moves camera
    if ((hasOrbit || hasPan || hasZoom) && controls.autoRotate) {
      controls.autoRotate = false;
      onAutoRotateInterrupted?.();
    }

    if (isFlyMode()) {
      // First-person Fly-Through controls:
      // Right Stick = Look (yaw/pitch), Left Stick = Fly Forward/Back + Strafe, RT/LT = Fly Up/Down
      if (hasPan && flyEuler) {
        flyEuler.setFromQuaternion(camera.quaternion, 'YXZ');
        flyEuler.y -= rx * ORBIT_SPEED * dt;
        flyEuler.x = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, flyEuler.x - ry * ORBIT_SPEED * dt));
        flyEuler.z = 0;
        camera.quaternion.setFromEuler(flyEuler);
      }
      const speed = Math.max(1.5, Number(getFlySpeed?.() || 7.0));
      camera.getWorldDirection(flyFwd);
      panRight.setFromMatrixColumn(camera.matrix, 0).normalize();
      panDelta.set(0, 0, 0);
      if (ly !== 0) panDelta.addScaledVector(flyFwd, -ly * speed * dt);
      if (lx !== 0) panDelta.addScaledVector(panRight, lx * speed * dt);
      if (rt !== 0 || lt !== 0) panDelta.y += (rt - lt) * speed * 0.85 * dt;
      camera.position.add(panDelta);
      // Keep OrbitControls target anchored just ahead of the camera along view direction
      camera.getWorldDirection(flyFwd);
      controls.target.copy(camera.position).addScaledVector(flyFwd, 2.5);
      controls.update();
      return;
    }

    offset.copy(camera.position).sub(controls.target);

    if (hasOrbit || hasZoom) {
      spherical.setFromVector3(offset);
      if (hasOrbit) {
        spherical.theta -= lx * ORBIT_SPEED * dt;
        spherical.phi -= ly * ORBIT_SPEED * dt;
        const minPhi = Math.max(0.06, controls.minPolarAngle ?? 0.06);
        const maxPhi = Math.min(Math.PI - 0.06, controls.maxPolarAngle ?? (Math.PI - 0.06));
        spherical.phi = Math.max(minPhi, Math.min(maxPhi, spherical.phi));
      }
      if (hasZoom) {
        const minD = Math.max(minDistance, controls.minDistance || 0);
        const maxD = Number.isFinite(controls.maxDistance) && controls.maxDistance > 0
          ? Math.min(maxDistance, controls.maxDistance)
          : maxDistance;
        spherical.radius *= Math.exp((lt - rt) * ZOOM_SPEED * dt);
        spherical.radius = Math.max(minD, Math.min(maxD, spherical.radius));
      }
      offset.setFromSpherical(spherical);
      camera.position.copy(controls.target).add(offset);
    }

    if (hasPan) {
      const dist = Math.max(0.5, camera.position.distanceTo(controls.target));
      const panScale = dist * PAN_SPEED * dt;
      panRight.setFromMatrixColumn(camera.matrix, 0);
      panUp.setFromMatrixColumn(camera.matrix, 1);
      panDelta
        .set(0, 0, 0)
        .addScaledVector(panRight, rx * panScale)
        .addScaledVector(panUp, -ry * panScale);
      camera.position.add(panDelta);
      controls.target.add(panDelta);
    }

    camera.lookAt(controls.target);
  }

  function update(now = performance.now()) {
    const dt = lastTime > 0 ? Math.min(0.05, Math.max(0, (now - lastTime) / 1000)) : 1 / 60;
    lastTime = now;

    const gp = readPrimaryGamepad();
    if (!gp) {
      if (connectedIndex !== null) setConnected(null);
      return false;
    }
    if (connectedIndex !== (gp.index ?? 0)) {
      setConnected(gp);
    }

    if (!isActive()) {
      prevButtons = Array.from(gp.buttons || [], isPressed);
      heldDpad = null;
      return false;
    }

    // 1. Edge-triggered buttons (skip triggers 6/7 and D-pad 12..15)
    const buttons = gp.buttons || [];
    for (let i = 0; i < buttons.length; i++) {
      if (i === 6 || i === 7 || (i >= 12 && i <= 15)) continue;
      const down = isPressed(buttons[i]);
      const wasDown = Boolean(prevButtons[i]);
      if (down && !wasDown) handleButtonPress(i);
      prevButtons[i] = down;
    }

    // 2. D-Pad with repeat for parameter selection & adjustment
    let dpadDir = null;
    if (isPressed(buttons[12])) dpadDir = 'up';
    else if (isPressed(buttons[13])) dpadDir = 'down';
    else if (isPressed(buttons[14])) dpadDir = 'left';
    else if (isPressed(buttons[15])) dpadDir = 'right';

    if (dpadDir) {
      if (dpadDir !== heldDpad) {
        heldDpad = dpadDir;
        handleDpad(dpadDir);
        nextRepeatAt = now + DPAD_REPEAT_INITIAL_MS;
      } else if (now >= nextRepeatAt) {
        handleDpad(dpadDir);
        nextRepeatAt = now + DPAD_REPEAT_RATE_MS;
      }
    } else {
      heldDpad = null;
    }

    // 3. Continuous analog camera controls (Left Stick orbit, Right Stick pan, LT/RT zoom)
    applyCameraMotion(gp, dt);
    return true;
  }

  function onConnectEvent(e) {
    if (e?.gamepad) setConnected(e.gamepad);
  }
  function onDisconnectEvent(e) {
    if (!e?.gamepad || connectedIndex === e.gamepad.index) {
      const other = readPrimaryGamepad();
      setConnected(other && other.index !== e?.gamepad?.index ? other : null);
    }
  }
  function onPointerDown() {
    clearSliderFocus();
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('gamepadconnected', onConnectEvent);
    window.addEventListener('gamepaddisconnected', onDisconnectEvent);
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('pointerdown', onPointerDown);
  }

  const initialPad = readPrimaryGamepad();
  if (initialPad) setConnected(initialPad);

  return {
    update,
    isConnected: () => connectedIndex !== null,
    getControllerName: () => connectedLabel,
    clearSliderFocus,
    destroy() {
      clearSliderFocus();
      if (typeof window !== 'undefined' && window.removeEventListener) {
        window.removeEventListener('gamepadconnected', onConnectEvent);
        window.removeEventListener('gamepaddisconnected', onDisconnectEvent);
      }
      if (typeof document !== 'undefined' && document.removeEventListener) {
        document.removeEventListener('pointerdown', onPointerDown);
      }
    },
  };
}
