import { createGridModeController } from './gridMode.js?v=20261216-grid3';

const OFFLINE_STATE_KEY = 'contentus_app_offline_state_v1';
const FILTERS_STORAGE_KEY = 'contentus_app_filters_v2';
const USER_AVATAR_KEY_PREFIX = 'contentus_app_user_avatar_';
const DEFAULT_AVATAR_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"></path><circle cx="12" cy="8" r="4"></circle></svg>`;

let state = null;
let pendingAvatarDataUrl = '';

// Multi-select combinable Content Filters state
let keepFiltersOn = true; // Master ON/OFF switch — preserves combinations when turned OFF
let selectedDomains = new Set(); // empty = All Domains
let selectedCategories = new Set(); // empty = All Item Categories
let selectedTypes = new Set(); // empty = All Content Types
let searchText = '';
let savedOnly = false;
let sortBy = 'recommended';
let searchDebounceTimer = null;

const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

function isSafeAvatarSrc(url) {
  const str = String(url || '').trim();
  return /^https?:\/\//i.test(str) || /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(str);
}

function loadPersistedFilters() {
  try {
    const raw = localStorage.getItem(FILTERS_STORAGE_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (typeof p.keepFiltersOn === 'boolean') keepFiltersOn = p.keepFiltersOn;
    if (Array.isArray(p.domains)) selectedDomains = new Set(p.domains.filter(Boolean));
    if (Array.isArray(p.categories)) selectedCategories = new Set(p.categories.filter(Boolean));
    if (Array.isArray(p.types)) selectedTypes = new Set(p.types.filter(Boolean));
    if (typeof p.search === 'string') searchText = p.search;
    if (typeof p.savedOnly === 'boolean') savedOnly = p.savedOnly;
    if (['recommended', 'newest', 'quality', 'popular'].includes(p.sortBy)) sortBy = p.sortBy;
  } catch {
    // ignore corrupt storage
  }
}

function persistFiltersLocal() {
  try {
    localStorage.setItem(
      FILTERS_STORAGE_KEY,
      JSON.stringify({
        keepFiltersOn,
        domains: [...selectedDomains],
        categories: [...selectedCategories],
        types: [...selectedTypes],
        search: searchText,
        savedOnly,
        sortBy,
      })
    );
  } catch {
    // ignore quota errors
  }
}

function updateOfflineIndicator(usingCacheFallback = false) {
  const pill = $('#offlineStatusPill');
  if (!pill) return;
  pill.classList.toggle('hidden', !(navigator.onLine === false || usingCacheFallback));
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
}

function requestImagePrecache(urls = []) {
  const valid = [...new Set(urls.filter((u) => typeof u === 'string' && (/^https?:\/\//i.test(u) || u.startsWith('/'))))];
  if (!valid.length || !('serviceWorker' in navigator)) return;
  const send = (w) => {
    try { w?.postMessage({ type: 'CACHE_IMAGES', urls: valid }); } catch {}
  };
  if (navigator.serviceWorker.controller) send(navigator.serviceWorker.controller);
  else navigator.serviceWorker.ready.then((reg) => send(reg.active)).catch(() => {});
}

function precacheStateImages(curState) {
  if (!curState?.contents) return;
  const urls = [];
  for (const c of curState.contents) {
    const p = c.payload || {};
    for (const candidate of [p.localImageUrl, p.imageUrl, p.thumbnailUrl, c.type === 'image_url' ? c.sourceUrl : null]) {
      if (candidate && (/^https?:\/\//i.test(candidate) || candidate.startsWith('/'))) urls.push(candidate);
    }
  }
  const u = curState?.auth?.authenticated ? curState.auth.user : null;
  const savedAvatar = u ? getSavedUserAvatar(u) : '';
  if (savedAvatar && /^https?:\/\//i.test(savedAvatar)) urls.push(savedAvatar);
  requestImagePrecache(urls);
}

function getSavedUserAvatar(user) {
  if (!user?.id) return '';
  try {
    return localStorage.getItem(`${USER_AVATAR_KEY_PREFIX}${user.id}`) || user.avatarUrl || '';
  } catch {
    return user.avatarUrl || '';
  }
}

function setSavedUserAvatar(user, value) {
  if (!user?.id) return;
  try {
    if (value) localStorage.setItem(`${USER_AVATAR_KEY_PREFIX}${user.id}`, value);
    else localStorage.removeItem(`${USER_AVATAR_KEY_PREFIX}${user.id}`);
  } catch {}
}

function resizeImageToAvatarDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format'));
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - minSide) / 2, (img.height - minSide) / 2, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function toggleProfilePopover(forceOpen = null) {
  const pop = $('#userProfilePopover');
  const btn = $('#btnUserAvatar');
  if (!pop || !btn) return;
  const open = forceOpen !== null ? forceOpen : pop.classList.contains('hidden');
  pop.classList.toggle('hidden', !open);
  btn.setAttribute('aria-expanded', String(open));
}

function toggleFiltersPopover(forceOpen = null) {
  const pop = $('#contentFiltersPopover');
  const btn = $('#btnContentFilters');
  if (!pop || !btn) return;
  const open = forceOpen !== null ? forceOpen : pop.classList.contains('hidden');
  pop.classList.toggle('hidden', !open);
  btn.setAttribute('aria-expanded', String(open));
  btn.classList.toggle('active', open);
  if (open) renderFiltersPopover();
}

async function api(path, body) {
  const res = await fetch(
    path,
    body
      ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { credentials: 'same-origin' }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(window._t);
  window._t = setTimeout(() => el.classList.add('hidden'), 3400);
}

function openLightbox(src, caption = '') {
  $('#lightboxImg').src = src;
  $('#lightboxCaption').textContent = caption;
  $('#lightbox').classList.remove('hidden');
}

function activeUser() {
  if (state?.auth?.authenticated && state.auth.user) {
    return state.auth.user;
  }
  return state?.users?.find((u) => u.id === state.meta?.activeUserId) || state?.users?.[0] || null;
}

function domainById(id) {
  return state?.domains?.find((d) => d.id === id);
}

function extractCategory(c) {
  return String(c?.payload?.category || '').trim();
}

function getAllCategories() {
  if (!state?.contents) return [];
  const counts = new Map();
  for (const c of state.contents) {
    const cat = extractCategory(c);
    if (cat) counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function activeFilterCount() {
  let count = selectedDomains.size + selectedCategories.size + selectedTypes.size;
  if (searchText.trim()) count++;
  if (savedOnly) count++;
  if (sortBy !== 'recommended') count++;
  return count;
}

function buildFilterSummary() {
  const parts = [];
  for (const id of selectedDomains) parts.push(domainById(id)?.name || id);
  for (const cat of selectedCategories) parts.push(cat);
  for (const t of selectedTypes) parts.push(state?.contentTypeMeta?.[t]?.label || t);
  if (savedOnly) parts.push('SAVED');
  if (searchText.trim()) parts.push(`"${searchText.trim()}"`);
  if (sortBy !== 'recommended') parts.push(sortBy.toUpperCase());
  return parts.length ? parts.join(' + ').toUpperCase() : 'CONTENTUS FILTERED';
}

function getFilteredContents({ ignorePause = false } = {}) {
  if (!state?.contents) return [];
  const user = activeUser();
  const recMap = new Map((state.personalizedRecommendations || []).map((r) => [r.contentId, r]));

  if (!keepFiltersOn && !ignorePause) {
    return [...state.contents].sort(
      (a, b) => (recMap.get(b.id)?.matchScore ?? 0) - (recMap.get(a.id)?.matchScore ?? 0)
    );
  }

  const q = searchText.trim().toLowerCase();
  const filtered = state.contents.filter((c) => {
    if (selectedDomains.size > 0 && !selectedDomains.has(c.domainId)) return false;
    if (selectedCategories.size > 0 && !selectedCategories.has(extractCategory(c))) return false;
    if (selectedTypes.size > 0 && !selectedTypes.has(c.type)) return false;
    if (savedOnly && user && !(user.savedContentIds || []).includes(c.id)) return false;
    if (q) {
      const hay = `${c.title} ${c.summary} ${(c.tags || []).join(' ')} ${JSON.stringify(c.payload || {})}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sortBy === 'recommended') {
    filtered.sort((a, b) => (recMap.get(b.id)?.matchScore ?? 0) - (recMap.get(a.id)?.matchScore ?? 0));
  } else if (sortBy === 'quality') {
    filtered.sort((a, b) => (b.qualityScore ?? 0) - (a.qualityScore ?? 0));
  } else if (sortBy === 'popular') {
    filtered.sort((a, b) => (b.metrics.likes + b.metrics.saves * 2) - (a.metrics.likes + a.metrics.saves * 2));
  } else {
    filtered.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
  return filtered;
}

const gridController = createGridModeController({
  getState: () => state,
  getActiveUser: activeUser,
  getFilteredContents: () => getFilteredContents(),
  domainById,
  api,
  toast,
  onStateUpdated: (nextState) => {
    if (nextState) state = nextState;
  },
  onOpenLightbox: openLightbox,
});

function renderActiveChips() {
  const wrap = $('#cfActiveChips');
  if (!wrap) return;
  const chips = [];
  for (const id of selectedDomains) {
    chips.push(`<button type="button" class="cf-chip" data-cf-remove="dom:${esc(id)}">${esc(domainById(id)?.name || id)} ✕</button>`);
  }
  for (const cat of selectedCategories) {
    chips.push(`<button type="button" class="cf-chip" data-cf-remove="cat:${esc(cat)}">${esc(cat)} ✕</button>`);
  }
  for (const t of selectedTypes) {
    const label = state?.contentTypeMeta?.[t]?.label || t;
    chips.push(`<button type="button" class="cf-chip" data-cf-remove="type:${esc(t)}">${esc(label)} ✕</button>`);
  }
  if (savedOnly) {
    chips.push(`<button type="button" class="cf-chip" data-cf-remove="saved">Saved Only ✕</button>`);
  }
  if (searchText.trim()) {
    chips.push(`<button type="button" class="cf-chip" data-cf-remove="search">"${esc(searchText.trim())}" ✕</button>`);
  }
  if (sortBy !== 'recommended') {
    chips.push(`<button type="button" class="cf-chip" data-cf-remove="sort">Sort: ${esc(sortBy)} ✕</button>`);
  }
  wrap.classList.toggle('hidden', chips.length === 0);
  wrap.innerHTML = chips.join('');
}

function renderFiltersPopover() {
  const btn = $('#btnContentFilters');
  const badge = $('#cfBadge');
  const keepBtn = $('#btnCfKeepToggle');
  const keepLbl = $('#cfKeepLabel');
  const activeCount = activeFilterCount();

  btn?.classList.toggle('has-filters', activeCount > 0 && keepFiltersOn);
  btn?.classList.toggle('filters-paused', activeCount > 0 && !keepFiltersOn);
  if (badge) {
    badge.textContent = String(activeCount);
    badge.classList.toggle('hidden', activeCount === 0);
  }
  if (keepBtn) {
    keepBtn.classList.toggle('active', keepFiltersOn);
    keepBtn.setAttribute('aria-pressed', String(keepFiltersOn));
  }
  if (keepLbl) {
    keepLbl.textContent = keepFiltersOn ? 'Filters: ON' : 'Filters: OFF';
  }

  renderActiveChips();
  if (!state) return;

  const filtered = getFilteredContents({ ignorePause: true });
  const matchEl = $('#cfMatchCount');
  if (matchEl) {
    if (activeCount > 0 && !keepFiltersOn) {
      matchEl.textContent = `Paused (${filtered.length} match — toggle ON to apply)`;
    } else if (activeCount > 0) {
      matchEl.textContent = `Active · ${filtered.length} of ${state.contents.length} items match`;
    } else {
      matchEl.textContent = `${state.contents.length} items across ${state.domains.length} domains`;
    }
  }

  if ($('#cfSortSelect')) $('#cfSortSelect').value = sortBy;
  if ($('#cfSearchInput') && document.activeElement !== $('#cfSearchInput')) {
    $('#cfSearchInput').value = searchText;
  }
  if ($('#cfSavedOnly')) $('#cfSavedOnly').checked = savedOnly;

  const domWrap = $('#cfDomainPills');
  if (domWrap) {
    domWrap.innerHTML =
      `<button type="button" class="cf-pill ${selectedDomains.size === 0 ? 'active' : ''}" data-cf-dom="all">All (${state.contents.length})</button>` +
      (state.domains || [])
        .map((d) => {
          const cnt = state.contents.filter((c) => c.domainId === d.id).length;
          return `<button type="button" class="cf-pill ${selectedDomains.has(d.id) ? 'active' : ''}" data-cf-dom="${esc(d.id)}">${esc(d.name)} (${cnt})</button>`;
        })
        .join('');
  }

  const catSection = $('#cfCategorySection');
  const catWrap = $('#cfCategoryPills');
  const categories = getAllCategories();
  if (catSection) catSection.classList.toggle('hidden', categories.length === 0);
  if (catWrap && categories.length) {
    catWrap.innerHTML =
      `<button type="button" class="cf-pill ${selectedCategories.size === 0 ? 'active' : ''}" data-cf-cat="all">All Categories</button>` +
      categories
        .map(
          ([cat, cnt]) =>
            `<button type="button" class="cf-pill ${selectedCategories.has(cat) ? 'active' : ''}" data-cf-cat="${esc(cat)}">${esc(cat)} (${cnt})</button>`
        )
        .join('');
  }

  const typeWrap = $('#cfTypePills');
  if (typeWrap) {
    typeWrap.innerHTML =
      `<button type="button" class="cf-pill ${selectedTypes.size === 0 ? 'active' : ''}" data-cf-type="all">All Types</button>` +
      (state.contentTypes || [])
        .map((t) => {
          const m = state.contentTypeMeta?.[t] || { icon: '•', label: t };
          return `<button type="button" class="cf-pill ${selectedTypes.has(t) ? 'active' : ''}" data-cf-type="${esc(t)}">${m.icon} ${esc(m.label)}</button>`;
        })
        .join('');
  }
}

function applyFiltersToGrid() {
  persistFiltersLocal();
  const count = activeFilterCount();
  const isFiltered = keepFiltersOn && count > 0;
  const filtered = getFilteredContents();
  renderFiltersPopover();
  gridController.applyFilteredContents(filtered, {
    filterSummary: buildFilterSummary(),
    isFiltered,
  });
}

function setKeepFilters(on) {
  keepFiltersOn = Boolean(on);
  applyFiltersToGrid();
  if (activeFilterCount() > 0) {
    toast(keepFiltersOn ? `Filters ON (${activeFilterCount()} active)` : 'Filters paused — combination saved');
  }
}

function resetAllFilters() {
  selectedDomains.clear();
  selectedCategories.clear();
  selectedTypes.clear();
  searchText = '';
  savedOnly = false;
  sortBy = 'recommended';
  keepFiltersOn = true;
  applyFiltersToGrid();
  toast('Cleared all content filters');
}

function renderAvatarInto(containerEl, user) {
  if (!containerEl) return;
  if (!user) {
    containerEl.innerHTML = DEFAULT_AVATAR_SVG;
    return;
  }
  const initials = (user.displayName || user.username || 'U').trim().slice(0, 2).toUpperCase();
  const savedUrl = getSavedUserAvatar(user);
  if (isSafeAvatarSrc(savedUrl)) {
    containerEl.innerHTML = '';
    const img = document.createElement('img');
    img.src = savedUrl;
    img.alt = user.displayName || user.username || 'User avatar';
    img.onerror = () => { containerEl.textContent = initials; };
    containerEl.appendChild(img);
  } else {
    containerEl.textContent = initials;
  }
}

function renderAuthBar() {
  const user = state?.auth?.authenticated && state.auth.user ? state.auth.user : null;
  const avatarBtn = $('#btnUserAvatar');
  const statusDot = $('#avatarStatusDot');

  renderAvatarInto($('#avatarVisual'), user);
  avatarBtn?.classList.toggle('logged-in', Boolean(user));
  statusDot?.classList.toggle('hidden', !user);

  if (user) {
    if (avatarBtn) avatarBtn.title = `${user.displayName} (@${user.username})`;
    renderAvatarInto($('#upAvatar'), user);
    if ($('#upName')) $('#upName').textContent = user.displayName || user.username;
    if ($('#upEmail')) $('#upEmail').textContent = user.email || `@${user.username}`;
    const saved = getSavedUserAvatar(user);
    if ($('#upAvatarUrl')) $('#upAvatarUrl').value = /^https?:\/\//i.test(saved) ? saved : '';
  } else {
    if (avatarBtn) avatarBtn.title = 'Sign in';
    toggleProfilePopover(false);
  }
}

function render() {
  renderAuthBar();
  renderFiltersPopover();
  gridController.render();
}

async function load() {
  loadPersistedFilters();
  updateOfflineIndicator(false);
  // Render starter grid immediately for instant visual paint
  gridController.render();
  renderFiltersPopover();

  try {
    state = await api('/api/state');
    try { localStorage.setItem(OFFLINE_STATE_KEY, JSON.stringify(state)); } catch {}
    updateOfflineIndicator(false);
  } catch {
    try {
      const cached = localStorage.getItem(OFFLINE_STATE_KEY);
      if (cached) {
        state = JSON.parse(cached);
        updateOfflineIndicator(true);
      }
    } catch {}
  }
  if (!state) return;

  // Prune any stale domain IDs no longer present in state
  const validDomainIds = new Set((state.domains || []).map((d) => d.id));
  for (const id of [...selectedDomains]) {
    if (!validDomainIds.has(id)) selectedDomains.delete(id);
  }

  gridController.resetForUser();
  render();
  if (keepFiltersOn && activeFilterCount() > 0) {
    applyFiltersToGrid();
  }
  precacheStateImages(state);
}

async function refreshFromSupabase() {
  const btn = $('#btnRefreshAppBar');
  btn?.classList.add('spinning');
  if (btn) btn.disabled = true;
  try {
    const res = await api('/api/supabase/load', {});
    state = res.state;
    try { localStorage.setItem(OFFLINE_STATE_KEY, JSON.stringify(state)); } catch {}
    updateOfflineIndicator(false);
    if (keepFiltersOn && activeFilterCount() > 0) applyFiltersToGrid();
    else render();
    precacheStateImages(state);
    toast(
      res.report?.error
        ? `Supabase: ${res.report.error} (showing cache)`
        : `Refreshed ${res.report?.pulledDomains ?? state.domains.length} domains & ${res.report?.pulledContents ?? state.contents.length} items ✓`
    );
  } catch (err) {
    updateOfflineIndicator(true);
    toast(`Offline / refresh failed: ${err.message}`);
  } finally {
    setTimeout(() => {
      btn?.classList.remove('spinning');
      if (btn) btn.disabled = false;
    }, 320);
  }
}

// Content Filters events (multi-select stacking + Keep Filters ON/OFF)
$('#contentFiltersPopover')?.addEventListener('click', (e) => e.stopPropagation());
$('#btnContentFilters')?.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleFiltersPopover();
});
$('#btnCfClose')?.addEventListener('click', () => toggleFiltersPopover(false));

$('#btnCfKeepToggle')?.addEventListener('click', () => setKeepFilters(!keepFiltersOn));

$('#cfActiveChips')?.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-cf-remove]');
  if (!chip) return;
  const spec = chip.dataset.cfRemove;
  if (spec.startsWith('dom:')) selectedDomains.delete(spec.slice(4));
  else if (spec.startsWith('cat:')) selectedCategories.delete(spec.slice(4));
  else if (spec.startsWith('type:')) selectedTypes.delete(spec.slice(5));
  else if (spec === 'saved') savedOnly = false;
  else if (spec === 'search') searchText = '';
  else if (spec === 'sort') sortBy = 'recommended';
  applyFiltersToGrid();
});

$('#cfDomainPills')?.addEventListener('click', (e) => {
  const pill = e.target.closest('[data-cf-dom]');
  if (!pill) return;
  const id = pill.dataset.cfDom;
  if (id === 'all') {
    selectedDomains.clear();
  } else if (selectedDomains.has(id)) {
    selectedDomains.delete(id);
  } else {
    selectedDomains.add(id);
  }
  applyFiltersToGrid();
});

$('#cfCategoryPills')?.addEventListener('click', (e) => {
  const pill = e.target.closest('[data-cf-cat]');
  if (!pill) return;
  const cat = pill.dataset.cfCat;
  if (cat === 'all') {
    selectedCategories.clear();
  } else if (selectedCategories.has(cat)) {
    selectedCategories.delete(cat);
  } else {
    selectedCategories.add(cat);
  }
  applyFiltersToGrid();
});

$('#cfTypePills')?.addEventListener('click', (e) => {
  const pill = e.target.closest('[data-cf-type]');
  if (!pill) return;
  const t = pill.dataset.cfType;
  if (t === 'all') {
    selectedTypes.clear();
  } else if (selectedTypes.has(t)) {
    selectedTypes.delete(t);
  } else {
    selectedTypes.add(t);
  }
  applyFiltersToGrid();
});

$('#cfSortSelect')?.addEventListener('change', (e) => {
  sortBy = e.target.value;
  applyFiltersToGrid();
});

$('#cfSearchInput')?.addEventListener('input', (e) => {
  searchText = e.target.value;
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => applyFiltersToGrid(), 150);
});

$('#cfSavedOnly')?.addEventListener('change', (e) => {
  savedOnly = Boolean(e.target.checked);
  applyFiltersToGrid();
});

$('#btnCfReset')?.addEventListener('click', resetAllFilters);

$('#btnCfSave')?.addEventListener('click', async () => {
  persistFiltersLocal();
  try {
    const firstDomain = selectedDomains.size === 1 ? [...selectedDomains][0] : 'all';
    const firstType = selectedTypes.size === 1 ? [...selectedTypes][0] : 'all';
    const res = await api('/api/users/filters', {
      filterSettings: {
        domainId: firstDomain,
        domainIds: [...selectedDomains],
        categories: [...selectedCategories],
        type: firstType,
        types: [...selectedTypes],
        savedOnly,
        sortBy,
        search: searchText,
        keepFiltersOn,
      },
    });
    state = res.state;
    toast(`Saved filter combination for ${res.user.displayName} ✓`);
  } catch (err) {
    toast(`Saved locally (cloud sync skipped: ${err.message})`);
  }
});

// Expose programmatic Filter Combination API
window.contentusFilters = {
  setKeepFilters,
  toggleKeepFilters: () => setKeepFilters(!keepFiltersOn),
  toggleDomain(id) {
    if (id === 'all') selectedDomains.clear();
    else if (selectedDomains.has(id)) selectedDomains.delete(id);
    else selectedDomains.add(id);
    applyFiltersToGrid();
  },
  toggleCategory(cat) {
    if (cat === 'all') selectedCategories.clear();
    else if (selectedCategories.has(cat)) selectedCategories.delete(cat);
    else selectedCategories.add(cat);
    applyFiltersToGrid();
  },
  toggleType(type) {
    if (type === 'all') selectedTypes.clear();
    else if (selectedTypes.has(type)) selectedTypes.delete(type);
    else selectedTypes.add(type);
    applyFiltersToGrid();
  },
  setFilters(cfg = {}) {
    if (typeof cfg.keepFiltersOn === 'boolean') keepFiltersOn = cfg.keepFiltersOn;
    if (Array.isArray(cfg.domains)) selectedDomains = new Set(cfg.domains);
    if (Array.isArray(cfg.categories)) selectedCategories = new Set(cfg.categories);
    if (Array.isArray(cfg.types)) selectedTypes = new Set(cfg.types);
    if (typeof cfg.search === 'string') searchText = cfg.search;
    if (typeof cfg.savedOnly === 'boolean') savedOnly = cfg.savedOnly;
    if (typeof cfg.sortBy === 'string') sortBy = cfg.sortBy;
    applyFiltersToGrid();
  },
  resetFilters: resetAllFilters,
  getFilterState: () => ({
    keepFiltersOn,
    domains: [...selectedDomains],
    categories: [...selectedCategories],
    types: [...selectedTypes],
    search: searchText,
    savedOnly,
    sortBy,
    activeCount: activeFilterCount(),
  }),
};

// App Bar Refresh + User Avatar
$('#btnRefreshAppBar')?.addEventListener('click', refreshFromSupabase);

$('#btnUserAvatar')?.addEventListener('click', (e) => {
  e.stopPropagation();
  const isAuthed = Boolean(state?.auth?.authenticated && state.auth.user);
  if (!isAuthed) openAuthModal('login');
  else toggleProfilePopover();
});

$('#upAvatarFile')?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) { pendingAvatarDataUrl = ''; return; }
  try {
    pendingAvatarDataUrl = await resizeImageToAvatarDataUrl(file);
    toast('Avatar image ready — click Save Avatar');
  } catch (err) {
    pendingAvatarDataUrl = '';
    toast(err.message);
  }
});

$('#userAvatarForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const user = state?.auth?.authenticated ? state.auth.user : null;
  if (!user) return;
  const urlVal = $('#upAvatarUrl')?.value.trim() || '';
  const next = pendingAvatarDataUrl || urlVal;
  if (next && !isSafeAvatarSrc(next)) {
    toast('Enter a valid http(s) image URL or upload an image');
    return;
  }
  setSavedUserAvatar(user, next);
  if (next && /^https?:\/\//i.test(next)) requestImagePrecache([next]);
  pendingAvatarDataUrl = '';
  if ($('#upAvatarFile')) $('#upAvatarFile').value = '';
  renderAuthBar();
  toast('Saved user avatar ✓');
});

window.addEventListener('online', () => {
  updateOfflineIndicator(false);
  refreshFromSupabase();
});
window.addEventListener('offline', () => updateOfflineIndicator(true));

document.addEventListener('click', (e) => {
  if (!e.target.closest('.avatar-menu-anchor')) toggleProfilePopover(false);
  if (!e.target.closest('.cf-anchor')) toggleFiltersPopover(false);
});
document.addEventListener('keydown', (e) => {
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  const editorOpen = !$('#gridEditorModal')?.classList.contains('hidden');
  if (e.key === 'Escape') {
    toggleProfilePopover(false);
    toggleFiltersPopover(false);
    $('#lightbox')?.classList.add('hidden');
    $('#authModal')?.classList.add('hidden');
  } else if (!typing && !editorOpen && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    toggleFiltersPopover();
  }
});

function openAuthModal(tab = 'login') {
  $('#authBanner').classList.add('hidden');
  $('#authBanner').classList.remove('success');
  const isReg = tab === 'register';
  $('#tabLogin').classList.toggle('active', !isReg);
  $('#tabRegister').classList.toggle('active', isReg);
  $('#loginForm').classList.toggle('hidden', isReg);
  $('#registerForm').classList.toggle('hidden', !isReg);
  $('#authModal').classList.remove('hidden');
}

function showAuthBanner(msg, isSuccess = false) {
  const b = $('#authBanner');
  b.textContent = msg;
  b.classList.toggle('success', isSuccess);
  b.classList.remove('hidden');
}

$('#tabLogin')?.addEventListener('click', () => openAuthModal('login'));
$('#tabRegister')?.addEventListener('click', () => openAuthModal('register'));
$('#btnCloseAuthModal')?.addEventListener('click', () => $('#authModal').classList.add('hidden'));
$('#authModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'authModal' || e.target.closest('[data-close-auth]')) {
    $('#authModal').classList.add('hidden');
  }
});

$('#authBar')?.addEventListener('click', async (e) => {
  if (e.target.id === 'btnLogout') {
    const res = await api('/api/auth/logout', {});
    state = res.state;
    gridController.resetForUser();
    gridController.setWidgetMode('view');
    render();
    toast('Signed out');
  }
});

$('#loginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('#btnSubmitLogin');
  btn.disabled = true;
  $('#authBanner').classList.add('hidden');
  try {
    const fd = new FormData(e.target);
    const res = await api('/api/auth/login', Object.fromEntries(fd.entries()));
    state = res.state;
    e.target.reset();
    $('#authModal').classList.add('hidden');
    gridController.resetForUser();
    render();
    toast(`Welcome back, ${res.user.displayName}!`);
  } catch (err) {
    showAuthBanner(err.message);
  } finally {
    btn.disabled = false;
  }
});

$('#registerForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const raw = Object.fromEntries(fd.entries());
  if (raw.password !== raw.confirmPassword) {
    showAuthBanner('Passwords do not match.');
    return;
  }
  const btn = $('#btnSubmitRegister');
  btn.disabled = true;
  $('#authBanner').classList.add('hidden');
  try {
    const res = await api('/api/auth/register', {
      displayName: raw.displayName,
      username: raw.username,
      email: raw.email,
      password: raw.password,
      bio: raw.bio,
    });
    if (res.emailConfirmationRequired) {
      e.target.reset();
      showAuthBanner(res.message, true);
      return;
    }
    state = res.state;
    e.target.reset();
    $('#authModal').classList.add('hidden');
    gridController.resetForUser();
    render();
    toast(`Account registered! Signed in as ${res.user.displayName}`);
  } catch (err) {
    showAuthBanner(err.message);
  } finally {
    btn.disabled = false;
  }
});

// Delegated interactions for Contentus Library tiles (like / save)
document.addEventListener('click', async (e) => {
  const actBtn = e.target.closest('[data-act]');
  if (actBtn) {
    try {
      const res = await api('/api/contents/interact', {
        contentId: actBtn.dataset.id,
        action: actBtn.dataset.act,
      });
      state = res.state;
      render();
    } catch (err) {
      toast(err.message);
    }
  }
});

$('#btnCloseLightbox')?.addEventListener('click', () => $('#lightbox').classList.add('hidden'));
$('#lightbox')?.addEventListener('click', (e) => {
  if (e.target.id === 'lightbox') $('#lightbox').classList.add('hidden');
});

registerServiceWorker();
load();
