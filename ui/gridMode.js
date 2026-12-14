const PALETTE = [
  { id: 'white', label: 'Paper White', bg: '#ffffff', fg: '#13172b', accent: '#2563eb' },
  { id: 'blush', label: 'Blush Cream', bg: '#fce7eb', fg: '#13172b', accent: '#ff4d2e' },
  { id: 'cobalt', label: 'Cobalt Blue', bg: '#3b82f6', fg: '#ffffff', accent: '#1d4ed8' },
  { id: 'coral', label: 'Vermilion Coral', bg: '#ff4d2e', fg: '#ffffff', accent: '#c81e1e' },
  { id: 'pink', label: 'Pop Pink', bg: '#f472b6', fg: '#13172b', accent: '#be185d' },
  { id: 'forest', label: 'Forest Green', bg: '#0f5c2e', fg: '#ffffff', accent: '#84cc16' },
  { id: 'violet', label: 'Soft Violet', bg: '#c084fc', fg: '#13172b', accent: '#6d28d9' },
  { id: 'lime', label: 'Acid Lime', bg: '#a3e635', fg: '#13172b', accent: '#0f5c2e' },
  { id: 'canary', label: 'Canary Gold', bg: '#facc15', fg: '#13172b', accent: '#13172b' },
  { id: 'ink', label: 'Midnight Ink', bg: '#13172b', fg: '#f8fafc', accent: '#4de2ff' },
];

const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

function swatchById(id) {
  return PALETTE.find((p) => p.id === id) || PALETTE[0];
}

function uid() {
  return `ge_${Math.random().toString(36).slice(2, 9)}`;
}

function activeResponsiveCols() {
  const w = window.innerWidth;
  if (w <= 640) return 4;
  if (w <= 1024) return 8;
  return 12;
}

function responsiveLabel(cols) {
  if (cols === 4) return '4 Columns · Mobile';
  if (cols === 8) return '8 Columns · Tablet';
  return '12 Columns · Desktop';
}

export function createGridModeController({
  getState,
  getActiveUser,
  getFilteredContents,
  domainById,
  api,
  toast,
  onStateUpdated,
  onOpenLightbox,
}) {
  const stage = document.getElementById('gridStage');
  const boardWrap = document.getElementById('gridBoardWrap');
  const cellsLayer = document.getElementById('gridCellsLayer');
  const ghostLayer = document.getElementById('gridGhostLayer');
  const itemsLayer = document.getElementById('gridItemsLayer');

  const btnAdd = document.getElementById('btnGridAdd');
  const btnEraser = document.getElementById('btnGridEraser');
  const toolStatus = document.getElementById('gridToolStatus');
  const btnTheme = document.getElementById('btnGridTheme');
  const btnGuides = document.getElementById('btnGridGuides');
  const spacingSelect = document.getElementById('gridSpacingSelect');
  const btnAutoCompose = document.getElementById('btnGridAutoCompose');
  const btnUndo = document.getElementById('btnGridUndo');
  const btnClear = document.getElementById('btnGridClear');
  const btnSave = document.getElementById('btnGridSave');
  const responsiveBadge = document.getElementById('gridResponsiveBadge');
  const countBadge = document.getElementById('gridCountBadge');
  const rowsLabel = document.getElementById('gridRowsLabel');
  const colsRulerLabel = document.getElementById('gridColsRulerLabel');
  const rowsRulerLabel = document.getElementById('gridRowsRulerLabel');
  const btnRowsDec = document.getElementById('btnRowsDec');
  const btnRowsInc = document.getElementById('btnRowsInc');

  // Editor modal DOM
  const editorModal = document.getElementById('gridEditorModal');
  const editorTitle = document.getElementById('gridEditorTitle');
  const editorCellHint = document.getElementById('gridEditorCellHint');
  const editorForm = document.getElementById('gridEditorForm');
  const tabContent = document.getElementById('geTabContent');
  const tabGraphic = document.getElementById('geTabGraphic');
  const panelContent = document.getElementById('gePanelContent');
  const panelGraphic = document.getElementById('gePanelGraphic');
  const contentSearch = document.getElementById('geContentSearch');
  const contentList = document.getElementById('geContentList');
  const contentStyle = document.getElementById('geContentStyle');
  const graphicKinds = document.getElementById('geGraphicKinds');
  const kindFields = document.getElementById('geKindFields');
  const swatchesEl = document.getElementById('geColorSwatches');
  const optStroke = document.getElementById('geOptStroke');
  const optSpeckle = document.getElementById('geOptSpeckle');
  const sizePresets = document.getElementById('geSizePresets');
  const inCol = document.getElementById('geCol');
  const inRow = document.getElementById('geRow');
  const inColSpan = document.getElementById('geColSpan');
  const inRowSpan = document.getElementById('geRowSpan');
  const previewStage = document.getElementById('gePreviewStage');
  const btnGeDelete = document.getElementById('btnGeDelete');
  const btnGeCancel = document.getElementById('btnGeCancel');
  const btnGeSubmit = document.getElementById('btnGeSubmit');
  const btnCloseEditor = document.getElementById('btnCloseGridEditor');

  let layout = {
    theme: 'editorial',
    showCrosshairs: true,
    rows: 12,
    spacing: 's',
    items: [],
  };
  let hydratedForUserId = null;
  let eraserActive = false;
  let undoStack = [];
  let activeDrag = null;
  let clockTimer = null;

  // Editor working draft
  let draft = null;

  function storageKey(userId) {
    return `contentus_grid_layout_v1_${userId || 'anon'}`;
  }

  function pushUndo() {
    undoStack.push(JSON.stringify(layout));
    if (undoStack.length > 30) undoStack.shift();
    btnUndo.disabled = undoStack.length === 0;
  }

  function persistLocal() {
    const user = getActiveUser();
    try {
      localStorage.setItem(storageKey(user?.id), JSON.stringify(layout));
    } catch {
      // ignore storage quota errors
    }
  }

  function setEraserMode(next) {
    eraserActive = Boolean(next);
    btnEraser.classList.toggle('active', eraserActive);
    btnEraser.setAttribute('aria-pressed', String(eraserActive));
    boardWrap.classList.toggle('eraser-active', eraserActive);
    toolStatus.classList.toggle('eraser-on', eraserActive);
    toolStatus.textContent = eraserActive
      ? 'ERASER MODE — CLICK ANY ELEMENT TO REMOVE (ESC TO EXIT)'
      : 'SELECT · DRAG · RESIZE';
  }

  function buildStarterLayout() {
    const contents = getFilteredContents();
    const items = [];

    // Hero content item (top-left)
    if (contents[0]) {
      items.push({
        id: uid(),
        kind: 'content',
        col: 1,
        row: 1,
        colSpan: 5,
        rowSpan: 4,
        contentId: contents[0].id,
        props: { color: 'white', frameStyle: 'editorial', stroke: true, speckle: false },
      });
    } else {
      items.push({
        id: uid(),
        kind: 'typography',
        col: 1,
        row: 1,
        colSpan: 5,
        rowSpan: 3,
        contentId: null,
        props: {
          color: 'cobalt',
          kicker: 'CONTENTUS GRID',
          heading: 'MODULAR VISUALIZER',
          subtitle: 'Click + or any empty cell to place content & graphic blocks.',
          align: 'left',
          stroke: true,
          speckle: false,
        },
      });
    }

    // Graphic typography block (top-center)
    items.push({
      id: uid(),
      kind: 'typography',
      col: 6,
      row: 1,
      colSpan: 4,
      rowSpan: 2,
      contentId: null,
      props: {
        color: 'coral',
        kicker: '12 × 12 SYSTEM',
        heading: 'TRUST THE PROCESS',
        subtitle: 'Drag to move · drag corner to resize · toggle eraser to clear',
        align: 'left',
        stroke: true,
        speckle: false,
      },
    });

    // Quarter-arch graphic motif (top-right, directly echoing grid_system.png)
    items.push({
      id: uid(),
      kind: 'shape',
      col: 10,
      row: 1,
      colSpan: 3,
      rowSpan: 2,
      contentId: null,
      props: {
        color: 'blush',
        shape: 'quarter-arch',
        accentColor: '#f472b6',
        stroke: true,
        speckle: false,
      },
    });

    // Second content card (middle-right)
    if (contents[1]) {
      items.push({
        id: uid(),
        kind: 'content',
        col: 6,
        row: 3,
        colSpan: 4,
        rowSpan: 4,
        contentId: contents[1].id,
        props: { color: 'blush', frameStyle: 'editorial', stroke: true, speckle: false },
      });
    }

    // Live Graphic Clock (right, echoing grid_example_1.jpg)
    items.push({
      id: uid(),
      kind: 'clock',
      col: 10,
      row: 3,
      colSpan: 3,
      rowSpan: 3,
      contentId: null,
      props: {
        color: 'blush',
        labelTop: 'NOW',
        labelBottom: 'ON TIME',
        stroke: true,
        speckle: false,
      },
    });

    // Third content card (bottom-left)
    if (contents[2]) {
      items.push({
        id: uid(),
        kind: 'content',
        col: 1,
        row: 5,
        colSpan: 5,
        rowSpan: 4,
        contentId: contents[2].id,
        props: { color: 'white', frameStyle: 'bleed', stroke: true, speckle: false },
      });
    } else {
      items.push({
        id: uid(),
        kind: 'shape',
        col: 1,
        row: 5,
        colSpan: 3,
        rowSpan: 4,
        contentId: null,
        props: { color: 'white', shape: 'flower', accentColor: '#ff4d2e', stroke: true, speckle: false },
      });
    }

    // Pill Stack (middle-bottom, echoing grid_example_1.jpg)
    items.push({
      id: uid(),
      kind: 'pills',
      col: 6,
      row: 7,
      colSpan: 4,
      rowSpan: 2,
      contentId: null,
      props: {
        color: 'white',
        labels: 'SIGNAL · STRUCTURE · FLOW',
        stroke: true,
        speckle: true,
      },
    });

    // Fourth content card or flower motif (bottom-right)
    if (contents[3]) {
      items.push({
        id: uid(),
        kind: 'content',
        col: 10,
        row: 6,
        colSpan: 3,
        rowSpan: 3,
        contentId: contents[3].id,
        props: { color: 'canary', frameStyle: 'poster', stroke: true, speckle: false },
      });
    } else {
      items.push({
        id: uid(),
        kind: 'shape',
        col: 10,
        row: 6,
        colSpan: 3,
        rowSpan: 3,
        contentId: null,
        props: { color: 'white', shape: 'flower', accentColor: '#ff4d2e', stroke: true, speckle: false },
      });
    }

    // Full-width Ticker Strip along bottom (echoing 83acbd3aeb04998260f6123c6c1e66ba.webp)
    items.push({
      id: uid(),
      kind: 'ticker',
      col: 1,
      row: 9,
      colSpan: 12,
      rowSpan: 1,
      contentId: null,
      props: {
        color: 'cobalt',
        text: 'CONTENTUS ✳ MODULAR GRID SYSTEM ✳ CURATE · ARRANGE · EXPLORE',
        stroke: true,
        speckle: false,
      },
    });

    return items;
  }

  function hydrateForUser(user) {
    const uidKey = user?.id || 'anon';
    if (hydratedForUserId === uidKey && layout.items.length > 0) return;
    hydratedForUserId = uidKey;

    const serverLayout = user?.filterSettings?.gridLayout;
    let localLayout = null;
    try {
      const raw = localStorage.getItem(storageKey(uidKey));
      if (raw) localLayout = JSON.parse(raw);
    } catch {
      localLayout = null;
    }

    const picked =
      serverLayout && Array.isArray(serverLayout.items) && serverLayout.items.length
        ? serverLayout
        : localLayout && Array.isArray(localLayout.items)
          ? localLayout
          : null;

    if (picked) {
      layout = {
        theme: picked.theme === 'dark' ? 'dark' : 'editorial',
        showCrosshairs: picked.showCrosshairs !== false,
        rows: Math.max(8, Math.min(24, Number(picked.rows) || 12)),
        spacing: ['xs', 's', 'm', 'l'].includes(picked.spacing) ? picked.spacing : 's',
        items: picked.items.map((it) => ({ ...it })),
      };
    } else {
      layout = {
        theme: 'editorial',
        showCrosshairs: true,
        rows: 12,
        spacing: 's',
        items: buildStarterLayout(),
      };
    }
    undoStack = [];
    btnUndo.disabled = true;
  }

  function findFirstFreeCell(w = 3, h = 2) {
    const cols = activeResponsiveCols();
    const maxCols = Math.max(1, cols - w + 1);
    const occupied = new Set();
    for (const it of layout.items) {
      for (let c = it.col; c < it.col + it.colSpan; c++) {
        for (let r = it.row; r < it.row + it.rowSpan; r++) {
          occupied.add(`${c},${r}`);
        }
      }
    }
    for (let r = 1; r <= layout.rows; r++) {
      for (let c = 1; c <= maxCols; c++) {
        let free = true;
        for (let dc = 0; dc < w && free; dc++) {
          for (let dr = 0; dr < h && free; dr++) {
            if (occupied.has(`${c + dc},${r + dr}`)) free = false;
          }
        }
        if (free) return { col: c, row: r };
      }
    }
    return { col: 1, row: Math.min(layout.rows, 1) };
  }

  function renderShapeSvg(shape, fg, accent) {
    switch (shape) {
      case 'quarter-arch':
        return `<svg viewBox="0 0 120 120" preserveAspectRatio="none">
          <path d="M 10 110 A 100 100 0 0 1 110 10 L 110 110 Z" fill="${accent}" stroke="#13172b" stroke-width="2.5"/>
          <line x1="10" y1="60" x2="110" y2="60" stroke="#13172b" stroke-width="1" stroke-dasharray="4 4" opacity="0.35"/>
          <line x1="60" y1="10" x2="60" y2="110" stroke="#13172b" stroke-width="1" stroke-dasharray="4 4" opacity="0.35"/>
        </svg>`;
      case 'rainbow-arch':
        return `<svg viewBox="0 0 160 110">
          <path d="M 12 104 A 68 68 0 0 1 148 104" fill="none" stroke="#0f5c2e" stroke-width="18"/>
          <path d="M 30 104 A 50 50 0 0 1 130 104" fill="none" stroke="#f472b6" stroke-width="16"/>
          <path d="M 48 104 A 32 32 0 0 1 112 104" fill="none" stroke="${accent}" stroke-width="16"/>
          <path d="M 12 104 A 68 68 0 0 1 148 104" fill="none" stroke="#13172b" stroke-width="2"/>
        </svg>`;
      case 'starburst':
        return `<svg viewBox="0 0 120 120">
          <polygon points="60,6 70,42 106,24 80,54 114,68 78,74 96,108 62,82 44,114 48,76 10,82 42,58 14,28 50,44"
            fill="${accent}" stroke="#13172b" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="60" cy="60" r="8" fill="#ffffff" stroke="#13172b" stroke-width="2"/>
        </svg>`;
      case 'flower':
        return `<svg viewBox="0 0 140 160">
          <path d="M 70 154 Q 68 112 88 84" fill="none" stroke="#0f5c2e" stroke-width="6" stroke-linecap="round"/>
          <path d="M 74 128 Q 36 122 24 102 Q 52 104 74 122 Z" fill="#16a34a" stroke="#13172b" stroke-width="2"/>
          <path d="M 78 108 Q 112 96 124 112 Q 98 124 78 112 Z" fill="#16a34a" stroke="#13172b" stroke-width="2"/>
          <g transform="translate(82 54)">
            <circle cx="0" cy="-22" r="18" fill="${accent}" stroke="#13172b" stroke-width="2"/>
            <circle cx="21" cy="-7" r="18" fill="${accent}" stroke="#13172b" stroke-width="2"/>
            <circle cx="13" cy="18" r="18" fill="${accent}" stroke="#13172b" stroke-width="2"/>
            <circle cx="-13" cy="18" r="18" fill="${accent}" stroke="#13172b" stroke-width="2"/>
            <circle cx="-21" cy="-7" r="18" fill="${accent}" stroke="#13172b" stroke-width="2"/>
            <circle cx="0" cy="0" r="14" fill="#c084fc" stroke="#13172b" stroke-width="2"/>
            <circle cx="0" cy="0" r="6" fill="#ffffff" stroke="#13172b" stroke-width="1.8"/>
          </g>
        </svg>`;
      case 'bottle':
        return `<svg viewBox="0 0 100 160">
          <rect x="37" y="10" width="26" height="9" rx="3" fill="#475569" stroke="#13172b" stroke-width="2"/>
          <path d="M 41 19 L 41 48 L 24 78 L 24 146 Q 24 150 28 150 L 72 150 Q 76 150 76 146 L 76 78 L 59 48 L 59 19 Z"
            fill="#ffffff" stroke="#13172b" stroke-width="2.5"/>
          <path d="M 26 94 L 74 94 L 74 146 Q 74 148 71 148 L 29 148 Q 26 148 26 146 Z" fill="${accent}" opacity="0.88"/>
          <rect x="33" y="102" width="8" height="18" rx="4" fill="#ffffff" opacity="0.7" stroke="#13172b" stroke-width="1.5"/>
        </svg>`;
      case 'pill':
        return `<svg viewBox="0 0 180 70">
          <rect x="8" y="12" width="164" height="46" rx="23" fill="${accent}" stroke="#13172b" stroke-width="2.5"/>
          <circle cx="34" cy="35" r="8" fill="#ffffff" stroke="#13172b" stroke-width="2"/>
          <line x1="54" y1="35" x2="152" y2="35" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
        </svg>`;
      case 'circle':
      default:
        return `<svg viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="46" fill="${accent}" stroke="#13172b" stroke-width="2.5"/>
          <line x1="60" y1="6" x2="60" y2="114" stroke="${fg}" stroke-width="1.2" opacity="0.35"/>
          <line x1="6" y1="60" x2="114" y2="60" stroke="${fg}" stroke-width="1.2" opacity="0.35"/>
          <circle cx="60" cy="60" r="9" fill="#ffffff" stroke="#13172b" stroke-width="2"/>
        </svg>`;
    }
  }

  function renderClockSvg(labelTop, labelBottom) {
    const now = new Date();
    const sec = now.getSeconds();
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    const hrDeg = hr * 30;
    const minDeg = min * 6;
    const secDeg = sec * 6;
    return `
      <svg viewBox="0 0 200 200" data-live-clock>
        <circle cx="100" cy="100" r="92" fill="#ffffff" stroke="#13172b" stroke-width="2.2"/>
        <text x="100" y="24" text-anchor="middle" font-size="13" font-weight="800" fill="#13172b">12</text>
        <text x="180" y="105" text-anchor="middle" font-size="13" font-weight="800" fill="#13172b">3</text>
        <text x="100" y="185" text-anchor="middle" font-size="13" font-weight="800" fill="#13172b">6</text>
        <text x="20" y="105" text-anchor="middle" font-size="13" font-weight="800" fill="#13172b">9</text>
        <text x="64" y="64" text-anchor="middle" font-size="11" font-weight="900" fill="#13172b">${esc(labelTop || 'YOU ARE')}</text>
        <text x="136" y="144" text-anchor="middle" font-size="11" font-weight="900" fill="#13172b">${esc(labelBottom || 'ON TIME')}</text>
        <rect x="85" y="85" width="30" height="30" fill="#f0abfc" stroke="#13172b" stroke-width="1.5"/>
        <line data-hand="hour" x1="100" y1="100" x2="100" y2="54" stroke="#13172b" stroke-width="4.5" stroke-linecap="round" transform="rotate(${hrDeg} 100 100)"/>
        <line data-hand="min" x1="100" y1="100" x2="100" y2="38" stroke="#0f5c2e" stroke-width="3.5" stroke-linecap="round" transform="rotate(${minDeg} 100 100)"/>
        <line data-hand="sec" x1="100" y1="100" x2="100" y2="34" stroke="#ff4d2e" stroke-width="2" stroke-linecap="round" transform="rotate(${secDeg} 100 100)"/>
        <rect x="93" y="93" width="14" height="14" fill="#84cc16" stroke="#13172b" stroke-width="1.6"/>
      </svg>`;
  }

  function patternCss(pattern, bg, accent) {
    if (pattern === 'checker') {
      return `background-color:${bg}; background-image: linear-gradient(45deg, #13172b 25%, transparent 25%), linear-gradient(-45deg, #13172b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #13172b 75%), linear-gradient(-45deg, transparent 75%, #13172b 75%); background-size: 28px 28px; background-position: 0 0, 0 14px, 14px -14px, -14px 0;`;
    }
    if (pattern === 'dots') {
      return `background-color:${bg}; background-image: radial-gradient(#13172b 2.2px, transparent 2.2px); background-size: 16px 16px;`;
    }
    if (pattern === 'stripes') {
      return `background: repeating-linear-gradient(-45deg, ${bg}, ${bg} 12px, ${accent} 12px, ${accent} 24px);`;
    }
    if (pattern === 'blocks') {
      return `background: linear-gradient(90deg, #2563eb 0 22%, #ff4d2e 22% 48%, #f472b6 48% 76%, #0f5c2e 76% 100%);`;
    }
    return `background-color:${bg}; background-image: linear-gradient(rgba(19,23,43,0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(19,23,43,0.16) 1px, transparent 1px); background-size: 20px 20px;`;
  }

  function renderItemInner(item) {
    const state = getState();
    const user = getActiveUser();
    const props = item.props || {};
    const sw = swatchById(props.color || 'white');

    if (item.kind === 'content') {
      const c = (state?.contents || []).find((x) => x.id === item.contentId);
      if (!c) {
        return `<div class="gi-typo">
          <div class="gi-typo-kicker">MISSING CONTENT</div>
          <h4 class="gi-typo-head" style="font-size:16px;">Item unavailable</h4>
          <p class="gi-typo-sub">Edit this tile to bind another Contentus item, or erase it.</p>
        </div>`;
      }
      const meta = state.contentTypeMeta?.[c.type] || { label: c.type, icon: '•', color: sw.accent };
      const dom = domainById(c.domainId);
      const img =
        c.payload?.imageUrl ||
        c.payload?.thumbnailUrl ||
        c.payload?.svgDataUri ||
        '';
      const extUrl =
        c.sourceUrl ||
        c.payload?.imageUrl ||
        c.payload?.youtubeUrl ||
        c.payload?.twitterUrl ||
        c.payload?.articleUrl ||
        c.payload?.audioUrl ||
        c.payload?.mapUrl ||
        '';
      const frame = props.frameStyle || 'editorial';
      const liked = user?.likedContentIds?.includes(c.id);
      const saved = user?.savedContentIds?.includes(c.id);

      if (frame === 'bleed' && img) {
        return `
          <div class="gi-content-bleed">
            <img src="${esc(img)}" alt="${esc(c.title)}" loading="lazy" data-grid-lightbox="${esc(img)}" data-grid-caption="${esc(c.title)}" style="cursor:zoom-in;" />
            <div class="gi-bleed-overlay">
              <div style="font-family:var(--mono); font-size:10px; opacity:0.85;">${meta.icon} ${esc(meta.label)} · ${esc(dom?.name || c.domainId)}</div>
              <h4 class="gi-content-title" style="color:#fff; margin-top:3px;">${esc(c.title)}</h4>
            </div>
          </div>`;
      }

      const barBg = frame === 'poster' ? '#13172b' : sw.accent;
      const barFg = '#ffffff';
      return `
        <div class="gi-content-tile">
          <div class="gi-content-bar" style="background:${barBg}; color:${barFg};">
            <span>${meta.icon} ${esc(meta.label)}</span>
            <span style="opacity:0.85; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(dom?.name || c.domainId)}</span>
          </div>
          ${img && item.rowSpan >= 3 ? `
            <div class="gi-content-media" data-grid-lightbox="${esc(img)}" data-grid-caption="${esc(c.title)}">
              <img src="${esc(img)}" alt="${esc(c.title)}" loading="lazy" />
            </div>` : ''}
          <div class="gi-content-body">
            <h4 class="gi-content-title">${esc(c.title)}</h4>
            <p class="gi-content-summary">${esc(c.payload?.hook || c.payload?.caption || c.payload?.excerpt || c.summary)}</p>
          </div>
          <div class="gi-content-foot">
            <div style="display:flex; gap:4px;">
              <button type="button" class="gi-mini-btn" data-act="like" data-id="${esc(c.id)}">${liked ? '♥' : '♡'} ${c.metrics?.likes ?? 0}</button>
              <button type="button" class="gi-mini-btn" data-act="save" data-id="${esc(c.id)}">${saved ? '★' : '☆'} ${c.metrics?.saves ?? 0}</button>
            </div>
            ${extUrl ? `<a class="gi-mini-btn" href="${esc(extUrl)}" target="_blank" rel="noopener">Open ↗</a>` : ''}
          </div>
        </div>`;
    }

    if (item.kind === 'typography') {
      const align = props.align === 'center' ? 'center' : 'left';
      return `
        <div class="gi-typo" style="text-align:${align}; align-items:${align === 'center' ? 'center' : 'flex-start'};">
          ${props.kicker ? `<div class="gi-typo-kicker">${esc(props.kicker)}</div>` : ''}
          <h4 class="gi-typo-head">${esc(props.heading || 'GRID ELEMENT')}</h4>
          ${props.subtitle ? `<p class="gi-typo-sub">${esc(props.subtitle)}</p>` : ''}
        </div>`;
    }

    if (item.kind === 'shape') {
      return `<div class="gi-shape-wrap">${renderShapeSvg(props.shape || 'quarter-arch', sw.fg, props.accentColor || sw.accent)}</div>`;
    }

    if (item.kind === 'ticker') {
      const text = props.text || 'TRUST ✳ THE ✳ PROCESS';
      const chunk = `<span>${esc(text)}</span><span>✳</span>`.repeat(6);
      return `<div class="gi-ticker"><div class="gi-ticker-track">${chunk}${chunk}</div></div>`;
    }

    if (item.kind === 'clock') {
      return `<div class="gi-clock-wrap">${renderClockSvg(props.labelTop, props.labelBottom)}</div>`;
    }

    if (item.kind === 'pills') {
      const parts = String(props.labels || 'SIGNAL · STRUCTURE · FLOW')
        .split(/[·,|/]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const colors = ['#0f5c2e', '#f0abfc', '#ff4d2e', '#a3e635', '#facc15'];
      const rows = (parts.length ? parts : ['MODULAR', 'FLEXIBLE', 'CONSISTENT']).slice(0, 4);
      return `
        <div class="gi-pills-wrap">
          ${rows
            .map((label, i) => {
              const bg = colors[i % colors.length];
              const fg = bg === '#0f5c2e' || bg === '#ff4d2e' ? '#ffffff' : '#13172b';
              return `<div class="gi-pill-bar" style="background:${bg}; color:${fg};"><span>+</span><span>${esc(label)}</span><span>+</span></div>`;
            })
            .join('')}
        </div>`;
    }

    if (item.kind === 'pattern') {
      return `
        <div class="gi-pattern" style="${patternCss(props.pattern || 'checker', sw.bg, sw.accent)}">
          ${props.label ? `<span class="gi-pattern-label">${esc(props.label)}</span>` : ''}
        </div>`;
    }

    if (item.kind === 'image') {
      const url = props.imageUrl || '';
      const fit = props.fit === 'contain' ? 'contain' : 'cover';
      if (!url) {
        return `<div class="gi-typo"><div class="gi-typo-kicker">IMAGE TILE</div><p class="gi-typo-sub">Edit to paste an image URL.</p></div>`;
      }
      return `
        <div class="gi-img-tile">
          <img src="${esc(url)}" alt="${esc(props.caption || 'Grid image')}" style="object-fit:${fit}; cursor:zoom-in;" data-grid-lightbox="${esc(url)}" data-grid-caption="${esc(props.caption || '')}" />
          ${props.caption ? `<div class="gi-img-cap">${esc(props.caption)}</div>` : ''}
        </div>`;
    }

    return '';
  }

  function computeRenderPlacements(items, cols) {
    if (cols >= 12) {
      return {
        placements: new Map(
          items.map((it) => {
            const span = Math.min(it.colSpan, cols);
            const col = Math.min(it.col, Math.max(1, cols - span + 1));
            return [it.id, { col, row: it.row, colSpan: span, rowSpan: it.rowSpan }];
          })
        ),
        minRows: layout.rows,
      };
    }

    // Reflow cleanly without overlap on Tablet (8 cols) and Mobile (4 cols)
    const sorted = [...items].sort((a, b) => a.row - b.row || a.col - b.col);
    const occupied = new Set();
    const placements = new Map();
    let maxRowUsed = layout.rows;

    for (const it of sorted) {
      const span =
        it.colSpan >= 10
          ? cols
          : Math.max(1, Math.min(cols, Math.round((it.colSpan / 12) * cols) || 1));
      const rowSpan = it.rowSpan;
      let placed = null;
      for (let r = 1; r <= 60 && !placed; r++) {
        for (let c = 1; c <= cols - span + 1 && !placed; c++) {
          let free = true;
          for (let dc = 0; dc < span && free; dc++) {
            for (let dr = 0; dr < rowSpan && free; dr++) {
              if (occupied.has(`${c + dc},${r + dr}`)) free = false;
            }
          }
          if (free) {
            placed = { col: c, row: r, colSpan: span, rowSpan };
            for (let dc = 0; dc < span; dc++) {
              for (let dr = 0; dr < rowSpan; dr++) {
                occupied.add(`${c + dc},${r + dr}`);
              }
            }
            if (r + rowSpan - 1 > maxRowUsed) maxRowUsed = r + rowSpan - 1;
          }
        }
      }
      placements.set(it.id, placed || { col: 1, row: 1, colSpan: span, rowSpan });
    }
    return { placements, minRows: maxRowUsed };
  }

  function renderItemCard(item, { preview = false, placement = null } = {}) {
    const sw = swatchById(item.props?.color || 'white');
    const cols = activeResponsiveCols();
    const clampedSpan = placement ? placement.colSpan : Math.min(item.colSpan, cols);
    const clampedCol = placement ? placement.col : Math.min(item.col, Math.max(1, cols - clampedSpan + 1));
    const renderRow = placement ? placement.row : item.row;
    const renderRowSpan = placement ? placement.rowSpan : item.rowSpan;
    const classes = [
      'grid-item',
      item.props?.stroke !== false ? 'has-stroke' : '',
      item.props?.speckle ? 'has-speckle' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const style = preview
      ? `--item-bg:${sw.bg}; --item-fg:${sw.fg}; --item-accent:${sw.accent};`
      : `grid-column:${clampedCol} / span ${clampedSpan}; grid-row:${renderRow} / span ${renderRowSpan}; --item-bg:${sw.bg}; --item-fg:${sw.fg}; --item-accent:${sw.accent};`;

    return `
      <div class="${classes}" ${preview ? '' : `data-item-id="${esc(item.id)}"`} style="${style}">
        <div class="gi-inner">${renderItemInner(item)}</div>
        ${
          preview
            ? ''
            : `
          <div class="gi-controls">
            <button type="button" class="gi-ctrl-btn" data-edit-item="${esc(item.id)}" title="Edit element">✎</button>
            <button type="button" class="gi-ctrl-btn del" data-erase-item="${esc(item.id)}" title="Erase element">✕</button>
          </div>
          <span class="gi-span-badge">${clampedSpan}×${renderRowSpan}</span>
          <div class="gi-resize-handle" data-resize-item="${esc(item.id)}" title="Drag to resize">↘</div>`
        }
      </div>`;
  }

  function render() {
    const user = getActiveUser();
    hydrateForUser(user);

    const cols = activeResponsiveCols();
    const { placements, minRows } = computeRenderPlacements(layout.items, cols);
    const displayRows = Math.max(layout.rows, minRows);

    stage.dataset.gridTheme = layout.theme;
    stage.classList.toggle('guides-on', layout.showCrosshairs);
    boardWrap.classList.toggle('show-guides', layout.showCrosshairs);
    boardWrap.dataset.spacing = layout.spacing;
    stage.style.setProperty('--g-rows', String(displayRows));

    btnTheme.textContent = layout.theme === 'dark' ? '☾ Dark' : '☀ Editorial';
    btnGuides.classList.toggle('active', layout.showCrosshairs);
    btnGuides.setAttribute('aria-pressed', String(layout.showCrosshairs));
    spacingSelect.value = layout.spacing;
    responsiveBadge.textContent = responsiveLabel(cols);
    countBadge.textContent = `${layout.items.length} Element${layout.items.length === 1 ? '' : 's'}`;
    rowsLabel.textContent = `${displayRows} Rows`;
    colsRulerLabel.textContent = `${cols} Columns`;
    rowsRulerLabel.textContent = `${displayRows} Rows`;

    // Render underlying clickable cells
    const totalCells = cols * displayRows;
    let cellsHtml = '';
    for (let i = 0; i < totalCells; i++) {
      const c = (i % cols) + 1;
      const r = Math.floor(i / cols) + 1;
      cellsHtml += `<div class="grid-cell" data-cell-col="${c}" data-cell-row="${r}" title="Click to add element at Col ${c}, Row ${r}"><span class="grid-cell-hint">+ ${c},${r}</span></div>`;
    }
    cellsLayer.innerHTML = cellsHtml;

    // Render placed items
    itemsLayer.innerHTML = layout.items.map((it) => renderItemCard(it, { placement: placements.get(it.id) })).join('');
  }

  function tickClocks() {
    const svgs = stage.querySelectorAll('svg[data-live-clock]');
    if (!svgs.length) return;
    const now = new Date();
    const sec = now.getSeconds();
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    for (const svg of svgs) {
      svg.querySelector('[data-hand="hour"]')?.setAttribute('transform', `rotate(${hr * 30} 100 100)`);
      svg.querySelector('[data-hand="min"]')?.setAttribute('transform', `rotate(${min * 6} 100 100)`);
      svg.querySelector('[data-hand="sec"]')?.setAttribute('transform', `rotate(${sec * 6} 100 100)`);
    }
  }

  // --- ELEMENT EDITOR ---
  function renderEditorSwatches() {
    swatchesEl.innerHTML = PALETTE.map(
      (p) =>
        `<button type="button" class="ge-swatch ${draft.props.color === p.id ? 'active' : ''}" data-swatch="${p.id}" title="${esc(p.label)}" style="background:${p.bg}; border-color:${p.id === 'white' ? '#94a3b8' : 'transparent'};"></button>`
    ).join('');
  }

  function renderEditorContentList() {
    const q = (contentSearch.value || '').trim().toLowerCase();
    const state = getState();
    const all = getFilteredContents();
    const list = all.filter((c) => {
      if (!q) return true;
      const dom = domainById(c.domainId)?.name || '';
      return `${c.title} ${c.summary} ${c.type} ${dom}`.toLowerCase().includes(q);
    });

    if (!list.length) {
      contentList.innerHTML = `<div style="font-size:12px; color:var(--muted); padding:10px;">No content items match this search. Try switching to Graphic / Custom Block or clearing filters.</div>`;
      return;
    }

    if (!draft.contentId || !list.some((c) => c.id === draft.contentId)) {
      draft.contentId = list[0].id;
    }

    contentList.innerHTML = list
      .map((c) => {
        const meta = state.contentTypeMeta?.[c.type] || { icon: '•', label: c.type, color: '#4de2ff' };
        const dom = domainById(c.domainId);
        return `
          <button type="button" class="ge-content-opt ${draft.contentId === c.id ? 'selected' : ''}" data-pick-content="${esc(c.id)}">
            <span class="ge-content-icon" style="color:${meta.color}; border-color:${meta.color}55;">${meta.icon}</span>
            <span class="ge-content-opt-meta">
              <div class="ge-content-opt-title">${esc(c.title)}</div>
              <div class="ge-content-opt-sub">${esc(meta.label)} · ${esc(dom?.name || c.domainId)}</div>
            </span>
          </button>`;
      })
      .join('');
  }

  function renderEditorKindFields() {
    const k = draft.graphicKind;
    const p = draft.props;
    if (k === 'typography') {
      kindFields.innerHTML = `
        <label class="ge-field"><span>Kicker / Eyebrow</span><input id="gfKicker" value="${esc(p.kicker || '')}" placeholder="e.g. 12 × 12 SYSTEM" /></label>
        <label class="ge-field"><span>Headline</span><input id="gfHeading" value="${esc(p.heading || 'TRUST THE PROCESS')}" placeholder="Bold display headline" /></label>
        <label class="ge-field"><span>Subtitle / Note</span><textarea id="gfSubtitle" placeholder="Short editorial copy...">${esc(p.subtitle || '')}</textarea></label>
        <label class="ge-field"><span>Alignment</span>
          <select id="gfAlign">
            <option value="left" ${p.align !== 'center' ? 'selected' : ''}>Left Aligned</option>
            <option value="center" ${p.align === 'center' ? 'selected' : ''}>Centered</option>
          </select>
        </label>`;
    } else if (k === 'shape') {
      const shapes = [
        ['quarter-arch', 'Quarter Arch (Corner Arc)'],
        ['rainbow-arch', 'Layered Rainbow Arch'],
        ['starburst', 'Graphic Starburst'],
        ['flower', 'Botanical Flower Motif'],
        ['bottle', 'Studio Bottle Motif'],
        ['pill', 'Capsule Pill Bar'],
        ['circle', 'Crosshair Circle'],
      ];
      kindFields.innerHTML = `
        <label class="ge-field"><span>Shape / Motif</span>
          <select id="gfShape">${shapes.map(([v, lbl]) => `<option value="${v}" ${(p.shape || 'quarter-arch') === v ? 'selected' : ''}>${lbl}</option>`).join('')}</select>
        </label>
        <label class="ge-field"><span>Motif Fill Color</span>
          <input id="gfAccentColor" type="color" value="${esc(p.accentColor || '#f472b6')}" style="height:36px; padding:3px;" />
        </label>`;
    } else if (k === 'ticker') {
      kindFields.innerHTML = `
        <label class="ge-field"><span>Ticker Text</span><input id="gfTickerText" value="${esc(p.text || 'TRUST ✳ THE ✳ PROCESS')}" placeholder="Repeating marquee text..." /></label>`;
    } else if (k === 'clock') {
      kindFields.innerHTML = `
        <label class="ge-field"><span>Top-Left Dial Text</span><input id="gfClockTop" value="${esc(p.labelTop || 'YOU ARE')}" placeholder="e.g. YOU ARE" /></label>
        <label class="ge-field"><span>Bottom-Right Dial Text</span><input id="gfClockBottom" value="${esc(p.labelBottom || 'ON TIME')}" placeholder="e.g. LATE / ON TIME" /></label>`;
    } else if (k === 'pills') {
      kindFields.innerHTML = `
        <label class="ge-field"><span>Pill Labels (separate with · or ,)</span><input id="gfPillLabels" value="${esc(p.labels || 'MODULAR · FLEXIBLE · CONSISTENT')}" /></label>`;
    } else if (k === 'pattern') {
      const pats = [
        ['checker', 'Editorial Checkerboard'],
        ['dots', 'Halftone Dots'],
        ['stripes', 'Diagonal Stripes'],
        ['blocks', 'Color-Band Blocks'],
        ['crosshair', 'Blueprint Grid'],
      ];
      kindFields.innerHTML = `
        <label class="ge-field"><span>Pattern Style</span>
          <select id="gfPattern">${pats.map(([v, lbl]) => `<option value="${v}" ${(p.pattern || 'checker') === v ? 'selected' : ''}>${lbl}</option>`).join('')}</select>
        </label>
        <label class="ge-field"><span>Center Pill Label (optional)</span><input id="gfPatternLabel" value="${esc(p.label || '')}" placeholder="e.g. FOLDER 01" /></label>`;
    } else if (k === 'image') {
      kindFields.innerHTML = `
        <label class="ge-field"><span>Image URL</span><input id="gfImageUrl" type="url" value="${esc(p.imageUrl || '')}" placeholder="https://..." /></label>
        <label class="ge-field"><span>Caption (optional)</span><input id="gfCaption" value="${esc(p.caption || '')}" placeholder="Caption text..." /></label>
        <label class="ge-field"><span>Image Fit</span>
          <select id="gfFit">
            <option value="cover" ${p.fit !== 'contain' ? 'selected' : ''}>Cover (Fill Tile)</option>
            <option value="contain" ${p.fit === 'contain' ? 'selected' : ''}>Contain (Full Image)</option>
          </select>
        </label>`;
    }
  }

  function syncDraftFromKindInputs() {
    const k = draft.graphicKind;
    const p = draft.props;
    if (k === 'typography') {
      p.kicker = document.getElementById('gfKicker')?.value ?? p.kicker;
      p.heading = document.getElementById('gfHeading')?.value ?? p.heading;
      p.subtitle = document.getElementById('gfSubtitle')?.value ?? p.subtitle;
      p.align = document.getElementById('gfAlign')?.value ?? p.align;
    } else if (k === 'shape') {
      p.shape = document.getElementById('gfShape')?.value ?? p.shape;
      p.accentColor = document.getElementById('gfAccentColor')?.value ?? p.accentColor;
    } else if (k === 'ticker') {
      p.text = document.getElementById('gfTickerText')?.value ?? p.text;
    } else if (k === 'clock') {
      p.labelTop = document.getElementById('gfClockTop')?.value ?? p.labelTop;
      p.labelBottom = document.getElementById('gfClockBottom')?.value ?? p.labelBottom;
    } else if (k === 'pills') {
      p.labels = document.getElementById('gfPillLabels')?.value ?? p.labels;
    } else if (k === 'pattern') {
      p.pattern = document.getElementById('gfPattern')?.value ?? p.pattern;
      p.label = document.getElementById('gfPatternLabel')?.value ?? p.label;
    } else if (k === 'image') {
      p.imageUrl = document.getElementById('gfImageUrl')?.value ?? p.imageUrl;
      p.caption = document.getElementById('gfCaption')?.value ?? p.caption;
      p.fit = document.getElementById('gfFit')?.value ?? p.fit;
    }
  }

  function buildDraftElement() {
    const isContent = draft.tab === 'content';
    const cols = activeResponsiveCols();
    const colSpan = Math.max(1, Math.min(cols, Number(inColSpan.value) || 3));
    const rowSpan = Math.max(1, Math.min(12, Number(inRowSpan.value) || 2));
    const col = Math.max(1, Math.min(cols - colSpan + 1, Number(inCol.value) || 1));
    const row = Math.max(1, Math.min(24, Number(inRow.value) || 1));

    return {
      id: draft.editingId || uid(),
      kind: isContent ? 'content' : draft.graphicKind,
      col,
      row,
      colSpan,
      rowSpan,
      contentId: isContent ? draft.contentId : null,
      props: {
        ...draft.props,
        frameStyle: contentStyle.value,
        stroke: optStroke.checked,
        speckle: optSpeckle.checked,
      },
    };
  }

  function updateEditorPreview() {
    if (!draft) return;
    syncDraftFromKindInputs();
    const previewItem = buildDraftElement();
    editorCellHint.textContent = `${draft.editingId ? 'Editing' : 'Placing'} at Col ${previewItem.col}, Row ${previewItem.row} · Size ${previewItem.colSpan}×${previewItem.rowSpan}`;
    previewStage.style.background = layout.theme === 'dark' ? '#0e1525' : '#f8f6fa';
    previewStage.innerHTML = renderItemCard(previewItem, { preview: true });
  }

  function openEditor({ col, row, existingItem = null } = {}) {
    setEraserMode(false);
    const cols = activeResponsiveCols();
    const contents = getFilteredContents();

    if (existingItem) {
      const isContent = existingItem.kind === 'content';
      draft = {
        editingId: existingItem.id,
        tab: isContent ? 'content' : 'graphic',
        graphicKind: isContent ? 'typography' : existingItem.kind,
        contentId: existingItem.contentId || contents[0]?.id || null,
        props: { color: 'white', stroke: true, speckle: false, ...(existingItem.props || {}) },
      };
      inCol.value = String(existingItem.col);
      inRow.value = String(existingItem.row);
      inColSpan.value = String(existingItem.colSpan);
      inRowSpan.value = String(existingItem.rowSpan);
      editorTitle.textContent = 'Edit Grid Element';
      btnGeSubmit.textContent = 'Update Element';
      btnGeDelete.classList.remove('hidden');
    } else {
      const spot = col && row ? { col, row } : findFirstFreeCell(4, 3);
      draft = {
        editingId: null,
        tab: contents.length ? 'content' : 'graphic',
        graphicKind: 'typography',
        contentId: contents[0]?.id || null,
        props: {
          color: contents.length ? 'white' : 'coral',
          frameStyle: 'editorial',
          kicker: 'NEW BLOCK',
          heading: 'GRID SYSTEM',
          subtitle: 'Modular · Flexible · Consistent',
          align: 'left',
          shape: 'quarter-arch',
          accentColor: '#f472b6',
          text: 'TRUST ✳ THE ✳ PROCESS',
          labelTop: 'YOU ARE',
          labelBottom: 'ON TIME',
          labels: 'MODULAR · FLEXIBLE · CONSISTENT',
          pattern: 'checker',
          stroke: true,
          speckle: false,
        },
      };
      inCol.value = String(Math.min(spot.col, cols));
      inRow.value = String(spot.row);
      inColSpan.value = String(Math.min(4, cols));
      inRowSpan.value = '3';
      editorTitle.textContent = 'Add Element Editor';
      btnGeSubmit.textContent = '+ Add to Grid';
      btnGeDelete.classList.add('hidden');
    }

    contentSearch.value = '';
    contentStyle.value = draft.props.frameStyle || 'editorial';
    optStroke.checked = draft.props.stroke !== false;
    optSpeckle.checked = Boolean(draft.props.speckle);

    syncEditorTabs();
    renderEditorContentList();
    renderEditorKindFields();
    renderEditorSwatches();
    updateEditorPreview();
    editorModal.classList.remove('hidden');
  }

  function closeEditor() {
    editorModal.classList.add('hidden');
    draft = null;
  }

  function syncEditorTabs() {
    const isContent = draft.tab === 'content';
    tabContent.classList.toggle('active', isContent);
    tabGraphic.classList.toggle('active', !isContent);
    panelContent.classList.toggle('hidden', !isContent);
    panelGraphic.classList.toggle('hidden', isContent);
    graphicKinds.querySelectorAll('[data-kind]').forEach((b) => {
      b.classList.toggle('active', b.dataset.kind === draft.graphicKind);
    });
  }

  function eraseItemById(id) {
    const idx = layout.items.findIndex((it) => it.id === id);
    if (idx === -1) return;
    pushUndo();
    layout.items.splice(idx, 1);
    persistLocal();
    render();
    toast('Erased element from grid (Undo available)');
  }

  // --- POINTER DRAG & RESIZE ON GRID ---
  function pointerToCell(clientX, clientY) {
    const rect = cellsLayer.getBoundingClientRect();
    const cols = activeResponsiveCols();
    const colW = rect.width / cols;
    const rowH = rect.height / layout.rows;
    const col = Math.max(1, Math.min(cols, Math.floor((clientX - rect.left) / colW) + 1));
    const row = Math.max(1, Math.min(layout.rows, Math.floor((clientY - rect.top) / rowH) + 1));
    return { col, row };
  }

  function showGhost(col, row, colSpan, rowSpan, label) {
    ghostLayer.classList.remove('hidden');
    ghostLayer.innerHTML = `<div class="grid-ghost-box" style="grid-column:${col} / span ${colSpan}; grid-row:${row} / span ${rowSpan};">${esc(label)}</div>`;
  }

  function hideGhost() {
    ghostLayer.classList.add('hidden');
    ghostLayer.innerHTML = '';
  }

  itemsLayer.addEventListener('pointerdown', (e) => {
    if (eraserActive) return;
    if (e.button !== 0) return;

    const resizeHandle = e.target.closest('[data-resize-item]');
    const itemEl = e.target.closest('[data-item-id]');
    if (!itemEl) return;

    // Ignore clicks on buttons, links, or lightbox images
    if (!resizeHandle && e.target.closest('button, a, [data-grid-lightbox]')) return;

    const id = itemEl.dataset.itemId;
    const item = layout.items.find((it) => it.id === id);
    if (!item) return;

    const startCell = pointerToCell(e.clientX, e.clientY);
    activeDrag = {
      mode: resizeHandle ? 'resize' : 'move',
      id,
      itemEl,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      origCol: item.col,
      origRow: item.row,
      origColSpan: item.colSpan,
      origRowSpan: item.rowSpan,
      offsetCol: startCell.col - item.col,
      offsetRow: startCell.row - item.row,
      nextCol: item.col,
      nextRow: item.row,
      nextColSpan: item.colSpan,
      nextRowSpan: item.rowSpan,
    };

    itemEl.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  });

  window.addEventListener('pointermove', (e) => {
    if (!activeDrag) return;
    const dx = Math.abs(e.clientX - activeDrag.startX);
    const dy = Math.abs(e.clientY - activeDrag.startY);
    if (!activeDrag.moved && dx < 6 && dy < 6) return;

    activeDrag.moved = true;
    activeDrag.itemEl.classList.add('dragging');
    const cols = activeResponsiveCols();
    const cell = pointerToCell(e.clientX, e.clientY);

    if (activeDrag.mode === 'move') {
      const spanC = Math.min(activeDrag.origColSpan, cols);
      const nextCol = Math.max(1, Math.min(cols - spanC + 1, cell.col - activeDrag.offsetCol));
      const nextRow = Math.max(1, Math.min(layout.rows - activeDrag.origRowSpan + 1, cell.row - activeDrag.offsetRow));
      activeDrag.nextCol = nextCol;
      activeDrag.nextRow = nextRow;
      showGhost(nextCol, nextRow, spanC, activeDrag.origRowSpan, `Col ${nextCol}, Row ${nextRow}`);
    } else {
      const nextColSpan = Math.max(1, Math.min(cols - activeDrag.origCol + 1, cell.col - activeDrag.origCol + 1));
      const nextRowSpan = Math.max(1, Math.min(layout.rows - activeDrag.origRow + 1, cell.row - activeDrag.origRow + 1));
      activeDrag.nextColSpan = nextColSpan;
      activeDrag.nextRowSpan = nextRowSpan;
      showGhost(activeDrag.origCol, activeDrag.origRow, nextColSpan, nextRowSpan, `${nextColSpan}×${nextRowSpan}`);
    }
  });

  window.addEventListener('pointerup', () => {
    if (!activeDrag) return;
    const drag = activeDrag;
    activeDrag = null;
    drag.itemEl.classList.remove('dragging');
    hideGhost();

    if (!drag.moved) return;
    const item = layout.items.find((it) => it.id === drag.id);
    if (!item) return;

    const changed =
      item.col !== drag.nextCol ||
      item.row !== drag.nextRow ||
      item.colSpan !== drag.nextColSpan ||
      item.rowSpan !== drag.nextRowSpan;

    if (changed) {
      pushUndo();
      item.col = drag.nextCol;
      item.row = drag.nextRow;
      item.colSpan = drag.nextColSpan;
      item.rowSpan = drag.nextRowSpan;
      persistLocal();
      render();
    }
  });

  // --- CLICK INTERACTIONS ON GRID ---
  cellsLayer.addEventListener('click', (e) => {
    if (eraserActive) return;
    const cell = e.target.closest('.grid-cell');
    if (!cell) return;
    openEditor({
      col: Number(cell.dataset.cellCol),
      row: Number(cell.dataset.cellRow),
    });
  });

  itemsLayer.addEventListener('click', (e) => {
    const itemEl = e.target.closest('[data-item-id]');
    if (!itemEl) return;
    const id = itemEl.dataset.itemId;

    if (eraserActive) {
      e.preventDefault();
      e.stopPropagation();
      eraseItemById(id);
      return;
    }

    const editBtn = e.target.closest('[data-edit-item]');
    if (editBtn) {
      const existing = layout.items.find((it) => it.id === id);
      if (existing) openEditor({ existingItem: existing });
      return;
    }

    const eraseBtn = e.target.closest('[data-erase-item]');
    if (eraseBtn) {
      eraseItemById(id);
      return;
    }

    const lb = e.target.closest('[data-grid-lightbox]');
    if (lb) {
      onOpenLightbox?.(lb.dataset.gridLightbox, lb.dataset.gridCaption || '');
    }
  });

  itemsLayer.addEventListener('dblclick', (e) => {
    if (eraserActive) return;
    const itemEl = e.target.closest('[data-item-id]');
    if (!itemEl || e.target.closest('button, a')) return;
    const existing = layout.items.find((it) => it.id === itemEl.dataset.itemId);
    if (existing) openEditor({ existingItem: existing });
  });

  // --- TOOLBAR EVENTS ---
  btnAdd.addEventListener('click', () => openEditor());
  btnEraser.addEventListener('click', () => setEraserMode(!eraserActive));

  btnTheme.addEventListener('click', () => {
    layout.theme = layout.theme === 'editorial' ? 'dark' : 'editorial';
    persistLocal();
    render();
  });

  btnGuides.addEventListener('click', () => {
    layout.showCrosshairs = !layout.showCrosshairs;
    persistLocal();
    render();
  });

  spacingSelect.addEventListener('change', (e) => {
    layout.spacing = e.target.value;
    persistLocal();
    render();
  });

  btnRowsDec.addEventListener('click', () => {
    if (layout.rows <= 8) return;
    pushUndo();
    layout.rows -= 1;
    persistLocal();
    render();
  });

  btnRowsInc.addEventListener('click', () => {
    if (layout.rows >= 24) return;
    pushUndo();
    layout.rows += 1;
    persistLocal();
    render();
  });

  btnAutoCompose.addEventListener('click', () => {
    pushUndo();
    layout.items = buildStarterLayout();
    persistLocal();
    render();
    toast('Auto-composed 12×12 grid from filtered content & graphic blocks');
  });

  btnUndo.addEventListener('click', () => {
    if (!undoStack.length) return;
    layout = JSON.parse(undoStack.pop());
    btnUndo.disabled = undoStack.length === 0;
    persistLocal();
    render();
    toast('Undid last grid change');
  });

  btnClear.addEventListener('click', () => {
    if (!layout.items.length) return;
    pushUndo();
    layout.items = [];
    persistLocal();
    render();
    toast('Cleared grid canvas (Undo available)');
  });

  btnSave.addEventListener('click', async () => {
    persistLocal();
    try {
      const res = await api('/api/users/grid', { gridLayout: layout });
      onStateUpdated?.(res.state);
      toast(`Saved grid layout (${layout.items.length} elements) ✓`);
    } catch (err) {
      toast(`Saved locally (server sync skipped: ${err.message})`);
    }
  });

  // --- EDITOR MODAL EVENTS ---
  btnCloseEditor.addEventListener('click', closeEditor);
  btnGeCancel.addEventListener('click', closeEditor);
  editorModal.addEventListener('click', (e) => {
    if (e.target === editorModal) closeEditor();
  });

  tabContent.addEventListener('click', () => {
    if (!draft) return;
    draft.tab = 'content';
    syncEditorTabs();
    renderEditorContentList();
    updateEditorPreview();
  });

  tabGraphic.addEventListener('click', () => {
    if (!draft) return;
    draft.tab = 'graphic';
    syncEditorTabs();
    renderEditorKindFields();
    updateEditorPreview();
  });

  contentSearch.addEventListener('input', () => {
    renderEditorContentList();
    updateEditorPreview();
  });

  contentList.addEventListener('click', (e) => {
    const opt = e.target.closest('[data-pick-content]');
    if (!opt || !draft) return;
    draft.contentId = opt.dataset.pickContent;
    renderEditorContentList();
    updateEditorPreview();
  });

  graphicKinds.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-kind]');
    if (!btn || !draft) return;
    syncDraftFromKindInputs();
    draft.graphicKind = btn.dataset.kind;
    if (draft.graphicKind === 'ticker') {
      inColSpan.value = String(activeResponsiveCols());
      inRowSpan.value = '1';
      if (draft.props.color === 'white') draft.props.color = 'cobalt';
    } else if (draft.graphicKind === 'clock') {
      inColSpan.value = '3';
      inRowSpan.value = '3';
      if (draft.props.color === 'white') draft.props.color = 'blush';
    }
    syncEditorTabs();
    renderEditorKindFields();
    renderEditorSwatches();
    updateEditorPreview();
  });

  swatchesEl.addEventListener('click', (e) => {
    const sw = e.target.closest('[data-swatch]');
    if (!sw || !draft) return;
    draft.props.color = sw.dataset.swatch;
    renderEditorSwatches();
    updateEditorPreview();
  });

  sizePresets.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-w]');
    if (!chip) return;
    const cols = activeResponsiveCols();
    inColSpan.value = String(Math.min(cols, Number(chip.dataset.w)));
    inRowSpan.value = String(Number(chip.dataset.h));
    updateEditorPreview();
  });

  kindFields.addEventListener('input', updateEditorPreview);
  kindFields.addEventListener('change', updateEditorPreview);
  contentStyle.addEventListener('change', updateEditorPreview);
  optStroke.addEventListener('change', updateEditorPreview);
  optSpeckle.addEventListener('change', updateEditorPreview);
  inCol.addEventListener('input', updateEditorPreview);
  inRow.addEventListener('input', updateEditorPreview);
  inColSpan.addEventListener('input', updateEditorPreview);
  inRowSpan.addEventListener('input', updateEditorPreview);

  btnGeDelete.addEventListener('click', () => {
    if (!draft?.editingId) return;
    const id = draft.editingId;
    closeEditor();
    eraseItemById(id);
  });

  editorForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!draft) return;
    syncDraftFromKindInputs();
    const nextEl = buildDraftElement();

    if (nextEl.kind === 'content' && !nextEl.contentId) {
      toast('Select a Contentus item or switch to Graphic / Custom Block.');
      return;
    }

    pushUndo();
    if (nextEl.row + nextEl.rowSpan - 1 > layout.rows) {
      layout.rows = Math.min(24, nextEl.row + nextEl.rowSpan - 1);
    }

    if (draft.editingId) {
      const idx = layout.items.findIndex((it) => it.id === draft.editingId);
      if (idx >= 0) layout.items[idx] = nextEl;
      else layout.items.push(nextEl);
      toast('Updated grid element ✓');
    } else {
      layout.items.push(nextEl);
      toast('Added element to grid ✓');
    }
    persistLocal();
    closeEditor();
    render();
  });

  // Keyboard shortcuts while in Grid-based mode
  window.addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('mode-grid')) return;
    if (e.key === 'Escape') {
      if (!editorModal.classList.contains('hidden')) closeEditor();
      else if (eraserActive) setEraserMode(false);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && editorModal.classList.contains('hidden')) {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      if (undoStack.length) {
        e.preventDefault();
        btnUndo.click();
      }
    }
  });

  window.addEventListener('resize', () => {
    if (document.body.classList.contains('mode-grid')) render();
  });

  clockTimer = setInterval(tickClocks, 1000);

  return {
    render,
    setEraserMode,
    openEditor,
    resetForUser() {
      hydratedForUserId = null;
    },
    destroy() {
      clearInterval(clockTimer);
    },
  };
}
