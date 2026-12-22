/**
 * Deterministic procedural SVG identity sigil / crest generator for Virtual IDs.
 * Seeded strictly from publicId + name (+ optional remix salt) — NEVER from secretId.
 */

const PALETTES = [
  { bg1: '#070b14', bg2: '#0f1c2e', accent: '#38bdf8', accent2: '#818cf8', line: '#1e3a5f', ink: '#e2f1ff' },
  { bg1: '#0a0914', bg2: '#1b1433', accent: '#a78bfa', accent2: '#38bdf8', line: '#2e2252', ink: '#f0ebff' },
  { bg1: '#071210', bg2: '#0f2822', accent: '#34d399', accent2: '#22d3ee', line: '#19453b', ink: '#e6fff7' },
  { bg1: '#140c08', bg2: '#29170f', accent: '#fbbf24', accent2: '#fb7185', line: '#4d2c1b', ink: '#fff4e0' },
  { bg1: '#120810', bg2: '#261124', accent: '#f472b6', accent2: '#a78bfa', line: '#4a1f45', ink: '#ffeaf5' },
  { bg1: '#090d12', bg2: '#16212c', accent: '#22d3ee', accent2: '#34d399', line: '#22384c', ink: '#e5fbff' },
];

function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function escXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderVirtualIdSvg({ publicId = '', name = '', salt = '' } = {}) {
  const cleanPublicId = String(publicId || '').trim();
  const cleanName = String(name || '').trim();
  const cleanSalt = String(salt || '').trim();
  const seedKey = `virtual-id|${cleanPublicId}|${cleanName}|${cleanSalt}`;
  const seed = fnv1a32(seedKey);
  const rand = mulberry32(seed);
  const pal = PALETTES[seed % PALETTES.length];

  const cx = 320;
  const cy = 225;

  // Background architectural grid lines
  const gridLines = [];
  for (let x = 40; x <= 600; x += 40) {
    gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="480" stroke="${pal.line}" stroke-opacity="0.28" stroke-width="1"/>`);
  }
  for (let y = 40; y <= 440; y += 40) {
    gridLines.push(`<line x1="0" y1="${y}" x2="640" y2="${y}" stroke="${pal.line}" stroke-opacity="0.28" stroke-width="1"/>`);
  }

  // Concentric orbital rings & cardinal ticks
  const ringRadii = [68, 108, 146];
  const rings = ringRadii.map((r, idx) => {
    const dash = idx === 1 ? ` stroke-dasharray="${4 + Math.floor(rand() * 8)} ${6 + Math.floor(rand() * 8)}"` : '';
    const op = idx === 2 ? '0.35' : '0.62';
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${idx % 2 === 0 ? pal.accent : pal.accent2}" stroke-opacity="${op}" stroke-width="${idx === 0 ? 1.8 : 1.2}"${dash}/>`;
  });

  // Orbital nodes
  const orbitNodes = [];
  const nodeCount = 4 + Math.floor(rand() * 5);
  for (let i = 0; i < nodeCount; i++) {
    const angle = rand() * Math.PI * 2;
    const r = ringRadii[i % ringRadii.length];
    const nx = (cx + Math.cos(angle) * r).toFixed(1);
    const ny = (cy + Math.sin(angle) * r).toFixed(1);
    const nr = (2.8 + rand() * 3.5).toFixed(1);
    orbitNodes.push(`<circle cx="${nx}" cy="${ny}" r="${nr}" fill="${i % 2 === 0 ? pal.accent : pal.accent2}" fill-opacity="0.92"/>`);
  }

  // Symmetric 7x7 modular geometric sigil crest
  const cells = 7;
  const cellSize = 18;
  const gap = 4;
  const span = cells * cellSize + (cells - 1) * gap;
  const startX = cx - span / 2;
  const startY = cy - span / 2;
  const blocks = [];

  for (let row = 0; row < cells; row++) {
    for (let col = 0; col <= Math.floor(cells / 2); col++) {
      const dist = Math.hypot(row - 3, col - 3);
      const prob = dist < 1.6 ? 0.78 : dist < 2.9 ? 0.56 : 0.34;
      if (rand() > prob) continue;
      const shape = rand();
      const fill = rand() > 0.35 ? pal.accent : pal.accent2;
      const opacity = (0.58 + rand() * 0.4).toFixed(2);
      const cols = col === cells - 1 - col ? [col] : [col, cells - 1 - col];

      for (const c of cols) {
        const bx = startX + c * (cellSize + gap);
        const by = startY + row * (cellSize + gap);
        if (shape < 0.55) {
          blocks.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${cellSize}" height="${cellSize}" rx="3" fill="${fill}" fill-opacity="${opacity}"/>`);
        } else if (shape < 0.82) {
          const midX = (bx + cellSize / 2).toFixed(1);
          const midY = (by + cellSize / 2).toFixed(1);
          blocks.push(`<polygon points="${midX},${by.toFixed(1)} ${(bx + cellSize).toFixed(1)},${midY} ${midX},${(by + cellSize).toFixed(1)} ${bx.toFixed(1)},${midY}" fill="${fill}" fill-opacity="${opacity}"/>`);
        } else {
          blocks.push(`<circle cx="${(bx + cellSize / 2).toFixed(1)}" cy="${(by + cellSize / 2).toFixed(1)}" r="${(cellSize / 2.2).toFixed(1)}" fill="none" stroke="${fill}" stroke-width="2.2" stroke-opacity="${opacity}"/>`);
        }
      }
    }
  }

  // Framing brackets around the sigil
  const frame = `
    <path d="M168 92 L168 72 L188 72 M452 72 L472 72 L472 92 M168 358 L168 378 L188 378 M452 378 L472 378 L472 358"
      fill="none" stroke="${pal.accent}" stroke-width="2" stroke-opacity="0.72" stroke-linecap="square"/>
  `;

  const displayName = escXml((cleanName || 'VIRTUAL ENTITY').slice(0, 34));
  const displayPublicId = escXml((cleanPublicId || `VID-${seed.toString(16).toUpperCase().padStart(8, '0')}`).slice(0, 36));
  const sigilHash = seed.toString(16).toUpperCase().padStart(8, '0');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480" role="img" aria-label="Virtual ID sigil for ${displayName}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${pal.bg1}"/>
      <stop offset="100%" stop-color="${pal.bg2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="47%" r="42%">
      <stop offset="0%" stop-color="${pal.accent}" stop-opacity="0.24"/>
      <stop offset="60%" stop-color="${pal.accent2}" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="${pal.bg1}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="640" height="480" fill="url(#bg)"/>
  <rect width="640" height="480" fill="url(#glow)"/>
  ${gridLines.join('\n  ')}
  <rect x="20" y="20" width="600" height="440" rx="14" fill="none" stroke="${pal.line}" stroke-width="1.4"/>
  <text x="40" y="48" fill="${pal.accent}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" letter-spacing="3">CONTENTUS · VIRTUAL ID</text>
  <text x="600" y="48" text-anchor="end" fill="${pal.ink}" fill-opacity="0.55" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" letter-spacing="2">SIGIL #${sigilHash}</text>
  ${rings.join('\n  ')}
  ${orbitNodes.join('\n  ')}
  ${frame}
  ${blocks.join('\n  ')}
  <line x1="40" y1="404" x2="600" y2="404" stroke="${pal.line}" stroke-width="1"/>
  <text x="40" y="432" fill="${pal.ink}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="19" font-weight="600">${displayName}</text>
  <text x="600" y="432" text-anchor="end" fill="${pal.accent}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" letter-spacing="1.2">${displayPublicId}</text>
</svg>`;
}

export function renderVirtualIdSvgDataUri(options = {}) {
  const svg = renderVirtualIdSvg(options);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
