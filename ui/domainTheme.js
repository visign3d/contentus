/**
 * Canonical Domain Identity Registry — Unique Icon & Color for Every Domain
 * Used across Grid Cards, Details Panel, Command Line Suggestions, and Content Filters.
 */

export const DOMAIN_THEMES = {
  dom_artwork:             { icon: 'frame',    color: '#e94e24' }, // Signal Vermilion
  dom_cities_travel:       { icon: 'compass',  color: '#2563eb' }, // Ocean Cobalt
  dom_cognitive_framework: { icon: 'neural',   color: '#6366f1' }, // Royal Indigo
  dom_cognitive_test:      { icon: 'gauge',    color: '#10b981' }, // Diagnostic Emerald
  dom_current_news:        { icon: 'signal',   color: '#dc2626' }, // Broadcast Crimson
  dom_food:                { icon: 'bowl',     color: '#d97706' }, // Saffron Amber
  dom_items:               { icon: 'cube',     color: '#c2410c' }, // Terracotta Ochre
  dom_linear_type_theory:  { icon: 'lollipop', color: '#0d9488' }, // Electric Teal
  dom_model_theory:        { icon: 'lattice',  color: '#7c3aed' }, // Deep Violet
  dom_movies:              { icon: 'film',     color: '#db2777' }, // Cinema Magenta
  dom_quantum_gardening:   { icon: 'sprout',   color: '#16a34a' }, // Bio Emerald
  dom_robotics:            { icon: 'robot',    color: '#0ea5e9' }, // Actuator Cyan
  dom_samaversum:          { icon: 'oculus',   color: '#b45309' }, // Archival Gold
  dom_type_theory:         { icon: 'lambda',   color: '#0284c7' }, // Sapphire Blue
  dom_virtual_city:        { icon: 'hex_city', color: '#0891b2' }, // Maritime Cyan
};

const ICON_PATHS = {
  // Artwork — Framed Gallery Plate
  frame: `<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="6.5" y="6.5" width="11" height="11" rx="1"/><circle cx="10" cy="10" r="1.4" fill="currentColor" stroke="none"/><path d="M6.5 15.5l3-3 2.5 2 2-2 3.5 3"/>`,
  // Cities & Travel — Compass Rose
  compass: `<circle cx="12" cy="12" r="9"/><polygon points="15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2"/>`,
  // Cognitive Framework — Neural Loop Node
  neural: `<circle cx="12" cy="5.5" r="2.3"/><circle cx="6" cy="17" r="2.3"/><circle cx="18" cy="17" r="2.3"/><path d="M10.7 7.5 7.3 15"/><path d="M13.3 7.5 16.7 15"/><path d="M8.3 17h7.4"/>`,
  // Cognitive Test — Diagnostic Gauge Dial
  gauge: `<path d="M4.5 16.5a8.5 8.5 0 1 1 15 0"/><path d="M12 14l4-4.5"/><circle cx="12" cy="14" r="1.8"/><line x1="7" y1="19" x2="17" y2="19"/>`,
  // Current News — Signal Pulse
  signal: `<path d="M4.9 19.1A10 10 0 0 1 4.9 4.9"/><path d="M19.1 4.9a10 10 0 0 1 0 14.2"/><path d="M7.8 16.2a6 6 0 0 1 0-8.4"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/>`,
  // Food — Botanical Bowl
  bowl: `<path d="M3 12h18a8 8 0 0 1-16 0Z"/><path d="M8 20h8"/><path d="M12 12V6c0-2 2-3.5 4.5-3.5 0 2.5-1.5 4.5-4.5 4.5"/>`,
  // Items — Isometric Specimen Cube
  cube: `<path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z"/><path d="M12 12 4 7.5"/><path d="M12 12l8-4.5"/><path d="M12 12v9"/>`,
  // Linear Type Theory — Linear Implication Lollipop (⊸)
  lollipop: `<line x1="3" y1="12" x2="15" y2="12"/><circle cx="18" cy="12" r="3"/><line x1="7" y1="8" x2="7" y2="16"/>`,
  // Model Theory — Structure Lattice
  lattice: `<polygon points="12 3 20 12 12 21 4 12 12 3"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="4" y1="12" x2="20" y2="12"/>`,
  // Movies — Film Frame
  film: `<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="4" x2="7" y2="20"/><line x1="17" y1="4" x2="17" y2="20"/><line x1="3" y1="9" x2="7" y2="9"/><line x1="3" y1="15" x2="7" y2="15"/><line x1="17" y1="9" x2="21" y2="9"/><line x1="17" y1="15" x2="21" y2="15"/>`,
  // Quantum Gardening — Orbital Sprout
  sprout: `<path d="M12 21v-9"/><path d="M12 12C12 7.5 15.5 5 20 5c0 4.5-2.5 7-8 7Z"/><path d="M12 14C12 10 8.5 8 4 8c0 4 2.5 6 8 6Z"/><circle cx="12" cy="5" r="1.4" fill="currentColor" stroke="none"/>`,
  // Robotics — Articulated Actuator Visor
  robot: `<rect x="4" y="7" width="16" height="12" rx="3"/><line x1="12" y1="3" x2="12" y2="7"/><circle cx="12" cy="3" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="13" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="13" r="1.4" fill="currentColor" stroke="none"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/>`,
  // Samaversum — Oculus Portal
  oculus: `<path d="M2.5 12s3.8-6.5 9.5-6.5S21.5 12 21.5 12s-3.8 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/>`,
  // Type Theory — Lambda Proof (λ)
  lambda: `<path d="M6 4h3.2l6.8 16h2"/><path d="M11.6 11.4 6 20"/>`,
  // Virtual City — Hex Archipelago
  hex_city: `<polygon points="12 2.5 19.8 7 19.8 17 12 21.5 4.2 17 4.2 7 12 2.5"/><path d="M9 15v-4.5l3-2 3 2V15"/><line x1="7" y1="15" x2="17" y2="15"/>`,
};

const FALLBACK_COLORS = ['#0f766e', '#4f46e5', '#be123c', '#a16207', '#1d4ed8', '#6d28d9', '#15803d', '#c2410c'];
const FALLBACK_ICONS = Object.keys(ICON_PATHS);

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getDomainTheme(domainIdOrObj) {
  if (!domainIdOrObj) return { icon: 'cube', color: '#18181b' };
  const isObj = typeof domainIdOrObj === 'object';
  const id = isObj ? domainIdOrObj.id : String(domainIdOrObj);
  const preset = DOMAIN_THEMES[id];
  const color = (isObj && domainIdOrObj.color) || preset?.color || FALLBACK_COLORS[hashStr(id) % FALLBACK_COLORS.length];
  const icon = (isObj && domainIdOrObj.icon && ICON_PATHS[domainIdOrObj.icon] ? domainIdOrObj.icon : null)
    || preset?.icon
    || FALLBACK_ICONS[hashStr(id) % FALLBACK_ICONS.length];
  return { icon, color };
}

export function renderDomainIconSvg(iconKey, size = 13, extraClass = '') {
  const paths = ICON_PATHS[iconKey] || ICON_PATHS.cube;
  const cls = extraClass ? ` class="dom-icon-svg ${extraClass}"` : ' class="dom-icon-svg"';
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}
