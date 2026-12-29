/**
 * Xbox / Standard Gamepad Controller for CONTENTUS.samaversum.com
 * Uses the W3C Web Gamepad API (`navigator.getGamepads()`).
 *
 * Standard Xbox Button Mapping:
 *   0  A          - Open focused tile / launch Infographic or Map / execute command
 *   1  B          - Close active modal, Details Panel, or Command Line
 *   2  X          - Randomize content order
 *   3  Y          - Focus / toggle toolbar Command Line
 *   4  LB         - Previous View Density (Full -> Compact -> Thumb)
 *   5  RB         - Next View Density (Thumb -> Compact -> Full)
 *   8  View (⧉)   - Toggle Fullscreen
 *   9  Menu (≡)   - Toggle Dark / Light theme
 *   10 L3        - Open Content Player Setup
 *   Player open: Left Stick navigates controls, L3 focuses Play/Pause,
 *                A activates focused control, B Close, X Stop, Y/Menu Settings,
 *                LB/RB or D-Pad Left/Right Previous/Next, View Fullscreen.
 *   12 D-Pad Up   - Navigate up / previous suggestion
 *   13 D-Pad Down - Navigate down / next suggestion
 *   14 D-Pad Left - Navigate left / previous item in Details Panel
 *   15 D-Pad Right- Navigate right / next item in Details Panel
 *   Axes 0/1      - Left Stick (spatial navigation)
 *   Axes 2/3      - Right Stick (smooth vertical scroll)
 */

const DEADZONE = 0.28;
const STICK_REPEAT_INITIAL_MS = 320;
const STICK_REPEAT_RATE_MS = 115;
const SCROLL_SPEED_PX = 18;
const DENSITIES = ['thumbnail', 'compact', 'full'];

export function createGamepadController(ctx) {
  let rafId = null;
  let connectedIndex = null;
  let connectedLabel = '';
  let focusedEl = null;

  // Previous button pressed states (edge detection)
  let prevButtons = [];
  // Directional repeat timers
  let heldDir = null;
  let heldSource = null;
  let nextRepeatAt = 0;

  const badgeEl = document.getElementById('gamepadBadge');
  const viewportEl = document.getElementById('gridViewport');
  const itemsLayerEl = document.getElementById('gridItemsLayer');

  function getVisibleTiles() {
    if (!itemsLayerEl) return [];
    return [...itemsLayerEl.querySelectorAll('.grid-item')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
  }

  function clearFocusRing() {
    if (focusedEl) {
      focusedEl.classList.remove('gp-focused');
      focusedEl = null;
    }
    itemsLayerEl?.querySelectorAll('.grid-item.gp-focused').forEach((el) => el.classList.remove('gp-focused'));
  }

  function setFocusedTile(el, { scroll = true } = {}) {
    clearFocusRing();
    if (!el || !el.isConnected) return;
    focusedEl = el;
    focusedEl.classList.add('gp-focused');
    if (scroll) {
      focusedEl.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
  }

  function ensureFocusedTile() {
    if (focusedEl && focusedEl.isConnected) return focusedEl;
    const tiles = getVisibleTiles();
    if (!tiles.length) return null;
    setFocusedTile(tiles[0], { scroll: false });
    return tiles[0];
  }

  /**
   * 2D spatial navigation using actual tile bounding boxes so it works
   * across Thumb (150px), Compact (236px), and Full (responsive 1fr) grids.
   */
  function moveSpatial(dir) {
    const tiles = getVisibleTiles();
    if (!tiles.length) return;
    const cur = ensureFocusedTile();
    if (!cur) return;

    const cr = cur.getBoundingClientRect();
    const cx = cr.left + cr.width / 2;
    const cy = cr.top + cr.height / 2;

    let best = null;
    let bestScore = Infinity;

    for (const tile of tiles) {
      if (tile === cur) continue;
      const r = tile.getBoundingClientRect();
      const tx = r.left + r.width / 2;
      const ty = r.top + r.height / 2;
      const dx = tx - cx;
      const dy = ty - cy;

      if (dir === 'right' && dx <= 8) continue;
      if (dir === 'left' && dx >= -8) continue;
      if (dir === 'down' && dy <= 8) continue;
      if (dir === 'up' && dy >= -8) continue;

      const primary = dir === 'left' || dir === 'right' ? Math.abs(dx) : Math.abs(dy);
      const secondary = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
      // Strongly prefer aligned rows/columns
      const score = primary + secondary * 2.4;
      if (score < bestScore) {
        bestScore = score;
        best = tile;
      }
    }

    // Wrap horizontally to next/prev item if at row edge
    if (!best && (dir === 'left' || dir === 'right')) {
      const idx = tiles.indexOf(cur);
      const nextIdx = dir === 'right' ? idx + 1 : idx - 1;
      if (nextIdx >= 0 && nextIdx < tiles.length) best = tiles[nextIdx];
    }

    if (best) setFocusedTile(best);
  }

  function isModalVisible(id) {
    const el = document.getElementById(id);
    return Boolean(el && !el.classList.contains('hidden'));
  }

  function is3dViewerModalOpen() {
    if (!isModalVisible('infographicModal')) return false;
    const frame = document.getElementById('infographicModalFrame');
    return Boolean(frame && /\/3d-viewer\.html(?:$|\?)/i.test(frame.getAttribute('src') || frame.src || ''));
  }

  function handleDirection(dir, source = 'dpad') {
    if (ctx.playerDirection?.(dir, source)) return;
    if (is3dViewerModalOpen()) return;
    // 1. If Command Line dropdown is open, navigate suggestions
    if (ctx.isCommandOpen?.()) {
      const input = document.getElementById('cmdInput');
      if (dir === 'down' || dir === 'up') {
        input?.dispatchEvent(new KeyboardEvent('keydown', { key: dir === 'down' ? 'ArrowDown' : 'ArrowUp', bubbles: true, cancelable: true }));
      } else if (dir === 'right') {
        input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
      }
      return;
    }

    // 2. If Details Panel is open, Left/Right steps Prev/Next item, Up/Down scrolls drawer body
    if (isModalVisible('thumbInfoDrawer') && !isModalVisible('infographicModal') && !isModalVisible('osmMapModal')) {
      if (dir === 'left') {
        document.getElementById('btnTidPrev')?.click();
        return;
      }
      if (dir === 'right') {
        document.getElementById('btnTidNext')?.click();
        return;
      }
      if (dir === 'up' || dir === 'down') {
        const body = document.getElementById('tidBody');
        body?.scrollBy({ top: dir === 'down' ? 140 : -140, behavior: 'smooth' });
        return;
      }
    }

    // 3. Default: 2D spatial grid navigation
    moveSpatial(dir);
  }

  function handleButtonPress(btnIdx) {
    if (ctx.playerButton?.(btnIdx)) return;
    if (is3dViewerModalOpen() && btnIdx !== 1 && btnIdx !== 8) return;
    switch (btnIdx) {
      case 0: {
        // A — Confirm / Open / Launch
        if (ctx.isCommandOpen?.()) {
          const input = document.getElementById('cmdInput');
          input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
          return;
        }
        if (isModalVisible('infographicModal') || isModalVisible('osmMapModal') || isModalVisible('lightbox')) {
          return;
        }
        if (isModalVisible('thumbInfoDrawer')) {
          // Primary interactive action inside Details Panel: launch 3D Viewer, Infographic, or Map if present
          const open3dBtn = document.querySelector('#tidBody [data-open-3d]');
          if (open3dBtn) {
            open3dBtn.click();
            return;
          }
          const infoBtn = document.querySelector('#tidBody [data-open-infographic]');
          if (infoBtn) {
            infoBtn.click();
            return;
          }
          const mapBtn = document.querySelector('#tidBody [data-open-osm]');
          if (mapBtn) {
            mapBtn.click();
            return;
          }
          return;
        }
        const tile = ensureFocusedTile();
        if (tile) {
          const itemId = tile.dataset.itemId;
          if (itemId) ctx.openTileInfo?.(itemId);
          else tile.click();
        }
        break;
      }
      case 1: {
        // B — Back / Close active layer (topmost first)
        if (ctx.isCommandOpen?.()) {
          ctx.closeCommand?.();
          return;
        }
        if (isModalVisible('infographicModal')) {
          document.getElementById('btnCloseInfographicModal')?.click();
          return;
        }
        if (isModalVisible('osmMapModal')) {
          document.getElementById('btnCloseOsmModal')?.click();
          return;
        }
        if (isModalVisible('lightbox')) {
          document.getElementById('btnCloseLightbox')?.click();
          return;
        }
        if (isModalVisible('contentFiltersPopover')) {
          document.getElementById('btnCfClose')?.click();
          return;
        }
        if (isModalVisible('thumbInfoDrawer')) {
          document.getElementById('btnTidClose')?.click();
          return;
        }
        clearFocusRing();
        break;
      }
      case 2: {
        // X — Randomize content order
        ctx.randomizeContent?.();
        break;
      }
      case 3: {
        // Y — Toggle Command Line
        ctx.toggleCommand?.();
        break;
      }
      case 4: {
        // LB — Previous View Density
        const cur = ctx.getViewDensity?.() || 'full';
        const idx = DENSITIES.indexOf(cur);
        const next = DENSITIES[(idx - 1 + DENSITIES.length) % DENSITIES.length];
        ctx.setViewDensity?.(next);
        ctx.toast?.(`View → ${next === 'thumbnail' ? 'Thumb' : next[0].toUpperCase() + next.slice(1)}`);
        break;
      }
      case 5: {
        // RB — Next View Density
        const cur = ctx.getViewDensity?.() || 'full';
        const idx = DENSITIES.indexOf(cur);
        const next = DENSITIES[(idx + 1) % DENSITIES.length];
        ctx.setViewDensity?.(next);
        ctx.toast?.(`View → ${next === 'thumbnail' ? 'Thumb' : next[0].toUpperCase() + next.slice(1)}`);
        break;
      }
      case 8: {
        // View button (⧉) — Toggle Fullscreen
        ctx.toggleFullscreen?.();
        break;
      }
      case 9: {
        // Menu button (≡) — Toggle Dark / Light theme
        const applied = ctx.toggleTheme?.();
        if (applied) ctx.toast?.(`Theme → ${applied === 'dark' ? 'Dark' : 'Light'}`);
        break;
      }
      default:
        break;
    }
  }

  function updateBadge(connected, label = '') {
    if (!badgeEl) return;
    badgeEl.classList.toggle('hidden', !connected);
    if (connected) {
      const shortName = /xbox/i.test(label) ? 'Xbox Controller' : (label || 'Gamepad');
      badgeEl.title = `${shortName} connected — D-Pad/Stick: Navigate · A: Open · B: Back · LB/RB: View · X: Randomize · Y: Command · Menu: Theme · View: Fullscreen · L3: Player`;
      badgeEl.setAttribute('aria-label', `${shortName} connected`);
    }
  }

  function readPrimaryGamepad() {
    if (typeof navigator.getGamepads !== 'function') return null;
    const pads = navigator.getGamepads();
    if (!pads) return null;
    if (connectedIndex !== null && pads[connectedIndex] && pads[connectedIndex].connected) {
      return pads[connectedIndex];
    }
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) {
        connectedIndex = i;
        return pads[i];
      }
    }
    return null;
  }

  function poll(now) {
    const gp = readPrimaryGamepad();
    if (!gp) {
      stopLoop();
      updateBadge(false);
      return;
    }

    // 1. Edge-triggered button checks (0..11)
    const buttons = gp.buttons || [];
    for (let i = 0; i < buttons.length; i++) {
      if (i >= 12 && i <= 15) continue; // D-pad handled via directional repeat below
      const pressed = Boolean(buttons[i]?.pressed || buttons[i]?.value > 0.5);
      const wasPressed = Boolean(prevButtons[i]);
      if (pressed && !wasPressed) {
        handleButtonPress(i);
      }
      prevButtons[i] = pressed;
    }

    // 2. Directional input (D-Pad 12..15 + Left Stick axes 0..1)
    const ax0 = gp.axes?.[0] ?? 0;
    const ax1 = gp.axes?.[1] ?? 0;
    let dir = null;
    let source = 'dpad';
    if (buttons[12]?.pressed) dir = 'up';
    else if (buttons[13]?.pressed) dir = 'down';
    else if (buttons[14]?.pressed) dir = 'left';
    else if (buttons[15]?.pressed) dir = 'right';
    else {
      source = 'stick';
      if (Math.max(Math.abs(ax0), Math.abs(ax1)) > DEADZONE) {
        dir = Math.abs(ax0) > Math.abs(ax1) ? (ax0 > 0 ? 'right' : 'left') : (ax1 > 0 ? 'down' : 'up');
      }
    }

    if (dir) {
      if (dir !== heldDir || source !== heldSource) {
        heldDir = dir;
        heldSource = source;
        handleDirection(dir, source);
        nextRepeatAt = now + STICK_REPEAT_INITIAL_MS;
      } else if (now >= nextRepeatAt) {
        handleDirection(dir, source);
        nextRepeatAt = now + STICK_REPEAT_RATE_MS;
      }
    } else {
      heldDir = null;
      heldSource = null;
    }

    // 3. Right Stick smooth vertical scroll (axis 3)
    const ry = gp.axes?.[3] ?? 0;
    if (Math.abs(ry) > DEADZONE) {
      const delta = Math.sign(ry) * Math.pow((Math.abs(ry) - DEADZONE) / (1 - DEADZONE), 1.4) * SCROLL_SPEED_PX;
      if (ctx.playerScroll?.(delta)) {
        // The player owns scrolling while either of its dialogs is open.
      } else if (is3dViewerModalOpen()) {
        // The 3D viewer owns Right Stick panning while open.
      } else if (isModalVisible('thumbInfoDrawer') && !isModalVisible('infographicModal')) {
        document.getElementById('tidBody')?.scrollBy(0, delta);
      } else {
        viewportEl?.scrollBy(0, delta);
      }
    }

    rafId = requestAnimationFrame(poll);
  }

  function startLoop() {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(poll);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    prevButtons = [];
    heldDir = null;
    heldSource = null;
  }

  function onConnected(gp) {
    if (!gp) return;
    connectedIndex = gp.index ?? 0;
    connectedLabel = gp.id || 'Xbox Controller';
    updateBadge(true, connectedLabel);
    startLoop();
    const shortName = /xbox/i.test(connectedLabel) ? 'Xbox Controller' : 'Gamepad';
    ctx.toast?.(`${shortName} connected (A: Open · B: Back · LB/RB: View · Y: Cmd)`);
  }

  function onDisconnected(gp) {
    if (gp && connectedIndex !== null && gp.index !== connectedIndex) return;
    const other = readPrimaryGamepad();
    if (other && (!gp || other.index !== gp.index)) {
      connectedIndex = other.index;
      connectedLabel = other.id || 'Gamepad';
      updateBadge(true, connectedLabel);
      return;
    }
    connectedIndex = null;
    connectedLabel = '';
    stopLoop();
    clearFocusRing();
    updateBadge(false);
    ctx.toast?.('Controller disconnected');
  }

  window.addEventListener('gamepadconnected', (e) => onConnected(e.gamepad));
  window.addEventListener('gamepaddisconnected', (e) => onDisconnected(e.gamepad));

  // Clear gamepad focus ring cleanly when user clicks with mouse
  document.addEventListener('pointerdown', () => {
    if (focusedEl) clearFocusRing();
  });

  // Check if a gamepad was already connected before page load
  const existing = readPrimaryGamepad();
  if (existing) onConnected(existing);

  const api = {
    isConnected: () => connectedIndex !== null,
    getControllerName: () => connectedLabel,
    moveSpatial,
    triggerButton: handleButtonPress,
    triggerDirection: handleDirection,
    clearFocusRing,
    destroy() {
      stopLoop();
      clearFocusRing();
    },
  };

  window.contentusGamepad = api;
  return api;
}
