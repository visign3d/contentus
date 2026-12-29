import { createGridModeController } from './gridMode.js?v=20261222-hover1';
import { createCommandSystem } from './commandSystem.js?v=20261224-lang1';
import { applyVisualizerTranslations, getLanguage, localizeState, setLanguage, t as i18nT } from './i18n.js?v=20261224-lang1';
import { createGamepadController } from './gamepadController.js?v=20261219-gp3';
import { getDomainTheme, renderDomainIconSvg } from './domainTheme.js?v=20261217-dt1';
import { createContentPlayer } from './contentPlayer.js?v=20261219-player8';
import { createGridLoadingIndicator } from './gridLoading.js?v=20261219-loading3';
import { primaryContentImage } from './contentImages.js';

const OFFLINE_STATE_KEY = 'contentus_app_offline_state_v1';
const FILTERS_STORAGE_KEY = 'contentus_app_filters_v2';
const LAST_USER_KEY = 'contentus_app_last_user_v1';
const USER_AVATAR_KEY_PREFIX = 'contentus_app_user_avatar_';
const DEFAULT_AVATAR_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"></path><circle cx="12" cy="8" r="4"></circle></svg>`;

let rawState = null;
let state = null;
function setAppState(next) {
  rawState = next || null;
  state = localizeState(rawState, getLanguage());
}
let pendingAvatarDataUrl = '';

// Multi-select combinable Content Filters state
let keepFiltersOn = true; // Master ON/OFF switch — preserves combinations when turned OFF
let selectedDomains = new Set(); // empty = All Domains
let excludedDomains = new Set(); // domains hidden via `hide domain <name>`
let selectedCategories = new Set(); // empty = All Item Categories
let selectedTypes = new Set(); // empty = All Content Types
let searchText = '';
let searchTitleOnly = false;
let savedOnly = false;
let sortBy = 'recommended';
let contentCountLimit = null; // null = show all matching items; positive integer = cap visible items
let showTitles = true; // toggled via `show title` / `hide title`
let showDomainIcons = true; // toggled via `show domain icon` / `hide domain icon`
let showHoverInfo = 'auto'; // 'auto' | true | false — toggled via `show hover` / `hide hover`
let randomOrderMap = new Map(); // contentId -> shuffled index when sortBy === 'random'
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
    if (Array.isArray(p.excludedDomains)) excludedDomains = new Set(p.excludedDomains.filter(Boolean));
    if (Array.isArray(p.categories)) selectedCategories = new Set(p.categories.filter(Boolean));
    if (Array.isArray(p.types)) selectedTypes = new Set(p.types.filter(Boolean));
    if (typeof p.search === 'string') searchText = p.search;
    searchTitleOnly = p.searchTitleOnly === true;
    if (typeof p.savedOnly === 'boolean') savedOnly = p.savedOnly;
    if (['recommended', 'newest', 'quality', 'popular', 'random'].includes(p.sortBy)) sortBy = p.sortBy;
    if (Number.isInteger(p.contentCountLimit) && p.contentCountLimit >= 0) contentCountLimit = p.contentCountLimit;
    if (typeof p.showTitles === 'boolean') showTitles = p.showTitles;
    if (typeof p.showDomainIcons === 'boolean') showDomainIcons = p.showDomainIcons;
    if (typeof p.showHoverInfo === 'boolean' || p.showHoverInfo === 'auto') showHoverInfo = p.showHoverInfo;
    applyTitleVisibility();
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
        excludedDomains: [...excludedDomains],
        categories: [...selectedCategories],
        types: [...selectedTypes],
        search: searchText,
        searchTitleOnly,
        savedOnly,
        sortBy,
        contentCountLimit,
        showTitles,
        showDomainIcons,
        showHoverInfo,
      })
    );
  } catch {
    // ignore quota errors
  }
}

function applyTitleVisibility() {
  const stage = $('#gridStage');
  if (stage) {
    stage.dataset.showTitles = String(showTitles);
    stage.dataset.showDomainIcons = String(showDomainIcons);
    stage.dataset.showHoverInfo = String(showHoverInfo);
  }
}

// Real connectivity state: navigator.onLine only knows if a network interface is up
// (e.g. Wi-Fi with no internet still reports "online"), so we verify with a live probe.
const CONNECTIVITY_PROBE_URL = '/api/health';
const CONNECTIVITY_TIMEOUT_MS = 5000;
const CONNECTIVITY_RETRY_OFFLINE_MS = 15000;
const CONNECTIVITY_RETRY_ONLINE_MS = 60000;
let connectivityOnline = true;
let usingCachedState = false;
let connectivityTimer = null;
let connectivityProbe = null;

function updateOfflineIndicator(usingCacheFallback) {
  if (typeof usingCacheFallback === 'boolean') usingCachedState = usingCacheFallback;
  const pill = $('#offlineStatusPill');
  if (!pill) return;
  const noConnection = navigator.onLine === false || !connectivityOnline;
  pill.classList.toggle('hidden', !(noConnection || usingCachedState));
  pill.title = noConnection
    ? 'No internet connection — viewing cached content'
    : 'Viewing cached content offline';
}

async function probeConnectivity() {
  if (navigator.onLine === false) return false;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), CONNECTIVITY_TIMEOUT_MS) : null;
  try {
    const res = await fetch(`${CONNECTIVITY_PROBE_URL}?_=${Date.now()}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: ctrl?.signal,
    });
    if (!res.ok) return false;
    // Guard against captive portals / cached HTML answering with 200
    if (!(res.headers.get('content-type') || '').includes('application/json')) return false;
    const body = await res.json().catch(() => null);
    return body?.ok === true;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function scheduleConnectivityCheck() {
  clearTimeout(connectivityTimer);
  if (document.visibilityState === 'hidden') return;
  const delay = connectivityOnline ? CONNECTIVITY_RETRY_ONLINE_MS : CONNECTIVITY_RETRY_OFFLINE_MS;
  connectivityTimer = setTimeout(() => checkConnectivity(), delay);
}

function checkConnectivity() {
  if (connectivityProbe) return connectivityProbe;
  connectivityProbe = (async () => {
    const wasOnline = connectivityOnline;
    connectivityOnline = await probeConnectivity();
    updateOfflineIndicator();
    if (connectivityOnline && !wasOnline) {
      // Connection restored: pull live data (clears the cached flag on success)
      refreshFromSupabase();
    }
    scheduleConnectivityCheck();
    return connectivityOnline;
  })().finally(() => {
    connectivityProbe = null;
  });
  return connectivityProbe;
}

// Exposed for manual testing from DevTools (app.js is an ES module)
window.checkConnectivity = checkConnectivity;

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
    for (const candidate of [primaryContentImage(c), p.localImageUrl, p.imageUrl, p.thumbnailUrl, c.type === 'image_url' ? c.sourceUrl : null]) {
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
  if (!pop) return;
  const open = forceOpen !== null ? forceOpen : pop.classList.contains('hidden');
  pop.classList.toggle('hidden', !open);
  btn?.setAttribute('aria-expanded', String(open));
  btn?.classList.toggle('active', open);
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

function getRememberedUser() {
  try {
    const raw = localStorage.getItem(LAST_USER_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || typeof p.email !== 'string' || !p.email.trim()) return null;
    return {
      id: p.id || '',
      email: p.email.trim(),
      displayName: p.displayName || p.username || p.email.split('@')[0],
      username: p.username || p.email.split('@')[0],
      avatarUrl: p.avatarUrl || '',
    };
  } catch {
    return null;
  }
}

function saveRememberedUser(user) {
  if (!user?.email) return;
  try {
    localStorage.setItem(
      LAST_USER_KEY,
      JSON.stringify({
        id: user.id || '',
        email: String(user.email).trim(),
        displayName: user.displayName || user.username || '',
        username: user.username || '',
        avatarUrl: getSavedUserAvatar(user) || user.avatarUrl || '',
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

function clearRememberedUser() {
  try {
    localStorage.removeItem(LAST_USER_KEY);
  } catch {}
}

function activeUser() {
  if (state?.auth?.authenticated && state.auth.user) {
    return state.auth.user;
  }
  return null;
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
    if (selectedDomains.size > 0 && !selectedDomains.has(c.domainId)) continue;
    const cat = extractCategory(c);
    if (cat) counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  for (const sel of selectedCategories) {
    if (!counts.has(sel)) counts.set(sel, 0);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function activeFilterCount() {
  let count = selectedDomains.size + excludedDomains.size + selectedCategories.size + selectedTypes.size;
  if (searchText.trim()) count++;
  if (savedOnly) count++;
  if (sortBy !== 'recommended') count++;
  if (contentCountLimit !== null && contentCountLimit >= 0) count++;
  return count;
}

function buildFilterSummary() {
  const parts = [];
  for (const id of selectedDomains) parts.push(domainById(id)?.name || id);
  for (const id of excludedDomains) parts.push(`-${domainById(id)?.name || id}`);
  for (const cat of selectedCategories) parts.push(cat);
  for (const t of selectedTypes) parts.push(state?.contentTypeMeta?.[t]?.label || t);
  if (savedOnly) parts.push('SAVED');
  if (searchText.trim()) parts.push(`"${searchText.trim()}"`);
  if (sortBy !== 'recommended') parts.push(sortBy.toUpperCase());
  return parts.length ? parts.join(' + ').toUpperCase() : 'CONTENTUS FILTERED';
}

function getFilteredContents({ ignorePause = false, ignoreLimit = false } = {}) {
  if (!state?.contents) return [];
  const user = activeUser();
  const recMap = new Map((state.personalizedRecommendations || []).map((r) => [r.contentId, r]));

  if (!keepFiltersOn && !ignorePause) {
    const allSorted = [...state.contents].sort(
      (a, b) => (recMap.get(b.id)?.matchScore ?? 0) - (recMap.get(a.id)?.matchScore ?? 0)
    );
    return !ignoreLimit && contentCountLimit !== null && contentCountLimit >= 0
      ? allSorted.slice(0, contentCountLimit)
      : allSorted;
  }

  const q = searchText.trim().toLowerCase();
  const filtered = state.contents.filter((c) => {
    if (selectedDomains.size > 0 && !selectedDomains.has(c.domainId)) return false;
    if (excludedDomains.size > 0 && excludedDomains.has(c.domainId)) return false;
    if (selectedCategories.size > 0 && !selectedCategories.has(extractCategory(c))) return false;
    if (selectedTypes.size > 0 && !selectedTypes.has(c.type)) return false;
    if (savedOnly && user && !(user.savedContentIds || []).includes(c.id)) return false;
    if (q) {
      const hay = searchTitleOnly ? String(c.title || '').toLowerCase() : `${c.title} ${c.summary} ${(c.tags || []).join(' ')} ${JSON.stringify(c.payload || {})}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sortBy === 'random') {
    if (randomOrderMap.size === 0) rebuildRandomOrder();
    filtered.sort((a, b) => (randomOrderMap.get(a.id) ?? 999999) - (randomOrderMap.get(b.id) ?? 999999));
  } else if (sortBy === 'recommended') {
    filtered.sort((a, b) => (recMap.get(b.id)?.matchScore ?? 0) - (recMap.get(a.id)?.matchScore ?? 0));
  } else if (sortBy === 'quality') {
    filtered.sort((a, b) => (b.qualityScore ?? 0) - (a.qualityScore ?? 0));
  } else if (sortBy === 'popular') {
    filtered.sort((a, b) => (b.metrics.likes + b.metrics.saves * 2) - (a.metrics.likes + a.metrics.saves * 2));
  } else {
    filtered.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
  return !ignoreLimit && contentCountLimit !== null && contentCountLimit >= 0
    ? filtered.slice(0, contentCountLimit)
    : filtered;
}

const gridController = createGridModeController({
  getState: () => state,
  getActiveUser: activeUser,
  getFilteredContents: () => getFilteredContents(),
  domainById,
  api,
  toast,
  onStateUpdated: (nextState) => {
    if (nextState) setAppState(nextState);
  },
  onOpenLightbox: openLightbox,
});

function renderActiveChips() {
  const wrap = $('#cfActiveChips');
  if (!wrap) return;
  const chips = [];
  for (const id of selectedDomains) {
    const dom = domainById(id);
    const dt = getDomainTheme(dom || id);
    chips.push(`<button type="button" class="cf-chip" style="background:${dt.color}; color:#ffffff;" data-cf-remove="dom:${esc(id)}">${renderDomainIconSvg(dt.icon, 11)} ${esc(dom?.name || id)} ✕</button>`);
  }
  for (const id of excludedDomains) {
    const dom = domainById(id);
    const dt = getDomainTheme(dom || id);
    chips.push(`<button type="button" class="cf-chip" style="border:1.5px solid ${dt.color}; background:transparent; color:${dt.color};" data-cf-remove="exdom:${esc(id)}">${renderDomainIconSvg(dt.icon, 11)} Hide: ${esc(dom?.name || id)} ✕</button>`);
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
  if (contentCountLimit !== null && contentCountLimit >= 0) {
    chips.push(`<button type="button" class="cf-chip" data-cf-remove="limit">Limit: ${contentCountLimit} ✕</button>`);
  }
  wrap.classList.toggle('hidden', chips.length === 0);
  wrap.innerHTML = chips.join('');
}

function rebuildRandomOrder() {
  const ids = (state?.contents || []).map((c) => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = ids[i];
    ids[i] = ids[j];
    ids[j] = tmp;
  }
  randomOrderMap = new Map(ids.map((id, idx) => [id, idx]));
}

function randomizeContent() {
  if (!state?.contents?.length) return;
  rebuildRandomOrder();
  sortBy = 'random';
  keepFiltersOn = true;
  const btn = $('#btnRandomizeContent');
  if (btn) {
    btn.classList.remove('shuffling');
    void btn.offsetWidth;
    btn.classList.add('shuffling');
  }
  applyFiltersToGrid();
}

function renderContentCountField() {
  const randBtn = $('#btnRandomizeContent');
  if (randBtn) {
    const isRand = sortBy === 'random' && keepFiltersOn;
    randBtn.classList.toggle('active', isRand);
    randBtn.setAttribute('aria-pressed', String(isRand));
  }
  const wrap = $('#contentCountField');
  const input = $('#contentCountInput');
  const totalEl = $('#contentCountTotal');
  if (!wrap || !input || !totalEl) return;

  const totalMatching = state?.contents ? getFilteredContents({ ignoreLimit: true }).length : 0;
  totalEl.textContent = `/ ${totalMatching}`;
  input.max = String(Math.max(1, state?.contents?.length || 500));
  input.placeholder = String(totalMatching);
  const isLimited = contentCountLimit !== null && contentCountLimit >= 0;
  wrap.classList.toggle('is-limited', isLimited);
  if (document.activeElement !== input) {
    input.value = isLimited ? String(contentCountLimit) : '';
  }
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
    keepLbl.textContent = i18nT(keepFiltersOn ? 'filters.on' : 'filters.off');
  }

  renderActiveChips();
  renderContentCountField();
  if (!state) return;

  const filtered = getFilteredContents({ ignorePause: true, ignoreLimit: true });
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
          const dt = getDomainTheme(d);
          const isAct = selectedDomains.has(d.id);
          const pillStyle = isAct
            ? `background:${dt.color}; border-color:${dt.color}; color:#ffffff;`
            : `border-color:${dt.color}66;`;
          const iconStyle = isAct ? 'color:#ffffff;' : `color:${dt.color};`;
          return `<button type="button" class="cf-pill cf-pill-dom ${isAct ? 'active' : ''}" style="${pillStyle}" data-cf-dom="${esc(d.id)}"><span class="dom-inline-icon" style="${iconStyle}">${renderDomainIconSvg(dt.icon, 12)}</span><span>${esc(d.name)} (${cnt})</span></button>`;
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
  excludedDomains.clear();
  selectedCategories.clear();
  selectedTypes.clear();
  searchText = '';
  savedOnly = false;
  sortBy = 'recommended';
  randomOrderMap.clear();
  contentCountLimit = null;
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
    saveRememberedUser(user);
    if (avatarBtn) avatarBtn.title = `${user.displayName} (@${user.username})`;
    renderAvatarInto($('#upAvatar'), user);
    if ($('#upName')) $('#upName').textContent = user.displayName || user.username;
    if ($('#upEmail')) $('#upEmail').textContent = user.email || `@${user.username}`;
    const saved = getSavedUserAvatar(user);
    if ($('#upAvatarUrl')) $('#upAvatarUrl').value = /^https?:\/\//i.test(saved) ? saved : '';
  } else {
    const prev = getRememberedUser();
    if (avatarBtn) {
      avatarBtn.title = prev ? `Sign in as ${prev.displayName} (${prev.email})` : 'Sign in';
    }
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
  checkConnectivity();
  // Render starter grid immediately for instant visual paint
  gridController.render();
  renderFiltersPopover();

  const loading = createGridLoadingIndicator();
  const viewport = $('#gridViewport');
  viewport?.append(loading);
  viewport?.setAttribute('aria-busy', 'true');
  try {
    setAppState(await api('/api/state'));
    try { localStorage.setItem(OFFLINE_STATE_KEY, JSON.stringify(rawState)); } catch {}
    updateOfflineIndicator(false);
  } catch {
    try {
      const cached = localStorage.getItem(OFFLINE_STATE_KEY);
      if (cached) {
        setAppState(JSON.parse(cached));
        updateOfflineIndicator(true);
        checkConnectivity();
      }
    } catch {}
  }
  loading.remove();
  viewport?.removeAttribute('aria-busy');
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
    setAppState(await api('/api/state'));
    try { localStorage.setItem(OFFLINE_STATE_KEY, JSON.stringify(rawState)); } catch {}
    updateOfflineIndicator(false);
    if (keepFiltersOn && activeFilterCount() > 0) applyFiltersToGrid();
    else render();
    precacheStateImages(state);
    toast(`Refreshed ${state.domains.length} domains & ${state.contents.length} items ✓`);
  } catch (err) {
    updateOfflineIndicator(true);
    checkConnectivity();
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
  else if (spec.startsWith('exdom:')) excludedDomains.delete(spec.slice(6));
  else if (spec.startsWith('cat:')) selectedCategories.delete(spec.slice(4));
  else if (spec.startsWith('type:')) selectedTypes.delete(spec.slice(5));
  else if (spec === 'saved') savedOnly = false;
  else if (spec === 'search') searchText = '';
  else if (spec === 'sort') sortBy = 'recommended';
  else if (spec === 'limit') contentCountLimit = null;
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
  if (sortBy === 'random') rebuildRandomOrder();
  applyFiltersToGrid();
});

$('#btnRandomizeContent')?.addEventListener('click', randomizeContent);

$('#cfSearchInput')?.addEventListener('input', (e) => {
  searchText = e.target.value;
  searchTitleOnly = false;
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => applyFiltersToGrid(), 150);
});

$('#cfSavedOnly')?.addEventListener('change', (e) => {
  savedOnly = Boolean(e.target.checked);
  applyFiltersToGrid();
});

$('#contentCountInput')?.addEventListener('input', (e) => {
  const raw = String(e.target.value || '').trim();
  if (!raw) {
    contentCountLimit = null;
  } else {
    const n = Math.floor(Number(raw));
    contentCountLimit = Number.isFinite(n) && n > 0 ? Math.min(n, Math.max(500, state?.contents?.length || 500)) : null;
  }
  applyFiltersToGrid();
});

$('#contentCountInput')?.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    contentCountLimit = null;
    e.target.value = '';
    e.target.blur();
    applyFiltersToGrid();
  } else if (e.key === 'Enter') {
    e.target.blur();
  }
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
    setAppState(res.state);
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
    if (typeof cfg.search === 'string') { searchText = cfg.search; searchTitleOnly = cfg.searchTitleOnly === true; }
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
    searchTitleOnly,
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
  // Interface is back, but verify real internet before refreshing
  checkConnectivity();
});
window.addEventListener('offline', () => {
  connectivityOnline = false;
  updateOfflineIndicator();
  scheduleConnectivityCheck();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkConnectivity();
  else clearTimeout(connectivityTimer);
});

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
  } else if (!typing && !editorOpen && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'r') {
    e.preventDefault();
    randomizeContent();
  }
});

function renderRememberedUserInLogin() {
  const box = $('#rememberedUserBox');
  const emailInput = $('#loginForm input[name="email"]');
  const passInput = $('#loginForm input[name="password"]');
  const prev = getRememberedUser();

  if (!box) return;
  if (!prev) {
    box.classList.add('hidden');
    return;
  }

  renderAvatarInto($('#ruAvatar'), prev);
  if ($('#ruName')) $('#ruName').textContent = prev.displayName || prev.username;
  if ($('#ruEmail')) $('#ruEmail').textContent = prev.email;
  box.classList.remove('hidden');

  if (emailInput && !emailInput.value.trim()) {
    emailInput.value = prev.email;
  }
  if (passInput && emailInput?.value.trim()) {
    requestAnimationFrame(() => passInput.focus());
  }
}

function openAuthModal(tab = 'login') {
  $('#authBanner').classList.add('hidden');
  $('#authBanner').classList.remove('success');
  const isReg = tab === 'register';
  $('#tabLogin').classList.toggle('active', !isReg);
  $('#tabRegister').classList.toggle('active', isReg);
  $('#loginForm').classList.toggle('hidden', isReg);
  $('#registerForm').classList.toggle('hidden', !isReg);
  if (!isReg) renderRememberedUserInLogin();
  $('#authModal').classList.remove('hidden');
}

$('#btnForgetLastUser')?.addEventListener('click', () => {
  clearRememberedUser();
  $('#rememberedUserBox')?.classList.add('hidden');
  const emailInput = $('#loginForm input[name="email"]');
  if (emailInput) {
    emailInput.value = '';
    emailInput.focus();
  }
  renderAuthBar();
  gridController.resetForUser();
  gridController.render();
});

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
    const prevUser = state?.auth?.authenticated ? state.auth.user : null;
    if (prevUser) saveRememberedUser(prevUser);
    const res = await api('/api/auth/logout', {});
    setAppState(res.state);
    gridController.resetForUser();
    gridController.setWidgetMode('view');
    render();
    toast(prevUser ? `Signed out (remembered ${prevUser.email})` : 'Signed out');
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
    setAppState(res.state);
    saveRememberedUser(res.user);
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
    setAppState(res.state);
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
      setAppState(res.state);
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

// Command System + Floating Command Line with Auto-Suggestion (Ctrl+K or /)
const commandSystem = createCommandSystem({
  playContent: () => contentPlayer.play(),
  getState: () => state,
  domainName: (id) => (state?.domains || []).find((d) => d.id === id)?.name || id,
  getCategories: () => {
    const map = new Map();
    for (const c of state?.contents || []) {
      const cat = c.payload?.category;
      if (cat) map.set(cat, (map.get(cat) || 0) + 1);
    }
    return [...map.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  },
  setViewDensity: (density) => gridController.setViewDensity(density),
  setTheme: (mode) => gridController.setTheme(mode),
  setScaleMode: (mode) => gridController.setScaleMode(mode),
  setWidgetMode: (mode) => {
    if (mode === 'edit' && !state?.auth?.authenticated) return false;
    gridController.setWidgetMode(mode);
    return true;
  },
  toggleFullscreen: () => gridController.toggleFullScreenGrid(),
  setDomainFilter: (domainId) => {
    selectedDomains.clear();
    if (domainId) {
      excludedDomains.delete(domainId);
      selectedDomains.add(domainId);
    } else {
      excludedDomains.clear();
    }
    if (contentCountLimit === 0) {
      contentCountLimit = null;
      if ($('#contentCountInput')) $('#contentCountInput').value = '';
    }
    keepFiltersOn = true;
    applyFiltersToGrid();
  },
  addDomainFilter: (domainId) => {
    if (!domainId) return;
    excludedDomains.delete(domainId);
    selectedDomains.add(domainId);
    if (contentCountLimit === 0) {
      contentCountLimit = null;
      if ($('#contentCountInput')) $('#contentCountInput').value = '';
    }
    keepFiltersOn = true;
    applyFiltersToGrid();
  },
  hideDomain: (domainId) => {
    if (!domainId) return;
    selectedDomains.delete(domainId);
    excludedDomains.add(domainId);
    keepFiltersOn = true;
    applyFiltersToGrid();
  },
  showAll: () => {
    selectedDomains.clear();
    excludedDomains.clear();
    selectedCategories.clear();
    selectedTypes.clear();
    searchText = '';
    savedOnly = false;
    contentCountLimit = null;
    if ($('#cfSearchInput')) $('#cfSearchInput').value = '';
    if ($('#contentCountInput')) $('#contentCountInput').value = '';
    keepFiltersOn = true;
    applyFiltersToGrid();
  },
  showNone: () => {
    contentCountLimit = 0;
    if ($('#contentCountInput')) $('#contentCountInput').value = '0';
    keepFiltersOn = true;
    applyFiltersToGrid();
  },
  setShowTitles: (visible) => {
    showTitles = Boolean(visible);
    applyTitleVisibility();
    persistFiltersLocal();
  },
  setShowDomainIcons: (visible) => {
    showDomainIcons = Boolean(visible);
    applyTitleVisibility();
    persistFiltersLocal();
  },
  setShowHoverInfo: (visible) => {
    showHoverInfo = Boolean(visible);
    applyTitleVisibility();
    persistFiltersLocal();
  },
  setCategoryFilter: (catName) => {
    selectedCategories.clear();
    if (catName) selectedCategories.add(catName);
    keepFiltersOn = true;
    applyFiltersToGrid();
  },
  setSearchQuery: (q, { titleOnly = false } = {}) => {
    searchText = q;
    searchTitleOnly = titleOnly;
    if ($('#cfSearchInput')) $('#cfSearchInput').value = q;
    if (q) keepFiltersOn = true;
    applyFiltersToGrid();
  },
  setContentCount: (limit) => {
    contentCountLimit = limit;
    if ($('#contentCountInput')) $('#contentCountInput').value = limit !== null && limit >= 0 ? String(limit) : '';
    if (limit !== null && limit >= 0) keepFiltersOn = true;
    applyFiltersToGrid();
  },
  setSortOrder: (order) => {
    sortBy = order;
    if (order === 'random') {
      randomizeContent();
      return;
    }
    if ($('#cfSortSelect')) $('#cfSortSelect').value = order;
    keepFiltersOn = true;
    applyFiltersToGrid();
  },
  randomizeContent: () => randomizeContent(),
  resetFilters: () => {
    selectedDomains.clear();
    excludedDomains.clear();
    selectedCategories.clear();
    selectedTypes.clear();
    searchText = '';
    savedOnly = false;
    sortBy = 'recommended';
    contentCountLimit = null;
    if ($('#cfSearchInput')) $('#cfSearchInput').value = '';
    if ($('#cfSortSelect')) $('#cfSortSelect').value = 'recommended';
    if ($('#contentCountInput')) $('#contentCountInput').value = '';
    applyFiltersToGrid();
  },
  setKeepFiltersOn: (val) => setKeepFilters(Boolean(val)),
  openFiltersPopover: () => toggleFiltersPopover(true),
  setSavedOnly: (mode) => {
    savedOnly = mode === 'toggle' ? !savedOnly : mode === 'on';
    if ($('#cfSavedOnly')) $('#cfSavedOnly').checked = savedOnly;
    if (savedOnly) keepFiltersOn = true;
    applyFiltersToGrid();
    return savedOnly;
  },
  openItemInfo: (contentId) => gridController.openContentById(contentId),
  openCityMap: (c) => {
    const p = c.payload || {};
    const lat = Number(p.lat);
    const lon = Number(p.lon);
    gridController.openInAppMap({
      title: c.title,
      country: [p.country, p.region].filter(Boolean).join(' · '),
      coordsText: Number.isFinite(lat) && Number.isFinite(lon) ? `${lat.toFixed(4)}, ${lon.toFixed(4)}` : '',
      lat,
      lon,
      zoom: 'city',
    });
  },
  refreshFromSupabase: () => refreshFromSupabase(),
  openLogin: () => openAuthModal('login'),
  getLanguage: () => getLanguage(),
  setLanguage: (lang) => {
    const applied = setLanguage(lang);
    if (applied && rawState) {
      state = localizeState(rawState, applied);
      if (keepFiltersOn && activeFilterCount() > 0) applyFiltersToGrid();
      else render();
    }
    return applied;
  },
  toast,
});

const contentPlayer = createContentPlayer({
  getContents: () => state?.contents || [],
  getCurrentView: () => getFilteredContents(),
  getFiltered: () => getFilteredContents({ ignorePause: true, ignoreLimit: true }),
  toast,
});

// Xbox / Standard Gamepad Controller Support (Web Gamepad API)
const gamepadController = createGamepadController({
  playerButton: (index) => contentPlayer.handleGamepadButton(index),
  playerDirection: (direction, source) => contentPlayer.handleGamepadDirection(direction, source),
  playerScroll: (delta) => contentPlayer.handleGamepadScroll(delta),
  openTileInfo: (itemId) => gridController.openThumbInfo(itemId),
  getViewDensity: () => gridController.getViewDensity(),
  setViewDensity: (density) => gridController.setViewDensity(density),
  randomizeContent: () => randomizeContent(),
  toggleFullscreen: () => gridController.toggleFullScreenGrid(),
  toggleTheme: () => gridController.setTheme('toggle'),
  isCommandOpen: () => commandSystem.isOpen(),
  toggleCommand: () => commandSystem.toggle(),
  closeCommand: () => commandSystem.close(),
  toast,
});

applyVisualizerTranslations(document);
registerServiceWorker();
load();
