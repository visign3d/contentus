/**
 * Playable 20x20 Signal Automata Grid + Right-Side Live UI Grid System Mirror
 * for contentus_app (zero dependencies, localStorage persistence).
 */

const GRID_SIZE = 20;
const GRID_TOTAL = GRID_SIZE * GRID_SIZE;
const GRID_SAVES_KEY = 'contentus_app_grid_saves_v1';

const STAMP_PATTERNS = {
  glider: [[0, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
  block: [[0, 0], [0, 1], [1, 0], [1, 1]],
  blinker: [[0, 0], [0, 1], [0, 2]],
  ring: [[0, 1], [0, 2], [1, 0], [1, 3], [2, 0], [2, 3], [3, 1], [3, 2]],
};

const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export function createSignalGridController({ getDomainName, getTypeLabel } = {}) {
  const $ = (sel) => document.querySelector(sel);

  let gridCells = new Uint8Array(GRID_TOTAL);
  let gridSeedIndices = [];
  let gridGeneration = 0;
  let gridMaxGenerations = 300;
  let gridSeenStates = new Map();
  let gridLastStopReason = 'ready';
  let gridTimer = null;
  let gridButtons = [];
  let gridContentMap = new Map();
  let isPainting = false;
  let paintValue = 1;
  let saveStore = { bestMaxPlay: 0, timeout: 300, saves: [] };
  let lastBorn = 0;
  let lastDied = 0;
  let popHistory = [];
  let stampCursor = 0;

  function loadStore() {
    try {
      const raw = localStorage.getItem(GRID_SAVES_KEY);
      if (!raw) return { bestMaxPlay: 0, timeout: 300, saves: [] };
      const parsed = JSON.parse(raw);
      return {
        bestMaxPlay: Number(parsed?.bestMaxPlay || 0),
        timeout: Math.min(1000, Math.max(50, Number(parsed?.timeout || 300))),
        saves: Array.isArray(parsed?.saves) ? parsed.saves.slice(0, 12) : [],
      };
    } catch {
      return { bestMaxPlay: 0, timeout: 300, saves: [] };
    }
  }

  function persistStore() {
    try {
      localStorage.setItem(GRID_SAVES_KEY, JSON.stringify(saveStore));
    } catch {
      // ignore quota limits
    }
  }

  function getAliveIndices(cells = gridCells) {
    const out = [];
    for (let i = 0; i < GRID_TOTAL; i++) {
      if (cells[i] === 1) out.push(i);
    }
    return out;
  }

  function serializeState(cells = gridCells) {
    return getAliveIndices(cells).join(',');
  }

  function captureSeed() {
    gridSeedIndices = getAliveIndices(gridCells);
    gridGeneration = 0;
    gridLastStopReason = 'ready';
    lastBorn = 0;
    lastDied = 0;
    popHistory = [gridSeedIndices.length];
    gridSeenStates = new Map();
    if (gridSeedIndices.length) {
      gridSeenStates.set(gridSeedIndices.join(','), 0);
    }
  }

  function hashToIndex(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h) % GRID_TOTAL;
  }

  function seedInitial() {
    gridCells.fill(0);
    const coords = [
      [2, 3], [3, 4], [4, 2], [4, 3], [4, 4],
      [8, 9], [8, 10], [9, 8], [9, 11], [10, 8], [10, 11], [11, 9], [11, 10],
      [9, 9], [10, 10],
      [15, 16], [16, 15], [17, 15], [17, 16], [17, 17],
    ];
    for (const [r, c] of coords) gridCells[r * GRID_SIZE + c] = 1;
    captureSeed();
  }

  function setStatus(html) {
    const bar = $('#sgNodeBar');
    if (bar) bar.innerHTML = html;
  }

  function computeNext(sourceCells) {
    const next = new Uint8Array(GRID_TOTAL);
    let aliveCount = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        let neighbors = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = (r + dr + GRID_SIZE) % GRID_SIZE;
            const nc = (c + dc + GRID_SIZE) % GRID_SIZE;
            neighbors += sourceCells[nr * GRID_SIZE + nc];
          }
        }
        const idx = r * GRID_SIZE + c;
        const alive = sourceCells[idx] === 1;
        if ((alive && (neighbors === 2 || neighbors === 3)) || (!alive && neighbors === 3)) {
          next[idx] = 1;
          aliveCount++;
        }
      }
    }
    return { next, aliveCount };
  }

  function simulateMaxPlay(seedIndices, maxGen) {
    let cells = new Uint8Array(GRID_TOTAL);
    for (const idx of seedIndices) {
      if (idx >= 0 && idx < GRID_TOTAL) cells[idx] = 1;
    }
    const seen = new Map();
    let curKey = seedIndices.join(',');
    seen.set(curKey, 0);

    for (let gen = 0; gen < maxGen; gen++) {
      const { next, aliveCount } = computeNext(cells);
      if (aliveCount === 0) return { generations: gen + 1, stopReason: 'extinct' };
      const nextKey = serializeState(next);
      if (nextKey === curKey) return { generations: gen, stopReason: 'still-life' };
      if (seen.has(nextKey)) {
        return { generations: gen + 1, stopReason: `cycle p${gen + 1 - seen.get(nextKey)}` };
      }
      seen.set(nextKey, gen + 1);
      cells = next;
      curKey = nextKey;
    }
    return { generations: maxGen, stopReason: 'timeout' };
  }

  function countClusters(cells) {
    const visited = new Uint8Array(GRID_TOTAL);
    let clusters = 0;
    for (let i = 0; i < GRID_TOTAL; i++) {
      if (cells[i] !== 1 || visited[i]) continue;
      clusters++;
      const stack = [i];
      visited[i] = 1;
      while (stack.length) {
        const cur = stack.pop();
        const r = Math.floor(cur / GRID_SIZE);
        const c = cur % GRID_SIZE;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) continue;
            const ni = nr * GRID_SIZE + nc;
            if (cells[ni] === 1 && !visited[ni]) {
              visited[ni] = 1;
              stack.push(ni);
            }
          }
        }
      }
    }
    return clusters;
  }

  function renderSavedBar() {
    const bar = $('#sgSavedBar');
    if (!bar) return;
    const saves = saveStore.saves || [];
    if (!saves.length) {
      bar.innerHTML = '';
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    bar.innerHTML = [
      `<span class="sg-micro" style="margin-right:4px;">SAVED</span>`,
      ...saves.map(
        (s, idx) => `
        <span class="sg-saved-chip">
          <button type="button" class="sg-saved-load" data-load-sg-save="${esc(s.id)}" title="Load seed (${s.seedIndices.length} px · ${esc(s.stopReason)})">
            <span>#${idx + 1}</span>
            <span class="sg-saved-score">${s.generations} gen</span>
            <span class="sg-muted">(${esc(s.stopReason)})</span>
          </button>
          <button type="button" class="sg-saved-del" data-del-sg-save="${esc(s.id)}" aria-label="Delete saved pattern" title="Delete">×</button>
        </span>
      `
      ),
    ].join('');
  }

  function renderGridSystemWidget(aliveCount) {
    if (!$('#gridSystemWidget')) return;
    const densityPct = Math.round((aliveCount / GRID_TOTAL) * 100);
    const clusters = countClusters(gridCells);

    let minR = GRID_SIZE, maxR = -1, minC = GRID_SIZE, maxC = -1;
    const quads = [0, 0, 0, 0];
    let contentHits = 0;

    for (let i = 0; i < GRID_TOTAL; i++) {
      if (gridCells[i] !== 1) continue;
      const r = Math.floor(i / GRID_SIZE);
      const c = i % GRID_SIZE;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
      quads[(r < 10 ? 0 : 2) + (c < 10 ? 0 : 1)]++;
      if (gridContentMap.has(i)) contentHits++;
    }

    const spanW = maxC >= minC ? maxC - minC + 1 : 0;
    const spanH = maxR >= minR ? maxR - minR + 1 : 0;

    const pill = $('#gsStatePill');
    if (pill) {
      const label = gridTimer ? 'RUNNING' : String(gridLastStopReason || 'READY').toUpperCase();
      pill.textContent = label;
      pill.classList.toggle('running', Boolean(gridTimer));
      pill.classList.toggle(
        'stopped',
        !gridTimer &&
          (['extinct', 'still-life', 'timeout'].some((k) => label.toLowerCase().startsWith(k)) ||
            label.startsWith('CYCLE'))
      );
    }

    $('#gsCellSample')?.classList.toggle('active', aliveCount > 0);
    if ($('#gsDensityText')) $('#gsDensityText').textContent = `${densityPct}%`;
    if ($('#gsSpanText')) $('#gsSpanText').textContent = `${spanW}×${spanH} · ${clusters} cl`;

    const pctProg = Math.min(100, Math.round((gridGeneration / Math.max(1, gridMaxGenerations)) * 100));
    if ($('#gsProgressLabel')) $('#gsProgressLabel').textContent = `${gridGeneration} / ${gridMaxGenerations}`;
    if ($('#gsProgressFill')) $('#gsProgressFill').style.width = `${pctProg}%`;

    if ($('#gsBornVal')) $('#gsBornVal').textContent = `+${lastBorn}`;
    if ($('#gsDiedVal')) $('#gsDiedVal').textContent = `-${lastDied}`;
    if ($('#gsNodesVal')) $('#gsNodesVal').textContent = String(gridContentMap.size);
    if ($('#gsHitsVal')) $('#gsHitsVal').textContent = String(contentHits);

    const maxQ = Math.max(1, ...quads);
    quads.forEach((val, idx) => {
      const qEl = $(`#gsQ${idx}`);
      if (qEl) qEl.textContent = String(val);
      const qBox = document.querySelector(`[data-quad="${idx}"]`);
      if (qBox) {
        const alpha = val === 0 ? 0.04 : Number((0.09 + (val / maxQ) * 0.28).toFixed(2));
        qBox.style.background = `rgba(77, 226, 255, ${alpha})`;
        qBox.style.borderColor = val > 0 ? 'rgba(77, 226, 255, 0.45)' : 'rgba(77, 226, 255, 0.14)';
      }
    });

    const hist = popHistory.length ? popHistory : [aliveCount];
    const peak = Math.max(1, ...hist);
    if ($('#gsPeakText')) $('#gsPeakText').textContent = `Peak: ${Math.max(0, ...hist)}`;
    const pathEl = $('#gsSparkLinePath');
    if (pathEl) {
      if (hist.length === 1) {
        const y = Math.round(48 - (hist[0] / Math.max(10, peak)) * 42);
        pathEl.setAttribute('points', `0,${y} 120,${y}`);
      } else {
        const pts = hist
          .map((v, i) => `${((i / (hist.length - 1)) * 120).toFixed(1)},${(48 - (v / Math.max(10, peak)) * 42).toFixed(1)}`)
          .join(' ');
        pathEl.setAttribute('points', pts);
      }
    }

    const scaleIdx =
      densityPct <= 5 ? 0 :
      densityPct <= 12 ? 1 :
      densityPct <= 22 ? 2 :
      densityPct <= 35 ? 3 :
      densityPct <= 55 ? 4 : 5;
    const scaleNames = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
    if ($('#gsScaleLabel')) $('#gsScaleLabel').textContent = `${scaleNames[scaleIdx]} (${densityPct}%)`;
    document.querySelectorAll('.gs-scale-step').forEach((el) => {
      el.classList.toggle('active', Number(el.dataset.scale) <= scaleIdx);
    });
  }

  function renderGrid() {
    if (!gridButtons.length) return;
    let aliveCount = 0;
    for (let i = 0; i < GRID_TOTAL; i++) {
      const alive = gridCells[i] === 1;
      if (alive) aliveCount++;
      const btn = gridButtons[i];
      const pinned = gridContentMap.get(i);
      btn.classList.toggle('alive', alive);
      btn.classList.toggle('content-node', Boolean(pinned));
      if (pinned) {
        const dName = getDomainName ? getDomainName(pinned.domainId) : pinned.domainId;
        const tLabel = getTypeLabel ? getTypeLabel(pinned.type) : pinned.type;
        btn.title = `${dName} · ${tLabel} — ${pinned.title}`;
      } else if (btn.title) {
        btn.removeAttribute('title');
      }
    }
    if ($('#sgGenStat')) $('#sgGenStat').textContent = `GEN ${gridGeneration}`;
    if ($('#sgAliveStat')) $('#sgAliveStat').textContent = `ALIVE ${aliveCount}`;
    if ($('#sgMaxPlayStat')) $('#sgMaxPlayStat').textContent = `MAX ${saveStore.bestMaxPlay}`;
    renderGridSystemWidget(aliveCount);
  }

  function stopPlayback() {
    if (!gridTimer) return;
    clearInterval(gridTimer);
    gridTimer = null;
    const btn = $('#btnSgPlay');
    if (btn) {
      btn.textContent = '▶ Play';
      btn.classList.remove('playing');
    }
  }

  function finalizeStop(reason) {
    stopPlayback();
    gridLastStopReason = reason;
    let isNewBest = false;
    if (gridSeedIndices.length > 0 && gridGeneration > saveStore.bestMaxPlay) {
      saveStore.bestMaxPlay = gridGeneration;
      persistStore();
      isNewBest = true;
    }
    renderGrid();
    setStatus(
      `<span>${isNewBest ? '🏆 <strong>New MAX PLAY!</strong> ' : ''}Stopped at <strong>GEN ${gridGeneration}</strong> (${esc(reason)}) · Seed: ${gridSeedIndices.length} px</span><span style="color:var(--emerald)">Click Save to keep seed</span>`
    );
  }

  function stepGeneration() {
    if (gridGeneration >= gridMaxGenerations) {
      finalizeStop('timeout');
      return;
    }
    const curKey = serializeState(gridCells);
    if (!curKey) {
      finalizeStop('extinct');
      return;
    }
    if (!gridSeenStates.has(curKey)) gridSeenStates.set(curKey, gridGeneration);

    const { next, aliveCount } = computeNext(gridCells);
    let born = 0;
    let died = 0;
    for (let i = 0; i < GRID_TOTAL; i++) {
      if (gridCells[i] === 0 && next[i] === 1) born++;
      else if (gridCells[i] === 1 && next[i] === 0) died++;
    }
    lastBorn = born;
    lastDied = died;
    const nextKey = serializeState(next);

    if (aliveCount === 0) {
      gridCells = next;
      gridGeneration += 1;
      popHistory.push(0);
      if (popHistory.length > 40) popHistory.shift();
      finalizeStop('extinct');
      return;
    }
    if (nextKey === curKey) {
      finalizeStop('still-life');
      return;
    }

    gridCells = next;
    gridGeneration += 1;
    popHistory.push(aliveCount);
    if (popHistory.length > 40) popHistory.shift();

    if (gridSeenStates.has(nextKey)) {
      finalizeStop(`cycle p${gridGeneration - gridSeenStates.get(nextKey)}`);
      return;
    }

    gridSeenStates.set(nextKey, gridGeneration);
    if (gridGeneration >= gridMaxGenerations) {
      finalizeStop('timeout');
      return;
    }
    gridLastStopReason = 'running';
    renderGrid();
  }

  function startPlayback() {
    if (gridTimer) return;
    if (
      gridGeneration >= gridMaxGenerations ||
      gridLastStopReason === 'extinct' ||
      gridLastStopReason === 'still-life' ||
      gridLastStopReason.startsWith('cycle')
    ) {
      if (gridSeedIndices.length) {
        gridCells.fill(0);
        for (const idx of gridSeedIndices) gridCells[idx] = 1;
        captureSeed();
        renderGrid();
      }
    }
    const speedMs = Math.max(40, Number($('#sgSpeed')?.value || 140));
    gridTimer = setInterval(stepGeneration, speedMs);
    const btn = $('#btnSgPlay');
    if (btn) {
      btn.textContent = '⏸ Pause';
      btn.classList.add('playing');
    }
    renderGrid();
  }

  function saveCurrentPattern() {
    const seed = gridSeedIndices.length ? [...gridSeedIndices] : getAliveIndices(gridCells);
    if (!seed.length) {
      setStatus('<span>Paint at least one pixel on the 20×20 grid before saving.</span>');
      return;
    }
    let measuredGen = gridGeneration;
    let measuredReason = gridLastStopReason;
    if (gridGeneration === 0) {
      const sim = simulateMaxPlay(seed, gridMaxGenerations);
      measuredGen = sim.generations;
      measuredReason = sim.stopReason;
    }
    const seedKey = seed.join(',');
    const existing = saveStore.saves.find((s) => s.seedKey === seedKey);
    if (existing) {
      if (measuredGen >= existing.generations) {
        existing.generations = measuredGen;
        existing.stopReason = measuredReason;
        existing.timeout = gridMaxGenerations;
        existing.savedAt = new Date().toISOString();
      }
    } else {
      saveStore.saves.push({
        id: `gs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        seedKey,
        seedIndices: seed,
        generations: measuredGen,
        stopReason: measuredReason,
        timeout: gridMaxGenerations,
        savedAt: new Date().toISOString(),
      });
    }
    saveStore.saves.sort((a, b) => b.generations - a.generations);
    saveStore.saves = saveStore.saves.slice(0, 12);
    if (measuredGen > saveStore.bestMaxPlay) saveStore.bestMaxPlay = measuredGen;
    persistStore();
    renderGrid();
    renderSavedBar();
    setStatus(
      `<span>Saved seed (${seed.length} px) · <strong>Maximal play: ${measuredGen} gen</strong> (${esc(measuredReason)}, timeout ${gridMaxGenerations})</span>`
    );
  }

  function loadPattern(id) {
    const found = saveStore.saves.find((s) => s.id === id);
    if (!found) return;
    stopPlayback();
    gridCells.fill(0);
    for (const idx of found.seedIndices || []) {
      if (idx >= 0 && idx < GRID_TOTAL) gridCells[idx] = 1;
    }
    captureSeed();
    renderGrid();
    setStatus(
      `<span>Loaded saved seed (${found.seedIndices.length} px · record <strong>${found.generations} gen</strong>, ${esc(found.stopReason)}). Press ▶ Play.</span>`
    );
  }

  function stampPattern(stampKey) {
    const pattern = STAMP_PATTERNS[stampKey];
    if (!pattern) return;
    stopPlayback();
    const anchors = [[3, 3], [3, 13], [13, 3], [13, 13], [8, 8], [5, 9], [11, 6], [6, 12]];
    const [baseR, baseC] = anchors[stampCursor % anchors.length];
    stampCursor++;
    for (const [dr, dc] of pattern) {
      gridCells[((baseR + dr) % GRID_SIZE) * GRID_SIZE + ((baseC + dc) % GRID_SIZE)] = 1;
    }
    captureSeed();
    renderGrid();
    setStatus(`<span>Stamped <strong>${esc(stampKey)}</strong> at [${baseR + 1},${baseC + 1}] · Total seed: ${gridSeedIndices.length} px</span>`);
  }

  function updateNodeBar(item, idx) {
    const r = Math.floor(idx / GRID_SIZE) + 1;
    const c = (idx % GRID_SIZE) + 1;
    const dName = getDomainName ? getDomainName(item.domainId) : item.domainId;
    const tLabel = getTypeLabel ? getTypeLabel(item.type) : item.type;
    setStatus(
      `<span>[${r},${c}] <strong>${esc(item.title)}</strong> · ${esc(dName)} (${esc(tLabel)})</span><span style="color:var(--cyan)">Click node to open card ↓</span>`
    );
  }

  function focusCard(item, idx) {
    updateNodeBar(item, idx);
    const card = document.querySelector(`[data-content-id="${CSS.escape(item.id)}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('card-highlight');
    setTimeout(() => card.classList.remove('card-highlight'), 1800);
  }

  function init() {
    const container = $('#playableGrid');
    if (!container) return;

    saveStore = loadStore();
    gridMaxGenerations = saveStore.timeout || 300;
    const slider = $('#sgTimeoutSlider');
    const valEl = $('#sgTimeoutVal');
    if (slider) slider.value = String(gridMaxGenerations);
    if (valEl) valEl.textContent = `${gridMaxGenerations} gen`;

    seedInitial();
    const frag = document.createDocumentFragment();
    gridButtons = [];
    for (let idx = 0; idx < GRID_TOTAL; idx++) {
      const r = Math.floor(idx / GRID_SIZE);
      const c = idx % GRID_SIZE;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sg-cell';
      btn.dataset.cellIndex = String(idx);
      btn.setAttribute('role', 'gridcell');
      btn.setAttribute('aria-label', `Row ${r + 1} Col ${c + 1}`);
      frag.appendChild(btn);
      gridButtons.push(btn);
    }
    container.innerHTML = '';
    container.appendChild(frag);

    container.addEventListener('pointerdown', (e) => {
      const cell = e.target.closest('.sg-cell');
      if (!cell) return;
      const idx = Number(cell.dataset.cellIndex);
      const pinned = gridContentMap.get(idx);
      if (pinned) {
        focusCard(pinned, idx);
        return;
      }
      e.preventDefault();
      stopPlayback();
      isPainting = true;
      paintValue = gridCells[idx] ? 0 : 1;
      gridCells[idx] = paintValue;
      captureSeed();
      renderGrid();
    });

    container.addEventListener('pointerover', (e) => {
      const cell = e.target.closest('.sg-cell');
      if (!cell) return;
      const idx = Number(cell.dataset.cellIndex);
      const pinned = gridContentMap.get(idx);
      if (pinned) updateNodeBar(pinned, idx);
      if (!isPainting || pinned) return;
      if (gridCells[idx] !== paintValue) {
        gridCells[idx] = paintValue;
        captureSeed();
        renderGrid();
      }
    });

    window.addEventListener('pointerup', () => {
      isPainting = false;
    });

    $('#btnSgPlay')?.addEventListener('click', () => (gridTimer ? stopPlayback() : startPlayback()));
    $('#btnSgStep')?.addEventListener('click', stepGeneration);
    $('#btnSgSave')?.addEventListener('click', saveCurrentPattern);
    $('#btnSgRandom')?.addEventListener('click', () => {
      stopPlayback();
      for (let i = 0; i < GRID_TOTAL; i++) gridCells[i] = Math.random() < 0.28 ? 1 : 0;
      captureSeed();
      renderGrid();
      setStatus(`<span>Random seed ready (${gridSeedIndices.length} px). Press ▶ Play or Save.</span>`);
    });
    $('#btnSgClear')?.addEventListener('click', () => {
      stopPlayback();
      gridCells.fill(0);
      captureSeed();
      renderGrid();
      setStatus('<span>Grid cleared. Click or drag cells to craft a seed pattern.</span>');
    });
    $('#sgSpeed')?.addEventListener('change', () => {
      if (gridTimer) {
        stopPlayback();
        startPlayback();
      }
    });
    slider?.addEventListener('input', (e) => {
      gridMaxGenerations = Math.min(1000, Math.max(50, Number(e.target.value || 300)));
      if (valEl) valEl.textContent = `${gridMaxGenerations} gen`;
      saveStore.timeout = gridMaxGenerations;
      persistStore();
      renderGrid();
    });
    $('#sgSavedBar')?.addEventListener('click', (e) => {
      const loadBtn = e.target.closest('[data-load-sg-save]');
      if (loadBtn) return loadPattern(loadBtn.dataset.loadSgSave);
      const delBtn = e.target.closest('[data-del-sg-save]');
      if (delBtn) {
        saveStore.saves = saveStore.saves.filter((s) => s.id !== delBtn.dataset.delSgSave);
        persistStore();
        renderSavedBar();
      }
    });
    document.querySelectorAll('[data-stamp]').forEach((btn) => {
      btn.addEventListener('click', () => stampPattern(btn.dataset.stamp));
    });

    renderGrid();
    renderSavedBar();
  }

  function syncContentNodes(items = []) {
    if (!gridButtons.length) return;
    gridContentMap.clear();
    for (const item of items) {
      let idx = hashToIndex(item.id || item.title);
      let attempts = 0;
      while (gridContentMap.has(idx) && attempts < GRID_TOTAL) {
        idx = (idx + 7) % GRID_TOTAL;
        attempts++;
      }
      if (!gridContentMap.has(idx)) gridContentMap.set(idx, item);
    }
    renderGrid();
  }

  return { init, syncContentNodes, stopPlayback };
}
