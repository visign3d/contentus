// Equal cubic segment counts allow continuous interpolation between solid shapes.
// Shape sequence follows Material 3 Expressive; geometry is adapted for the web.
const TAU = Math.PI * 2;
function shapePath(radius, scaleX = 1, scaleY = 1) {
  const points = Array.from({ length: 48 }, (_, i) => {
    const angle = i * TAU / 48 - Math.PI / 2;
    const r = radius(angle);
    return [24 + Math.cos(angle) * r * scaleX, 24 + Math.sin(angle) * r * scaleY];
  });
  const format = point => point.map(n => n.toFixed(2)).join(' ');
  let path = `M${format(points[0])}`;
  for (let i = 0; i < points.length; i++) {
    const p0 = points[(i + 47) % 48], p1 = points[i], p2 = points[(i + 1) % 48], p3 = points[(i + 2) % 48];
    const a = p1.map((v, axis) => v + (p2[axis] - p0[axis]) / 6);
    const b = p2.map((v, axis) => v - (p3[axis] - p1[axis]) / 6);
    path += `C${format(a)} ${format(b)} ${format(p2)}`;
  }
  return `${path}Z`;
}
const SHAPES = [
  shapePath(a => 15.5 + 2.5 * Math.cos(10 * a)), // Soft burst
  shapePath(a => 16 + 2 * Math.cos(9 * (a + Math.PI / 2))), // Nine-sided cookie
  shapePath(a => 15.5 + 1.8 * Math.cos(5 * (a + Math.PI / 2))), // Soft pentagon
  shapePath(a => 17 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 3) + Math.pow(Math.abs(Math.sin(a)), 3), 1 / 3), 1, .65), // Pill
  shapePath(a => 15.5 + 2.5 * Math.cos(8 * a)), // Sunny
  shapePath(a => 15.5 + 2.5 * Math.cos(4 * a)), // Four-sided cookie
  shapePath(() => 18, .72, 1), // Oval
];
function ensureMorphStyles() {
  if (document.getElementById('grid-loading-morph-keyframes')) return;
  const style = document.createElement('style');
  style.id = 'grid-loading-morph-keyframes';
  style.textContent = `@keyframes gl-expressive-morph {${[...SHAPES, SHAPES[0]].map((path, i) => `${(i * 100 / 7).toFixed(4)}% {d:path('${path}');}`).join('')}}`;
  document.head.append(style);
}

// Inline SVG keeps the loading indicator available before any media downloads.
export function loadingVector() {
  return `<svg class="gl-vector" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <path class="gl-indicator" d="${SHAPES[0]}"/>
  </svg>`;
}

export function createGridLoadingIndicator() {
  ensureMorphStyles();
  const overlay = document.createElement('div');
  overlay.className = 'grid-loading-cover';
  overlay.setAttribute('role', 'status');
  overlay.innerHTML = `${loadingVector()}<span class="gl-label">Loading contents</span>`;
  return overlay;
}

export function watchGridImages(root) {
  ensureMorphStyles();
  for (const tile of root.querySelectorAll('.grid-item')) {
    const pending = [...tile.querySelectorAll('img')].filter(image => !image.complete);
    if (!pending.length) continue;
    const indicator = document.createElement('div');
    indicator.className = 'grid-tile-loading';
    indicator.setAttribute('aria-hidden', 'true');
    indicator.innerHTML = loadingVector();
    tile.append(indicator);
    tile.setAttribute('aria-busy', 'true');
    const remaining = new Set(pending);
    for (const image of pending) {
      const finish = () => {
        // Existing inline handlers may start a fallback image on the first error.
        if (!image.complete) return;
        image.removeEventListener('load', finish);
        image.removeEventListener('error', onError);
        remaining.delete(image);
        if (!remaining.size) { indicator.remove(); tile.removeAttribute('aria-busy'); }
      };
      const onError = () => queueMicrotask(finish);
      image.addEventListener('load', finish);
      image.addEventListener('error', onError);
      // Handles a cache hit between inspection and event registration.
      finish();
    }
  }
}
