import { DEFAULT_SETUP, normalizeSetup, contentKind, durationPolicy, shuffled } from './contentPlayerModel.js';
import { contentClipboardText } from './contentClipboard.js';
import { primaryContentImage } from './contentImages.js';

const KEY = 'contentus_player_setup_v1';
const OVERRIDES_KEY = 'contentus_player_cards_v1';
const COLLECTIONS_KEY = 'contentus_player_collections_v1';
const escape = (s) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } }
function safeUrl(value) { try { const u = new URL(value, location.href); return ['http:', 'https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } }

export function createContentPlayer({ getContents, getCurrentView, getFiltered, toast }) {
  let setup = normalizeSetup(read(KEY, {}));
  let overrides = read(OVERRIDES_KEY, {});
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) overrides = {};
  let queue = [], index = 0, phase = 'stopped', paused = false, remaining = 0, total = 0;
  let nextAction = null, lastTick = 0, generation = 0, loadTimer, media = null, youtube = null;
  let selected = new Set(), unavailable = new Set(), draft;
  let controllerFocus = null;
  let savedCollections = read(COLLECTIONS_KEY, {});
  if (!savedCollections || typeof savedCollections !== 'object' || Array.isArray(savedCollections)) savedCollections = {};
  const settings = document.createElement('dialog');
  const player = document.createElement('dialog');
  settings.className = player.className = 'cp-dialog';
  settings.setAttribute('aria-label', 'Content Player Setup');
  player.setAttribute('aria-label', 'Content Player');
  player.innerHTML = `<div class="cp-head"><strong id="cp-position"></strong><button type="button" data-action="settings" aria-label="Player settings">⚙</button><button type="button" data-action="close" aria-label="Close player">×</button></div><div class="cp-stage"></div><div class="cp-controls"><button data-action="previous" aria-label="Previous content">|◀</button><button data-action="pause">Pause</button><button data-action="stop">Stop</button><button data-action="next" aria-label="Next content">▶|</button><button data-action="fullscreen" aria-label="Toggle fullscreen">⛶</button></div><progress max="1" value="0" aria-label="Content progress"></progress><div class="cp-status" role="status" aria-live="polite"></div>`;
  document.body.append(settings, player);
  const copyButton = document.createElement('button');
  copyButton.type = 'button';
  copyButton.dataset.action = 'copy';
  copyButton.title = 'Copy all content text';
  copyButton.setAttribute('aria-label', 'Copy all content text');
  copyButton.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"/></svg>';
  player.querySelector('[data-action="settings"]').before(copyButton);
  const stage = player.querySelector('.cp-stage'), status = player.querySelector('.cp-status');
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'appbar-icon-btn'; button.textContent = '▶';
  button.title = 'Play content'; button.setAttribute('aria-label', 'Play content');
  document.querySelector('.app-bar-actions')?.prepend(button);
  button.onclick = start;
  function persist(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { toast('Unable to save player settings on this device.'); return false; } }
  function field(key, label, max = 86400) { return `<label>${label}<input type="number" min="0" max="${max}" step="1" name="${key}" value="${draft[key]}"></label>`; }
  function openSettings() {
    if (player.open && !paused && phase !== 'stopped') setPaused(true);
    draft = structuredClone(setup);
    renderSettings();
    if (!settings.open) settings.showModal();
  }
  function renderSettings() {
    const contents = getContents();
    const collections = [...new Set([...Object.keys(savedCollections), ...contents.flatMap(c => [...(Array.isArray(c.collectionIds) ? c.collectionIds : []), ...(c.collectionId ? [c.collectionId] : [])])])];
    settings.innerHTML = `<form><div class="cp-head"><h2>Content Player Setup</h2><button type="button" data-close aria-label="Close settings">×</button></div>
      <label>Playback mode<select name="playbackMode"><option value="sequential">Sequential</option></select></label>
      <label>Content source<select name="contentSource">${[['currentView','Current view'],['all','All contents'],['selected','Selected contents'],['collection','Collection'],['filtered','Filtered contents']].map(([v,l]) => `<option value="${v}" ${draft.contentSource === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Collection<select name="collectionId"><option value="">Choose collection</option>${collections.map(id => `<option value="${escape(id)}" ${draft.collectionId === id ? 'selected' : ''}>${escape(id)}</option>`).join('')}</select></label>
      <div class="cp-options">${[['autoNext','Auto next'],['repeat','Repeat queue'],['shuffle','Shuffle'],['fullscreen','Fullscreen'],['skipUnavailable','Skip unavailable content'],['pauseOnInteraction','Pause on interaction']].map(([k,l]) => `<label>${l}<input name="${k}" type="checkbox" ${draft[k] ? 'checked' : ''}></label>`).join('')}</div>
      ${field('initialDelaySeconds','Initial delay (sec)')}${field('contentDelaySeconds','Delay between contents (sec)')}
      <fieldset><legend>Content duration</legend>${Object.entries(draft.contentDurations).map(([k,v]) => `<label>${k}<input name="duration-${k}" type="number" min="1" max="86400" step="1" value="${v ?? ''}" placeholder="${['audio','video'].includes(k) ? 'Auto' : 'Manual'}" aria-label="${k} duration in seconds"></label>`).join('')}<small>Blank: media plays to completion; other content waits for Next.</small></fieldset>
      <label>Transition<select name="transition"><option value="fade" ${draft.transition === 'fade' ? 'selected' : ''}>Fade</option><option value="none" ${draft.transition === 'none' ? 'selected' : ''}>None</option></select></label>${field('transitionDurationMilliseconds','Transition duration (ms)',5000)}
      <details><summary>Select contents (${selected.size})</summary><div class="cp-choices">${contents.map(c => `<label><input type="checkbox" data-select="${escape(c.id)}" ${selected.has(c.id) ? 'checked' : ''}>${escape(c.title)}</label>`).join('')}</div><label>Collection name<input name="collectionName" maxlength="100"></label><button type="button" data-save-collection>Save selection as collection</button></details>
      <details><summary>Individual card duration</summary><label>Card<select name="overrideCard"><option value="">Choose card</option>${contents.map(c => `<option value="${escape(c.id)}">${escape(c.title)}</option>`).join('')}</select></label><label>Duration mode<select name="overrideMode"><option value="inherit">Inherit</option><option value="manual">Manual</option><option value="timer">Timer</option><option value="mediaEnd">Media end</option></select></label><label>Seconds<input name="overrideSeconds" type="number" min="1" max="86400" value="15"></label><button type="button" data-override>Save card duration</button></details>
      <p>Controller: ↑/↓ or LB/RB Navigate · ←/→ Adjust · A Confirm · B Back · Menu Save & Play</p>
      <p>Settings are saved on this device. Play captures the chosen queue. Saved changes apply to the next Play.</p><div class="cp-controls"><button type="button" data-reset>Reset</button><button type="submit">Save</button><button type="submit" data-play>▶ Play</button></div></form>`;
    const form = settings.querySelector('form');
    settings.querySelector('[data-close]').onclick = () => settings.close();
    settings.querySelector('[data-reset]').onclick = () => { draft = structuredClone(DEFAULT_SETUP); renderSettings(); };
    settings.querySelectorAll('[data-select]').forEach(el => { el.onchange = () => el.checked ? selected.add(el.dataset.select) : selected.delete(el.dataset.select); });
    settings.querySelector('[data-save-collection]').onclick = () => {
      const name = form.elements.collectionName.value.trim();
      if (!name || !selected.size) return toast('Enter a collection name and select contents.');
      const next = { ...savedCollections, [name]: [...selected] };
      if (persist(COLLECTIONS_KEY, next)) {
        savedCollections = next;
        const option = document.createElement('option'); option.value = name; option.textContent = name;
        form.elements.collectionId.append(option); form.elements.collectionId.value = name;
        form.elements.contentSource.value = 'collection'; toast('Collection saved.');
      }
    };
    const card = form.elements.overrideCard;
    card.onchange = () => { const o = overrides[card.value] || getContents().find(c => c.id === card.value)?.playerSetup || {}; form.elements.overrideMode.value = o.durationMode || 'inherit'; form.elements.overrideSeconds.value = o.durationSeconds || 15; };
    settings.querySelector('[data-override]').onclick = () => {
      if (!card.value) return toast('Choose a card.');
      const mode = form.elements.overrideMode.value;
      const seconds = Number(form.elements.overrideSeconds.value);
      if (mode === 'timer' && (!Number.isInteger(seconds) || seconds < 1 || seconds > 86400)) return toast('Duration must be 1–86400 seconds.');
      if (mode === 'mediaEnd' && !['audio','video'].includes(contentKind(getContents().find(c => c.id === card.value)))) return toast('Media end requires audio or video.');
      const next = { ...overrides, [card.value]: mode === 'inherit' ? { durationMode: 'inherit' } : { durationMode: mode, durationSeconds: seconds } };
      if (persist(OVERRIDES_KEY, next)) { overrides = next; toast('Card duration saved.'); }
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      const input = Object.fromEntries(new FormData(form));
      for (const k of ['autoNext','repeat','shuffle','fullscreen','skipUnavailable','pauseOnInteraction']) input[k] = form.elements[k].checked;
      for (const k of ['initialDelaySeconds','contentDelaySeconds','transitionDurationMilliseconds']) input[k] = Number(input[k]);
      input.contentDurations = Object.fromEntries(Object.keys(DEFAULT_SETUP.contentDurations).map(k => [k, input[`duration-${k}`] === '' ? null : Number(input[`duration-${k}`])]));
      const next = normalizeSetup(input);
      if (!persist(KEY, next)) return;
      setup = next; settings.close();
      if (event.submitter?.hasAttribute('data-play')) start(); else toast('Player settings saved.');
    };
  }
  // A running session keeps its configuration even when saved settings change.
  let session = setup;
  let sessionOverrides = {};
  function cleanup() {
    generation++; clearTimeout(loadTimer); nextAction = null;
    if (media) { media.pause(); media.removeAttribute('src'); media.load(); media = null; }
    youtube = null; stage.replaceChildren();
  }
  function showStatus(message) { status.textContent = message; }
  function wait(seconds, action, label) { remaining = total = seconds * 1000; nextAction = action; phase = label; lastTick = performance.now(); }
  function start() {
    controllerFocus = null;
    cleanup(); session = structuredClone(setup); sessionOverrides = structuredClone(overrides);
    let source = session.contentSource === 'all' ? getContents() : session.contentSource === 'filtered' ? getFiltered() : session.contentSource === 'selected' ? getContents().filter(c => selected.has(c.id)) : session.contentSource === 'collection' ? getContents().filter(c => session.collectionId && (c.collectionId === session.collectionId || c.collectionIds?.includes(session.collectionId))) : getCurrentView();
    if (session.contentSource === 'collection' && Object.hasOwn(savedCollections, session.collectionId)) {
      const ids = savedCollections[session.collectionId];
      source = Array.isArray(ids) ? ids.map(id => getContents().find(c => c.id === id)).filter(Boolean) : [];
    }
    queue = structuredClone(source); unavailable = new Set(); index = 0; paused = false;
    if (!player.open) player.showModal();
    if (!queue.length) { stop('No contents in the selected source. Use ⚙ to choose another source.'); return false; }
    if (session.shuffle) queue = shuffled(queue);
    if (session.fullscreen) fullscreen();
    wait(session.initialDelaySeconds, display, 'Starting'); update();
    return true;
  }
  function stop(message = 'Stopped') { cleanup(); phase = 'stopped'; paused = false; showStatus(message); update(); }
  function advance(direction = 1) {
    if (!queue.length) return;
    cleanup();
    let candidate = index + direction;
    if (candidate < 0) candidate = session.repeat ? queue.length - 1 : 0;
    if (candidate >= queue.length) {
      if (!session.repeat) return stop('Playback complete');
      candidate = 0; if (session.shuffle) queue = shuffled(queue);
    }
    index = candidate; display();
  }
  function complete() {
    if (['Next content in', 'manual', 'stopped'].includes(phase)) return;
    if (session.autoNext) wait(session.contentDelaySeconds, () => advance(), 'Next content in');
    else { nextAction = null; phase = 'manual'; showStatus('Content complete — press Next'); }
    media?.pause(); youtubeCommand('pauseVideo');
  }
  function fail(message) {
    clearTimeout(loadTimer); unavailable.add(queue[index].id);
    if (session.skipUnavailable && unavailable.size < queue.length) {
      wait(0, () => advance(), 'Skipping unavailable content');
    } else stop(unavailable.size >= queue.length ? 'No available content' : message);
  }
  function display() {
    cleanup(); phase = 'loading'; remaining = total = 0;
    const token = generation, c = queue[index], p = c.payload || {}, kind = contentKind(c);
    const override = sessionOverrides[c.id]?.durationMode === 'inherit' ? {} : sessionOverrides[c.id] || c.playerSetup;
    const policy = durationPolicy(c, session, override);
    stage.style.animation = session.transition === 'fade' ? `cp-fade ${session.transitionDurationMilliseconds}ms ease` : 'none';
    const heading = document.createElement('h2'); heading.textContent = c.title || 'Untitled'; stage.append(heading);
    const primary = primaryContentImage(c);
    if (primary && kind !== 'image') {
      const poster = document.createElement('img'); poster.src = primary; poster.alt = c.title || ''; stage.append(poster);
    }
    let readyCalled = false;
    const ready = () => {
      if (generation !== token || readyCalled) return;
      readyCalled = true; clearTimeout(loadTimer); phase = 'playing';
      if (policy.mode === 'timer') wait(policy.seconds, complete, 'Playing');
      else if (policy.mode === 'manual') { phase = 'manual'; showStatus('Manual — press Next when ready'); }
      else showStatus('Playing to completion');
      update();
    };
    const error = () => { if (generation === token) fail('Content unavailable — use Next or change settings'); };
    loadTimer = setTimeout(error, 20000);
    if (c.available === false || unavailable.has(c.id)) return error();
    if (c.type === 'youtube_video_url') {
      const id = p.videoId || (p.youtubeUrl || c.sourceUrl || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/)?.[1];
      if (!/^[\w-]{11}$/.test(id || '')) return error();
      const frame = document.createElement('iframe');
      frame.src = `https://www.youtube.com/embed/${id}?enablejsapi=1&autoplay=1&origin=${encodeURIComponent(location.origin)}`;
      frame.title = c.title || 'Video'; frame.allow = 'autoplay; encrypted-media; fullscreen';
      youtube = frame; stage.append(frame);
      frame.onload = () => {
        if (generation !== token) return;
        frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'contentus-player' }), 'https://www.youtube.com');
        for (const event of ['onReady', 'onStateChange', 'onError']) {
          frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: [event] }), 'https://www.youtube.com');
        }
        youtubeCommand(paused ? 'pauseVideo' : 'playVideo');
        showStatus('Waiting for video — press Play if playback is blocked');
      };
      // The timer starts only on the provider's PLAYING event.
      frame._ready = ready; frame._error = error; frame._complete = complete;
      frame._policy = policy;
    } else if (['audio','video'].includes(kind)) {
      const url = safeUrl(p.audioUrl || p.videoUrl || c.sourceUrl || ''); if (!url) return error();
      media = document.createElement(kind); media.controls = true; media.preload = 'auto'; media.src = url;
      media.setAttribute('playsinline',''); stage.append(media);
      media.onplaying = ready;
      media.onended = () => { if (generation === token) complete(); };
      media.onerror = error;
      media.onpause = () => { if (generation === token && !media?.ended && !paused && ['playing', 'Playing'].includes(phase)) setPaused(true); };
      media.onplay = () => { if (generation === token && paused) setPaused(false); };
      if (!paused) media.play().catch(() => { if (generation === token) { clearTimeout(loadTimer); showStatus('Press Play on the media to begin'); } });
    } else if (kind === 'image') {
      const url = safeUrl(primary || p.localImageUrl || p.imageUrl || c.imageUrl || c.sourceUrl || ''); if (!url) return error();
      const image = document.createElement('img'); image.alt = c.title || ''; image.onload = ready; image.onerror = error; image.src = url; stage.append(image);
    } else if (c.type === 'model_3d' || p.elementType || /\.glb(?:$|\?)/i.test(String(p.modelUrl || c.sourceUrl || ''))) {
      const q = new URLSearchParams();
      if (p.elementType) q.set('element', String(p.elementType));
      if (p.params && typeof p.params === 'object') q.set('params', JSON.stringify(p.params));
      const modelUrl = safeUrl(p.modelUrl || c.sourceUrl || '');
      if (modelUrl) q.set('src', modelUrl);
      if (!q.toString()) return error();
      const viewerUrl = `/3d-viewer.html?${q.toString()}`;
      const frame = document.createElement('iframe'); frame.title = c.title || '3D Model'; frame.src = viewerUrl; frame.onload = ready; frame.onerror = error; stage.append(frame);
    } else if (['webpage','document','interactive'].includes(kind) && (p.infographicUrl || p.documentUrl || c.sourceUrl)) {
      const url = safeUrl(p.infographicUrl || p.documentUrl || c.sourceUrl); if (!url) return error();
      const frame = document.createElement('iframe'); frame.title = c.title || 'Content'; frame.sandbox = 'allow-scripts allow-forms'; frame.referrerPolicy = 'no-referrer'; frame.src = url; frame.onload = ready; frame.onerror = error; stage.append(frame);
      const link = document.createElement('a'); link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'Open original (if embedding is unavailable)'; stage.append(link);
    } else {
      const body = document.createElement('p'); body.textContent = p.body || p.markdown || p.excerpt || c.summary || '';
      stage.append(body);
      for (const section of p.sections || []) { const text = document.createElement('p'); text.textContent = [section.beat, section.copy].filter(Boolean).join('\n'); stage.append(text); }
      ready();
    }
    update();
  }
  function youtubeCommand(func) { youtube?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), 'https://www.youtube.com'); }
  window.addEventListener('message', event => {
    if (!youtube || event.source !== youtube.contentWindow || event.origin !== 'https://www.youtube.com') return;
    let data; try { data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data; } catch { return; }
    if (data.event === 'onReady') youtubeCommand(paused ? 'pauseVideo' : 'playVideo');
    const state = data.event === 'onStateChange' ? data.info : data.info?.playerState;
    if (state === 1) { youtube._ready(); if (paused) setPaused(false); }
    if (state === 2 && !paused && ['playing', 'Playing'].includes(phase)) setPaused(true);
    if (state === 0 && !['Next content in','manual','stopped'].includes(phase)) youtube._complete();
    if (data.event === 'onError') youtube._error();
  });
  function setPaused(value) {
    paused = value; lastTick = performance.now();
    if (media) { if (value) media.pause(); else if (!media.ended) media.play().catch(() => showStatus('Press Play on the media to resume')); }
    youtubeCommand(value ? 'pauseVideo' : 'playVideo'); update();
  }
  function update() {
    copyButton.disabled = !queue[index] || phase === 'stopped';
    player.querySelector('#cp-position').textContent = queue.length ? `Content ${index + 1} / ${queue.length}` : 'Content Player';
    player.querySelector('[data-action=pause]').textContent = paused || phase === 'stopped' ? 'Play' : 'Pause';
    player.querySelector('progress').value = total ? Math.max(0, Math.min(1, 1 - remaining / total)) : media?.duration ? media.currentTime / media.duration : 0;
    if (nextAction && phase !== 'stopped') showStatus(`${paused ? 'Paused · ' : ''}${phase} ${Math.ceil(remaining / 1000)} sec`);
    else if (paused) showStatus('Paused');
  }
  setInterval(() => {
    const now = performance.now(), elapsed = now - lastTick; lastTick = now;
    if (!player.open || paused || phase === 'stopped') return;
    if (nextAction) { remaining = Math.max(0, remaining - elapsed); if (remaining === 0) { const action = nextAction; nextAction = null; action(); } }
    update();
  }, 100);
  async function fullscreen() { try { if (document.fullscreenElement) await document.exitFullscreen(); else await player.requestFullscreen(); } catch { toast('Fullscreen is unavailable.'); } }
  async function copyContent() {
    const text = contentClipboardText(queue[index]);
    if (!text) return toast('This content has no text to copy.');
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {
        const field = document.createElement('textarea');
        field.value = text; field.readOnly = true;
        field.style.cssText = 'position:fixed;left:-10000px;top:0';
        const previousFocus = document.activeElement;
        player.append(field);
        try { field.select(); if (!document.execCommand('copy')) throw new Error('Clipboard unavailable'); }
        finally { field.remove(); previousFocus?.focus(); }
      }
      toast('All content text copied.');
    } catch { toast('Unable to copy text. Check clipboard permission and try again.'); }
  }
  player.addEventListener('click', event => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'settings') openSettings();
    if (action === 'copy') copyContent();
    if (action === 'close') player.close();
    if (action === 'stop') stop();
    if (action === 'previous') advance(-1);
    if (action === 'next') advance();
    if (action === 'pause') { if (phase === 'stopped') start(); else setPaused(!paused); }
    if (action === 'fullscreen') fullscreen();
  });
  for (const name of ['pointerdown','keydown']) stage.addEventListener(name, () => { if (session.pauseOnInteraction && !paused && phase !== 'stopped') setPaused(true); });
  player.addEventListener('close', () => stop());
  for (const dialog of [settings, player]) dialog.addEventListener('keydown', event => event.stopPropagation());
  function settingsControls() {
    return [...settings.querySelectorAll('button, input, select, summary, a[href]')]
      .filter(el => !el.disabled && el.getClientRects().length > 0);
  }
  function focusSetting(direction) {
    const controls = settingsControls();
    if (!controls.length) return;
    const current = controls.indexOf(document.activeElement);
    const next = controls[(current + direction + controls.length) % controls.length];
    next.focus(); next.scrollIntoView({ block: 'nearest' });
  }
  function adjustSetting(direction) {
    const el = document.activeElement;
    if (!settings.contains(el)) return focusSetting(1);
    if (el.matches('select')) {
      el.selectedIndex = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + direction));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (el.matches('input[type="number"]')) {
      if (direction > 0) el.stepUp(); else el.stepDown();
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (el.matches('input[type="checkbox"]')) {
      el.checked = direction > 0; el.dispatchEvent(new Event('change', { bubbles: true }));
    } else focusSetting(direction);
  }
  function handleGamepadButton(index) {
    if (!settings.open && !player.open) {
      if (index !== 10 || document.querySelector('dialog[open]')) return false;
      openSettings(); return true;
    }
    if (settings.open) {
      if (index === 1) settings.close();
      if (index === 0) {
        const el = document.activeElement;
        if (settings.contains(el) && el.matches('button, input[type="checkbox"], summary, a[href]')) el.click();
        else if (el?.matches('select')) adjustSetting(1);
        else focusSetting(1);
      }
      if (index === 9) settings.querySelector('[data-play]').click();
      if (index === 4) focusSetting(-1);
      if (index === 5) focusSetting(1);
      return true;
    }
    if (index === 0) {
      if (controllerFocus?.isConnected && player.contains(controllerFocus) && controllerFocus === document.activeElement) controllerFocus.click();
      else if (phase === 'stopped') start();
      else setPaused(!paused);
    }
    if (index === 1) player.close();
    if (index === 2) stop();
    if ([3, 9].includes(index)) openSettings();
    if (index === 10) focusPlayerControl();
    if (index === 4) advance(-1);
    if (index === 5) advance();
    if (index === 8) fullscreen();
    return true;
  }
  function focusPlayerControl(direction) {
    const controls = [...player.querySelectorAll('button, a[href]')].filter(el => !el.disabled && el.getClientRects().length > 0);
    const current = direction && controls.includes(controllerFocus) ? controllerFocus : player.querySelector('[data-action="pause"]');
    let next = current;
    if (direction) {
      const rect = current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      let best = Infinity;
      for (const control of controls) {
        if (control === current) continue;
        const r = control.getBoundingClientRect();
        const dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
        const horizontal = direction === 'left' || direction === 'right';
        const forward = direction === 'left' ? -dx : direction === 'right' ? dx : direction === 'up' ? -dy : dy;
        const score = forward + Math.abs(horizontal ? dy : dx) * 2.4;
        if (forward > 4 && score < best) { next = control; best = score; }
      }
    }
    player.querySelectorAll('.cp-gp-focus').forEach(el => el.classList.remove('cp-gp-focus'));
    controllerFocus = next; next.classList.add('cp-gp-focus'); next.focus(); next.scrollIntoView({ block: 'nearest' });
  }
  player.addEventListener('pointerdown', () => {
    controllerFocus?.classList.remove('cp-gp-focus'); controllerFocus = null;
  });
  function handleGamepadDirection(direction, source = 'dpad') {
    if (!settings.open && !player.open) return false;
    if (settings.open) {
      if (direction === 'up' || direction === 'down') focusSetting(direction === 'down' ? 1 : -1);
      else adjustSetting(direction === 'right' ? 1 : -1);
    } else if (source === 'stick') {
      focusPlayerControl(direction);
    } else {
      if (direction === 'left') advance(-1);
      if (direction === 'right') advance();
      if (direction === 'up' || direction === 'down') stage.scrollBy({ top: direction === 'down' ? 140 : -140, behavior: 'smooth' });
    }
    return true;
  }
  function handleGamepadScroll(delta) {
    if (!settings.open && !player.open) return false;
    (settings.open ? settings : stage).scrollBy(0, delta);
    return true;
  }
  const hint = document.createElement('small');
  hint.textContent = 'Left stick: Navigate controls · L3: Focus Play/Pause · A: Activate / Play/Pause · B: Close · X: Stop · Y/Menu: Settings · LB/RB or D-pad ←/→: Previous/Next · View: Fullscreen';
  player.append(hint);
  return { openSettings, play: start, stop, handleGamepadButton, handleGamepadDirection, handleGamepadScroll };
}
