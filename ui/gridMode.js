import { getDomainTheme, renderDomainIconSvg } from './domainTheme.js?v=20261217-dt1';
import { watchGridImages } from './gridLoading.js?v=20261219-loading3';
import { primaryContentImage } from './contentImages.js';
import { t as i18nT } from './i18n.js?v=20261224-lang1';

const PALETTE = [
  { id: 'blush_paper', label: 'Warm Blush', bg: '#f7e6de', fg: '#18181b', accent: '#c84b31' },
  { id: 'paper', label: 'Warm Paper', bg: '#f5f2ea', fg: '#18181b', accent: '#c84b31' },
  { id: 'white', label: 'Studio White', bg: '#ffffff', fg: '#18181b', accent: '#2563eb' },
  { id: 'blush', label: 'Rose Cream', bg: '#fce7eb', fg: '#18181b', accent: '#ff4d2e' },
  { id: 'cobalt', label: 'Cobalt Blue', bg: '#3b82f6', fg: '#ffffff', accent: '#1d4ed8' },
  { id: 'coral', label: 'Vermilion Coral', bg: '#ff4d2e', fg: '#ffffff', accent: '#c81e1e' },
  { id: 'pink', label: 'Pop Pink', bg: '#f472b6', fg: '#18181b', accent: '#be185d' },
  { id: 'forest', label: 'Forest Green', bg: '#0f5c2e', fg: '#ffffff', accent: '#84cc16' },
  { id: 'canary', label: 'Canary Gold', bg: '#facc15', fg: '#18181b', accent: '#18181b' },
  { id: 'ink', label: 'Midnight Ink', bg: '#13172b', fg: '#f8fafc', accent: '#4de2ff' },
];

const GAP_PX = { xs: 4, s: 8, m: 12, l: 16 };

function build3dViewerUrl(c) {
  const p = c?.payload || {};
  const q = new URLSearchParams();
  if (p.elementType) q.set('element', String(p.elementType));
  if (p.params && typeof p.params === 'object' && Object.keys(p.params).length) {
    q.set('params', JSON.stringify(p.params));
  }
  const src = p.modelUrl || c?.sourceUrl || '';
  if (src) q.set('src', String(src));
  return `/3d-viewer.html?${q.toString()}`;
}

function isModel3dContent(c) {
  const p = c?.payload || {};
  return Boolean(
    c?.type === 'model_3d' ||
    p.elementType ||
    /\.glb(?:$|\?)/i.test(String(p.modelUrl || c?.sourceUrl || ''))
  );
}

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

function mulberry32(seed) {
  let a = (Number(seed) || 4092) >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatTimecode(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function renderArchSculptureSvg() {
  // Interlocking terracotta & travertine architectural sculpture (inspired by image_aebde184.jpg)
  return `
    <svg class="gi-alpha-art" viewBox="0 0 260 280" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Architectural interlocking modular sculpture">
      <defs>
        <linearGradient id="terraFront" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#df8c6d"/>
          <stop offset="55%" stop-color="#c36547"/>
          <stop offset="100%" stop-color="#9e452b"/>
        </linearGradient>
        <linearGradient id="terraSide" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8c3b24"/>
          <stop offset="100%" stop-color="#5d2415"/>
        </linearGradient>
        <linearGradient id="stoneFront" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f5efe6"/>
          <stop offset="60%" stop-color="#e3d7c6"/>
          <stop offset="100%" stop-color="#c9b8a3"/>
        </linearGradient>
        <linearGradient id="stoneShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#baa791"/>
          <stop offset="100%" stop-color="#8a7763"/>
        </linearGradient>
        <filter id="sculptShadow" x="-15%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="10" stdDeviation="7" flood-color="#18181b" flood-opacity="0.16"/>
        </filter>
      </defs>
      <g filter="url(#sculptShadow)">
        <!-- Back left terracotta column -->
        <path d="M58 34 L106 24 L106 254 L58 242 L58 192 A22 22 0 0 0 58 148 L58 118 A20 20 0 0 0 58 78 Z" fill="url(#terraFront)" stroke="#6c2c1a" stroke-width="1"/>
        <path d="M106 24 L126 32 L126 246 L106 254 Z" fill="url(#terraSide)"/>

        <!-- Center limestone monolithic spine -->
        <path d="M106 18 L158 18 L158 262 L106 262 L106 196 A24 24 0 0 1 106 144 L106 96 A22 22 0 0 1 106 54 Z" fill="url(#stoneFront)" stroke="#9a8874" stroke-width="1"/>
        <!-- Carved deep aperture inside center stone -->
        <rect x="118" y="64" width="26" height="58" rx="13" fill="#4f2619" opacity="0.88"/>
        <path d="M126 68 C134 68 140 76 140 88 L140 108 C140 116 135 120 128 120 L128 68 Z" fill="url(#terraSide)" opacity="0.85"/>
        <rect x="114" y="156" width="32" height="36" rx="6" fill="url(#stoneShade)"/>

        <!-- Interlocking horizontal travertine bridge -->
        <path d="M84 128 L174 128 L174 162 L84 162 Z" fill="url(#stoneFront)" stroke="#9a8874" stroke-width="1"/>
        <path d="M84 162 L174 162 L162 174 L96 174 Z" fill="url(#stoneShade)"/>

        <!-- Right terracotta carved block -->
        <path d="M158 34 L204 44 L204 82 A20 20 0 0 0 204 122 L204 156 A22 22 0 0 0 204 200 L204 244 L158 254 Z" fill="url(#terraFront)" stroke="#6c2c1a" stroke-width="1"/>
        <path d="M158 34 L172 42 L172 246 L158 254 Z" fill="url(#terraSide)" opacity="0.55"/>

        <!-- Lower limestone foot bevel -->
        <path d="M106 192 L158 192 L158 262 L106 262 Z" fill="url(#stoneFront)" stroke="#9a8874" stroke-width="1"/>
        <path d="M116 206 L146 206 L146 248 L116 248 Z" fill="#efe6da" opacity="0.7"/>

        <!-- Subtle architectural highlight bevels -->
        <line x1="106" y1="20" x2="106" y2="260" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.2"/>
        <line x1="158" y1="20" x2="158" y2="260" stroke="#ffffff" stroke-opacity="0.32" stroke-width="1.2"/>
      </g>
    </svg>`;
}

function renderProceduralSvg(props = {}) {
  const algo = props.algorithm || 'moire_wave';
  const seed = Number(props.seed) || 4092;
  const freq = Math.max(0.2, Math.min(2.5, Number(props.frequency) || 0.74));
  const steps = Math.max(8, Math.min(64, Number(props.steps) || 36));
  const rand = mulberry32(seed);

  if (algo === 'swiss_bauhaus') {
    const cols = 6;
    const rows = 4;
    const cw = 600 / cols;
    const ch = 400 / rows;
    const palette = ['#c84b31', '#18181b', '#5d7265', '#d9a47c', '#e5e0d5'];
    let shapes = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * ch;
        const bg = palette[Math.floor(rand() * palette.length)];
        const fg = palette[Math.floor(rand() * palette.length)];
        const kind = Math.floor(rand() * 4);
        shapes += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="${bg}" stroke="#f5f2ea" stroke-width="1.5"/>`;
        if (kind === 0) {
          shapes += `<circle cx="${x + cw / 2}" cy="${y + ch / 2}" r="${Math.min(cw, ch) * 0.36}" fill="${fg}"/>`;
        } else if (kind === 1) {
          shapes += `<path d="M${x} ${y + ch} A${cw} ${ch} 0 0 1 ${x + cw} ${y} L${x + cw} ${y + ch} Z" fill="${fg}"/>`;
        } else if (kind === 2) {
          shapes += `<path d="M${x + 14} ${y + 14} L${x + cw - 14} ${y + ch - 14} M${x + cw - 14} ${y + 14} L${x + cw - 14} ${y + ch - 14} L${x + 14} ${y + ch - 14}" fill="none" stroke="${fg}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
        } else {
          shapes += `<line x1="${x}" y1="${y + ch / 2}" x2="${x + cw}" y2="${y + ch / 2}" stroke="${fg}" stroke-width="10"/><line x1="${x + cw / 2}" y1="${y}" x2="${x + cw / 2}" y2="${y + ch}" stroke="${fg}" stroke-width="10"/>`;
        }
      }
    }
    return `<svg class="gi-proc-svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">${shapes}</svg>`;
  }

  if (algo === 'topo_field') {
    let lines = '';
    const count = Math.min(28, Math.max(10, Math.round(steps / 2)));
    for (let i = 0; i < count; i++) {
      const yBase = (i / (count - 1)) * 380 + 10;
      let d = '';
      for (let x = 0; x <= 600; x += 20) {
        const nx = (x / 600) * Math.PI * 2 * freq;
        const ny = (i / count) * Math.PI * 2;
        const offset = Math.sin(nx + seed * 0.01 + ny) * 26 + Math.cos(nx * 1.8 - ny * 0.7) * 14;
        d += `${x === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${(yBase + offset).toFixed(1)} `;
      }
      const stroke = i % 5 === 0 ? '#c84b31' : '#18181b';
      const opacity = i % 5 === 0 ? 0.85 : 0.42;
      lines += `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${i % 5 === 0 ? 1.6 : 1}" opacity="${opacity}"/>`;
    }
    const cx = 360 + (rand() - 0.5) * 120;
    const cy = 190 + (rand() - 0.5) * 70;
    lines += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="44" fill="none" stroke="#c84b31" stroke-width="1.5" stroke-dasharray="4 4"/>`;
    lines += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="#c84b31"/>`;
    return `<svg class="gi-proc-svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">${lines}</svg>`;
  }

  if (algo === 'halftone_dynamic') {
    let dots = '';
    const cols = 30;
    const rows = 14;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = 1 - c / cols;
        const wave = 0.5 + 0.5 * Math.sin(r * 0.35 * freq + seed * 0.01);
        const rad = Math.max(0.8, t * 7.2 * (0.65 + wave * 0.45));
        const x = 18 + c * 19.2;
        const y = 26 + r * 16.5;
        dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(2)}" fill="#c81e5d" opacity="${(0.25 + t * 0.72).toFixed(2)}"/>`;
      }
    }
    dots += `<line x1="20" y1="276" x2="580" y2="276" stroke="#18181b" stroke-width="1.2"/>`;
    dots += `<line x1="360" y1="276" x2="360" y2="386" stroke="#18181b" stroke-width="1"/>`;
    dots += `<line x1="420" y1="330" x2="555" y2="330" stroke="#18181b" stroke-width="1.2"/>`;
    dots += `<line x1="445" y1="292" x2="530" y2="372" stroke="#18181b" stroke-width="1.2"/>`;
    dots += `<line x1="530" y1="292" x2="445" y2="372" stroke="#18181b" stroke-width="1.2"/>`;
    dots += `<circle cx="488" cy="300" r="7" fill="none" stroke="#18181b" stroke-width="1.4"/>`;
    dots += `<circle cx="526" cy="348" r="7" fill="none" stroke="#18181b" stroke-width="1.4"/>`;
    return `<svg class="gi-proc-svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">${dots}</svg>`;
  }

  // Default: MOIRÉ-WAVE (directly inspired by image_aebde184.jpg)
  const cx = 296 + (rand() - 0.5) * 36;
  const cy = 202 + (rand() - 0.5) * 20;
  const ribbonCount = Math.min(20, Math.max(8, Math.round(steps / 2.2)));
  let svgParts = '';

  // 1. Horizontal moiré harmonic ribbons
  for (let i = 0; i < ribbonCount; i++) {
    const ratio = i / (ribbonCount - 1) - 0.5;
    let d = '';
    for (let x = 0; x <= 600; x += 12) {
      const t = x / 600;
      const env = Math.sin(t * Math.PI * 3 * freq + (seed % 17) * 0.12);
      const y = cy + env * (26 + ratio * 118) + Math.sin(t * Math.PI * 2 + ratio * 2.4) * 16;
      d += `${x === 0 ? 'M' : 'L'} ${x} ${y.toFixed(1)} `;
    }
    const isWarm = i < ribbonCount * 0.45;
    const stroke = isWarm ? '#c84b31' : '#263230';
    svgParts += `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="1.05" opacity="${isWarm ? 0.74 : 0.68}"/>`;
  }

  // 2. Diagonal flowing ribbon crossing the center
  for (let i = 0; i < 12; i++) {
    const spread = (i - 5.5) * 8;
    const d = `M ${(cx + 22 + spread * 1.4).toFixed(1)} -10 Q ${(cx - 10 + spread).toFixed(1)} ${(cy * 0.72).toFixed(1)}, ${(cx + spread * 0.5).toFixed(1)} ${cy.toFixed(1)} T ${(cx + 110 + spread * 1.6).toFixed(1)} 415`;
    const isWarm = i % 3 === 0;
    svgParts += `<path d="${d}" fill="none" stroke="${isWarm ? '#c84b31' : '#2f3d39'}" stroke-width="1" opacity="0.62"/>`;
  }

  // 3. Concentric moiré circles around the harmonic eye
  const ringCount = Math.min(18, Math.max(8, Math.round(steps / 2.8)));
  for (let r = 1; r <= ringCount; r++) {
    const radius = 14 + r * 6.8;
    svgParts += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${radius.toFixed(1)}" fill="none" stroke="#1f2928" stroke-width="0.95" opacity="${(0.85 - r * 0.025).toFixed(2)}"/>`;
  }

  // 4. Swiss geometric balance accents
  svgParts += `
    <rect x="186" y="70" width="44" height="44" fill="#cc5135"/>
    <circle cx="132" cy="204" r="10.5" fill="#18181b"/>
    <rect x="196" y="294" width="12" height="12" fill="#cc5135"/>
    <rect x="210" y="314" width="24" height="24" fill="#5d7265"/>
    <rect x="498" y="136" width="17" height="17" fill="#5d7265"/>
  `;

  return `<svg class="gi-proc-svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">${svgParts}</svg>`;
}

function drawKineticTorus(canvas, timeSec) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(120, Math.floor(canvas.clientWidth || 320));
  const h = Math.max(90, Math.floor(canvas.clientHeight || 220));
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;
  const scale = Math.min(w, h) * 0.34;
  const rotY = timeSec * 0.52;
  const rotX = 0.55 + Math.sin(timeSec * 0.35) * 0.18;

  // Parametric (2,3) glass torus knot ribbons rendered back-to-front
  const segments = 140;
  const strands = 6;
  const points = [];

  for (let i = 0; i <= segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const p = 2;
    const q = 3;
    const r = Math.cos(q * t) + 2.05;
    let x = r * Math.cos(p * t) * 0.42;
    let y = r * Math.sin(p * t) * 0.42;
    let z = -Math.sin(q * t) * 0.42;

    // Rotate Y
    const x1 = x * Math.cos(rotY) - z * Math.sin(rotY);
    const z1 = x * Math.sin(rotY) + z * Math.cos(rotY);
    // Rotate X
    const y2 = y * Math.cos(rotX) - z1 * Math.sin(rotX);
    const z2 = y * Math.sin(rotX) + z1 * Math.cos(rotX);

    const persp = 2.6 / (2.6 - z2 * 0.65);
    points.push({
      sx: cx + x1 * scale * persp,
      sy: cy + y2 * scale * persp,
      z: z2,
      t,
    });
  }

  // Draw multi-layered translucent glass tube strokes
  const layers = [
    { width: scale * 0.28, color: 'rgba(128, 108, 96, 0.18)' },
    { width: scale * 0.22, color: 'rgba(218, 186, 168, 0.32)' },
    { width: scale * 0.15, color: 'rgba(255, 250, 245, 0.46)' },
    { width: scale * 0.06, color: 'rgba(255, 255, 255, 0.85)' },
  ];

  // Segment-sorted ribbon for crisp over/under knot depth
  const segList = [];
  for (let i = 0; i < segments; i++) {
    const a = points[i];
    const b = points[i + 1];
    segList.push({ a, b, depth: (a.z + b.z) / 2 });
  }
  segList.sort((u, v) => u.depth - v.depth);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const seg of segList) {
    const light = 0.55 + (seg.depth + 0.5) * 0.45;
    for (let li = 0; li < layers.length; li++) {
      const l = layers[li];
      ctx.beginPath();
      const offset = li === 3 ? -scale * 0.035 : 0;
      ctx.moveTo(seg.a.sx + offset, seg.a.sy + offset);
      ctx.lineTo(seg.b.sx + offset, seg.b.sy + offset);
      ctx.lineWidth = Math.max(1.2, l.width);
      ctx.strokeStyle = l.color;
      ctx.stroke();
    }

    // Subtle internal glass edge filaments
    for (let s = 0; s < strands; s++) {
      if (s % 2 !== 0) continue;
      const off = (s - 2) * (scale * 0.035);
      ctx.beginPath();
      ctx.moveTo(seg.a.sx + off, seg.a.sy - off * 0.6);
      ctx.lineTo(seg.b.sx + off, seg.b.sy - off * 0.6);
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = `rgba(110, 82, 68, ${(0.22 * light).toFixed(2)})`;
      ctx.stroke();
    }
  }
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
  const viewport = document.getElementById('gridViewport');
  const colsRuler = document.getElementById('gridColsRuler');
  const rowsRuler = document.getElementById('gridRowsRuler');
  const boardWrap = document.getElementById('gridBoardWrap');
  const cellsLayer = document.getElementById('gridCellsLayer');
  const ghostLayer = document.getElementById('gridGhostLayer');
  const itemsLayer = document.getElementById('gridItemsLayer');

  // Toolbar controls
  const btnWidgetView = document.getElementById('btnWidgetView');
  const btnWidgetEdit = document.getElementById('btnWidgetEdit');
  const btnDims = document.getElementById('btnGridDims');
  const dimsLabel = document.getElementById('gridDimsLabel');
  const dimsPopover = document.getElementById('gridDimsPopover');
  const btnColsDec = document.getElementById('btnColsDec');
  const btnColsInc = document.getElementById('btnColsInc');
  const colsLabel = document.getElementById('gridColsLabel');
  const btnRowsDec = document.getElementById('btnRowsDec');
  const btnRowsInc = document.getElementById('btnRowsInc');
  const rowsLabel = document.getElementById('gridRowsLabel');
  const responsiveBadge = document.getElementById('gridResponsiveBadge');
  const countBadge = document.getElementById('gridCountBadge');

  const btnAdd = document.getElementById('btnGridAdd');
  const btnEraser = document.getElementById('btnGridEraser');
  const btnFullscreen = document.getElementById('btnGridFullscreen');
  const iconFsEnter = document.getElementById('iconFsEnter');
  const iconFsExit = document.getElementById('iconFsExit');
  const btnAutoCompose = document.getElementById('btnGridAutoCompose');
  const btnClear = document.getElementById('btnGridClear');
  const btnUndo = document.getElementById('btnGridUndo');
  const toolStatus = document.getElementById('gridToolStatus');

  const viewDensitySeg = document.getElementById('viewDensitySeg');
  const btnScale = document.getElementById('btnGridScale');
  const spacingSelect = document.getElementById('gridSpacingSelect');
  const btnGuides = document.getElementById('btnGridGuides');
  const btnTheme = document.getElementById('btnGridTheme');
  const btnSave = document.getElementById('btnGridSave');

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
  const contentDomainPills = document.getElementById('geContentDomainPills');
  const contentList = document.getElementById('geContentList');
  const contentStyle = document.getElementById('geContentStyle');
  const graphicKinds = document.getElementById('geGraphicKinds');
  const kindFields = document.getElementById('geKindFields');
  const swatchesEl = document.getElementById('geColorSwatches');
  const optStroke = document.getElementById('geOptStroke');
  const optSpeckle = document.getElementById('geOptSpeckle');
  const inViewMode = document.getElementById('geViewMode');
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

  // Thumbnail Info Drawer DOM
  const thumbInfoDrawer = document.getElementById('thumbInfoDrawer');
  const tidKicker = document.getElementById('tidKicker');
  const tidQuality = document.getElementById('tidQuality');
  const tidIndex = document.getElementById('tidIndex');
  const tidBody = document.getElementById('tidBody');
  const btnTidPrev = document.getElementById('btnTidPrev');
  const btnTidNext = document.getElementById('btnTidNext');
  const btnTidClose = document.getElementById('btnTidClose');
  const osmMapModal = document.getElementById('osmMapModal');
  const osmMapTitle = document.getElementById('osmMapTitle');
  const osmMapCoords = document.getElementById('osmMapCoords');
  const osmMapModalFrame = document.getElementById('osmMapModalFrame');
  const osmZoomSeg = document.getElementById('osmZoomSeg');
  const btnCloseOsmModal = document.getElementById('btnCloseOsmModal');
  const infographicModal = document.getElementById('infographicModal');
  const infographicModalTitle = document.getElementById('infographicModalTitle');
  const infographicModalSub = document.getElementById('infographicModalSub');
  const infographicModalFrame = document.getElementById('infographicModalFrame');
  const btnCloseInfographicModal = document.getElementById('btnCloseInfographicModal');
  let activeOsmState = null;

  let layout = {
    version: 2,
    theme: 'editorial',
    showCrosshairs: true,
    columns: 12,
    rows: 12,
    spacing: 'm',
    scaleMode: 'fit',
    viewDensity: 'full',
    items: [],
  };

  let hydratedForUserId = null;
  let widgetMode = 'view'; // 'view' | 'edit' (starts in clean View mode)
  let eraserActive = false;
  let isFullScreen = false;
  let selectedId = null;
  let undoStack = [];
  let activeDrag = null;
  let autoComposeCycle = 0;
  let preFilterSnapshot = null;
  let hasActiveFilter = false;
  let activeFilteredContents = null;
  let activeFilterSummary = 'FILTERED CONTENT';
  let editorDomainFilter = 'all';
  let draft = null;
  let renderedItems = [];
  let activeInfoItemId = null;
  let cutoutManifest = { idToFile: {}, gallery: [] };

  // Load local transparent item cutouts manifest (564 RGBA PNGs)
  fetch('/item-images-manifest.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && data.idToFile) {
        cutoutManifest = data;
        render();
      }
    })
    .catch(() => {});

  function parseCityCoords(payload = {}) {
    if (typeof payload.lat === 'number' && typeof payload.lon === 'number' && Number.isFinite(payload.lat) && Number.isFinite(payload.lon)) {
      return { lat: payload.lat, lon: payload.lon };
    }
    const m = String(payload.coordinates || '').match(/([0-9.]+)\s*°?\s*([NS]),\s*([0-9.]+)\s*°?\s*([EW])/i);
    if (!m) return null;
    const lat = Number(m[1]) * (m[2].toUpperCase() === 'S' ? -1 : 1);
    const lon = Number(m[3]) * (m[4].toUpperCase() === 'W' ? -1 : 1);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { lat: Number(lat.toFixed(4)), lon: Number(lon.toFixed(4)) };
  }

  function buildOsmEmbedUrl(lat, lon, zoomPreset = 'city') {
    const deltas = {
      street: { dLon: 0.022, dLat: 0.015 },
      city: { dLon: 0.095, dLat: 0.062 },
      region: { dLon: 0.55, dLat: 0.36 },
    };
    const { dLon, dLat } = deltas[zoomPreset] || deltas.city;
    const minLon = Math.max(-180, lon - dLon).toFixed(4);
    const maxLon = Math.min(180, lon + dLon).toFixed(4);
    const minLat = Math.max(-85, lat - dLat).toFixed(4);
    const maxLat = Math.min(85, lat + dLat).toFixed(4);
    return `https://www.openstreetmap.org/export/embed.html?bbox=${minLon}%2C${minLat}%2C${maxLon}%2C${maxLat}&layer=mapnik&marker=${lat}%2C${lon}`;
  }

  function buildOpenStreetMapUrls(payload = {}, fallbackTitle = '') {
    const coords = parseCityCoords(payload);
    if (coords) {
      const { lat, lon } = coords;
      return {
        linkUrl: '',
        embedUrl: buildOsmEmbedUrl(lat, lon, 'city'),
        coords,
      };
    }
    return { linkUrl: '', embedUrl: '', coords: null };
  }

  function openInAppMap({ title = 'City Map', country = '', coordsText = '', lat, lon, zoom = 'city' } = {}) {
    if (!osmMapModal || !osmMapModalFrame || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
    activeOsmState = { title, country, coordsText, lat, lon, zoom };
    if (osmMapTitle) osmMapTitle.textContent = country ? `${title}, ${country}` : title;
    if (osmMapCoords) osmMapCoords.textContent = coordsText ? `${coordsText} · OpenStreetMap` : `${lat}, ${lon} · OpenStreetMap`;
    osmZoomSeg?.querySelectorAll('[data-osm-zoom]').forEach((b) => {
      b.classList.toggle('active', b.dataset.osmZoom === zoom);
    });
    osmMapModalFrame.src = buildOsmEmbedUrl(lat, lon, zoom);
    osmMapModal.classList.remove('hidden');
  }

  function closeInAppMap() {
    if (!osmMapModal) return;
    osmMapModal.classList.add('hidden');
    if (osmMapModalFrame) osmMapModalFrame.src = 'about:blank';
    activeOsmState = null;
  }

  btnCloseOsmModal?.addEventListener('click', closeInAppMap);
  osmMapModal?.addEventListener('click', (e) => {
    if (e.target === osmMapModal) closeInAppMap();
  });
  osmZoomSeg?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-osm-zoom]');
    if (!btn || !activeOsmState) return;
    openInAppMap({ ...activeOsmState, zoom: btn.dataset.osmZoom });
  });

  function openInAppInfographic({ title = 'Interactive Infographic', subtitle = 'Interactive Simulator', url = '' } = {}) {
    if (!infographicModal || !infographicModalFrame || !url) return;
    if (infographicModalTitle) infographicModalTitle.textContent = title;
    if (infographicModalSub) infographicModalSub.textContent = subtitle;
    const sep = url.includes('?') ? '&' : '?';
    const themeParam = layout.theme === 'dark' ? 'dark' : 'editorial';
    infographicModalFrame.src = `${url}${sep}theme=${themeParam}`;
    infographicModal.classList.remove('hidden');
  }

  function closeInAppInfographic() {
    if (!infographicModal) return;
    infographicModal.classList.add('hidden');
    if (infographicModalFrame) infographicModalFrame.src = 'about:blank';
  }

  btnCloseInfographicModal?.addEventListener('click', closeInAppInfographic);
  infographicModal?.addEventListener('click', (e) => {
    if (e.target === infographicModal) closeInAppInfographic();
  });

  const CPANEL_CONTENTUS_BASE = 'https://samaversum.com/uploads/contentus';

  function resolveContentImage(c) {
    const primary = primaryContentImage(c);
    if (primary) return { src: primary, fallback: c.payload?.imageUrl || '', isTransparent: false };
    const manifestFile = cutoutManifest.idToFile?.[c.id];
    const localUrl = c.payload?.localImageUrl || (manifestFile ? `/item-images/${manifestFile}` : '');
    const hostedFromManifest = manifestFile ? `${CPANEL_CONTENTUS_BASE}/item-images/${manifestFile}` : '';
    const remoteUrl = c.payload?.imageUrl || hostedFromManifest || c.payload?.thumbnailUrl || c.payload?.svgDataUri || '';
    const src = remoteUrl || localUrl;
    const isTransparent = Boolean(
      c.payload?.hasAlpha ||
      c.domainId === 'dom_items' ||
      manifestFile ||
      String(src).includes('/item-images/') ||
      String(src).includes('/transparent/')
    );
    return { src, fallback: localUrl && localUrl !== src ? localUrl : '', isTransparent };
  }

  // Live animation state for procedural VIDEO + ALPHA tiles
  const videoStates = new Map(); // id -> { playing, time, duration, muted, loop }
  let rafId = null;
  let lastFrameTs = 0;
  let clockTimer = null;

  function storageKey(userId) {
    return `contentus_swiss_grid_v2_${userId || 'anon'}`;
  }

  function effectiveCols() {
    const w = window.innerWidth;
    if (w <= 640) return Math.min(4, layout.columns);
    if (w <= 960) return Math.min(8, layout.columns);
    return layout.columns;
  }

  function responsiveLabel(cols) {
    if (cols <= 4) return `${cols} Cols · Mobile`;
    if (cols <= 8) return `${cols} Cols · Tablet`;
    return `${cols} Cols · Desktop`;
  }

  function pushUndo() {
    undoStack.push(JSON.stringify(layout));
    if (undoStack.length > 35) undoStack.shift();
    if (btnUndo) btnUndo.disabled = undoStack.length === 0;
  }

  function persistLocal() {
    const user = getActiveUser();
    try {
      let toSave = layout;
      if (preFilterSnapshot) {
        const base = JSON.parse(preFilterSnapshot);
        toSave = {
          ...base,
          theme: layout.theme,
          showCrosshairs: layout.showCrosshairs,
          spacing: layout.spacing,
          scaleMode: layout.scaleMode,
          viewDensity: layout.viewDensity,
        };
      }
      localStorage.setItem(storageKey(user?.id), JSON.stringify(toSave));
    } catch {
      // ignore storage quota errors
    }
  }

  function setEraserMode(next) {
    eraserActive = Boolean(next);
    btnEraser.classList.toggle('active', eraserActive);
    btnEraser.setAttribute('aria-pressed', String(eraserActive));
    boardWrap.classList.toggle('eraser-active', eraserActive);
    if (toolStatus) {
      toolStatus.classList.toggle('hidden', !eraserActive);
      toolStatus.textContent = 'ERASER MODE — CLICK ANY TILE TO REMOVE (ESC TO EXIT)';
    }
  }

  function isSignedIn() {
    const s = getState();
    return Boolean(s?.auth?.authenticated && s?.auth?.user);
  }

  function setWidgetMode(nextMode) {
    const canEdit = isSignedIn();
    const normalized = nextMode === 'edit' && canEdit ? 'edit' : 'view';
    widgetMode = normalized;
    stage.dataset.widgetMode = widgetMode;
    stage.dataset.canEdit = canEdit ? 'true' : 'false';

    const isEdit = widgetMode === 'edit';
    btnWidgetView?.classList.toggle('active', !isEdit);
    btnWidgetView?.setAttribute('aria-pressed', String(!isEdit));
    btnWidgetEdit?.classList.toggle('active', isEdit);
    btnWidgetEdit?.setAttribute('aria-pressed', String(isEdit));

    if (!isEdit) {
      setEraserMode(false);
      toggleDimsPopover(false);
      selectElement(null);
      if (editorModal && !editorModal.classList.contains('hidden')) {
        closeEditor();
      }
    } else {
      closeThumbInfo();
    }

    render();
    requestAnimationFrame(() => fitGridToViewport());
  }

  function toggleDimsPopover(forceOpen = null) {
    if (!dimsPopover || !btnDims) return;
    const open = forceOpen !== null ? forceOpen : dimsPopover.classList.contains('hidden');
    dimsPopover.classList.toggle('hidden', !open);
    btnDims.setAttribute('aria-expanded', String(open));
  }

  // --- VIEWPORT FIT ENGINE (functions.md: fitGridToViewport) ---
  function fitGridToViewport(viewportWidth, viewportHeight) {
    if (!stage || !viewport) return;
    const cols = effectiveCols();
    const { minRows } = computeRenderPlacements(layout.items, cols);
    const displayRows = Math.max(layout.rows, minRows);
    const gap = GAP_PX[layout.spacing] ?? 12;

    const useScroll = layout.scaleMode === 'scroll' || window.innerWidth <= 680;
    stage.dataset.scaleMode = useScroll ? 'scroll' : 'fit';
    document.body.classList.toggle('scale-scroll', useScroll);

    if (useScroll) {
      stage.style.setProperty('--g-cell-h', '74px');
      return;
    }

    const rect = viewport.getBoundingClientRect();
    const chromeOffset = widgetMode === 'view' ? 28 : 48; // rulers hidden in View mode
    const availH = Math.max(240, (viewportHeight || rect.height) - chromeOffset);
    const totalGaps = Math.max(0, displayRows - 1) * gap;
    const cellH = Math.max(26, Math.floor((availH - totalGaps - 4) / displayRows));
    stage.style.setProperty('--g-cell-h', `${cellH}px`);
  }

  function syncFullscreenButton() {
    btnFullscreen?.classList.toggle('active', isFullScreen);
    btnFullscreen?.setAttribute('aria-pressed', String(isFullScreen));
    const lbl = isFullScreen ? 'Exit Fullscreen' : 'Fullscreen View';
    btnFullscreen?.setAttribute('aria-label', lbl);
    btnFullscreen?.setAttribute('title', lbl);
    iconFsEnter?.classList.toggle('hidden', isFullScreen);
    iconFsExit?.classList.toggle('hidden', !isFullScreen);
  }

  // --- FULLSCREEN TOGGLE (functions.md: toggleFullScreenGrid) ---
  function toggleFullScreenGrid(active) {
    const next = typeof active === 'boolean' ? active : !isFullScreen;
    isFullScreen = next;
    document.body.classList.toggle('grid-fullscreen', isFullScreen);
    syncFullscreenButton();

    if (isFullScreen && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (!isFullScreen && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }

    requestAnimationFrame(() => fitGridToViewport());
  }

  // --- STARTER COMPOSITIONS ---
  function buildSwissEditorialStarter() {
    // Matches image_aebde184.jpg 12×12 balanced editorial layout
    return [
      {
        id: uid(),
        kind: 'typography',
        col: 1,
        row: 1,
        colSpan: 4,
        rowSpan: 5,
        contentId: null,
        props: {
          color: 'blush_paper',
          cornerTag: 'TEXT',
          fontStyle: 'serif',
          heading: 'THE ARCHITECTURE OF INFORMATION',
          kicker: 'ISSUE NO. 04 / SYSTEMATIC COMPOSITION',
          meta: 'FONT: EDITORIAL DISPLAY // WEIGHT: 700\nLEADING: 0.96',
          subtitle:
            'Editorial typography, alpha-layered photography, procedural vector geometry, and transparent kinetic video composed on a modular 12×12 Swiss grid.',
          align: 'left',
          stroke: true,
          speckle: false,
        },
      },
      {
        id: uid(),
        kind: 'image',
        col: 8,
        row: 2,
        colSpan: 4,
        rowSpan: 5,
        contentId: null,
        props: {
          color: 'white',
          preset: 'arch_sculpture',
          imageUrl: '',
          alphaChecker: true,
          cornerTag: 'IMAGE + ALPHA',
          caption: 'arch_sculpture_64.png',
          subcaption: '(alpha 8-bit)',
          fit: 'contain',
          stroke: true,
          speckle: false,
        },
      },
      {
        id: uid(),
        kind: 'procedural_svg',
        col: 2,
        row: 8,
        colSpan: 5,
        rowSpan: 5,
        contentId: null,
        props: {
          color: 'paper',
          cornerTag: 'SVG // PROCEDURAL',
          algorithm: 'moire_wave',
          seed: 4092,
          frequency: 0.74,
          steps: 48,
          stroke: true,
          speckle: false,
        },
      },
      {
        id: uid(),
        kind: 'video',
        col: 7,
        row: 8,
        colSpan: 5,
        rowSpan: 5,
        contentId: null,
        props: {
          color: 'white',
          videoUrl: '',
          preset: 'glass_torus',
          alphaChecker: true,
          badgeTitle: 'VIDEO + ALPHA',
          badgeSub: 'WEBM VP9 // 60 FPS // TRANSPARENT',
          duration: 12,
          autoplay: true,
          loop: true,
          muted: false,
          stroke: true,
          speckle: false,
        },
      },
    ];
  }

  function buildContentusAutoCompose() {
    const contents = getFilteredContents();
    const items = [];

    if (contents[0]) {
      items.push({
        id: uid(),
        kind: 'content',
        col: 1,
        row: 1,
        colSpan: 5,
        rowSpan: 5,
        contentId: contents[0].id,
        props: { color: 'white', frameStyle: 'editorial', stroke: true, speckle: false },
      });
    } else {
      items.push(buildSwissEditorialStarter()[0]);
    }

    items.push({
      id: uid(),
      kind: 'clock',
      col: 9,
      row: 1,
      colSpan: 4,
      rowSpan: 5,
      contentId: null,
      props: { color: 'blush_paper', labelTop: 'YOU ARE', labelBottom: 'ON TIME', stroke: true, speckle: false },
    });

    if (contents[1]) {
      items.push({
        id: uid(),
        kind: 'content',
        col: 6,
        row: 1,
        colSpan: 3,
        rowSpan: 5,
        contentId: contents[1].id,
        props: { color: 'blush_paper', frameStyle: 'editorial', stroke: true, speckle: false },
      });
    } else {
      items.push({
        id: uid(),
        kind: 'shape',
        col: 6,
        row: 1,
        colSpan: 3,
        rowSpan: 5,
        contentId: null,
        props: { color: 'paper', shape: 'flower', accentColor: '#ff4d2e', stroke: true, speckle: false },
      });
    }

    items.push({
      id: uid(),
      kind: 'procedural_svg',
      col: 1,
      row: 6,
      colSpan: 5,
      rowSpan: 5,
      contentId: null,
      props: { color: 'paper', cornerTag: 'SVG // PROCEDURAL', algorithm: 'moire_wave', seed: 4092, frequency: 0.74, steps: 48, stroke: true, speckle: false },
    });

    if (contents[2]) {
      items.push({
        id: uid(),
        kind: 'content',
        col: 6,
        row: 6,
        colSpan: 4,
        rowSpan: 5,
        contentId: contents[2].id,
        props: { color: 'white', frameStyle: 'bleed', stroke: true, speckle: false },
      });
    } else {
      items.push({
        id: uid(),
        kind: 'image',
        col: 6,
        row: 6,
        colSpan: 4,
        rowSpan: 5,
        contentId: null,
        props: { color: 'white', preset: 'arch_sculpture', alphaChecker: true, cornerTag: 'IMAGE + ALPHA', caption: 'arch_sculpture_64.png', subcaption: '(alpha 8-bit)', fit: 'contain', stroke: true, speckle: false },
      });
    }

    items.push({
      id: uid(),
      kind: 'pills',
      col: 10,
      row: 6,
      colSpan: 3,
      rowSpan: 5,
      contentId: null,
      props: { color: 'paper', labels: 'SIGNAL · STRUCTURE · FLOW · TEMPO', stroke: true, speckle: true },
    });

    items.push({
      id: uid(),
      kind: 'ticker',
      col: 1,
      row: 11,
      colSpan: 12,
      rowSpan: 2,
      contentId: null,
      props: { color: 'ink', text: 'CONTENTUS ✳ SWISS 12×12 GRID SYSTEM ✳ CURATE · COMPOSE · EXPLORE', stroke: true, speckle: false },
    });

    return items;
  }

  function buildFilteredComposition(contents, filterSummary = 'FILTERED CONTENT') {
    const list = Array.isArray(contents) ? contents : [];
    if (!list.length) {
      return [
        {
          id: uid(),
          kind: 'typography',
          col: 3,
          row: 4,
          colSpan: 8,
          rowSpan: 5,
          contentId: null,
          props: {
            color: 'blush_paper',
            cornerTag: 'NO MATCHES',
            fontStyle: 'serif',
            heading: 'NO MATCHING CONTENT',
            kicker: filterSummary,
            meta: '0 ITEMS MATCH ACTIVE FILTERS',
            subtitle: 'Try switching domain or content type, clearing the search query, or pressing Reset in Content Filters.',
            align: 'left',
            stroke: true,
            speckle: false,
          },
        },
      ];
    }

    if (list.length === 1) {
      return [
        {
          id: uid(),
          kind: 'content',
          col: 1,
          row: 1,
          colSpan: 8,
          rowSpan: 10,
          contentId: list[0].id,
          props: { color: 'white', frameStyle: 'editorial', stroke: true, speckle: false },
        },
        {
          id: uid(),
          kind: 'procedural_svg',
          col: 9,
          row: 1,
          colSpan: 4,
          rowSpan: 5,
          contentId: null,
          props: { color: 'paper', cornerTag: 'SVG // PROCEDURAL', algorithm: 'moire_wave', seed: 4092, frequency: 0.74, steps: 48, stroke: true, speckle: false },
        },
        {
          id: uid(),
          kind: 'clock',
          col: 9,
          row: 6,
          colSpan: 4,
          rowSpan: 5,
          contentId: null,
          props: { color: 'blush_paper', labelTop: 'CURATED', labelBottom: 'SIGNAL', stroke: true, speckle: false },
        },
        {
          id: uid(),
          kind: 'ticker',
          col: 1,
          row: 11,
          colSpan: 12,
          rowSpan: 2,
          contentId: null,
          props: { color: 'ink', text: `${filterSummary} ✳ 1 MATCHING ITEM`, stroke: true, speckle: false },
        },
      ];
    }

    if (list.length === 2) {
      return [
        {
          id: uid(),
          kind: 'content',
          col: 1,
          row: 1,
          colSpan: 6,
          rowSpan: 10,
          contentId: list[0].id,
          props: { color: 'white', frameStyle: 'editorial', stroke: true, speckle: false },
        },
        {
          id: uid(),
          kind: 'content',
          col: 7,
          row: 1,
          colSpan: 6,
          rowSpan: 10,
          contentId: list[1].id,
          props: { color: 'blush_paper', frameStyle: 'editorial', stroke: true, speckle: false },
        },
        {
          id: uid(),
          kind: 'ticker',
          col: 1,
          row: 11,
          colSpan: 12,
          rowSpan: 2,
          contentId: null,
          props: { color: 'ink', text: `${filterSummary} ✳ 2 MATCHING ITEMS`, stroke: true, speckle: false },
        },
      ];
    }

    if (list.length === 3) {
      return [
        {
          id: uid(),
          kind: 'content',
          col: 1,
          row: 1,
          colSpan: 6,
          rowSpan: 6,
          contentId: list[0].id,
          props: { color: 'white', frameStyle: 'editorial', stroke: true, speckle: false },
        },
        {
          id: uid(),
          kind: 'content',
          col: 7,
          row: 1,
          colSpan: 6,
          rowSpan: 6,
          contentId: list[1].id,
          props: { color: 'blush_paper', frameStyle: 'editorial', stroke: true, speckle: false },
        },
        {
          id: uid(),
          kind: 'content',
          col: 1,
          row: 7,
          colSpan: 8,
          rowSpan: 6,
          contentId: list[2].id,
          props: { color: 'white', frameStyle: 'bleed', stroke: true, speckle: false },
        },
        {
          id: uid(),
          kind: 'procedural_svg',
          col: 9,
          row: 7,
          colSpan: 4,
          rowSpan: 6,
          contentId: null,
          props: { color: 'paper', cornerTag: 'SVG // PROCEDURAL', algorithm: 'moire_wave', seed: 4092, frequency: 0.74, steps: 48, stroke: true, speckle: false },
        },
      ];
    }

    if (list.length === 4) {
      const slots = [
        [1, 1, 6, 6, 'white', 'editorial'],
        [7, 1, 6, 6, 'blush_paper', 'editorial'],
        [1, 7, 6, 6, 'paper', 'bleed'],
        [7, 7, 6, 6, 'white', 'editorial'],
      ];
      return slots.map(([col, row, colSpan, rowSpan, color, frameStyle], idx) => ({
        id: uid(),
        kind: 'content',
        col,
        row,
        colSpan,
        rowSpan,
        contentId: list[idx].id,
        props: { color, frameStyle, stroke: true, speckle: false },
      }));
    }

    // 5 or 6+ items: full 12x12 Swiss editorial spread
    const slots = [
      [1, 1, 5, 6, 'white', 'editorial'],
      [6, 1, 4, 6, 'blush_paper', 'editorial'],
      [10, 1, 3, 6, 'paper', 'editorial'],
      [1, 7, 4, 6, 'white', 'bleed'],
      [5, 7, 4, 6, 'white', 'editorial'],
      [9, 7, 4, 6, 'blush_paper', 'editorial'],
    ];
    const items = [];
    for (let i = 0; i < Math.min(slots.length, list.length); i++) {
      const [col, row, colSpan, rowSpan, color, frameStyle] = slots[i];
      items.push({
        id: uid(),
        kind: 'content',
        col,
        row,
        colSpan,
        rowSpan,
        contentId: list[i].id,
        props: { color, frameStyle, stroke: true, speckle: false },
      });
    }
    if (list.length === 5) {
      items.push({
        id: uid(),
        kind: 'procedural_svg',
        col: 9,
        row: 7,
        colSpan: 4,
        rowSpan: 6,
        contentId: null,
        props: { color: 'paper', cornerTag: 'SVG // PROCEDURAL', algorithm: 'moire_wave', seed: 4092, frequency: 0.74, steps: 48, stroke: true, speckle: false },
      });
    }
    return items;
  }

  function applyFilteredContents(filteredContents, { filterSummary = 'FILTERED CONTENT', isFiltered = false } = {}) {
    hasActiveFilter = Boolean(isFiltered);
    activeFilterSummary = filterSummary || 'FILTERED CONTENT';
    activeFilteredContents = Array.isArray(filteredContents) ? filteredContents : [];

    if (!isFiltered) {
      if (preFilterSnapshot) {
        const restored = JSON.parse(preFilterSnapshot);
        layout = {
          ...restored,
          theme: layout.theme,
          showCrosshairs: layout.showCrosshairs,
          spacing: layout.spacing,
          scaleMode: layout.scaleMode,
          viewDensity: layout.viewDensity,
        };
        preFilterSnapshot = null;
        selectedId = null;
      }
      render();
      return;
    }

    if (!preFilterSnapshot) {
      preFilterSnapshot = JSON.stringify(layout);
    }
    layout.columns = 12;
    layout.rows = 12;
    layout.items = buildFilteredComposition(activeFilteredContents, activeFilterSummary);
    selectedId = null;
    render();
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

    const isValidV2 = (cand) =>
      cand && Number(cand.version) >= 2 && Array.isArray(cand.items) && cand.items.length > 0;

    const picked = isValidV2(serverLayout)
      ? serverLayout
      : isValidV2(localLayout)
        ? localLayout
        : null;

    if (picked) {
      layout = {
        version: 2,
        theme: picked.theme === 'dark' ? 'dark' : 'editorial',
        showCrosshairs: picked.showCrosshairs !== false,
        columns: Math.max(4, Math.min(16, Number(picked.columns) || 12)),
        rows: Math.max(6, Math.min(24, Number(picked.rows) || 12)),
        spacing: ['xs', 's', 'm', 'l'].includes(picked.spacing) ? picked.spacing : 'm',
        scaleMode: picked.scaleMode === 'scroll' ? 'scroll' : 'fit',
        viewDensity: ['thumbnail', 'compact', 'full'].includes(picked.viewDensity) ? picked.viewDensity : 'full',
        items: picked.items.map((it) => ({ ...it })),
      };
    } else {
      layout = {
        version: 2,
        theme: 'editorial',
        showCrosshairs: true,
        columns: 12,
        rows: 12,
        spacing: 'm',
        scaleMode: 'fit',
        viewDensity: 'full',
        items: buildSwissEditorialStarter(),
      };
    }
    undoStack = [];
    if (btnUndo) btnUndo.disabled = true;
  }

  function findFirstFreeCell(w = 4, h = 4) {
    const cols = effectiveCols();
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
    return { col: 1, row: 1 };
  }

  function renderShapeSvg(shape, fg, accent) {
    switch (shape) {
      case 'quarter-arch':
        return `<svg viewBox="0 0 120 120" preserveAspectRatio="none">
          <path d="M 10 110 A 100 100 0 0 1 110 10 L 110 110 Z" fill="${accent}" stroke="#18181b" stroke-width="2.2"/>
          <line x1="10" y1="60" x2="110" y2="60" stroke="#18181b" stroke-width="1" stroke-dasharray="4 4" opacity="0.35"/>
          <line x1="60" y1="10" x2="60" y2="110" stroke="#18181b" stroke-width="1" stroke-dasharray="4 4" opacity="0.35"/>
        </svg>`;
      case 'rainbow-arch':
        return `<svg viewBox="0 0 160 110">
          <path d="M 12 104 A 68 68 0 0 1 148 104" fill="none" stroke="#0f5c2e" stroke-width="18"/>
          <path d="M 30 104 A 50 50 0 0 1 130 104" fill="none" stroke="#f472b6" stroke-width="16"/>
          <path d="M 48 104 A 32 32 0 0 1 112 104" fill="none" stroke="${accent}" stroke-width="16"/>
          <path d="M 12 104 A 68 68 0 0 1 148 104" fill="none" stroke="#18181b" stroke-width="2"/>
        </svg>`;
      case 'starburst':
        return `<svg viewBox="0 0 120 120">
          <polygon points="60,6 70,42 106,24 80,54 114,68 78,74 96,108 62,82 44,114 48,76 10,82 42,58 14,28 50,44"
            fill="${accent}" stroke="#18181b" stroke-width="2.2" stroke-linejoin="round"/>
          <circle cx="60" cy="60" r="8" fill="#ffffff" stroke="#18181b" stroke-width="2"/>
        </svg>`;
      case 'flower':
        return `<svg viewBox="0 0 140 160">
          <path d="M 70 154 Q 68 112 88 84" fill="none" stroke="#0f5c2e" stroke-width="6" stroke-linecap="round"/>
          <path d="M 74 128 Q 36 122 24 102 Q 52 104 74 122 Z" fill="#16a34a" stroke="#18181b" stroke-width="2"/>
          <path d="M 78 108 Q 112 96 124 112 Q 98 124 78 112 Z" fill="#16a34a" stroke="#18181b" stroke-width="2"/>
          <g transform="translate(82 54)">
            <circle cx="0" cy="-22" r="18" fill="${accent}" stroke="#18181b" stroke-width="2"/>
            <circle cx="21" cy="-7" r="18" fill="${accent}" stroke="#18181b" stroke-width="2"/>
            <circle cx="13" cy="18" r="18" fill="${accent}" stroke="#18181b" stroke-width="2"/>
            <circle cx="-13" cy="18" r="18" fill="${accent}" stroke="#18181b" stroke-width="2"/>
            <circle cx="-21" cy="-7" r="18" fill="${accent}" stroke="#18181b" stroke-width="2"/>
            <circle cx="0" cy="0" r="14" fill="#c084fc" stroke="#18181b" stroke-width="2"/>
            <circle cx="0" cy="0" r="6" fill="#ffffff" stroke="#18181b" stroke-width="1.8"/>
          </g>
        </svg>`;
      case 'bottle':
        return `<svg viewBox="0 0 100 160">
          <rect x="37" y="10" width="26" height="9" rx="3" fill="#475569" stroke="#18181b" stroke-width="2"/>
          <path d="M 41 19 L 41 48 L 24 78 L 24 146 Q 24 150 28 150 L 72 150 Q 76 150 76 146 L 76 78 L 59 48 L 59 19 Z"
            fill="#ffffff" stroke="#18181b" stroke-width="2.2"/>
          <path d="M 26 94 L 74 94 L 74 146 Q 74 148 71 148 L 29 148 Q 26 148 26 146 Z" fill="${accent}" opacity="0.88"/>
        </svg>`;
      case 'pill':
        return `<svg viewBox="0 0 180 70">
          <rect x="8" y="12" width="164" height="46" rx="23" fill="${accent}" stroke="#18181b" stroke-width="2.2"/>
          <circle cx="34" cy="35" r="8" fill="#ffffff" stroke="#18181b" stroke-width="2"/>
          <line x1="54" y1="35" x2="152" y2="35" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
        </svg>`;
      case 'circle':
      default:
        return `<svg viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="46" fill="${accent}" stroke="#18181b" stroke-width="2.2"/>
          <line x1="60" y1="6" x2="60" y2="114" stroke="${fg}" stroke-width="1.2" opacity="0.35"/>
          <line x1="6" y1="60" x2="114" y2="60" stroke="${fg}" stroke-width="1.2" opacity="0.35"/>
          <circle cx="60" cy="60" r="9" fill="#ffffff" stroke="#18181b" stroke-width="2"/>
        </svg>`;
    }
  }

  function renderClockSvg(labelTop, labelBottom) {
    const now = new Date();
    const sec = now.getSeconds();
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    return `
      <svg viewBox="0 0 200 200" data-live-clock>
        <circle cx="100" cy="100" r="92" fill="#ffffff" stroke="#18181b" stroke-width="2"/>
        <text x="100" y="24" text-anchor="middle" font-size="13" font-weight="800" fill="#18181b">12</text>
        <text x="180" y="105" text-anchor="middle" font-size="13" font-weight="800" fill="#18181b">3</text>
        <text x="100" y="185" text-anchor="middle" font-size="13" font-weight="800" fill="#18181b">6</text>
        <text x="20" y="105" text-anchor="middle" font-size="13" font-weight="800" fill="#18181b">9</text>
        <text data-clock-label x="64" y="64" text-anchor="middle" font-size="11" font-weight="900" fill="#18181b">${esc(labelTop || 'YOU ARE')}</text>
        <text data-clock-label x="136" y="144" text-anchor="middle" font-size="11" font-weight="900" fill="#18181b">${esc(labelBottom || 'ON TIME')}</text>
        <rect x="85" y="85" width="30" height="30" fill="#f0abfc" stroke="#18181b" stroke-width="1.5"/>
        <line data-hand="hour" x1="100" y1="100" x2="100" y2="54" stroke="#18181b" stroke-width="4.5" stroke-linecap="round" transform="rotate(${hr * 30} 100 100)"/>
        <line data-hand="min" x1="100" y1="100" x2="100" y2="38" stroke="#0f5c2e" stroke-width="3.5" stroke-linecap="round" transform="rotate(${min * 6} 100 100)"/>
        <line data-hand="sec" x1="100" y1="100" x2="100" y2="34" stroke="#ff4d2e" stroke-width="2" stroke-linecap="round" transform="rotate(${sec * 6} 100 100)"/>
        <rect x="93" y="93" width="14" height="14" fill="#84cc16" stroke="#18181b" stroke-width="1.6"/>
      </svg>`;
  }

  function patternCss(pattern, bg, accent) {
    if (pattern === 'checker') {
      return `background-color:${bg}; background-image: linear-gradient(45deg, #18181b 25%, transparent 25%), linear-gradient(-45deg, #18181b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #18181b 75%), linear-gradient(-45deg, transparent 75%, #18181b 75%); background-size: 28px 28px; background-position: 0 0, 0 14px, 14px -14px, -14px 0;`;
    }
    if (pattern === 'dots') {
      return `background-color:${bg}; background-image: radial-gradient(#18181b 2.1px, transparent 2.1px); background-size: 16px 16px;`;
    }
    if (pattern === 'stripes') {
      return `background: repeating-linear-gradient(-45deg, ${bg}, ${bg} 12px, ${accent} 12px, ${accent} 24px);`;
    }
    if (pattern === 'blocks') {
      return `background: linear-gradient(90deg, #2563eb 0 22%, #ff4d2e 22% 48%, #f472b6 48% 76%, #0f5c2e 76% 100%);`;
    }
    return `background-color:${bg}; background-image: linear-gradient(rgba(24,24,27,0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(24,24,27,0.16) 1px, transparent 1px); background-size: 20px 20px;`;
  }

  function ensureVideoState(item) {
    if (!videoStates.has(item.id)) {
      videoStates.set(item.id, {
        playing: item.props?.autoplay !== false,
        time: 4.12,
        duration: Number(item.props?.duration) || 12,
        muted: Boolean(item.props?.muted),
        loop: item.props?.loop !== false,
      });
    }
    return videoStates.get(item.id);
  }

  function resolveItemViewMode(item) {
    const vm = item?.props?.viewMode;
    if (vm === 'thumbnail' || vm === 'compact' || vm === 'full') return vm;
    return ['thumbnail', 'compact', 'full'].includes(layout.viewDensity) ? layout.viewDensity : 'full';
  }

  function playableMedia(c) {
    if (!c) return null;
    const p = c.payload || {};
    if (c.type === 'youtube_video_url') {
      const id = p.videoId || (p.youtubeUrl || c.sourceUrl || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/)?.[1];
      return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? { kind: 'youtube', url: 'https://www.youtube.com/embed/' + id } : null;
    }
    const kind = c.type === 'audio_url' ? 'audio' : c.type === 'video_url' ? 'video' : null;
    const url = kind === 'audio' ? p.audioUrl || c.sourceUrl : kind === 'video' ? p.videoUrl || c.sourceUrl : '';
    if (!url) return null;
    try { if (!['http:', 'https:'].includes(new URL(url, location.origin).protocol)) return null; } catch { return null; }
    return { kind, url };
  }

  function renderItemInner(item, options = {}) {
    const html = renderItemBody(item, options);
    const c = item.kind === 'content' && (getState()?.contents || []).find(c => c.id === item.contentId);
    if (!playableMedia(c) || options.preview) return html;
    return html + `<button type="button" class="gi-play-btn" data-play-content="${esc(c.id)}" aria-label="Play ${esc(c.title)}" title="Play ${esc(c.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></button>`;
  }

  function renderItemBody(item, { preview = false } = {}) {
    const state = getState();
    const user = getActiveUser();
    const props = item.props || {};
    const sw = swatchById(props.color || 'paper');
    const effectiveViewMode = resolveItemViewMode(item);

    if (item.kind === 'content') {
      const c = (state?.contents || []).find((x) => x.id === item.contentId);
      if (!c) {
        return `<div class="gi-typo">
          <span class="gi-corner-tag">LIBRARY</span>
          <h4 class="gi-typo-head" style="font-size:18px;">Item unavailable</h4>
          <p class="gi-typo-sub">Double-click to bind a Contentus item or erase this tile.</p>
        </div>`;
      }
      const meta = state.contentTypeMeta?.[c.type] || { label: c.type, icon: '•', color: sw.accent };
      const dom = domainById(c.domainId);
      const { src: img, fallback: fallbackImg, isTransparent } = resolveContentImage(c);
      const onErrAttr = fallbackImg ? ` onerror="this.onerror=null;this.src='${esc(fallbackImg)}'"` : '';
      const infographicUrl = c.payload?.infographicUrl || '';
      const infographicTitle = c.payload?.infographicTitle || `${c.title} — Interactive Infographic`;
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
      const categoryLabel =
        c.payload?.category ||
        (Array.isArray(c.tags) ? c.tags.find((t) => !['essential-items', '1000-items', 'build-quality-repairability'].includes(t)) : '') ||
        dom?.name ||
        c.domainId;

      // Dedicated Swiss Object Specimen & Showcase widgets for transparent RGBA item cutouts
      if (isTransparent && img) {
        if (frame === 'bleed') {
          return `
            <div class="gi-item-showcase">
              <div class="gi-showcase-stage" data-grid-lightbox="${esc(img)}" data-grid-caption="${esc(c.title)}">
                <img class="gi-specimen-img" src="${esc(img)}" alt="${esc(c.title)}" loading="lazy"${onErrAttr} />
              </div>
              <div class="gi-showcase-plate">
                <div class="gi-showcase-meta">
                  <div class="gi-showcase-kicker"><span class="gi-specimen-dot"></span>${esc(categoryLabel)} · Q${Math.round(c.qualityScore ?? 90)}</div>
                  <h4 class="gi-showcase-title">${esc(c.title)}</h4>
                </div>
                <div class="gi-showcase-actions" style="display:flex; gap:4px; flex-shrink:0;">
                  <button type="button" class="gi-mini-btn" data-act="like" data-id="${esc(c.id)}">${liked ? '♥' : '♡'} ${c.metrics?.likes ?? 0}</button>
                  <button type="button" class="gi-mini-btn" data-act="save" data-id="${esc(c.id)}">${saved ? '★' : '☆'} ${c.metrics?.saves ?? 0}</button>
                </div>
              </div>
            </div>`;
        }

        const domTheme = getDomainTheme(dom || c.domainId);
        return `
          <div class="gi-specimen-tile" style="--dom-color:${domTheme.color};">
            <span class="gi-thumb-dom-badge" style="background:${domTheme.color}; color:#ffffff;" title="${esc(dom?.name || c.domainId)}">${renderDomainIconSvg(domTheme.icon, 13)}<span class="gi-thumb-dom-label">${esc(dom?.name || c.domainId)}</span></span>
            <div class="gi-specimen-head" style="border-bottom-color:${domTheme.color}33;">
              <span class="gi-specimen-cat"><span class="dom-inline-icon" style="color:${domTheme.color};">${renderDomainIconSvg(domTheme.icon, 12)}</span>${esc(categoryLabel)}</span>
              <span class="gi-specimen-q">Q${Math.round(c.qualityScore ?? 90)}</span>
            </div>
            ${(item.rowSpan >= 3 || effectiveViewMode !== 'full') ? `
              <div class="gi-specimen-stage" data-grid-lightbox="${esc(img)}" data-grid-caption="${esc(c.title)}">
                <img class="gi-specimen-img" src="${esc(img)}" alt="${esc(c.title)}" loading="lazy"${onErrAttr} />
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
              ${isModel3dContent(c) ? `<button type="button" class="gi-mini-btn" data-open-3d="${esc(c.id)}">Open 3D ↗</button>` : extUrl ? `<a class="gi-mini-btn" href="${esc(extUrl)}" target="_blank" rel="noopener">Open ↗</a>` : ''}
            </div>
          </div>`;
      }

      if (frame === 'bleed' && img) {
        return `
          <div class="gi-content-bleed">
            <img src="${esc(img)}" alt="${esc(c.title)}" loading="lazy"${onErrAttr} data-grid-lightbox="${esc(img)}" data-grid-caption="${esc(c.title)}" style="cursor:zoom-in;" />
            <div class="gi-bleed-overlay">
              <div style="font-family:var(--mono); font-size:9.5px; opacity:0.85;">${meta.icon} ${esc(meta.label)} · ${esc(dom?.name || c.domainId)}</div>
              <h4 class="gi-content-title" style="color:#fff; margin-top:2px;">${esc(c.title)}</h4>
            </div>
          </div>`;
      }

      // Dedicated Swiss Typographic Specimen Thumbnail for text-only Contentus items (no image)
      if (!img && effectiveViewMode === 'thumbnail') {
        const domTheme = getDomainTheme(dom || c.domainId);
        return `
          <div class="gi-text-thumb" style="--item-accent:${domTheme.color}; --dom-color:${domTheme.color};">
            <div class="gi-tt-head">
              <span class="gi-tt-badge"><span class="dom-inline-icon" style="color:${domTheme.color}; margin-right:4px;">${renderDomainIconSvg(domTheme.icon, 12)}</span>${esc(dom?.name || meta.label)}</span>
              <span class="gi-tt-q">Q${Math.round(c.qualityScore ?? 90)}</span>
            </div>
            <h4 class="gi-tt-title">${esc(c.title)}</h4>
            <div class="gi-tt-foot">
              <span class="gi-tt-dom">${esc(categoryLabel)}</span>
              <span class="gi-tt-glyph" aria-hidden="true">Aa</span>
            </div>
          </div>`;
      }

      const isArtwork = c.domainId === 'dom_artwork';
      const isCity = c.domainId === 'dom_cities_travel' || c.type === 'travel_destination';
      const wikiUrl = c.payload?.wikiUrl || (/wikipedia\.org/i.test(extUrl) ? extUrl : '');
      const cityCoords = isCity ? parseCityCoords(c.payload || {}) : null;
      const domTheme = getDomainTheme(dom || c.domainId);
      const barBg = domTheme.color;
      return `
        <div class="gi-content-tile ${isArtwork ? 'is-artwork' : ''} ${isCity ? 'is-city' : ''}" style="--dom-color:${domTheme.color};">
          <span class="gi-thumb-dom-badge" style="background:${domTheme.color}; color:#ffffff;" title="${esc(dom?.name || c.domainId)}">${renderDomainIconSvg(domTheme.icon, 13)}<span class="gi-thumb-dom-label">${esc(dom?.name || c.domainId)}</span></span>
          <div class="gi-content-bar" style="background:${barBg}; color:#ffffff;">
            <span class="gi-content-bar-left">${renderDomainIconSvg(domTheme.icon, 12)}<span>${esc(isArtwork ? (c.payload?.category || 'Artwork') : isCity ? (c.payload?.country || 'City') : (dom?.name || meta.label))}</span></span>
            <span style="opacity:0.88; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(isArtwork ? (c.payload?.palette || dom?.name || 'Artwork') : isCity ? (c.payload?.region || c.payload?.category || 'World') : (c.payload?.category || meta.label))}</span>
          </div>
          ${img && (item.rowSpan >= 3 || effectiveViewMode !== 'full') ? `
            <div class="gi-content-media ${isArtwork ? 'is-artwork-plate' : ''}" data-grid-lightbox="${esc(img)}" data-grid-caption="${esc(c.title)}">
              <img src="${esc(img)}" alt="${esc(c.title)}" loading="lazy"${onErrAttr} />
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
            <div style="display:flex; gap:4px; align-items:center;">
              ${wikiUrl ? `<a class="gi-mini-btn" href="${esc(wikiUrl)}" target="_blank" rel="noopener">Wiki ↗</a>` : ''}
              ${isModel3dContent(c) ? `<button type="button" class="gi-mini-btn" data-open-3d="${esc(c.id)}">Open 3D ↗</button>` : cityCoords ? `<button type="button" class="gi-mini-btn" data-open-osm="${esc(c.id)}">Map</button>` : !wikiUrl && extUrl ? `<a class="gi-mini-btn" href="${esc(extUrl)}" target="_blank" rel="noopener">Open ↗</a>` : ''}
            </div>
          </div>
        </div>`;
    }

    if (item.kind === 'typography') {
      const align = props.align === 'center' ? 'center' : 'left';
      const fontClass = props.fontStyle === 'sans' ? 'style-sans' : 'style-serif';
      const tag = props.cornerTag === undefined ? 'TEXT' : props.cornerTag;
      const metaHtml = props.meta
        ? `<div class="gi-typo-meta">${esc(props.meta).replaceAll('\n', '<br/>')}</div>`
        : '';
      return `
        <div class="gi-typo ${fontClass}" style="text-align:${align}; align-items:${align === 'center' ? 'center' : 'flex-start'};">
          ${tag ? `<span class="gi-corner-tag">${esc(tag)}</span>` : ''}
          <h4 class="gi-typo-head">${esc(props.heading || 'THE ARCHITECTURE OF INFORMATION')}</h4>
          ${props.kicker ? `<div class="gi-typo-kicker">${esc(props.kicker)}</div>` : ''}
          ${metaHtml}
          ${props.subtitle ? `<p class="gi-typo-sub">${esc(props.subtitle)}</p>` : ''}
        </div>`;
    }

    if (item.kind === 'image') {
      const url = props.imageUrl || '';
      const alpha = props.alphaChecker !== false;
      const fit = props.fit === 'cover' ? 'fit-cover' : 'fit-contain';
      const tag = props.cornerTag === undefined ? 'IMAGE + ALPHA' : props.cornerTag;
      const art = url
        ? `<img src="${esc(url)}" alt="${esc(props.caption || 'Image + Alpha')}" data-grid-lightbox="${esc(url)}" data-grid-caption="${esc(props.caption || '')}" style="cursor:zoom-in;" />`
        : renderArchSculptureSvg();
      return `
        <div class="gi-alpha-media ${alpha ? 'alpha-checker' : ''} ${fit}">
          ${tag ? `<span class="gi-corner-tag">${esc(tag)}</span>` : ''}
          ${art}
          ${(props.caption || props.subcaption) ? `
            <div class="gi-alpha-meta">
              ${props.caption ? `<div>${esc(props.caption)}</div>` : ''}
              ${props.subcaption ? `<div style="opacity:0.75;">${esc(props.subcaption)}</div>` : ''}
            </div>` : ''}
        </div>`;
    }

    if (item.kind === 'procedural_svg') {
      const algoLabels = {
        moire_wave: 'MOIRÉ-WAVE',
        swiss_bauhaus: 'SWISS-BAUHAUS',
        topo_field: 'TOPO-FIELD',
        halftone_dynamic: 'HALFTONE-DYNAMIC',
      };
      const algoName = algoLabels[props.algorithm || 'moire_wave'] || 'MOIRÉ-WAVE';
      const seed = Number(props.seed) || 4092;
      const freq = Number(props.frequency) || 0.74;
      const steps = Number(props.steps) || 48;
      return `
        <div class="gi-proc-wrap">
          <div class="gi-proc-top-meta">PROCEDURAL SVG // SEED ${esc(seed)}</div>
          <span class="gi-corner-tag">${esc(props.cornerTag || 'SVG // PROCEDURAL')}</span>
          ${renderProceduralSvg(props)}
          <div class="gi-proc-bot-meta">
            <div>FREQUENCY: ${esc(freq.toFixed(2))}</div>
            <div>STEPS: ${esc(steps)}</div>
            <div>ALGORITHM: ${esc(algoName)}</div>
          </div>
        </div>`;
    }

    if (item.kind === 'video') {
      const vs = ensureVideoState(item);
      const url = props.videoUrl || '';
      const alpha = props.alphaChecker !== false;
      const pct = Math.min(100, Math.max(0, (vs.time / (vs.duration || 12)) * 100));
      const vidAttrId = preview ? `preview_${item.id}` : item.id;
      return `
        <div class="gi-video-tile" data-video-tile="${esc(vidAttrId)}">
          <div class="gi-video-stage ${alpha ? 'alpha-checker' : ''}">
            ${
              url
                ? `<video src="${esc(url)}" ${vs.loop ? 'loop' : ''} ${vs.muted ? 'muted' : ''} playsinline data-video-el="${esc(vidAttrId)}"></video>`
                : `<canvas data-video-canvas="${esc(vidAttrId)}"></canvas>`
            }
            <div class="gi-video-badge">
              <strong>${esc(props.badgeTitle || 'VIDEO + ALPHA')}</strong>
              <span>${esc(props.badgeSub || 'WEBM VP9 // 60 FPS // TRANSPARENT')}</span>
            </div>
          </div>
          <div class="gi-video-bar">
            <button type="button" class="gi-vbtn" data-vtoggle="${esc(vidAttrId)}" title="${vs.playing ? 'Pause' : 'Play'}">${vs.playing ? '❚❚' : '▶'}</button>
            <span class="gi-vtime" data-vtime="${esc(vidAttrId)}">${formatTimecode(vs.time)} / ${formatTimecode(vs.duration)}</span>
            <input type="range" class="gi-vscrub" min="0" max="100" step="0.2" value="${pct.toFixed(1)}" data-vscrub="${esc(vidAttrId)}" aria-label="Seek video" />
            <button type="button" class="gi-vbtn ${vs.muted ? 'active' : ''}" data-vmute="${esc(vidAttrId)}" title="Mute / Unmute">${vs.muted ? '🔇' : '🔊'}</button>
            <button type="button" class="gi-vbtn ${vs.loop ? 'active' : ''}" data-vloop="${esc(vidAttrId)}" title="Toggle Loop">↻</button>
          </div>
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
      const rows = (parts.length ? parts : ['MODULAR', 'FLEXIBLE', 'CONSISTENT']).slice(0, 5);
      return `
        <div class="gi-pills-wrap">
          ${rows
            .map((label, i) => {
              const bg = colors[i % colors.length];
              const fg = bg === '#0f5c2e' || bg === '#ff4d2e' ? '#ffffff' : '#18181b';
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

    return '';
  }

  function computeRenderPlacements(items, cols) {
    if (cols >= layout.columns) {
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
        it.colSpan >= layout.columns - 1
          ? cols
          : Math.max(1, Math.min(cols, Math.round((it.colSpan / layout.columns) * cols) || 1));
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
    const sw = swatchById(item.props?.color || 'paper');
    const cols = effectiveCols();
    const clampedSpan = placement ? placement.colSpan : Math.min(item.colSpan, cols);
    const clampedCol = placement ? placement.col : Math.min(item.col, Math.max(1, cols - clampedSpan + 1));
    const renderRow = placement ? placement.row : item.row;
    const renderRowSpan = placement ? placement.rowSpan : item.rowSpan;
    const isSelected = !preview && selectedId === item.id;
    const isThumbActive = !preview && activeInfoItemId === item.id;

    const classes = [
      'grid-item',
      item.props?.stroke !== false ? 'has-stroke' : '',
      item.props?.speckle ? 'has-speckle' : '',
      isSelected ? 'selected' : '',
      isThumbActive ? 'thumb-active' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const effectiveViewMode = resolveItemViewMode(item);
    const hasOverride = ['thumbnail', 'compact', 'full'].includes(item.props?.viewMode);
    const viewShort = effectiveViewMode === 'thumbnail' ? 'Thumb' : effectiveViewMode === 'compact' ? 'Compact' : 'Full';

    const style = preview
      ? `--item-bg:${sw.bg}; --item-fg:${sw.fg}; --item-accent:${sw.accent};`
      : `grid-column:${clampedCol} / span ${clampedSpan}; grid-row:${renderRow} / span ${renderRowSpan}; --item-bg:${sw.bg}; --item-fg:${sw.fg}; --item-accent:${sw.accent};`;

    return `
      <div class="${classes}" data-view-mode="${effectiveViewMode}" ${hasOverride ? 'data-view-override="true"' : ''} ${preview ? '' : `data-item-id="${esc(item.id)}"`} style="${style}">
        <div class="gi-inner">${renderItemInner(item, { preview })}</div>
        ${
          preview
            ? ''
            : `
          <div class="gi-controls">
            <button type="button" class="gi-ctrl-btn ${hasOverride ? 'view-override' : ''}" data-cycle-view="${esc(item.id)}" title="Cycle widget view mode (Inherit → Thumb → Compact → Full)">${hasOverride ? `★ ${viewShort}` : viewShort}</button>
            <button type="button" class="gi-ctrl-btn" data-edit-item="${esc(item.id)}" title="Edit element">✎ Edit</button>
            <button type="button" class="gi-ctrl-btn del" data-erase-item="${esc(item.id)}" title="Erase element">✕</button>
          </div>
          <span class="gi-span-badge">${clampedCol},${renderRow} · ${clampedSpan}×${renderRowSpan}</span>
          <div class="gi-handles" aria-hidden="true">
            <span class="gi-h gi-h-nw" data-resize-item="${esc(item.id)}" data-dir="nw"></span>
            <span class="gi-h gi-h-n"  data-resize-item="${esc(item.id)}" data-dir="n"></span>
            <span class="gi-h gi-h-ne" data-resize-item="${esc(item.id)}" data-dir="ne"></span>
            <span class="gi-h gi-h-e"  data-resize-item="${esc(item.id)}" data-dir="e"></span>
            <span class="gi-h gi-h-se" data-resize-item="${esc(item.id)}" data-dir="se"></span>
            <span class="gi-h gi-h-s"  data-resize-item="${esc(item.id)}" data-dir="s"></span>
            <span class="gi-h gi-h-sw" data-resize-item="${esc(item.id)}" data-dir="sw"></span>
            <span class="gi-h gi-h-w"  data-resize-item="${esc(item.id)}" data-dir="w"></span>
          </div>`
        }
      </div>`;
  }

  function renderRulers(cols, rows) {
    if (colsRuler) {
      let html = '';
      for (let c = 1; c <= cols; c++) {
        html += `<div class="swiss-ruler-col"><span>${c}</span></div>`;
      }
      colsRuler.innerHTML = html;
    }
    if (rowsRuler) {
      let html = '';
      for (let r = 1; r <= rows; r++) {
        html += `<div class="swiss-ruler-row"><span>${r}</span></div>`;
      }
      rowsRuler.innerHTML = html;
    }
    const corner = viewport?.querySelector('.ruler-unit');
    if (corner) corner.textContent = `${cols}×${rows}`;
  }

  function render() {
    const user = getActiveUser();
    hydrateForUser(user);

    const cols = effectiveCols();
    const { placements, minRows } = computeRenderPlacements(layout.items, cols);
    const displayRows = Math.max(layout.rows, minRows);
    const gapPx = GAP_PX[layout.spacing] ?? 12;

    const canEdit = isSignedIn();
    if (!canEdit && widgetMode === 'edit') {
      widgetMode = 'view';
      setEraserMode(false);
      toggleDimsPopover(false);
      selectElement(null);
      if (editorModal && !editorModal.classList.contains('hidden')) closeEditor();
    }

    stage.dataset.gridTheme = layout.theme;
    stage.dataset.widgetMode = widgetMode;
    stage.dataset.canEdit = canEdit ? 'true' : 'false';
    stage.dataset.viewDensity = layout.viewDensity || 'full';
    btnWidgetView?.classList.toggle('active', widgetMode !== 'edit');
    btnWidgetView?.setAttribute('aria-pressed', String(widgetMode !== 'edit'));
    btnWidgetEdit?.classList.toggle('active', widgetMode === 'edit');
    btnWidgetEdit?.setAttribute('aria-pressed', String(widgetMode === 'edit'));
    document.body.dataset.theme = layout.theme;
    viewDensitySeg?.querySelectorAll('[data-view-density]').forEach((b) => {
      const on = b.dataset.viewDensity === (layout.viewDensity || 'full');
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    stage.classList.toggle('guides-on', layout.showCrosshairs);
    boardWrap.classList.toggle('show-guides', layout.showCrosshairs);
    boardWrap.dataset.spacing = layout.spacing;
    stage.style.setProperty('--g-cols', String(cols));
    stage.style.setProperty('--g-rows', String(displayRows));
    stage.style.setProperty('--g-gap', `${gapPx}px`);

    if (dimsLabel) dimsLabel.textContent = `Grid ${layout.columns}×${layout.rows}`;
    if (colsLabel) colsLabel.textContent = String(layout.columns);
    if (rowsLabel) rowsLabel.textContent = String(layout.rows);
    if (responsiveBadge) responsiveBadge.textContent = responsiveLabel(cols);
    if (countBadge) countBadge.textContent = `${layout.items.length} Element${layout.items.length === 1 ? '' : 's'}`;
    if (btnTheme) btnTheme.textContent = layout.theme === 'dark' ? '☾ Dark' : '☀ Editorial';
    if (btnGuides) {
      btnGuides.textContent = i18nT(layout.showCrosshairs ? 'toolbar.guidesOn' : 'toolbar.guidesOff');
      btnGuides.classList.toggle('active', layout.showCrosshairs);
      btnGuides.setAttribute('aria-pressed', String(layout.showCrosshairs));
    }
    if (btnScale) {
      btnScale.textContent = layout.scaleMode === 'scroll' ? 'Scale: Scroll' : 'Scale: Fit';
      btnScale.classList.toggle('active', layout.scaleMode === 'fit');
    }
    if (spacingSelect) spacingSelect.value = layout.spacing;

    renderRulers(cols, displayRows);
    fitGridToViewport();

    // Render underlying clickable cells
    const totalCells = cols * displayRows;
    let cellsHtml = '';
    for (let i = 0; i < totalCells; i++) {
      const c = (i % cols) + 1;
      const r = Math.floor(i / cols) + 1;
      cellsHtml += `<div class="grid-cell" data-cell-col="${c}" data-cell-row="${r}" title="Click to add element at Col ${c}, Row ${r}"><span class="grid-cell-hint">+ ${c},${r}</span></div>`;
    }
    cellsLayer.innerHTML = cellsHtml;

    // Render placed items (in View mode, Thumb / Compact / Full all render scrollable mosaics of matching items; Edit mode uses the 12x12 positional canvas)
    const density = layout.viewDensity || 'full';
    const isViewGallery = widgetMode === 'view' && ['thumbnail', 'compact', 'full'].includes(density);
    if (isViewGallery) {
      const cardMode = density;
      const filtered = hasActiveFilter && Array.isArray(activeFilteredContents)
        ? activeFilteredContents
        : getFilteredContents();
      const customBoardCards = !hasActiveFilter
        ? layout.items
            .filter((it) => it.kind !== 'content')
            .map((it) => ({
              ...it,
              props: { ...(it.props || {}), viewMode: cardMode },
            }))
        : [];
      const bgCycle = ['white', 'paper', 'blush_paper'];
      const contentCards = filtered.map((c, idx) => ({
        id: `${cardMode}_${c.id}`,
        kind: 'content',
        col: 1,
        row: 1,
        colSpan: cardMode === 'thumbnail' ? 2 : cardMode === 'compact' ? 3 : 4,
        rowSpan: cardMode === 'thumbnail' ? 2 : cardMode === 'compact' ? 3 : 5,
        contentId: c.id,
        props: {
          color: bgCycle[idx % bgCycle.length],
          frameStyle: 'editorial',
          stroke: true,
          speckle: false,
          viewMode: cardMode,
        },
      }));
      const combined = [...customBoardCards, ...contentCards];
      if (combined.length > 0) {
        renderedItems = combined;
        itemsLayer.innerHTML = renderedItems.map((it) => renderItemCard(it)).join('');
      } else if (hasActiveFilter) {
        renderedItems = [];
        itemsLayer.innerHTML = `
          <div class="thumb-empty-state">
            <div class="tes-kicker">0 MATCHING ITEMS</div>
            <h4 class="tes-title">No content matches current filters</h4>
            <p class="tes-sub">${esc(activeFilterSummary)} — adjust or clear filters to view items.</p>
          </div>`;
      } else {
        renderedItems = [...layout.items];
        itemsLayer.innerHTML = renderedItems.map((it) => renderItemCard(it, { placement: placements.get(it.id) })).join('');
      }
    } else {
      renderedItems = [...layout.items];
      itemsLayer.innerHTML = renderedItems.map((it) => renderItemCard(it, { placement: placements.get(it.id) })).join('');
    }

    watchGridImages(itemsLayer);

    // Refresh open Thumbnail Info Drawer (e.g., after Like/Save or filter change)
    if (activeInfoItemId) {
      renderThumbInfoDrawer();
    }

    // Wire native <video> elements if present
    itemsLayer.querySelectorAll('video[data-video-el]').forEach((vid) => {
      const id = vid.dataset.videoEl;
      const vs = videoStates.get(id);
      if (vs?.playing) vid.play().catch(() => {});
    });

    // Paint initial procedural video frames immediately
    paintAllProceduralVideos(0);
  }

  function paintAllProceduralVideos(dtSec) {
    const canvases = document.querySelectorAll('canvas[data-video-canvas]');
    if (!canvases.length) return;
    for (const canvas of canvases) {
      const key = canvas.dataset.videoCanvas;
      const rawId = key.startsWith('preview_') ? key.slice('preview_'.length) : key;
      let vs = videoStates.get(rawId);
      if (!vs) {
        vs = { playing: true, time: 4.12, duration: 12, muted: false, loop: true };
        videoStates.set(rawId, vs);
      }
      if (vs.playing && dtSec > 0 && !key.startsWith('preview_')) {
        vs.time += dtSec;
        if (vs.time >= vs.duration) {
          if (vs.loop) vs.time %= vs.duration;
          else {
            vs.time = vs.duration;
            vs.playing = false;
          }
        }
      }
      drawKineticTorus(canvas, key.startsWith('preview_') ? performance.now() / 1000 : vs.time);

      if (!key.startsWith('preview_')) {
        const timeEl = itemsLayer.querySelector(`[data-vtime="${CSS.escape(key)}"]`);
        if (timeEl) timeEl.textContent = `${formatTimecode(vs.time)} / ${formatTimecode(vs.duration)}`;
        const scrub = itemsLayer.querySelector(`[data-vscrub="${CSS.escape(key)}"]`);
        if (scrub && document.activeElement !== scrub) {
          scrub.value = String(((vs.time / (vs.duration || 12)) * 100).toFixed(1));
        }
      }
    }
  }

  function startAnimationLoop() {
    if (rafId) return;
    const tick = (ts) => {
      const dt = lastFrameTs ? Math.min(0.1, (ts - lastFrameTs) / 1000) : 0;
      lastFrameTs = ts;
      paintAllProceduralVideos(dt);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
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

  // --- ADD / EDIT ELEMENT EDITOR ---
  function renderEditorSwatches() {
    swatchesEl.innerHTML = PALETTE.map(
      (p) =>
        `<button type="button" class="ge-swatch ${draft.props.color === p.id ? 'active' : ''}" data-swatch="${p.id}" title="${esc(p.label)}" style="background:${p.bg}; border-color:${p.bg === '#ffffff' || p.bg.startsWith('#f') ? '#94a3b8' : 'transparent'};"></button>`
    ).join('');
  }

  function renderEditorDomainPills() {
    if (!contentDomainPills) return;
    const state = getState();
    const domains = state?.domains || [];
    const pills = [
      `<button type="button" class="ge-dom-pill ${editorDomainFilter === 'all' ? 'active' : ''}" data-ge-dom="all">All Domains</button>`,
      ...domains.map(
        (d) =>
          `<button type="button" class="ge-dom-pill ${editorDomainFilter === d.id ? 'active' : ''}" data-ge-dom="${esc(d.id)}">${esc(d.name)}</button>`
      ),
    ];
    contentDomainPills.innerHTML = pills.join('');
  }

  function renderEditorContentList() {
    const q = (contentSearch.value || '').trim().toLowerCase();
    const state = getState();
    const all = getFilteredContents();
    const list = all.filter((c) => {
      if (editorDomainFilter !== 'all' && c.domainId !== editorDomainFilter) return false;
      if (!q) return true;
      const dom = domainById(c.domainId)?.name || '';
      return `${c.title} ${c.summary} ${c.type} ${dom}`.toLowerCase().includes(q);
    });

    if (!list.length) {
      contentList.innerHTML = `<div style="font-size:12px; color:var(--muted); padding:10px;">No content items match this search. Try clearing the search or switching to Editorial &amp; Media Block.</div>`;
      return;
    }

    if (!draft.contentId || !list.some((c) => c.id === draft.contentId)) {
      draft.contentId = list[0].id;
    }

    contentList.innerHTML = list
      .map((c) => {
        const meta = state.contentTypeMeta?.[c.type] || { icon: '•', label: c.type, color: '#4de2ff' };
        const dom = domainById(c.domainId);
        const { src: thumb } = resolveContentImage(c);
        const visual = thumb
          ? `<span class="ge-content-thumb"><img src="${esc(thumb)}" alt="" loading="lazy" /></span>`
          : `<span class="ge-content-icon" style="color:${meta.color}; border-color:${meta.color}55;">${meta.icon}</span>`;
        return `
          <button type="button" class="ge-content-opt ${draft.contentId === c.id ? 'selected' : ''}" data-pick-content="${esc(c.id)}">
            ${visual}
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
        <label class="ge-field"><span>Display Headline</span><input id="gfHeading" value="${esc(p.heading || 'THE ARCHITECTURE OF INFORMATION')}" /></label>
        <div class="ge-inline-row">
          <label class="ge-field"><span>Kicker / Issue</span><input id="gfKicker" value="${esc(p.kicker || '')}" placeholder="ISSUE NO. 04 / SYSTEMATIC COMPOSITION" /></label>
          <label class="ge-field"><span>Corner Badge</span><input id="gfCornerTag" value="${esc(p.cornerTag ?? 'TEXT')}" placeholder="TEXT" /></label>
        </div>
        <div class="ge-inline-row">
          <label class="ge-field"><span>Typeface Style</span>
            <select id="gfFontStyle">
              <option value="serif" ${p.fontStyle !== 'sans' ? 'selected' : ''}>Editorial Serif</option>
              <option value="sans" ${p.fontStyle === 'sans' ? 'selected' : ''}>Swiss Bold Sans</option>
            </select>
          </label>
          <label class="ge-field"><span>Alignment</span>
            <select id="gfAlign">
              <option value="left" ${p.align !== 'center' ? 'selected' : ''}>Left Aligned</option>
              <option value="center" ${p.align === 'center' ? 'selected' : ''}>Centered</option>
            </select>
          </label>
        </div>
        <label class="ge-field"><span>Metadata Line (optional)</span><input id="gfMeta" value="${esc((p.meta || '').replaceAll('\n', ' // '))}" placeholder="FONT: DISPLAY // WEIGHT: 700 // LEADING: 1.0" /></label>
        <label class="ge-field"><span>Body Copy</span><textarea id="gfSubtitle" placeholder="Editorial copy...">${esc(p.subtitle || '')}</textarea></label>`;
    } else if (k === 'image') {
      const gallery = cutoutManifest.gallery || [];
      const cutoutHtml = gallery.length
        ? `<div class="ge-field">
            <span>Pick Transparent Item Cutout (${gallery.length} RGBA assets)</span>
            <input id="gfCutoutSearch" type="search" placeholder="Filter cutouts by item name..." />
            <div id="gfCutoutStrip" class="ge-cutout-strip">${renderCutoutStripHtml('', p.imageUrl)}</div>
          </div>`
        : '';
      kindFields.innerHTML = `
        ${cutoutHtml}
        <label class="ge-field"><span>Image URL (PNG / WebP / SVG with Alpha — leave empty for built-in Sculpture)</span><input id="gfImageUrl" type="url" value="${esc(p.imageUrl || '')}" placeholder="https://.../asset.png" /></label>
        <label class="ge-field"><span>Or Upload Local Image File</span><input id="gfImageFile" type="file" accept="image/*" /></label>
        <div class="ge-inline-row">
          <label class="ge-field"><span>Filename / Caption</span><input id="gfCaption" value="${esc(p.caption || 'arch_sculpture_64.png')}" /></label>
          <label class="ge-field"><span>Sub-caption</span><input id="gfSubcaption" value="${esc(p.subcaption || '(alpha 8-bit)')}" /></label>
        </div>
        <div class="ge-inline-row">
          <label class="ge-field"><span>Image Fit</span>
            <select id="gfFit">
              <option value="contain" ${p.fit !== 'cover' ? 'selected' : ''}>Contain (Preserve Alpha)</option>
              <option value="cover" ${p.fit === 'cover' ? 'selected' : ''}>Cover (Full Bleed)</option>
            </select>
          </label>
          <label class="ge-field"><span>Corner Badge</span><input id="gfCornerTag" value="${esc(p.cornerTag ?? 'IMAGE + ALPHA')}" /></label>
        </div>
        <label class="ge-check"><input id="gfAlphaChecker" type="checkbox" ${p.alphaChecker !== false ? 'checked' : ''} /><span>Show Alpha Transparency Checkerboard</span></label>`;
    } else if (k === 'procedural_svg') {
      const algos = [
        ['moire_wave', 'Moiré-Wave (Harmonic Interference)'],
        ['swiss_bauhaus', 'Swiss Bauhaus (Modular Geometric)'],
        ['topo_field', 'Topographic Field (Contour Waves)'],
        ['halftone_dynamic', 'Halftone Dynamic (Swiss Poster)'],
      ];
      kindFields.innerHTML = `
        <label class="ge-field"><span>Algorithm</span>
          <select id="gfProcAlgo">${algos.map(([v, lbl]) => `<option value="${v}" ${(p.algorithm || 'moire_wave') === v ? 'selected' : ''}>${lbl}</option>`).join('')}</select>
        </label>
        <div class="ge-inline-3">
          <label class="ge-field"><span>Seed</span>
            <div class="ge-seed-row">
              <input id="gfProcSeed" type="number" min="1" max="99999" value="${esc(p.seed || 4092)}" />
              <button type="button" id="btnProcRandomSeed" class="btn btn-sm" title="Randomize Seed">🎲</button>
            </div>
          </label>
          <label class="ge-field"><span>Frequency</span><input id="gfProcFreq" type="number" min="0.2" max="2.5" step="0.02" value="${esc(p.frequency || 0.74)}" /></label>
          <label class="ge-field"><span>Steps</span><input id="gfProcSteps" type="number" min="8" max="64" step="2" value="${esc(p.steps || 48)}" /></label>
        </div>`;
    } else if (k === 'video') {
      kindFields.innerHTML = `
        <label class="ge-field"><span>Video URL (WebM VP9 Alpha / MP4 — leave empty for live 60fps Torus Loop)</span><input id="gfVideoUrl" type="url" value="${esc(p.videoUrl || '')}" placeholder="https://.../clip.webm" /></label>
        <label class="ge-field"><span>Or Load Local Video File</span><input id="gfVideoFile" type="file" accept="video/*" /></label>
        <div class="ge-inline-row">
          <label class="ge-field"><span>Badge Title</span><input id="gfBadgeTitle" value="${esc(p.badgeTitle || 'VIDEO + ALPHA')}" /></label>
          <label class="ge-field"><span>Badge Spec</span><input id="gfBadgeSub" value="${esc(p.badgeSub || 'WEBM VP9 // 60 FPS // TRANSPARENT')}" /></label>
        </div>
        <label class="ge-check"><input id="gfAlphaChecker" type="checkbox" ${p.alphaChecker !== false ? 'checked' : ''} /><span>Show Alpha Transparency Checkerboard</span></label>`;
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
        <label class="ge-field"><span>Ticker Text</span><input id="gfTickerText" value="${esc(p.text || 'TRUST ✳ THE ✳ PROCESS')}" /></label>`;
    } else if (k === 'clock') {
      kindFields.innerHTML = `
        <div class="ge-inline-row">
          <label class="ge-field"><span>Top-Left Dial Text</span><input id="gfClockTop" value="${esc(p.labelTop || 'YOU ARE')}" /></label>
          <label class="ge-field"><span>Bottom-Right Dial Text</span><input id="gfClockBottom" value="${esc(p.labelBottom || 'ON TIME')}" /></label>
        </div>`;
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
        <label class="ge-field"><span>Center Pill Label (optional)</span><input id="gfPatternLabel" value="${esc(p.label || '')}" placeholder="e.g. MODULE 07" /></label>`;
    }
  }

  function renderCutoutStripHtml(query = '', activeUrl = '') {
    const q = String(query || '').trim().toLowerCase();
    const list = (cutoutManifest.gallery || [])
      .filter((g) => !q || `${g.title} ${g.file} ${g.category}`.toLowerCase().includes(q))
      .slice(0, 36);
    if (!list.length) {
      return `<div style="grid-column:1/-1; font-size:11px; color:var(--muted); padding:6px;">No cutouts match "${esc(query)}".</div>`;
    }
    return list
      .map(
        (g) =>
          `<button type="button" class="ge-cutout-btn ${activeUrl === g.url ? 'active' : ''}" data-pick-cutout="${esc(g.url)}" data-cutout-file="${esc(g.file)}" title="${esc(g.title)}"><img src="${esc(g.url)}" alt="${esc(g.title)}" loading="lazy" /></button>`
      )
      .join('');
  }

  function syncDraftFromKindInputs() {
    if (!draft) return;
    const k = draft.graphicKind;
    const p = draft.props;
    if (k === 'typography') {
      p.heading = document.getElementById('gfHeading')?.value ?? p.heading;
      p.kicker = document.getElementById('gfKicker')?.value ?? p.kicker;
      p.cornerTag = document.getElementById('gfCornerTag')?.value ?? p.cornerTag;
      p.fontStyle = document.getElementById('gfFontStyle')?.value ?? p.fontStyle;
      p.align = document.getElementById('gfAlign')?.value ?? p.align;
      p.meta = document.getElementById('gfMeta')?.value ?? p.meta;
      p.subtitle = document.getElementById('gfSubtitle')?.value ?? p.subtitle;
    } else if (k === 'image') {
      p.imageUrl = document.getElementById('gfImageUrl')?.value ?? p.imageUrl;
      p.caption = document.getElementById('gfCaption')?.value ?? p.caption;
      p.subcaption = document.getElementById('gfSubcaption')?.value ?? p.subcaption;
      p.fit = document.getElementById('gfFit')?.value ?? p.fit;
      p.cornerTag = document.getElementById('gfCornerTag')?.value ?? p.cornerTag;
      const chk = document.getElementById('gfAlphaChecker');
      if (chk) p.alphaChecker = chk.checked;
    } else if (k === 'procedural_svg') {
      p.algorithm = document.getElementById('gfProcAlgo')?.value ?? p.algorithm;
      p.seed = Number(document.getElementById('gfProcSeed')?.value) || p.seed || 4092;
      p.frequency = Number(document.getElementById('gfProcFreq')?.value) || p.frequency || 0.74;
      p.steps = Number(document.getElementById('gfProcSteps')?.value) || p.steps || 48;
    } else if (k === 'video') {
      p.videoUrl = document.getElementById('gfVideoUrl')?.value ?? p.videoUrl;
      p.badgeTitle = document.getElementById('gfBadgeTitle')?.value ?? p.badgeTitle;
      p.badgeSub = document.getElementById('gfBadgeSub')?.value ?? p.badgeSub;
      const chk = document.getElementById('gfAlphaChecker');
      if (chk) p.alphaChecker = chk.checked;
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
    }
  }

  function buildDraftElement() {
    const isContent = draft.tab === 'content';
    const cols = effectiveCols();
    const colSpan = Math.max(1, Math.min(cols, Number(inColSpan.value) || 4));
    const rowSpan = Math.max(1, Math.min(layout.rows, Number(inRowSpan.value) || 4));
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
        viewMode: inViewMode?.value || 'inherit',
      },
    };
  }

  function updateEditorPreview() {
    if (!draft) return;
    syncDraftFromKindInputs();
    const previewItem = buildDraftElement();
    editorCellHint.textContent = `${draft.editingId ? 'Editing' : 'Placing'} at Col ${previewItem.col}, Row ${previewItem.row} · Size ${previewItem.colSpan}×${previewItem.rowSpan}`;
    previewStage.style.background = layout.theme === 'dark' ? '#0e1525' : '#f6f4ee';
    previewStage.innerHTML = renderItemCard(previewItem, { preview: true });
    paintAllProceduralVideos(0);
  }

  function openEditor({ col, row, existingItem = null } = {}) {
    if (!isSignedIn()) return;
    setEraserMode(false);
    toggleDimsPopover(false);
    const cols = effectiveCols();
    const contents = getFilteredContents();

    if (existingItem) {
      const isContent = existingItem.kind === 'content';
      draft = {
        editingId: existingItem.id,
        tab: isContent ? 'content' : 'graphic',
        graphicKind: isContent ? 'typography' : existingItem.kind,
        contentId: existingItem.contentId || contents[0]?.id || null,
        props: { color: 'paper', stroke: true, speckle: false, ...(existingItem.props || {}) },
      };
      inCol.value = String(existingItem.col);
      inRow.value = String(existingItem.row);
      inColSpan.value = String(existingItem.colSpan);
      inRowSpan.value = String(existingItem.rowSpan);
      editorTitle.textContent = 'Edit Grid Element';
      btnGeSubmit.textContent = 'Update Element';
      btnGeDelete.classList.remove('hidden');
    } else {
      const spot = col && row ? { col, row } : findFirstFreeCell(4, 4);
      draft = {
        editingId: null,
        tab: 'graphic',
        graphicKind: 'typography',
        contentId: contents[0]?.id || null,
        props: {
          color: 'blush_paper',
          frameStyle: 'editorial',
          cornerTag: 'TEXT',
          fontStyle: 'serif',
          heading: 'SYSTEMATIC COMPOSITION',
          kicker: 'ISSUE NO. 05 / GRID ARCHITECTURE',
          meta: 'FONT: EDITORIAL DISPLAY // WEIGHT: 700',
          subtitle: 'Modular editorial block aligned to the 12×12 Swiss grid system.',
          align: 'left',
          preset: 'arch_sculpture',
          alphaChecker: true,
          caption: 'arch_sculpture_64.png',
          subcaption: '(alpha 8-bit)',
          fit: 'contain',
          algorithm: 'moire_wave',
          seed: Math.floor(1000 + Math.random() * 8999),
          frequency: 0.74,
          steps: 48,
          badgeTitle: 'VIDEO + ALPHA',
          badgeSub: 'WEBM VP9 // 60 FPS // TRANSPARENT',
          duration: 12,
          autoplay: true,
          loop: true,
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
      inRowSpan.value = '4';
      editorTitle.textContent = 'Add Element Editor';
      btnGeSubmit.textContent = '+ Add to Grid';
      btnGeDelete.classList.add('hidden');
    }

    contentSearch.value = '';
    editorDomainFilter = 'all';
    contentStyle.value = draft.props.frameStyle || 'editorial';
    optStroke.checked = draft.props.stroke !== false;
    optSpeckle.checked = Boolean(draft.props.speckle);
    if (inViewMode) {
      inViewMode.value = ['thumbnail', 'compact', 'full'].includes(draft.props.viewMode) ? draft.props.viewMode : 'inherit';
    }

    syncEditorTabs();
    renderEditorDomainPills();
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
    if (selectedId === id) selectedId = null;
    persistLocal();
    render();
    toast('Erased element from grid (Undo available)');
  }

  function selectElement(id) {
    if (selectedId === id) return;
    selectedId = id;
    itemsLayer.querySelectorAll('.grid-item').forEach((el) => {
      el.classList.toggle('selected', el.dataset.itemId === selectedId);
    });
  }

  // --- POINTER DRAG & 8-DIRECTION RESIZE ON GRID ---
  function pointerToCell(clientX, clientY) {
    const rect = cellsLayer.getBoundingClientRect();
    const cols = effectiveCols();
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
    if (widgetMode !== 'edit' || eraserActive) return;
    if (e.button !== 0) return;

    const resizeHandle = e.target.closest('[data-resize-item]');
    const itemEl = e.target.closest('[data-item-id]');
    if (!itemEl) return;

    // Ignore clicks on buttons, links, video scrubbers, or lightbox images
    if (!resizeHandle && e.target.closest('button, a, input, [data-grid-lightbox]')) return;

    const id = itemEl.dataset.itemId;
    const item = layout.items.find((it) => it.id === id);
    if (!item) return;

    selectElement(id);
    const startCell = pointerToCell(e.clientX, e.clientY);
    activeDrag = {
      mode: resizeHandle ? 'resize' : 'move',
      dir: resizeHandle?.dataset.dir || 'se',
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
    if (!activeDrag.moved && dx < 5 && dy < 5) return;

    activeDrag.moved = true;
    activeDrag.itemEl.classList.add('dragging');
    const cols = effectiveCols();
    const cell = pointerToCell(e.clientX, e.clientY);

    if (activeDrag.mode === 'move') {
      const spanC = Math.min(activeDrag.origColSpan, cols);
      const nextCol = Math.max(1, Math.min(cols - spanC + 1, cell.col - activeDrag.offsetCol));
      const nextRow = Math.max(1, Math.min(layout.rows - activeDrag.origRowSpan + 1, cell.row - activeDrag.offsetRow));
      activeDrag.nextCol = nextCol;
      activeDrag.nextRow = nextRow;
      showGhost(nextCol, nextRow, spanC, activeDrag.origRowSpan, `Col ${nextCol}, Row ${nextRow}`);
      return;
    }

    // 8-direction resize
    const dir = activeDrag.dir;
    const origRight = activeDrag.origCol + activeDrag.origColSpan - 1;
    const origBottom = activeDrag.origRow + activeDrag.origRowSpan - 1;
    let c1 = activeDrag.origCol;
    let c2 = origRight;
    let r1 = activeDrag.origRow;
    let r2 = origBottom;

    if (dir.includes('e')) c2 = Math.max(c1, Math.min(cols, cell.col));
    if (dir.includes('w')) c1 = Math.max(1, Math.min(c2, cell.col));
    if (dir.includes('s')) r2 = Math.max(r1, Math.min(layout.rows, cell.row));
    if (dir.includes('n')) r1 = Math.max(1, Math.min(r2, cell.row));

    activeDrag.nextCol = c1;
    activeDrag.nextRow = r1;
    activeDrag.nextColSpan = c2 - c1 + 1;
    activeDrag.nextRowSpan = r2 - r1 + 1;
    showGhost(c1, r1, activeDrag.nextColSpan, activeDrag.nextRowSpan, `${activeDrag.nextColSpan}×${activeDrag.nextRowSpan}`);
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

  // --- THUMBNAIL INFO DRAWER (VIEW MODE) ---
  function renderThumbInfoDrawer() {
    if (!thumbInfoDrawer || !tidBody || !activeInfoItemId) return;
    const idx = renderedItems.findIndex(
      (it) => it.id === activeInfoItemId || (it.contentId && it.contentId === activeInfoItemId)
    );
    let item = idx >= 0 ? renderedItems[idx] : null;
    const state = getState();
    if (!item) {
      const directContent = (state?.contents || []).find((x) => x.id === activeInfoItemId);
      if (!directContent) {
        closeThumbInfo();
        return;
      }
      item = { id: directContent.id, kind: 'content', contentId: directContent.id };
    } else {
      activeInfoItemId = item.id;
    }
    const user = getActiveUser();

    if (tidIndex) tidIndex.textContent = idx >= 0 ? `${idx + 1} / ${renderedItems.length}` : '1 / 1';
    if (btnTidPrev) btnTidPrev.disabled = idx < 0 || renderedItems.length <= 1;
    if (btnTidNext) btnTidNext.disabled = idx < 0 || renderedItems.length <= 1;

    // Update active ring on grid tiles
    itemsLayer.querySelectorAll('.grid-item').forEach((el) => {
      el.classList.toggle('thumb-active', el.dataset.itemId === item.id);
    });

    if (item.kind === 'content') {
      const c = (state?.contents || []).find((x) => x.id === item.contentId);
      if (!c) {
        if (tidKicker) tidKicker.textContent = 'LIBRARY ITEM';
        if (tidQuality) tidQuality.textContent = '';
        tidBody.innerHTML = `<p class="tid-summary">Item details are currently unavailable.</p>`;
        return;
      }

      const dom = domainById(c.domainId);
      const { src: cardImg, fallback: cardFallback } = resolveContentImage(c);
      const isArtwork = c.domainId === 'dom_artwork';
      const isCity = c.domainId === 'dom_cities_travel' || c.type === 'travel_destination';
      const isVirtualId = c.type === 'virtual_id';
      // For cities, show the real Wikipedia photograph inside the Info Drawer while grid cards show the editorial vector poster
      const primary = primaryContentImage(c);
      const img = primary || (isCity && (c.payload?.photoLocalUrl || c.payload?.photoUrl)
        ? (c.payload.photoLocalUrl || c.payload.photoUrl)
        : cardImg);
      const fallbackImg = primary ? cardFallback : isCity && c.payload?.photoLocalUrl && c.payload?.photoUrl
        ? c.payload.photoUrl
        : cardFallback;
      const onErrAttr = fallbackImg ? ` onerror="this.onerror=null;this.src='${esc(fallbackImg)}'"` : '';
      const categoryLabel = c.payload?.category || dom?.name || c.domainId;
      const material =
        c.payload?.material ||
        (isVirtualId && c.payload?.name ? `NAME · ${c.payload.name}` : '') ||
        (isArtwork ? [c.payload?.medium, c.payload?.palette].filter(Boolean).join(' · ') : '') ||
        (isCity ? [c.payload?.country, c.payload?.region].filter(Boolean).join(' · ') : '') ||
        c.payload?.sections?.find((s) => /material/i.test(s.beat || ''))?.copy ||
        '';
      const editionLine = isVirtualId
        ? (c.payload?.publicId ? `PUBLIC ID · ${c.payload.publicId}` : '')
        : isArtwork
          ? [c.payload?.archiveRef, c.payload?.surfaceLayer, c.payload?.dimensionsMm ? `${c.payload.dimensionsMm} mm` : ''].filter(Boolean).join(' · ') || c.payload?.edition || ''
          : isCity && c.payload?.coordinates
            ? c.payload.coordinates
            : '';
      const sections = Array.isArray(c.payload?.sections) ? c.payload.sections : [];
      const tags = Array.isArray(c.tags) ? c.tags : [];
      const liked = user?.likedContentIds?.includes(c.id);
      const saved = user?.savedContentIds?.includes(c.id);
      const wikiUrl = c.payload?.wikiUrl || (/wikipedia\.org/i.test(c.sourceUrl || '') ? c.sourceUrl : '');
      const osm = isCity ? buildOpenStreetMapUrls(c.payload || {}, c.title) : { linkUrl: '', embedUrl: '', coords: null };
      const mapUrl = isCity
        ? osm.linkUrl
        : (c.payload?.mapUrl && !/google\.com\/maps/i.test(c.payload.mapUrl) ? c.payload.mapUrl : '');
      const infographicUrl = c.payload?.infographicUrl || '';
      const infographicTitle = c.payload?.infographicTitle || `${c.title} — Interactive Infographic`;
      const extUrl =
        wikiUrl ||
        c.sourceUrl ||
        c.payload?.imageUrl ||
        c.payload?.youtubeUrl ||
        c.payload?.twitterUrl ||
        c.payload?.articleUrl ||
        c.payload?.audioUrl ||
        mapUrl ||
        '';

      const domTheme = getDomainTheme(dom || c.domainId);
      if (tidAccentDot) {
        tidAccentDot.className = 'dom-icon-badge';
        tidAccentDot.style.background = domTheme.color;
        tidAccentDot.style.color = '#ffffff';
        tidAccentDot.innerHTML = renderDomainIconSvg(domTheme.icon, 12);
      }
      if (tidKicker) {
        tidKicker.textContent = isCity && c.payload?.country ? `${categoryLabel} · ${c.payload.country}` : categoryLabel;
        tidKicker.style.color = domTheme.color;
      }
      if (tidQuality) {
        tidQuality.textContent = `Q${Math.round(c.qualityScore ?? 90)}`;
        tidQuality.classList.remove('hidden');
      }

      const media = playableMedia(c);
      const player = !media ? '' : media.kind === 'youtube'
        ? `<iframe class="tid-media-player" src="${esc(media.url)}" title="Play ${esc(c.title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`
        : `<${media.kind} class="tid-media-player" src="${esc(media.url)}" controls preload="none" ${media.kind === 'video' ? 'playsinline' : ''} aria-label="${esc(c.title)}"></${media.kind}>`;
      tidBody.innerHTML = `
        ${player}
        ${
          img
            ? `<div class="tid-stage ${isArtwork ? 'is-artwork' : ''} ${isCity ? 'is-city' : ''}" data-tid-lightbox="${esc(img)}" data-tid-caption="${esc(c.title)}" title="Click to zoom">
                <img src="${esc(img)}" alt="${esc(c.title)}"${onErrAttr} />
                <span class="tid-zoom-hint">ZOOM ↗</span>
              </div>`
            : ''
        }
        <h3 class="tid-title">${esc(c.title)}</h3>
        ${material ? `<span class="tid-material-pill">${isCity ? '◎' : '◈'} ${esc(material)}</span>` : ''}
        ${editionLine ? `<span class="tid-material-pill">${isCity ? '⌖' : '№'} ${esc(editionLine)}</span>` : ''}
        <p class="tid-summary">${esc(c.payload?.hook || c.payload?.body || c.payload?.excerpt || c.summary || '')}</p>
        ${
          infographicUrl
            ? `<button type="button" class="tid-infographic-banner" data-open-infographic="${esc(c.id)}">
                <span class="tid-ib-meta">
                  <span class="tid-ib-kicker">INTERACTIVE SIMULATOR</span>
                  <span class="tid-ib-title">${esc(infographicTitle)}</span>
                </span>
                <span class="tid-ib-cta">Launch →</span>
              </button>`
            : ''
        }
        ${
          isModel3dContent(c)
            ? `<div class="tid-map-card">
                <div class="tid-map-head">
                  <span>INTERACTIVE 3D PROCEDURAL VIEWER</span>
                  <button type="button" class="tid-map-expand-btn" data-open-3d="${esc(c.id)}">Full Screen ↗</button>
                </div>
                <iframe
                  class="tid-map-iframe"
                  style="height:320px"
                  src="${esc(build3dViewerUrl(c))}"
                  title="3D procedural view of ${esc(c.title)}"
                  loading="lazy"
                ></iframe>
              </div>`
            : ''
        }
        ${
          isCity && osm.embedUrl
            ? `<div class="tid-map-card">
                <div class="tid-map-head">
                  <span>LIVE MAP · OPENSTREETMAP</span>
                  <button type="button" class="tid-map-expand-btn" data-open-osm="${esc(c.id)}">Expand Map</button>
                </div>
                <iframe
                  class="tid-map-iframe"
                  src="${esc(osm.embedUrl)}"
                  title="OpenStreetMap view of ${esc(c.title)}"
                  loading="lazy"
                  referrerpolicy="no-referrer"
                ></iframe>
              </div>`
            : ''
        }
        ${
          sections.length
            ? `<div class="tid-sections">
                ${sections
                  .map(
                    (s) => `
                  <div class="tid-sec-card">
                    <span class="tid-sec-beat">${esc(s.beat || 'Detail')}</span>
                    <div class="tid-sec-copy">${esc(s.copy || '')}</div>
                  </div>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        ${
          tags.length
            ? `<div class="tid-tags">${tags.slice(0, 8).map((t) => `<span class="tid-tag">#${esc(t)}</span>`).join('')}</div>`
            : ''
        }
        <div class="tid-actions">
          <div class="tid-actions-left">
            <button type="button" class="tid-act-btn ${liked ? 'on' : ''}" data-act="like" data-id="${esc(c.id)}">${liked ? '♥' : '♡'} ${c.metrics?.likes ?? 0}</button>
            <button type="button" class="tid-act-btn ${saved ? 'on' : ''}" data-act="save" data-id="${esc(c.id)}">${saved ? '★' : '☆'} ${c.metrics?.saves ?? 0}</button>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            ${infographicUrl ? `<button type="button" class="tid-act-btn primary-link" data-open-infographic="${esc(c.id)}">Infographic →</button>` : ''}
            ${wikiUrl ? `<a class="tid-act-btn primary-link" href="${esc(wikiUrl)}" target="_blank" rel="noopener">Wikipedia ↗</a>` : ''}
            ${isModel3dContent(c) ? `<button type="button" class="tid-act-btn primary-link" data-open-3d="${esc(c.id)}">Open 3D Viewer →</button>` : isCity && osm.coords ? `<button type="button" class="tid-act-btn" data-open-osm="${esc(c.id)}">Map</button>` : !wikiUrl && !infographicUrl && extUrl ? `<a class="tid-act-btn" href="${esc(extUrl)}" target="_blank" rel="noopener">Open ↗</a>` : ''}
          </div>
        </div>`;
      return;
    }

    // Non-content widget thumbnail -> show Full preview & specs
    const fullPreviewItem = { ...item, props: { ...(item.props || {}), viewMode: 'full' } };
    const kindNames = {
      typography: 'Editorial Text',
      image: 'Image + Alpha',
      procedural_svg: 'Procedural SVG',
      video: 'Video + Alpha',
      clock: 'Graphic Clock',
      shape: 'Shape Motif',
      pills: 'Pill Stack',
      ticker: 'Ticker Strip',
      pattern: 'Pattern Tile',
    };
    if (tidKicker) tidKicker.textContent = kindNames[item.kind] || item.kind;
    if (tidQuality) {
      tidQuality.textContent = `${item.colSpan}×${item.rowSpan}`;
      tidQuality.classList.remove('hidden');
    }

    const metaRows = [];
    if (item.kind === 'typography') {
      if (item.props?.heading) metaRows.push(['Headline', item.props.heading]);
      if (item.props?.kicker) metaRows.push(['Kicker', item.props.kicker]);
      if (item.props?.meta) metaRows.push(['Typography', item.props.meta]);
      if (item.props?.subtitle) metaRows.push(['Copy', item.props.subtitle]);
    } else if (item.kind === 'image') {
      if (item.props?.caption) metaRows.push(['Asset', `${item.props.caption} ${item.props.subcaption || ''}`.trim()]);
      if (item.props?.fit) metaRows.push(['Fit', item.props.fit]);
    } else if (item.kind === 'procedural_svg') {
      metaRows.push(['Algorithm', `${item.props?.algorithm || 'moire_wave'} · Seed ${item.props?.seed || 4092} · Freq ${item.props?.frequency || 0.74} · Steps ${item.props?.steps || 48}`]);
    } else if (item.kind === 'video') {
      if (item.props?.badgeSub) metaRows.push(['Stream', item.props.badgeSub]);
    } else if (item.kind === 'clock') {
      metaRows.push(['Dial Labels', `${item.props?.labelTop || 'YOU ARE'} / ${item.props?.labelBottom || 'ON TIME'}`]);
    } else if (item.kind === 'pills') {
      if (item.props?.labels) metaRows.push(['Labels', item.props.labels]);
    } else if (item.kind === 'ticker') {
      if (item.props?.text) metaRows.push(['Ticker', item.props.text]);
    } else if (item.kind === 'shape') {
      metaRows.push(['Motif', item.props?.shape || 'quarter-arch']);
    } else if (item.kind === 'pattern') {
      metaRows.push(['Pattern', item.props?.pattern || 'checker']);
      if (item.props?.label) metaRows.push(['Label', item.props.label]);
    }

    tidBody.innerHTML = `
      <div class="tid-preview-box">${renderItemCard(fullPreviewItem, { preview: true })}</div>
      <h3 class="tid-title">${esc(item.props?.heading || item.props?.caption || kindNames[item.kind] || 'Grid Widget')}</h3>
      <div class="tid-sections">
        <div class="tid-sec-card">
          <span class="tid-sec-beat">Grid Placement</span>
          <div class="tid-sec-copy">Col ${item.col}, Row ${item.row} · Span ${item.colSpan}×${item.rowSpan}</div>
        </div>
        ${metaRows
          .map(
            ([k, v]) => `
          <div class="tid-sec-card">
            <span class="tid-sec-beat">${esc(k)}</span>
            <div class="tid-sec-copy">${esc(v)}</div>
          </div>`
          )
          .join('')}
      </div>`;
    paintAllProceduralVideos(0);
  }

  function openThumbInfo(itemIdOrContentId) {
    if (!thumbInfoDrawer) return;
    activeInfoItemId = itemIdOrContentId;
    thumbInfoDrawer.classList.remove('hidden');
    stage.classList.add('drawer-open');
    renderThumbInfoDrawer();
    const activeTile = itemsLayer.querySelector(`[data-item-id="${CSS.escape(activeInfoItemId || '')}"]`);
    activeTile?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function closeThumbInfo() {
    if (!thumbInfoDrawer) return;
    activeInfoItemId = null;
    tidBody?.querySelectorAll('audio, video').forEach(media => media.pause());
    if (tidBody) tidBody.innerHTML = '';
    thumbInfoDrawer.classList.add('hidden');
    stage.classList.remove('drawer-open');
    itemsLayer.querySelectorAll('.grid-item.thumb-active').forEach((el) => el.classList.remove('thumb-active'));
  }

  function stepThumbInfo(delta) {
    if (!activeInfoItemId || renderedItems.length <= 1) return;
    const curIdx = renderedItems.findIndex((it) => it.id === activeInfoItemId);
    if (curIdx === -1) return;
    const nextIdx = (curIdx + delta + renderedItems.length) % renderedItems.length;
    openThumbInfo(renderedItems[nextIdx].id);
  }

  btnTidClose?.addEventListener('click', closeThumbInfo);
  btnTidPrev?.addEventListener('click', () => stepThumbInfo(-1));
  btnTidNext?.addEventListener('click', () => stepThumbInfo(1));
  tidBody?.addEventListener('click', (e) => {
    const open3dBtn = e.target.closest('[data-open-3d]');
    if (open3dBtn) {
      e.stopPropagation();
      const targetId = open3dBtn.getAttribute('data-open-3d');
      const c = (getState()?.contents || []).find((x) => x.id === targetId);
      if (c && isModel3dContent(c)) {
        openInAppInfographic({
          title: c.title,
          subtitle: `${domainById(c.domainId)?.name || 'procedural-3d'} · Procedural 3D Viewer`,
          url: build3dViewerUrl(c),
        });
      }
      return;
    }
    const infoBtn = e.target.closest('[data-open-infographic]');
    if (infoBtn) {
      e.stopPropagation();
      const c = (getState()?.contents || []).find((x) => x.id === infoBtn.dataset.openInfographic);
      if (c && c.payload?.infographicUrl) {
        openInAppInfographic({
          title: c.payload.infographicTitle || `${c.title} — Interactive Infographic`,
          subtitle: c.payload.category || domainById(c.domainId)?.name || 'Interactive Simulator',
          url: c.payload.infographicUrl,
        });
      }
      return;
    }

    const osmBtn = e.target.closest('[data-open-osm]');
    if (osmBtn) {
      e.stopPropagation();
      const c = (getState()?.contents || []).find((x) => x.id === osmBtn.dataset.openOsm);
      const coords = c ? parseCityCoords(c.payload || {}) : null;
      if (c && coords) {
        openInAppMap({
          title: c.title,
          country: c.payload?.country || '',
          coordsText: c.payload?.coordinates || '',
          lat: coords.lat,
          lon: coords.lon,
          zoom: 'city',
        });
      }
      return;
    }
    const lb = e.target.closest('[data-tid-lightbox]');
    if (lb) {
      onOpenLightbox?.(lb.dataset.tidLightbox, lb.dataset.tidCaption || '');
    }
  });

  // --- CLICK INTERACTIONS ON GRID ---
  cellsLayer.addEventListener('click', (e) => {
    if (widgetMode !== 'edit' || eraserActive) return;
    const cell = e.target.closest('.grid-cell');
    if (!cell) return;
    selectElement(null);
    openEditor({
      col: Number(cell.dataset.cellCol),
      row: Number(cell.dataset.cellRow),
    });
  });

  itemsLayer.addEventListener('click', (e) => {
    const playButton = e.target.closest('[data-play-content]');
    if (playButton) {
      e.preventDefault();
      e.stopPropagation();
      openThumbInfo(playButton.dataset.playContent);
      const media = playableMedia((getState()?.contents || []).find(c => c.id === playButton.dataset.playContent));
      if (media?.kind === 'youtube') {
        const frame = tidBody?.querySelector('.tid-media-player');
        if (frame) frame.src = media.url + '?autoplay=1';
      } else {
        tidBody?.querySelector('audio, video')?.play().catch(() => {});
      }
      tidBody?.querySelector('.tid-media-player')?.focus();
      return;
    }

    const open3dBtn = e.target.closest('[data-open-3d]');
    if (open3dBtn) {
      e.stopPropagation();
      const targetId = open3dBtn.getAttribute('data-open-3d');
      const c = (getState()?.contents || []).find((x) => x.id === targetId);
      if (c && isModel3dContent(c)) {
        openInAppInfographic({
          title: c.title,
          subtitle: `${domainById(c.domainId)?.name || 'procedural-3d'} · Procedural 3D Viewer`,
          url: build3dViewerUrl(c),
        });
      }
      return;
    }

    const osmBtn = e.target.closest('[data-open-osm]');
    if (osmBtn) {
      e.stopPropagation();
      const c = (getState()?.contents || []).find((x) => x.id === osmBtn.dataset.openOsm);
      const coords = c ? parseCityCoords(c.payload || {}) : null;
      if (c && coords) {
        openInAppMap({
          title: c.title,
          country: c.payload?.country || '',
          coordsText: c.payload?.coordinates || '',
          lat: coords.lat,
          lon: coords.lon,
          zoom: 'city',
        });
      }
      return;
    }

    // Video transport controls
    const vToggle = e.target.closest('[data-vtoggle]');
    if (vToggle) {
      e.stopPropagation();
      const id = vToggle.dataset.vtoggle;
      const vs = videoStates.get(id);
      if (vs) {
        vs.playing = !vs.playing;
        vToggle.textContent = vs.playing ? '❚❚' : '▶';
        vToggle.title = vs.playing ? 'Pause' : 'Play';
        const vid = itemsLayer.querySelector(`video[data-video-el="${CSS.escape(id)}"]`);
        if (vid) {
          if (vs.playing) vid.play().catch(() => {});
          else vid.pause();
        }
      }
      return;
    }

    const vMute = e.target.closest('[data-vmute]');
    if (vMute) {
      e.stopPropagation();
      const id = vMute.dataset.vmute;
      const vs = videoStates.get(id);
      if (vs) {
        vs.muted = !vs.muted;
        vMute.textContent = vs.muted ? '🔇' : '🔊';
        vMute.classList.toggle('active', vs.muted);
        const vid = itemsLayer.querySelector(`video[data-video-el="${CSS.escape(id)}"]`);
        if (vid) vid.muted = vs.muted;
      }
      return;
    }

    const vLoop = e.target.closest('[data-vloop]');
    if (vLoop) {
      e.stopPropagation();
      const id = vLoop.dataset.vloop;
      const vs = videoStates.get(id);
      if (vs) {
        vs.loop = !vs.loop;
        vLoop.classList.toggle('active', vs.loop);
        const vid = itemsLayer.querySelector(`video[data-video-el="${CSS.escape(id)}"]`);
        if (vid) vid.loop = vs.loop;
      }
      return;
    }

    const itemEl = e.target.closest('[data-item-id]');
    if (!itemEl) return;
    const id = itemEl.dataset.itemId;

      const layoutItem = renderedItems.find((it) => it.id === id) || layout.items.find((it) => it.id === id);
      const linkedContentId = layoutItem?.props?.contentId || id;
      const linkedContent = (getState()?.contents || []).find((x) => x.id === linkedContentId);

      // In View mode, clicking any procedural-3d / model_3d card or thumbnail opens the Three.js Procedural 3D Viewer directly
      if (
        widgetMode === 'view' &&
        linkedContent &&
        isModel3dContent(linkedContent) &&
        !e.target.closest('button, a, input')
      ) {
        e.preventDefault();
        e.stopPropagation();
        openInAppInfographic({
          title: linkedContent.title,
          subtitle: `${domainById(linkedContent.domainId)?.name || 'procedural-3d'} · Procedural 3D Viewer`,
          url: build3dViewerUrl(linkedContent),
        });
        return;
      }

    // In View mode, clicking any Thumbnail or Compact mosaic widget opens the right-side Info Drawer
    if (
      widgetMode === 'view' &&
      (itemEl.dataset.viewMode === 'thumbnail' || itemEl.dataset.viewMode === 'compact') &&
      !e.target.closest('button, a, input')
    ) {
      e.stopPropagation();
      openThumbInfo(id);
      return;
    }

    const lb = e.target.closest('[data-grid-lightbox]');
    if (lb) {
      onOpenLightbox?.(lb.dataset.gridLightbox, lb.dataset.gridCaption || '');
      return;
    }

    if (widgetMode !== 'edit') return;

    if (eraserActive) {
      e.preventDefault();
      e.stopPropagation();
      eraseItemById(id);
      return;
    }

    const cycleViewBtn = e.target.closest('[data-cycle-view]');
    if (cycleViewBtn) {
      const existing = layout.items.find((it) => it.id === id);
      if (existing) {
        const order = ['inherit', 'thumbnail', 'compact', 'full'];
        const cur = order.includes(existing.props?.viewMode) ? existing.props.viewMode : 'inherit';
        const next = order[(order.indexOf(cur) + 1) % order.length];
        setElementViewMode(id, next);
      }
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
  });

  itemsLayer.addEventListener('input', (e) => {
    const scrub = e.target.closest('[data-vscrub]');
    if (!scrub) return;
    const id = scrub.dataset.vscrub;
    const vs = videoStates.get(id);
    if (!vs) return;
    const pct = Number(scrub.value) / 100;
    vs.time = pct * (vs.duration || 12);
    const vid = itemsLayer.querySelector(`video[data-video-el="${CSS.escape(id)}"]`);
    if (vid && Number.isFinite(vid.duration) && vid.duration > 0) {
      vid.currentTime = pct * vid.duration;
    }
    paintAllProceduralVideos(0);
  });

  itemsLayer.addEventListener('dblclick', (e) => {
    if (widgetMode !== 'edit' || eraserActive) return;
    const itemEl = e.target.closest('[data-item-id]');
    if (!itemEl || e.target.closest('button, a, input')) return;
    const existing = layout.items.find((it) => it.id === itemEl.dataset.itemId);
    if (existing) openEditor({ existingItem: existing });
  });

  function setViewDensity(density) {
    if (!['thumbnail', 'compact', 'full'].includes(density)) return;
    layout.viewDensity = density;
    persistLocal();
    render();
  }

  function setElementViewMode(id, nextMode) {
    const allowed = ['inherit', 'thumbnail', 'compact', 'full'];
    if (!allowed.includes(nextMode)) return;
    const item = layout.items.find((it) => it.id === id);
    if (!item) return;
    pushUndo();
    item.props = { ...(item.props || {}), viewMode: nextMode };
    persistLocal();
    render();
    const label = nextMode === 'inherit' ? `Inherit Global (${layout.viewDensity})` : nextMode;
    toast(`Widget view: ${label}`);
  }

  // --- TOOLBAR EVENTS ---
  btnWidgetView?.addEventListener('click', () => setWidgetMode('view'));
  btnWidgetEdit?.addEventListener('click', () => setWidgetMode('edit'));
  viewDensitySeg?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-view-density]');
    if (btn) setViewDensity(btn.dataset.viewDensity);
  });

  btnDims?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleDimsPopover();
  });

  btnColsDec?.addEventListener('click', () => {
    if (layout.columns <= 4) return;
    pushUndo();
    layout.columns -= 1;
    persistLocal();
    render();
  });
  btnColsInc?.addEventListener('click', () => {
    if (layout.columns >= 16) return;
    pushUndo();
    layout.columns += 1;
    persistLocal();
    render();
  });
  btnRowsDec?.addEventListener('click', () => {
    if (layout.rows <= 6) return;
    pushUndo();
    layout.rows -= 1;
    persistLocal();
    render();
  });
  btnRowsInc?.addEventListener('click', () => {
    if (layout.rows >= 24) return;
    pushUndo();
    layout.rows += 1;
    persistLocal();
    render();
  });

  btnAdd?.addEventListener('click', () => openEditor());
  btnEraser?.addEventListener('click', () => setEraserMode(!eraserActive));
  btnFullscreen?.addEventListener('click', () => toggleFullScreenGrid());

  btnScale?.addEventListener('click', () => {
    layout.scaleMode = layout.scaleMode === 'fit' ? 'scroll' : 'fit';
    persistLocal();
    render();
  });

  btnTheme?.addEventListener('click', () => {
    layout.theme = layout.theme === 'editorial' ? 'dark' : 'editorial';
    persistLocal();
    render();
  });

  btnGuides?.addEventListener('click', () => {
    layout.showCrosshairs = !layout.showCrosshairs;
    persistLocal();
    render();
  });

  spacingSelect?.addEventListener('change', (e) => {
    layout.spacing = e.target.value;
    persistLocal();
    render();
  });

  btnAutoCompose?.addEventListener('click', () => {
    pushUndo();
    autoComposeCycle = (autoComposeCycle + 1) % 2;
    layout.columns = 12;
    layout.rows = 12;
    layout.items = autoComposeCycle === 1 ? buildContentusAutoCompose() : buildSwissEditorialStarter();
    selectedId = null;
    persistLocal();
    render();
    toast(
      autoComposeCycle === 1
        ? 'Auto-composed 12×12 layout from Contentus Library & Swiss blocks'
        : 'Composed Swiss Editorial Studio 12×12 layout'
    );
  });

  btnUndo?.addEventListener('click', () => {
    if (!undoStack.length) return;
    layout = JSON.parse(undoStack.pop());
    btnUndo.disabled = undoStack.length === 0;
    selectedId = null;
    persistLocal();
    render();
    toast('Undid last grid change');
  });

  btnClear?.addEventListener('click', () => {
    if (!layout.items.length) return;
    pushUndo();
    layout.items = [];
    selectedId = null;
    persistLocal();
    render();
    toast('Cleared canvas (Undo available)');
  });

  async function saveGridState() {
    persistLocal();
    try {
      const res = await api('/api/users/grid', { gridLayout: layout });
      onStateUpdated?.(res.state);
      toast(`Saved ${layout.columns}×${layout.rows} grid to cloud (${layout.items.length} elements) ✓`);
    } catch (err) {
      toast(`Saved locally (cloud sync skipped: ${err.message})`);
    }
  }
  btnSave?.addEventListener('click', saveGridState);

  // --- EDITOR MODAL EVENTS ---
  btnCloseEditor?.addEventListener('click', closeEditor);
  btnGeCancel?.addEventListener('click', closeEditor);
  editorModal?.addEventListener('click', (e) => {
    if (e.target === editorModal) closeEditor();
  });

  tabContent?.addEventListener('click', () => {
    if (!draft) return;
    draft.tab = 'content';
    syncEditorTabs();
    renderEditorDomainPills();
    renderEditorContentList();
    updateEditorPreview();
  });

  tabGraphic?.addEventListener('click', () => {
    if (!draft) return;
    draft.tab = 'graphic';
    syncEditorTabs();
    renderEditorKindFields();
    updateEditorPreview();
  });

  contentSearch?.addEventListener('input', () => {
    renderEditorContentList();
    updateEditorPreview();
  });

  contentDomainPills?.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-ge-dom]');
    if (!pill) return;
    editorDomainFilter = pill.dataset.geDom;
    renderEditorDomainPills();
    renderEditorContentList();
    updateEditorPreview();
  });

  contentList?.addEventListener('click', (e) => {
    const opt = e.target.closest('[data-pick-content]');
    if (!opt || !draft) return;
    draft.contentId = opt.dataset.pickContent;
    renderEditorContentList();
    updateEditorPreview();
  });

  graphicKinds?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-kind]');
    if (!btn || !draft) return;
    syncDraftFromKindInputs();
    draft.graphicKind = btn.dataset.kind;
    if (draft.graphicKind === 'ticker') {
      inColSpan.value = String(effectiveCols());
      inRowSpan.value = '2';
      draft.props.color = 'ink';
    } else if (draft.graphicKind === 'clock') {
      inColSpan.value = '4';
      inRowSpan.value = '4';
      draft.props.color = 'blush_paper';
    } else if (draft.graphicKind === 'procedural_svg') {
      inColSpan.value = '5';
      inRowSpan.value = '5';
      draft.props.color = 'paper';
    } else if (draft.graphicKind === 'video' || draft.graphicKind === 'image') {
      inColSpan.value = '4';
      inRowSpan.value = '5';
      draft.props.color = 'white';
    }
    syncEditorTabs();
    renderEditorKindFields();
    renderEditorSwatches();
    updateEditorPreview();
  });

  swatchesEl?.addEventListener('click', (e) => {
    const sw = e.target.closest('[data-swatch]');
    if (!sw || !draft) return;
    draft.props.color = sw.dataset.swatch;
    renderEditorSwatches();
    updateEditorPreview();
  });

  sizePresets?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-w]');
    if (!chip) return;
    const cols = effectiveCols();
    inColSpan.value = String(Math.min(cols, Number(chip.dataset.w)));
    inRowSpan.value = String(Math.min(layout.rows, Number(chip.dataset.h)));
    updateEditorPreview();
  });

  kindFields?.addEventListener('click', (e) => {
    if (e.target.id === 'btnProcRandomSeed') {
      const seedIn = document.getElementById('gfProcSeed');
      if (seedIn) {
        seedIn.value = String(Math.floor(1000 + Math.random() * 8999));
        updateEditorPreview();
      }
      return;
    }
    const cutoutBtn = e.target.closest('[data-pick-cutout]');
    if (cutoutBtn) {
      const urlIn = document.getElementById('gfImageUrl');
      const capIn = document.getElementById('gfCaption');
      const subIn = document.getElementById('gfSubcaption');
      if (urlIn) urlIn.value = cutoutBtn.dataset.pickCutout;
      if (capIn) capIn.value = cutoutBtn.dataset.cutoutFile || '';
      if (subIn) subIn.value = '(RGBA transparent)';
      kindFields.querySelectorAll('[data-pick-cutout]').forEach((b) => b.classList.toggle('active', b === cutoutBtn));
      updateEditorPreview();
    }
  });

  kindFields?.addEventListener('change', (e) => {
    if (e.target.id === 'gfImageFile') {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const urlIn = document.getElementById('gfImageUrl');
        const capIn = document.getElementById('gfCaption');
        if (urlIn) urlIn.value = String(reader.result || '');
        if (capIn) capIn.value = file.name;
        updateEditorPreview();
      };
      reader.readAsDataURL(file);
      return;
    }
    if (e.target.id === 'gfVideoFile') {
      const file = e.target.files?.[0];
      if (!file) return;
      const objUrl = URL.createObjectURL(file);
      const urlIn = document.getElementById('gfVideoUrl');
      if (urlIn) urlIn.value = objUrl;
      updateEditorPreview();
      return;
    }
    updateEditorPreview();
  });

  kindFields?.addEventListener('input', (e) => {
    if (e.target.id === 'gfCutoutSearch') {
      const strip = document.getElementById('gfCutoutStrip');
      const curUrl = document.getElementById('gfImageUrl')?.value || '';
      if (strip) strip.innerHTML = renderCutoutStripHtml(e.target.value, curUrl);
      return;
    }
    updateEditorPreview();
  });
  contentStyle?.addEventListener('change', updateEditorPreview);
  optStroke?.addEventListener('change', updateEditorPreview);
  optSpeckle?.addEventListener('change', updateEditorPreview);
  inViewMode?.addEventListener('change', updateEditorPreview);
  inCol?.addEventListener('input', updateEditorPreview);
  inRow?.addEventListener('input', updateEditorPreview);
  inColSpan?.addEventListener('input', updateEditorPreview);
  inRowSpan?.addEventListener('input', updateEditorPreview);

  btnGeDelete?.addEventListener('click', () => {
    if (!draft?.editingId) return;
    const id = draft.editingId;
    closeEditor();
    eraseItemById(id);
  });

  editorForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!draft) return;
    syncDraftFromKindInputs();
    const nextEl = buildDraftElement();

    if (nextEl.kind === 'content' && !nextEl.contentId) {
      toast('Select a Contentus item or switch to Editorial & Media Block.');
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
    selectedId = nextEl.id;
    persistLocal();
    closeEditor();
    render();
  });

  // Global click & keyboard shortcuts
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.swiss-dims-anchor')) toggleDimsPopover(false);
    if (!e.target.closest('.grid-item') && !e.target.closest('.modal') && !e.target.closest('.swiss-toolbar')) {
      selectElement(null);
    }
  });

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && isFullScreen) {
      isFullScreen = false;
      document.body.classList.remove('grid-fullscreen');
      syncFullscreenButton();
      requestAnimationFrame(() => fitGridToViewport());
    }
  });

  window.addEventListener('keydown', (e) => {
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    const modalOpen = !editorModal.classList.contains('hidden');
    if (e.key === 'Escape') {
      toggleDimsPopover(false);
      if (osmMapModal && !osmMapModal.classList.contains('hidden')) closeInAppMap();
      if (infographicModal && !infographicModal.classList.contains('hidden')) closeInAppInfographic();
      else if (modalOpen) closeEditor();
      else if (activeInfoItemId) closeThumbInfo();
      else if (eraserActive) setEraserMode(false);
      else if (isFullScreen) toggleFullScreenGrid(false);
      else selectElement(null);
    } else if (!typing && !modalOpen && activeInfoItemId && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      stepThumbInfo(e.key === 'ArrowRight' ? 1 : -1);
      return;
    } else if (!typing && !modalOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'e') {
        if (isSignedIn()) setWidgetMode('edit');
        return;
      }
      if (k === 'v') {
        setWidgetMode('view');
        return;
      }
      if (k === '1') {
        setViewDensity('thumbnail');
        return;
      }
      if (k === '2') {
        setViewDensity('compact');
        return;
      }
      if (k === '3') {
        setViewDensity('full');
        return;
      }
    }

    if (widgetMode !== 'edit') return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !modalOpen && !typing) {
      if (undoStack.length) {
        e.preventDefault();
        btnUndo.click();
      }
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && !modalOpen && !typing) {
      e.preventDefault();
      eraseItemById(selectedId);
    }
  });

  if (typeof ResizeObserver !== 'undefined' && viewport) {
    const ro = new ResizeObserver(() => fitGridToViewport());
    ro.observe(viewport);
  }
  window.addEventListener('resize', () => render());

  clockTimer = setInterval(tickClocks, 1000);
  startAnimationLoop();

  // Expose functional API (functions.md)
  const controller = {
    render,
    setWidgetMode,
    getWidgetMode: () => widgetMode,
    setViewDensity,
    getViewDensity: () => layout.viewDensity || 'full',
    setElementViewMode,
    openThumbInfo,
    closeThumbInfo,
    openContentById(contentId) {
      const c = (getState()?.contents || []).find((x) => x.id === contentId);
      if (!c) return false;
      openThumbInfo(c.id);
      return true;
    },
    openInAppMap,
    setTheme(mode) {
      const next = mode === 'toggle' ? (layout.theme === 'editorial' ? 'dark' : 'editorial') : mode;
      if (next !== 'editorial' && next !== 'dark') return layout.theme;
      layout.theme = next;
      persistLocal();
      render();
      return layout.theme;
    },
    setScaleMode(mode) {
      const next = mode === 'toggle' ? (layout.scaleMode === 'fit' ? 'scroll' : 'fit') : mode;
      if (next !== 'fit' && next !== 'scroll') return layout.scaleMode;
      layout.scaleMode = next;
      persistLocal();
      render();
      return layout.scaleMode;
    },
    applyFilteredContents,
    fitGridToViewport,
    toggleFullScreenGrid,
    resizeGrid(columns, rows) {
      pushUndo();
      layout.columns = Math.max(4, Math.min(16, Number(columns) || 12));
      layout.rows = Math.max(6, Math.min(24, Number(rows) || 12));
      persistLocal();
      render();
    },
    setGridGap(size) {
      if (!['xs', 's', 'm', 'l'].includes(size)) return;
      layout.spacing = size;
      persistLocal();
      render();
    },
    toggleGuides(visible) {
      layout.showCrosshairs = typeof visible === 'boolean' ? visible : !layout.showCrosshairs;
      persistLocal();
      render();
    },
    autoCompose() {
      btnAutoCompose?.click();
    },
    undoAction() {
      btnUndo?.click();
    },
    clearGrid() {
      btnClear?.click();
    },
    openElementEditor: openEditor,
    selectElement,
    moveElement(id, targetCol, targetRow) {
      const it = layout.items.find((x) => x.id === id);
      if (!it) return;
      pushUndo();
      it.col = Math.max(1, Math.min(layout.columns - it.colSpan + 1, Number(targetCol) || 1));
      it.row = Math.max(1, Math.min(layout.rows - it.rowSpan + 1, Number(targetRow) || 1));
      persistLocal();
      render();
    },
    resizeElement(id, newWidth, newHeight) {
      const it = layout.items.find((x) => x.id === id);
      if (!it) return;
      pushUndo();
      it.colSpan = Math.max(1, Math.min(layout.columns - it.col + 1, Number(newWidth) || 1));
      it.rowSpan = Math.max(1, Math.min(layout.rows - it.row + 1, Number(newHeight) || 1));
      persistLocal();
      render();
    },
    eraseElement: eraseItemById,
    saveGridState,
    setEraserMode,
    openEditor,
    resetForUser() {
      hydratedForUserId = null;
      selectedId = null;
    },
    destroy() {
      clearInterval(clockTimer);
      if (rafId) cancelAnimationFrame(rafId);
    },
  };

  window.contentusGrid = controller;
  return controller;
}
