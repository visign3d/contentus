import { createGridModeController } from './gridMode.js?v=20261214-grid2';

let state = null;
let mode = 'simple'; // ALWAYS starts in simple mode on start
let filterDomain = 'all';
let filterType = 'all';
let searchText = '';
let savedOnly = false;
let sortBy = 'recommended';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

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
  return state?.users?.find((u) => u.id === state.meta.activeUserId) || state?.users?.[0] || null;
}

function domainById(id) {
  return state?.domains?.find((d) => d.id === id);
}

function userById(id) {
  return state?.users?.find((u) => u.id === id);
}

function getFilteredContents() {
  if (!state) return [];
  const user = activeUser();
  const q = searchText.trim().toLowerCase();
  const recMap = new Map((state.personalizedRecommendations || []).map((r) => [r.contentId, r]));

  const filtered = state.contents.filter((c) => {
    if (filterDomain !== 'all' && c.domainId !== filterDomain) return false;
    if (filterType !== 'all' && c.type !== filterType) return false;
    if (savedOnly && user && !user.savedContentIds.includes(c.id)) return false;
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
  getFilteredContents,
  domainById,
  api,
  toast,
  onStateUpdated: (nextState) => {
    if (nextState) state = nextState;
  },
  onOpenLightbox: openLightbox,
});

function setMode(nextMode) {
  mode = nextMode === 'grid' ? 'grid' : 'simple';
  document.body.classList.toggle('mode-simple', mode === 'simple');
  document.body.classList.toggle('mode-grid', mode === 'grid');
  $('#btnModeSimple').classList.toggle('active', mode === 'simple');
  $('#btnModeGrid').classList.toggle('active', mode === 'grid');
  $('#modeLabel').textContent = mode === 'grid' ? 'Grid-based Mode' : 'Simple Mode';
  if (mode === 'grid' && state) {
    gridController.render();
  }
}

function renderAuthBar() {
  const bar = $('#authBar');
  if (state?.auth?.authenticated && state.auth.user) {
    const u = state.auth.user;
    const initial = (u.displayName || u.username || 'U').trim().charAt(0).toUpperCase();
    bar.innerHTML = `
      <div class="account-pill" title="${esc(u.email || u.username)}">
        <span class="avatar-badge">${esc(initial)}</span>
        <span class="account-name">${esc(u.displayName)}</span>
        <span class="account-handle">@${esc(u.username)}</span>
      </div>
      <button id="btnLogout" class="btn btn-ghost btn-sm">Sign Out</button>
    `;
  } else {
    bar.innerHTML = `
      <button id="btnOpenLogin" class="btn btn-ghost">Sign In</button>
      <button id="btnOpenRegister" class="btn btn-primary">Register</button>
    `;
  }
}

function render() {
  if (!state) return;
  if (filterDomain !== 'all' && !state.domains.some((d) => d.id === filterDomain)) {
    filterDomain = 'all';
  }
  const user = activeUser();
  renderAuthBar();

  // Domain pills
  $('#domainPills').innerHTML =
    `<button class="filter-pill ${filterDomain === 'all' ? 'active' : ''}" data-dom="all">All Domains (${state.contents.length})</button>` +
    state.domains
      .map((d) => {
        const cnt = state.contents.filter((c) => c.domainId === d.id).length;
        return `<button class="filter-pill ${filterDomain === d.id ? 'active' : ''}" data-dom="${esc(d.id)}">${esc(d.name)} (${cnt})</button>`;
      })
      .join('');

  // Content type pills
  $('#typePills').innerHTML =
    `<button class="filter-pill ${filterType === 'all' ? 'active' : ''}" data-type="all">All Types</button>` +
    state.contentTypes
      .map((t) => {
        const m = state.contentTypeMeta[t];
        return `<button class="filter-pill ${filterType === t ? 'active' : ''}" data-type="${esc(t)}">${m.icon} ${esc(m.label)}</button>`;
      })
      .join('');

  renderContentGrid(user);
  if (mode === 'grid') {
    gridController.render();
  }
}

function renderContentGrid(user) {
  const recMap = new Map((state.personalizedRecommendations || []).map((r) => [r.contentId, r]));
  const filtered = getFilteredContents();

  if (!filtered.length) {
    $('#contentGrid').innerHTML = `
      <div class="c-card" style="grid-column:1/-1; padding:42px; text-align:center;">
        <h3 style="margin:0;">No content matches this filter</h3>
        <p style="color:var(--muted);">Try switching domain/type filters or clearing your search.</p>
      </div>`;
    return;
  }

  $('#contentGrid').innerHTML = filtered.map((c) => renderCard(c, user, recMap.get(c.id))).join('');
}

function renderCard(c, user) {
  const meta = state.contentTypeMeta[c.type] || { label: c.type, icon: '•', color: '#4de2ff' };
  const dom = domainById(c.domainId);
  const liked = user?.likedContentIds?.includes(c.id);
  const saved = user?.savedContentIds?.includes(c.id);

  let topMedia = '';
  let typeBody = '';
  let extUrl = c.sourceUrl || '';

  if (c.type === 'image_url') {
    const img = c.payload?.imageUrl || c.sourceUrl;
    extUrl = img;
    if (img) {
      topMedia = `
        <div class="vis-img-wrap" data-lightbox="${esc(img)}" data-caption="${esc(c.payload?.caption || c.title)}">
          <img src="${esc(img)}" alt="${esc(c.payload?.altText || c.title)}" loading="lazy" />
        </div>`;
    }
    typeBody = c.payload?.caption ? `<p class="c-summary">${esc(c.payload.caption)}</p>` : '';
  } else if (c.type === 'youtube_video_url') {
    const vid = c.payload?.videoId;
    const thumb = c.payload?.thumbnailUrl;
    extUrl = c.payload?.youtubeUrl || c.sourceUrl;
    if (vid) {
      topMedia = `
        <div class="vis-yt-wrap" id="yt-${esc(c.id)}">
          <button class="yt-poster" data-play-yt="${esc(vid)}" data-target="yt-${esc(c.id)}" title="Play embedded YouTube video">
            <img src="${esc(thumb)}" alt="${esc(c.title)}" loading="lazy" />
            <span class="yt-play">▶</span>
          </button>
        </div>`;
    }
    typeBody = `
      <p class="c-summary">${esc(c.payload?.notes || c.summary)}</p>
      ${(c.payload?.chapters || []).length ? `<div class="travel-chips">${c.payload.chapters.map((ch) => `<span>${esc(ch)}</span>`).join('')}</div>` : ''}
    `;
  } else if (c.type === 'twitter_link') {
    extUrl = c.payload?.twitterUrl || c.sourceUrl;
    typeBody = `
      <div class="vis-tweet">
        <div class="tweet-handle">${esc(c.payload?.handle || '@samaversum')}</div>
        <div style="font-size:13.5px; line-height:1.5;">${esc(c.payload?.excerpt || c.summary)}</div>
        ${(c.payload?.threadNodes || []).map((n) => `<div class="tweet-node">${esc(n)}</div>`).join('')}
      </div>
    `;
  } else if (c.type === 'news') {
    extUrl = c.payload?.articleUrl || c.sourceUrl;
    typeBody = `
      <div class="vis-news">
        <div style="display:flex; justify-content:space-between; font-family:var(--mono); font-size:11px; color:var(--amber);">
          <span>${esc(c.payload?.source || 'News')}</span>
          <span>${esc(c.payload?.publishedAt || '')}</span>
        </div>
        ${(c.payload?.keyTakeaways || []).length ? `<ul>${c.payload.keyTakeaways.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : `<p class="c-summary">${esc(c.summary)}</p>`}
        ${c.payload?.secondOrderEffect ? `<div class="second-order"><strong>2nd-Order Effect:</strong> ${esc(c.payload.secondOrderEffect)}</div>` : ''}
      </div>
    `;
  } else if (c.type === 'travel_destination') {
    extUrl = c.payload?.mapUrl || c.sourceUrl;
    if (c.payload?.imageUrl) {
      topMedia = `
        <div class="vis-img-wrap" data-lightbox="${esc(c.payload.imageUrl)}" data-caption="${esc(c.payload.destination)}">
          <img src="${esc(c.payload.imageUrl)}" alt="${esc(c.payload.destination)}" loading="lazy" />
        </div>`;
    }
    typeBody = `
      <div class="vis-travel-meta">
        <span>◎ ${esc(c.payload?.destination || c.title)}${c.payload?.country ? `, ${esc(c.payload.country)}` : ''}</span>
        ${c.payload?.coordinates ? `<span>${esc(c.payload.coordinates)}</span>` : ''}
      </div>
      <p class="c-summary">${esc(c.payload?.atmosphere || c.summary)}</p>
      ${c.payload?.bestTime ? `<div style="font-size:12px; color:var(--muted);">Best time: ${esc(c.payload.bestTime)}</div>` : ''}
      ${(c.payload?.highlights || []).length ? `<div class="travel-chips">${c.payload.highlights.map((h) => `<span>${esc(h)}</span>`).join('')}</div>` : ''}
    `;
  } else if (c.type === 'audio_url') {
    extUrl = c.payload?.audioUrl || c.sourceUrl;
    typeBody = `
      <div class="vis-audio">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-weight:600; font-size:13px;">${esc(c.payload?.artist || 'Audio')}</div>
            <div style="font-size:11.5px; color:var(--muted);">${esc(c.payload?.mood || '')} ${c.payload?.duration ? `· ${esc(c.payload.duration)}` : ''}</div>
          </div>
          <div class="audio-bars" aria-hidden="true">
            <i style="height:8px"></i><i style="height:15px"></i><i style="height:11px"></i><i style="height:18px"></i><i style="height:9px"></i>
          </div>
        </div>
        ${c.payload?.audioUrl ? `<audio controls preload="none" src="${esc(c.payload.audioUrl)}"></audio>` : '<div style="font-size:12px; color:var(--muted);">No audio URL attached.</div>'}
        ${c.payload?.notes ? `<div style="font-size:12px; color:var(--muted);">${esc(c.payload.notes)}</div>` : ''}
      </div>
    `;
  } else if (c.type === 'infographic') {
    const imgSrc = c.payload?.imageUrl || c.payload?.svgDataUri || '';
    extUrl = c.payload?.imageUrl || c.sourceUrl || '';
    if (imgSrc) {
      topMedia = `
        <div class="vis-img-wrap" data-lightbox="${esc(imgSrc)}" data-caption="${esc(c.payload?.headline || c.title)}">
          <img src="${esc(imgSrc)}" alt="${esc(c.payload?.headline || c.title)}" loading="lazy" />
        </div>`;
    }
    typeBody = `
      ${c.payload?.subtitle ? `<p class="c-summary">${esc(c.payload.subtitle)}</p>` : ''}
      ${(c.payload?.stats || []).length ? `
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(92px, 1fr)); gap:6px;">
          ${c.payload.stats.map((st) => `
            <div style="background:rgba(34,211,238,0.06); border:1px solid rgba(34,211,238,0.28); border-radius:8px; padding:7px;">
              <div style="font-family:var(--mono); font-size:9.5px; color:var(--muted);">${esc(st.label)}</div>
              <div style="font-family:var(--mono); font-size:16px; font-weight:700; color:#22d3ee;">${esc(st.value)}</div>
              <div style="font-size:10.5px; color:#cbd5e1;">${esc(st.detail)}</div>
            </div>`).join('')}
        </div>` : ''}
      ${(c.payload?.steps || []).length ? `<div class="vis-sections">${c.payload.steps.map((st) => `<div>• ${esc(st)}</div>`).join('')}</div>` : ''}
    `;
  } else {
    typeBody = `
      ${c.payload?.hook ? `<div class="vis-text-hook">${esc(c.payload.hook)}</div>` : ''}
      <p class="c-summary">${esc(c.payload?.body || c.summary)}</p>
      ${(c.payload?.sections || []).length ? `<div class="vis-sections">${c.payload.sections.map((s) => `<div><strong>${esc(s.beat)}:</strong> ${esc(s.copy)}</div>`).join('')}</div>` : ''}
    `;
  }

  return `
    <article class="c-card">
      ${topMedia}
      <div class="c-body">
        <div class="c-meta">
          <span class="type-badge" style="color:${meta.color}; border-color:${meta.color}55;">${meta.icon} ${esc(meta.label)}</span>
          <span class="dom-tag">${esc(dom?.name || c.domainId)}</span>
        </div>
        <h3 class="c-title">${esc(c.title)}</h3>
        ${typeBody}
      </div>

      <div class="c-footer">
        <div class="act-group">
          <button class="act-btn ${liked ? 'on' : ''}" data-act="like" data-id="${esc(c.id)}">♥ ${c.metrics.likes}</button>
          <button class="act-btn ${saved ? 'on' : ''}" data-act="save" data-id="${esc(c.id)}">★ ${c.metrics.saves}</button>
          <button class="act-btn" data-act="share" data-id="${esc(c.id)}">↗ ${c.metrics.shares}</button>
        </div>
        ${extUrl ? `<a class="ext-link" href="${esc(extUrl)}" target="_blank" rel="noopener">Open Source ↗</a>` : ''}
      </div>
    </article>
  `;
}

function applySavedUserFilters(user) {
  const fs = user?.filterSettings;
  if (!fs) return;
  filterDomain = fs.domainId || 'all';
  filterType = fs.type || 'all';
  savedOnly = Boolean(fs.savedOnly);
  sortBy = fs.sortBy || 'recommended';
  searchText = fs.search || '';
  $('#sortSelect').value = sortBy;
  $('#searchInput').value = searchText;
}

async function load() {
  state = await api('/api/state');
  applySavedUserFilters(activeUser());
  render();
}

// Mode buttons
$('#btnModeSimple').addEventListener('click', () => setMode('simple'));
$('#btnModeGrid').addEventListener('click', () => setMode('grid'));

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

$('#tabLogin').addEventListener('click', () => openAuthModal('login'));
$('#tabRegister').addEventListener('click', () => openAuthModal('register'));
$('#btnCloseAuthModal').addEventListener('click', () => $('#authModal').classList.add('hidden'));
$('#authModal').addEventListener('click', (e) => {
  if (e.target.id === 'authModal' || e.target.closest('[data-close-auth]')) {
    $('#authModal').classList.add('hidden');
  }
});

$('#authBar').addEventListener('click', async (e) => {
  if (e.target.id === 'btnOpenLogin') openAuthModal('login');
  else if (e.target.id === 'btnOpenRegister') openAuthModal('register');
  else if (e.target.id === 'btnLogout') {
    const res = await api('/api/auth/logout', {});
    state = res.state;
    gridController.resetForUser();
    render();
    toast('Signed out');
  }
});

$('#loginForm').addEventListener('submit', async (e) => {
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
    applySavedUserFilters(res.user);
    gridController.resetForUser();
    render();
    toast(`Welcome back, ${res.user.displayName}!`);
  } catch (err) {
    showAuthBanner(err.message);
  } finally {
    btn.disabled = false;
  }
});

$('#registerForm').addEventListener('submit', async (e) => {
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
    applySavedUserFilters(res.user);
    gridController.resetForUser();
    render();
    toast(`Account registered! Signed in as ${res.user.displayName}`);
  } catch (err) {
    showAuthBanner(err.message);
  } finally {
    btn.disabled = false;
  }
});

$('#sortSelect').addEventListener('change', (e) => {
  sortBy = e.target.value;
  renderContentGrid(activeUser());
});

$('#searchInput').addEventListener('input', (e) => {
  searchText = e.target.value;
  renderContentGrid(activeUser());
});

$('#btnSaveFilters').addEventListener('click', async () => {
  const res = await api('/api/users/filters', {
    filterSettings: { domainId: filterDomain, type: filterType, savedOnly, sortBy, search: searchText },
  });
  state = res.state;
  toast(`Saved filter settings for ${res.user.displayName} ✓`);
});

$('#btnLoadSupabase').addEventListener('click', async () => {
  const res = await api('/api/supabase/load', {});
  state = res.state;
  render();
  toast(
    res.report.error
      ? `Supabase: ${res.report.error} (showing local cache)`
      : `Loaded ${res.report.pulledDomains ?? 0} domains & ${res.report.pulledContents ?? 0} items from Supabase ✓`
  );
});

// Delegated interactions
document.addEventListener('click', async (e) => {
  const domBtn = e.target.closest('[data-dom]');
  if (domBtn) {
    filterDomain = domBtn.dataset.dom;
    render();
    return;
  }
  const typeBtn = e.target.closest('[data-type]');
  if (typeBtn) {
    filterType = typeBtn.dataset.type;
    render();
    return;
  }
  const ytBtn = e.target.closest('[data-play-yt]');
  if (ytBtn) {
    const vid = ytBtn.dataset.playYt;
    const host = document.getElementById(ytBtn.dataset.target);
    if (host) {
      host.innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(vid)}?autoplay=1" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    }
    return;
  }
  const lb = e.target.closest('[data-lightbox]');
  if (lb) {
    openLightbox(lb.dataset.lightbox, lb.dataset.caption || '');
    return;
  }
  const actBtn = e.target.closest('[data-act]');
  if (actBtn) {
    const res = await api('/api/contents/interact', {
      contentId: actBtn.dataset.id,
      action: actBtn.dataset.act,
    });
    state = res.state;
    render();
    return;
  }
});

$('#btnCloseLightbox').addEventListener('click', () => $('#lightbox').classList.add('hidden'));
$('#lightbox').addEventListener('click', (e) => {
  if (e.target.id === 'lightbox') $('#lightbox').classList.add('hidden');
});

setMode('simple');
load();
