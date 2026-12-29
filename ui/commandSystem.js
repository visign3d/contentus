import { getDomainTheme, renderDomainIconSvg } from './domainTheme.js?v=20261217-dt1';
import { getLanguage, normalizeLanguage, setLanguage, t as i18nT } from './i18n.js?v=20261224-lang1';

const HISTORY_KEY = 'contentus_cmd_history_v1';
const MAX_HISTORY = 40;

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function norm(s) {
  return String(s ?? '').trim().toLowerCase();
}

/**
 * Simple fuzzy subsequence scorer.
 * Returns > 0 on match (higher = better), 0 on no match.
 */
function fuzzyScore(query, target) {
  const q = norm(query);
  const t = norm(target);
  if (!q) return 1;
  if (t === q) return 1000;
  if (t.startsWith(q)) return 800 - (t.length - q.length) * 0.5;
  const idx = t.indexOf(q);
  if (idx >= 0) return 550 - idx * 3 - (t.length - q.length) * 0.25;

  let qi = 0;
  let score = 0;
  let streak = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      qi++;
      streak++;
      score += 18 + streak * 6;
      if (ti === 0 || t[ti - 1] === ' ' || t[ti - 1] === '-' || t[ti - 1] === '_') score += 14;
    } else {
      streak = 0;
    }
  }
  return qi === q.length ? Math.max(10, score - t.length * 0.2) : 0;
}

/**
 * Parse raw command line into { cmdRaw, argRaw, hasSpace } preserving trailing spaces
 * so auto-suggestion knows whether the user is completing a command or its arguments.
 */
export function parseCommandInput(raw) {
  const str = String(raw ?? '');
  const trimmedLeft = str.replace(/^\s+/, '').replace(/^\/+/, '');
  const spaceIdx = trimmedLeft.search(/\s/);
  if (spaceIdx === -1) {
    return { cmdRaw: trimmedLeft, argRaw: '', hasSpace: false };
  }
  return {
    cmdRaw: trimmedLeft.slice(0, spaceIdx),
    argRaw: trimmedLeft.slice(spaceIdx + 1).replace(/^\s+/, ''),
    hasSpace: true,
  };
}

export function createCommandSystem(ctx) {
  const commands = [];
  const commandMap = new Map(); // lowercase name/alias -> command def

  let history = loadHistory();
  let historyIdx = -1;
  let activeIndex = 0;
  let currentSuggestions = [];
  let ghostCompletion = ''; // full suggested string for current input
  let lastClosedAt = 0;

  const barEl = document.getElementById('cmdToolbarBar');
  const dropdownEl = document.getElementById('cmdDropdown');
  const input = document.getElementById('cmdInput');
  const ghostEl = document.getElementById('cmdGhostText');
  const listEl = document.getElementById('cmdSuggestList');
  const outputEl = document.getElementById('cmdOutput');
  const hintEl = document.getElementById('cmdHintRight');
  const clearBtn = document.getElementById('btnCmdClear');

  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const arr = JSON.parse(raw || '[]');
      return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string' && x.trim()).slice(0, MAX_HISTORY) : [];
    } catch {
      return [];
    }
  }

  function pushHistory(line) {
    const clean = String(line || '').trim();
    if (!clean) return;
    history = [clean, ...history.filter((x) => x !== clean)].slice(0, MAX_HISTORY);
    historyIdx = -1;
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      // ignore quota errors
    }
  }

  function register(def) {
    commands.push(def);
    commandMap.set(norm(def.name), def);
    for (const a of def.aliases || []) {
      commandMap.set(norm(a), def);
    }
  }

  function findCommand(token) {
    return commandMap.get(norm(token)) || null;
  }

  function resolveDomain(rawQuery) {
    const domains = ctx.getState()?.domains || [];
    const q = norm(rawQuery);
    if (!q) return null;
    const singular = q.length > 2 && q.endsWith('s') ? q.slice(0, -1) : q;
    const exact = domains.find((d) => {
      const n = norm(d.name);
      const rawN = norm(d._rawName);
      const id = norm(d.id);
      const shortId = id.replace(/^dom_/, '');
      return n === q || n === singular || (rawN && (rawN === q || rawN === singular)) || id === q || shortId === q || shortId === singular;
    });
    if (exact) return exact;
    return (
      domains
        .map((d) => ({
          d,
          score: Math.max(
            fuzzyScore(q, d.name),
            fuzzyScore(singular, d.name),
            d._rawName ? fuzzyScore(q, d._rawName) : 0,
            d._rawName ? fuzzyScore(singular, d._rawName) : 0,
            fuzzyScore(q, d.id),
            fuzzyScore(singular, d.id)
          ),
        }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)[0]?.d || null
    );
  }

  function getDomainOptions(prefix, domainQuery) {
    const state = ctx.getState();
    const domains = state?.domains || [];
    const contents = state?.contents || [];
    const counts = new Map();
    for (const c of contents) counts.set(c.domainId, (counts.get(c.domainId) || 0) + 1);
    const domainOpts = [
      {
        value: 'domain icon',
        label: 'icon',
        displayPrefix: `${prefix} domain `,
        detail: `${prefix === 'show' ? 'Show' : 'Hide'} domain icons on cards & thumbnails`,
        executeOnClick: true,
      },
      ...domains.flatMap((d) => {
        const base = {
          value: `domain ${d.name}`,
          label: d.name,
          displayPrefix: `${prefix} domain `,
          detail: `${counts.get(d.id) || 0} items · ${d.id}`,
          domainTheme: getDomainTheme(d),
          executeOnClick: true,
        };
        if (prefix !== 'show') return [base];
        return [
          base,
          {
            value: `domain ${d.name} add`,
            label: `${d.name} add`,
            displayPrefix: `${prefix} domain `,
            detail: `Add ${d.name} to active domain filters (${counts.get(d.id) || 0} items)`,
            domainTheme: getDomainTheme(d),
            executeOnClick: true,
          },
        ];
      }),
    ];
    const q = norm(domainQuery);
    const singular = q.length > 2 && q.endsWith('s') ? q.slice(0, -1) : q;
    const primary = rankOptions(domainQuery, domainOpts);
    if (primary.length || singular === q) return primary;
    return rankOptions(singular, domainOpts);
  }

  // =========================================================================
  // BUILT-IN COMMAND REGISTRY
  // =========================================================================

  register({
    name: 'play',
    syntax: 'play content',
    category: 'Player',
    description: 'Start playing the content using saved player settings',
    completeArgs(partial) {
      return rankOptions(partial, [{ value: 'content', label: 'content', detail: 'Start playing the content', executeOnClick: true }]);
    },
    run(arg) {
      if (norm(arg) !== 'content') return { ok: false, message: 'Usage: play content' };
      if (!ctx.playContent || ctx.playContent() === false) return { ok: false, message: 'No contents in the selected player source.' };
      return { ok: true, close: true };
    },
  });

  register({
    name: 'show',
    aliases: [],
    syntax: 'show <all|none|n|title|hover|domain <name>>',
    category: 'Filter',
    description: 'Show all tiles, none (0), n tiles, titles, hover widget info, or a domain',
    completeArgs(partial) {
      const raw = String(partial ?? '');
      // Auto domain name suggestion activates ONLY if the "domain" keyword is typed + space
      const domMatch = raw.match(/^domain\s+(.*)$/i);
      if (domMatch) {
        return getDomainOptions('show', domMatch[1]);
      }

      const trimmed = raw.trim();
      const baseOpts = [
        { value: 'all', label: 'all', detail: 'Show all tiles (clear limits & filters)', executeOnClick: true },
        { value: 'none', label: 'none', detail: 'Hide all tiles (show 0 tiles)', executeOnClick: true },
        { value: 'title', label: 'title', detail: 'Show content titles on cards & thumbnails', executeOnClick: true },
        { value: 'hover', label: 'hover', detail: 'Show on-hover widget info (span badge, controls & resize handles)', executeOnClick: true },
        { value: 'widget info', label: 'widget info', detail: 'Alias for "show hover" — show on-hover widget overlays', executeOnClick: true },
        { value: 'domain ', label: 'domain', detail: 'Show a specific domain (type "domain " for domain suggestions)', executeOnClick: false },
      ];
      if (/^\d+$/.test(trimmed)) {
        const n = Math.min(500, parseInt(trimmed, 10));
        return [
          {
            value: String(n),
            label: String(n),
            detail: n === 0 ? 'Show 0 tiles (same as show none)' : `Show ${n} tile${n === 1 ? '' : 's'}`,
            executeOnClick: true,
          },
          ...rankOptions(trimmed, baseOpts),
        ];
      }
      const presetCounts = [
        { value: '12', label: '12', detail: 'Show 12 tiles', executeOnClick: true },
        { value: '24', label: '24', detail: 'Show 24 tiles', executeOnClick: true },
        { value: '50', label: '50', detail: 'Show 50 tiles', executeOnClick: true },
      ];
      return rankOptions(trimmed, [...baseOpts, ...presetCounts]);
    },
    run(arg) {
      const raw = String(arg ?? '').trim();
      const q = norm(raw);
      if (!q) return { ok: false, message: 'Usage: show all | show none | show <n> | show domain <name>' };
      if (q === 'all') {
        ctx.showAll();
        return { ok: true, message: 'Showing all tiles', close: true };
      }
      if (q === 'none' || q === '0') {
        ctx.showNone();
        return { ok: true, message: 'Showing 0 tiles (none)', close: true };
      }
      if (q === 'title' || q === 'titles') {
        ctx.setShowTitles(true);
        return { ok: true, message: 'Showing content titles', close: true };
      }
      if (['hover', 'hover info', 'hover-info', 'widget info', 'widget-info', 'widget'].includes(q)) {
        ctx.setShowHoverInfo?.(true);
        return { ok: true, message: 'Showing on-hover widget info', close: true };
      }
      if (/^\d+$/.test(q)) {
        const n = Math.min(500, parseInt(q, 10));
        if (n <= 0) {
          ctx.showNone();
          return { ok: true, message: 'Showing 0 tiles (none)', close: true };
        }
        ctx.setContentCount(n);
        return { ok: true, message: `Showing ${n} tile${n === 1 ? '' : 's'}`, close: true };
      }
      const domMatch = raw.match(/^domain(?:\s+(.*))?$/i);
      if (domMatch) {
        const domArg = (domMatch[1] || '').trim();
        if (!domArg) {
          return { ok: false, message: 'Type a domain name after "show domain " (e.g. show domain Artwork)' };
        }
        const domQ = norm(domArg);
        if (domQ === 'icon' || domQ === 'icons') {
          ctx.setShowDomainIcons(true);
          return { ok: true, message: 'Showing domain icons', close: true };
        }
        if (domQ === 'all') {
          ctx.setDomainFilter(null);
          return { ok: true, message: 'Showing all domains', close: true };
        }
        const addMatch = domArg.match(/^(.+?)\s+add$/i);
        if (addMatch) {
          const targetArg = addMatch[1].trim();
          const best = resolveDomain(targetArg);
          if (!best) return { ok: false, message: `Unknown domain "${targetArg}"` };
          if (typeof ctx.addDomainFilter === 'function') ctx.addDomainFilter(best.id);
          else ctx.setDomainFilter(best.id);
          return { ok: true, message: `Added domain to filters → ${best.name}`, close: true };
        }
        const best = resolveDomain(domArg);
        if (!best) return { ok: false, message: `Unknown domain "${domArg}"` };
        ctx.setDomainFilter(best.id);
        return { ok: true, message: `Showing domain → ${best.name}`, close: true };
      }
      return { ok: false, message: 'Usage: show all | show none | show <n> | show domain <name> [add]' };
    },
  });

  register({
    name: 'hide',
    aliases: [],
    syntax: 'hide <title|hover|domain <name>>',
    category: 'Filter',
    description: 'Hide content titles, hover widget info, or all tiles from a domain',
    completeArgs(partial) {
      const raw = String(partial ?? '');
      // Auto domain name suggestion activates ONLY if the "domain" keyword is typed + space
      const domMatch = raw.match(/^domain\s+(.*)$/i);
      if (domMatch) {
        return getDomainOptions('hide', domMatch[1]);
      }
      return rankOptions(raw.trim(), [
        {
          value: 'title',
          label: 'title',
          detail: 'Hide content titles on cards & thumbnails',
          executeOnClick: true,
        },
        {
          value: 'hover',
          label: 'hover',
          detail: 'Hide on-hover widget info (span badge, controls & resize handles)',
          executeOnClick: true,
        },
        {
          value: 'widget info',
          label: 'widget info',
          detail: 'Alias for "hide hover" — hide on-hover widget overlays',
          executeOnClick: true,
        },
        {
          value: 'domain ',
          label: 'domain',
          detail: 'Hide a specific domain (type "domain " for domain suggestions)',
          executeOnClick: false,
        },
      ]);
    },
    run(arg) {
      const raw = String(arg ?? '').trim();
      const q = norm(raw);
      if (q === 'title' || q === 'titles') {
        ctx.setShowTitles(false);
        return { ok: true, message: 'Hidden content titles', close: true };
      }
      if (['hover', 'hover info', 'hover-info', 'widget info', 'widget-info', 'widget'].includes(q)) {
        ctx.setShowHoverInfo?.(false);
        return { ok: true, message: 'Hidden on-hover widget info', close: true };
      }
      const domMatch = raw.match(/^domain(?:\s+(.*))?$/i);
      if (!domMatch) {
        return { ok: false, message: 'Usage: hide title | hide hover | hide domain <name>' };
      }
      const domArg = (domMatch[1] || '').trim();
      if (!domArg) {
        return { ok: false, message: 'Type a domain name or "icon" after "hide domain "' };
      }
      if (norm(domArg) === 'icon' || norm(domArg) === 'icons') {
        ctx.setShowDomainIcons(false);
        return { ok: true, message: 'Hidden domain icons', close: true };
      }
      const best = resolveDomain(domArg);
      if (!best) return { ok: false, message: `Unknown domain "${domArg}"` };
      ctx.hideDomain(best.id);
      return { ok: true, message: `Hidden domain → ${best.name}`, close: true };
    },
  });

  register({
    name: 'view',
    aliases: ['v', 'density'],
    syntax: 'view <thumb|compact|full>',
    category: 'View',
    description: 'Switch card display density (Thumb, Compact, or Full)',
    completeArgs(partial) {
      const opts = [
        { value: 'thumb', label: 'thumb', detail: '150×150 px glanceable thumbnail mosaic' },
        { value: 'compact', label: 'compact', detail: '236×240 px compact visual cards' },
        { value: 'full', label: 'full', detail: 'Full-width spacious editorial cards' },
      ];
      return rankOptions(partial, opts);
    },
    run(arg) {
      const raw = norm(arg);
      const map = { thumb: 'thumbnail', thumbnail: 'thumbnail', t: 'thumbnail', compact: 'compact', c: 'compact', full: 'full', f: 'full' };
      const target = map[raw];
      if (!target) return { ok: false, message: 'Usage: view thumb | compact | full' };
      ctx.setViewDensity(target);
      return { ok: true, message: `View density → ${target === 'thumbnail' ? 'Thumb' : target[0].toUpperCase() + target.slice(1)}`, close: true };
    },
  });

  register({
    name: 'domain',
    aliases: ['dom', 'd'],
    syntax: 'domain <name|all>',
    category: 'Filter',
    description: 'Filter grid to a domain (or "all" to show every domain)',
    completeArgs(partial) {
      const state = ctx.getState();
      const domains = state?.domains || [];
      const contents = state?.contents || [];
      const counts = new Map();
      for (const c of contents) counts.set(c.domainId, (counts.get(c.domainId) || 0) + 1);
      const opts = [
        { value: 'all', label: 'all', detail: `Show all ${domains.length} domains (${contents.length} items)` },
        ...domains.map((d) => ({
          value: d.name,
          label: d.name,
          detail: `${counts.get(d.id) || 0} items · ${d.id}`,
          domainTheme: getDomainTheme(d),
          meta: d.id,
        })),
      ];
      return rankOptions(partial, opts);
    },
    run(arg) {
      const q = norm(arg);
      if (!q || q === 'all' || q === 'reset' || q === 'clear') {
        ctx.setDomainFilter(null);
        return { ok: true, message: 'Domain filter → All domains', close: true };
      }
      const domains = ctx.getState()?.domains || [];
      const exact = domains.find((d) => norm(d.name) === q || norm(d.id) === q || norm(d.id.replace(/^dom_/, '')) === q);
      const best =
        exact ||
        domains
          .map((d) => ({ d, score: Math.max(fuzzyScore(q, d.name), fuzzyScore(q, d.id)) }))
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)[0]?.d;
      if (!best) return { ok: false, message: `Unknown domain "${arg}". Try: domain all` };
      ctx.setDomainFilter(best.id);
      return { ok: true, message: `Filtered to domain → ${best.name}`, close: true };
    },
  });

  register({
    name: 'category',
    aliases: ['cat'],
    syntax: 'category <name|all>',
    category: 'Filter',
    description: 'Filter by item category (or "all" to clear category filter)',
    completeArgs(partial) {
      const cats = ctx.getCategories() || [];
      const opts = [
        { value: 'all', label: 'all', detail: 'Clear category filter' },
        ...cats.map((c) => ({
          value: c.name,
          label: c.name,
          detail: `${c.count} items`,
        })),
      ];
      return rankOptions(partial, opts);
    },
    run(arg) {
      const q = norm(arg);
      if (!q || q === 'all' || q === 'reset' || q === 'clear') {
        ctx.setCategoryFilter(null);
        return { ok: true, message: 'Category filter → All categories', close: true };
      }
      const cats = ctx.getCategories() || [];
      const best = cats
        .map((c) => ({ c, score: fuzzyScore(q, c.name) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)[0]?.c;
      if (!best) return { ok: false, message: `No category matching "${arg}"` };
      ctx.setCategoryFilter(best.name);
      return { ok: true, message: `Filtered to category → ${best.name}`, close: true };
    },
  });

  register({
    name: 'search',
    aliases: ['find', 'q'],
    syntax: 'search content | <content_name> / search <query>',
    category: 'Filter',
    description: 'Find content by name with search content | name; search query searches all text',
    completeArgs(partial) {
      const contents = ctx.getState()?.contents || [];
      const q = norm(partial);
      const byName = String(partial || '').match(/^content(?:\s*\|\s*(.*))?$/i);
      if (byName) {
        const query = norm(byName[1]);
        return contents
          .filter(c => norm(c.title).includes(query))
          .slice(0, 8)
          .map(c => ({ value: `content | ${c.title}`, label: c.title, displayPrefix: 'search content | ', detail: 'Find content by name', executeOnClick: true }));
      }
      if (!q) {
        return [
          { value: 'content | ', label: 'content | name', detail: 'Find content by name', executeOnClick: false },
          { value: 'Flipper Zero', label: 'Flipper Zero', detail: 'Item · Hardware multi-tool' },
          { value: 'Tokyo', label: 'Tokyo', detail: 'City · Asia' },
          { value: 'Oculus', label: 'Oculus', detail: 'Artwork · Dimension' },
        ];
      }
      return contents
        .map((c) => ({
          value: c.title,
          label: c.title,
          detail: `${ctx.domainName(c.domainId)} · ${c.type}`,
          score: fuzzyScore(q, `${c.title} ${(c.tags || []).join(' ')}`),
        }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 8);
    },
    run(arg) {
      const text = String(arg || '').trim();
      const byName = text.match(/^content\s*\|\s*(.*)$/i);
      if (byName) {
        const name = byName[1].trim();
        if (!name) return { ok: false, message: 'Usage: search content | content_name' };
        ctx.setSearchQuery(name, { titleOnly: true });
        return { ok: true, message: `Find content by name → "${name}"`, close: true };
      }
      ctx.setSearchQuery(text);
      return {
        ok: true,
        message: text ? `Search → "${text}"` : 'Cleared search query',
        close: true,
      };
    },
  });

  register({
    name: 'open',
    aliases: ['info', 'inspect'],
    syntax: 'open <item title>',
    category: 'Content',
    description: 'Open any item directly in the Info Drawer',
    completeArgs(partial) {
      const contents = ctx.getState()?.contents || [];
      const q = norm(partial);
      const ranked = contents
        .map((c) => ({
          value: c.title,
          label: c.title,
          detail: `${ctx.domainName(c.domainId)}${c.payload?.category ? ` · ${c.payload.category}` : ''}`,
          id: c.id,
          score: q ? fuzzyScore(q, `${c.title} ${c.id} ${(c.tags || []).join(' ')}`) : Number(c.qualityScore || 0) + 10,
        }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
      return ranked;
    },
    run(arg) {
      const q = norm(arg);
      if (!q) return { ok: false, message: 'Usage: open <item title> (e.g. open Flipper Zero)' };
      const contents = ctx.getState()?.contents || [];
      const exact = contents.find((c) => norm(c.title) === q || norm(c.id) === q);
      const best =
        exact ||
        contents
          .map((c) => ({ c, score: fuzzyScore(q, `${c.title} ${(c.tags || []).join(' ')}`) }))
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)[0]?.c;
      if (!best) return { ok: false, message: `No item found matching "${arg}"` };
      ctx.openItemInfo(best.id);
      return { ok: true, message: `Opened Info Drawer → ${best.title}`, close: true };
    },
  });

  register({
    name: 'map',
    aliases: ['osm', 'locate'],
    syntax: 'map <city name>',
    category: 'Content',
    description: 'Open a city directly in the in-app OpenStreetMap modal',
    completeArgs(partial) {
      const contents = ctx.getState()?.contents || [];
      const cities = contents.filter((c) => c.payload && Number.isFinite(Number(c.payload.lat)) && Number.isFinite(Number(c.payload.lon)));
      const q = norm(partial);
      return cities
        .map((c) => ({
          value: c.title,
          label: c.title,
          detail: `${c.payload.country || ''}${c.payload.region ? ` · ${c.payload.region}` : ''}`,
          score: q ? fuzzyScore(q, `${c.title} ${c.payload.country || ''} ${c.payload.region || ''}`) : 50,
        }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
    },
    run(arg) {
      const q = norm(arg);
      if (!q) return { ok: false, message: 'Usage: map <city name> (e.g. map Tokyo)' };
      const contents = ctx.getState()?.contents || [];
      const cities = contents.filter((c) => c.payload && Number.isFinite(Number(c.payload.lat)) && Number.isFinite(Number(c.payload.lon)));
      const exact = cities.find((c) => norm(c.title) === q);
      const best =
        exact ||
        cities
          .map((c) => ({ c, score: fuzzyScore(q, `${c.title} ${c.payload.country || ''}`) }))
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)[0]?.c;
      if (!best) return { ok: false, message: `No geocoded city found matching "${arg}"` };
      ctx.openCityMap(best);
      return { ok: true, message: `Opened OpenStreetMap → ${best.title}`, close: true };
    },
  });

  register({
    name: 'count',
    aliases: ['limit', 'n'],
    syntax: 'count <number|all>',
    category: 'Filter',
    description: 'Limit how many items are displayed on screen',
    completeArgs(partial) {
      const opts = [
        { value: 'all', label: 'all', detail: 'Show all matching items' },
        { value: '12', label: '12', detail: 'Show 12 items' },
        { value: '24', label: '24', detail: 'Show 24 items' },
        { value: '50', label: '50', detail: 'Show 50 items' },
        { value: '100', label: '100', detail: 'Show 100 items' },
      ];
      return rankOptions(partial, opts);
    },
    run(arg) {
      const q = norm(arg);
      if (!q || q === 'all' || q === 'reset' || q === 'none') {
        ctx.setContentCount(null);
        return { ok: true, message: 'Content count → All matching items', close: true };
      }
      const num = parseInt(q, 10);
      if (!Number.isFinite(num) || num < 1) return { ok: false, message: 'Usage: count <positive number | all>' };
      ctx.setContentCount(Math.min(500, num));
      return { ok: true, message: `Content count → ${Math.min(500, num)}`, close: true };
    },
  });

  register({
    name: 'sort',
    aliases: ['order'],
    syntax: 'sort <recommended|newest|quality|popular|random>',
    category: 'Filter',
    description: 'Change content sort order',
    completeArgs(partial) {
      const opts = [
        { value: 'recommended', label: 'recommended', detail: '★ For You (default)' },
        { value: 'newest', label: 'newest', detail: 'Most recently added first' },
        { value: 'quality', label: 'quality', detail: 'Highest quality score first' },
        { value: 'popular', label: 'popular', detail: 'Most liked & saved first' },
        { value: 'random', label: 'random', detail: '🔀 Shuffle content order' },
      ];
      return rankOptions(partial, opts);
    },
    run(arg) {
      const q = norm(arg);
      if (!['recommended', 'newest', 'quality', 'popular', 'random'].includes(q)) {
        return { ok: false, message: 'Usage: sort recommended | newest | quality | popular | random' };
      }
      ctx.setSortOrder(q);
      return { ok: true, message: `Sort order → ${q}`, close: true };
    },
  });

  register({
    name: 'randomize',
    aliases: ['shuffle', 'rand'],
    syntax: 'randomize',
    category: 'View',
    description: 'Shuffle the visible content items immediately',
    run() {
      ctx.randomizeContent();
      return { ok: true, message: 'Shuffled content order', close: true };
    },
  });

  register({
    name: 'dark',
    aliases: [],
    syntax: 'dark mode',
    category: 'View',
    description: 'Switch interface to Dark theme',
    quickExecute: true,
    completeArgs(partial) {
      return rankOptions(partial, [
        { value: 'mode', label: 'mode', detail: 'Switch interface to Dark theme', executeOnClick: true },
      ]);
    },
    run(arg) {
      const q = norm(arg);
      if (q && q !== 'mode') return { ok: false, message: 'Usage: dark mode' };
      ctx.setTheme('dark');
      return { ok: true, message: 'Theme → Dark mode', close: true };
    },
  });

  register({
    name: 'light',
    aliases: [],
    syntax: 'light mode',
    category: 'View',
    description: 'Switch interface to Light (Editorial) theme',
    quickExecute: true,
    completeArgs(partial) {
      return rankOptions(partial, [
        { value: 'mode', label: 'mode', detail: 'Switch interface to Light (Editorial) theme', executeOnClick: true },
      ]);
    },
    run(arg) {
      const q = norm(arg);
      if (q && q !== 'mode') return { ok: false, message: 'Usage: light mode' };
      ctx.setTheme('editorial');
      return { ok: true, message: 'Theme → Light mode', close: true };
    },
  });

  register({
    name: 'theme',
    aliases: ['th'],
    syntax: 'theme <editorial|dark|toggle>',
    category: 'View',
    description: 'Switch between Editorial (light) and Dark themes',
    completeArgs(partial) {
      const opts = [
        { value: 'editorial', label: 'editorial', detail: 'Warm Swiss Editorial light theme' },
        { value: 'dark', label: 'dark', detail: 'Midnight studio dark theme' },
        { value: 'toggle', label: 'toggle', detail: 'Toggle current theme' },
      ];
      return rankOptions(partial, opts);
    },
    run(arg) {
      const q = norm(arg) || 'toggle';
      const next = q === 'light' ? 'editorial' : q;
      if (!['editorial', 'dark', 'toggle'].includes(next)) {
        return { ok: false, message: 'Usage: theme editorial | dark | toggle' };
      }
      const applied = ctx.setTheme(next);
      return { ok: true, message: `Theme → ${applied}`, close: true };
    },
  });

  register({
    name: 'scale',
    aliases: ['sc'],
    syntax: 'scale <fit|scroll|toggle>',
    category: 'View',
    description: 'Switch canvas scale mode between Fit and Scroll',
    completeArgs(partial) {
      return rankOptions(partial, [
        { value: 'fit', label: 'fit', detail: 'Fit grid to viewport' },
        { value: 'scroll', label: 'scroll', detail: 'Scrollable tall canvas' },
        { value: 'toggle', label: 'toggle', detail: 'Toggle scale mode' },
      ]);
    },
    run(arg) {
      const q = norm(arg) || 'toggle';
      if (!['fit', 'scroll', 'toggle'].includes(q)) return { ok: false, message: 'Usage: scale fit | scroll | toggle' };
      const applied = ctx.setScaleMode(q);
      return { ok: true, message: `Scale mode → ${applied}`, close: true };
    },
  });

  register({
    name: 'mode',
    aliases: ['m'],
    syntax: 'mode <view|edit>',
    category: 'View',
    description: 'Switch between View mode and Edit mode (Edit requires sign-in)',
    completeArgs(partial) {
      return rankOptions(partial, [
        { value: 'view', label: 'view', detail: 'Clean presentation gallery mode' },
        { value: 'edit', label: 'edit', detail: '12×12 drag & resize studio mode (signed in)' },
      ]);
    },
    run(arg) {
      const q = norm(arg);
      if (q !== 'view' && q !== 'edit') return { ok: false, message: 'Usage: mode view | edit' };
      const res = ctx.setWidgetMode(q);
      if (res === false) return { ok: false, message: 'Sign in first to enter Edit mode (try: login)' };
      return { ok: true, message: `Widget mode → ${q}`, close: true };
    },
  });

  register({
    name: 'fullscreen',
    aliases: ['fs'],
    syntax: 'fullscreen',
    category: 'View',
    description: 'Toggle fullscreen canvas mode',
    run() {
      ctx.toggleFullscreen();
      return { ok: true, message: 'Toggled fullscreen mode', close: true };
    },
  });

  register({
    name: 'filters',
    aliases: ['filter', 'f'],
    syntax: 'filters <on|off|reset|open>',
    category: 'Filter',
    description: 'Toggle filters ON/OFF, reset all filters, or open the Filters popover',
    completeArgs(partial) {
      return rankOptions(partial, [
        { value: 'reset', label: 'reset', detail: 'Clear all active filters & search' },
        { value: 'on', label: 'on', detail: 'Enable active filter combination' },
        { value: 'off', label: 'off', detail: 'Pause filters without losing selections' },
        { value: 'open', label: 'open', detail: 'Open Content Filters popover' },
      ]);
    },
    run(arg) {
      const q = norm(arg) || 'open';
      if (q === 'reset' || q === 'clear') {
        ctx.resetFilters();
        return { ok: true, message: 'Reset all content filters', close: true };
      }
      if (q === 'on') {
        ctx.setKeepFiltersOn(true);
        return { ok: true, message: 'Content filters → ON', close: true };
      }
      if (q === 'off') {
        ctx.setKeepFiltersOn(false);
        return { ok: true, message: 'Content filters → PAUSED (selections preserved)', close: true };
      }
      if (q === 'open') {
        ctx.openFiltersPopover();
        return { ok: true, message: 'Opened Content Filters', close: true };
      }
      return { ok: false, message: 'Usage: filters on | off | reset | open' };
    },
  });

  register({
    name: 'saved',
    aliases: ['bookmarks'],
    syntax: 'saved <on|off|toggle>',
    category: 'Filter',
    description: 'Filter to saved/bookmarked items only',
    completeArgs(partial) {
      return rankOptions(partial, [
        { value: 'on', label: 'on', detail: 'Show saved items only' },
        { value: 'off', label: 'off', detail: 'Show all items' },
        { value: 'toggle', label: 'toggle', detail: 'Toggle saved-only filter' },
      ]);
    },
    run(arg) {
      const q = norm(arg) || 'toggle';
      const next = ctx.setSavedOnly(q);
      return { ok: true, message: `Saved-only filter → ${next ? 'ON' : 'OFF'}`, close: true };
    },
  });

  register({
    name: 'refresh',
    aliases: ['sync', 'reload'],
    syntax: 'refresh',
    category: 'System',
    description: 'Sync latest domains and content items from Supabase',
    async run() {
      await ctx.refreshFromSupabase();
      return { ok: true, message: 'Synced latest content from Supabase', close: true };
    },
  });

  register({
    name: 'login',
    aliases: ['signin', 'auth'],
    syntax: 'login',
    category: 'System',
    description: 'Open the Sign In / Account modal',
    run() {
      ctx.openLogin();
      return { ok: true, message: 'Opened Sign In modal', close: true };
    },
  });

  register({
    name: 'language',
    aliases: ['lang'],
    syntax: 'language <ru|eng>',
    category: 'System',
    description: 'Switch UI language (ru: Russian, eng: English, default: eng)',
    completeArgs(partial) {
      return rankOptions(partial, [
        { value: 'ru', label: 'ru', detail: 'Russian (Русский)', executeOnClick: true },
        { value: 'eng', label: 'eng', detail: 'English (default)', executeOnClick: true },
        { value: 'default', label: 'default', detail: 'Reset to default language (English)', executeOnClick: true },
      ]);
    },
    run(arg) {
      const q = norm(arg);
      if (!q) {
        const cur = ctx.getLanguage ? ctx.getLanguage() : getLanguage();
        return {
          ok: true,
          message: i18nT('lang.current', { lang: i18nT(`lang.name.${cur}`, null, cur) }, cur),
          close: false,
        };
      }
      const next = normalizeLanguage(q);
      if (!next) {
        return { ok: false, message: i18nT('lang.usage') };
      }
      const applied = ctx.setLanguage ? ctx.setLanguage(next) : setLanguage(next);
      const finalLang = applied || next;
      return {
        ok: true,
        message: i18nT(`lang.switched.${finalLang}`, null, finalLang),
        close: true,
      };
    },
  });

  register({
    name: 'help',
    aliases: ['?', 'commands'],
    syntax: 'help',
    category: 'System',
    description: 'List all available commands and keyboard shortcuts',
    run() {
      const lines = commands.map((c) => `${c.syntax.padEnd(32, ' ')} ${c.description}`).join('\n');
      return {
        ok: true,
        message: `COMMANDS (${commands.length}) — Shortcuts: Ctrl+K / / open · Tab autocomplete · ↑↓ navigate · Esc close\n${lines}`,
        close: false,
      };
    },
  });

  // =========================================================================
  // AUTO-SUGGESTION ENGINE
  // =========================================================================

  function rankOptions(partial, options) {
    const q = norm(partial);
    return options
      .map((opt) => ({
        ...opt,
        score: q ? Math.max(fuzzyScore(q, opt.label), fuzzyScore(q, opt.value), fuzzyScore(q, opt.detail || '') * 0.6) : 100,
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }

  function computeSuggestions(rawInput) {
    const { cmdRaw, argRaw, hasSpace } = parseCommandInput(rawInput);

    // 1. Argument auto-suggestion mode
    if (hasSpace) {
      const cmd = findCommand(cmdRaw);
      if (cmd && typeof cmd.completeArgs === 'function') {
        const argOpts = cmd.completeArgs(argRaw, ctx) || [];
        return argOpts.map((opt) => ({
          kind: 'arg',
          cmd,
          insertText: `${cmd.name} ${opt.value}`,
          displayTitle: opt.label,
          displayPrefix: opt.displayPrefix ?? `${cmd.name} `,
          detail: opt.detail || '',
          category: cmd.category,
          domainTheme: opt.domainTheme || null,
          executeOnClick: opt.executeOnClick !== false,
        }));
      }
      if (cmd) {
        return [
          {
            kind: 'cmd',
            cmd,
            insertText: cmd.name,
            displayTitle: cmd.syntax,
            displayPrefix: '',
            detail: cmd.description,
            category: cmd.category,
            executeOnClick: true,
          },
        ];
      }
      return [];
    }

    // 2. Empty input -> show recent history (top 3) + featured commands
    if (!cmdRaw) {
      const histItems = history.slice(0, 3).map((line) => ({
        kind: 'history',
        insertText: line,
        displayTitle: line,
        displayPrefix: '',
        detail: 'Recent command',
        category: 'History',
        executeOnClick: true,
      }));
      const cmdItems = commands.slice(0, 9).map((c) => ({
        kind: 'cmd',
        cmd: c,
        insertText: c.completeArgs ? `${c.name} ` : c.name,
        displayTitle: c.syntax,
        displayPrefix: '',
        detail: c.description,
        category: c.category,
        executeOnClick: !c.completeArgs,
      }));
      return [...histItems, ...cmdItems];
    }

    // 3. Command name / alias fuzzy & prefix matching
    const scored = commands
      .map((c) => {
        const nameScore = fuzzyScore(cmdRaw, c.name);
        const aliasScore = Math.max(0, ...(c.aliases || []).map((a) => fuzzyScore(cmdRaw, a) * 0.92));
        const descScore = fuzzyScore(cmdRaw, c.description) * 0.45;
        return { c, score: Math.max(nameScore, aliasScore, descScore) };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    return scored.map(({ c }) => ({
      kind: 'cmd',
      cmd: c,
      insertText: c.quickExecute ? c.syntax : c.completeArgs ? `${c.name} ` : c.name,
      displayTitle: c.syntax,
      displayPrefix: '',
      detail: c.description,
      category: c.category,
      executeOnClick: Boolean(c.quickExecute || !c.completeArgs),
    }));
  }

  function computeGhostCompletion(rawInput, suggestions) {
    if (!rawInput || !suggestions.length) return '';
    const lowerRaw = rawInput.toLowerCase();
    // Prefer the currently highlighted item if it is a strict prefix match; otherwise first prefix match
    const active = suggestions[activeIndex];
    if (active && active.insertText.toLowerCase().startsWith(lowerRaw) && active.insertText.length > rawInput.length) {
      return rawInput + active.insertText.slice(rawInput.length);
    }
    const prefixMatch = suggestions.find(
      (s) => s.insertText.toLowerCase().startsWith(lowerRaw) && s.insertText.length > rawInput.length
    );
    if (prefixMatch) {
      return rawInput + prefixMatch.insertText.slice(rawInput.length);
    }
    return '';
  }

  // =========================================================================
  // UI RENDERING
  // =========================================================================

  function renderSuggestions() {
    if (!input || !listEl || !ghostEl) return;
    const raw = input.value;
    currentSuggestions = computeSuggestions(raw);
    if (activeIndex >= currentSuggestions.length) activeIndex = 0;
    if (activeIndex < 0) activeIndex = 0;

    ghostCompletion = computeGhostCompletion(raw, currentSuggestions);
    if (ghostCompletion) {
      const suffix = ghostCompletion.slice(raw.length);
      ghostEl.innerHTML = `<span class="cmd-ghost-typed">${esc(raw)}</span><span class="cmd-ghost-rest">${esc(suffix)}</span>`;
      if (hintEl) hintEl.textContent = 'Tab to complete · Enter to run';
    } else {
      ghostEl.innerHTML = '';
      if (hintEl) hintEl.textContent = currentSuggestions.length ? '↑↓ select · Enter run · Esc close' : 'Type "help" for commands';
    }
    if (clearBtn) clearBtn.classList.toggle('hidden', !raw.length && !isOpen());

    if (!currentSuggestions.length) {
      listEl.innerHTML = `<div class="cmd-empty">No matching command or argument for <code>${esc(raw)}</code>. Type <strong>help</strong> to see all commands.</div>`;
      return;
    }

    listEl.innerHTML = currentSuggestions
      .map((s, idx) => {
        const activeCls = idx === activeIndex ? ' active' : '';
        const titleHtml =
          s.kind === 'arg'
            ? `<span class="cmd-s-prefix">${esc(s.displayPrefix)}</span><strong>${esc(s.displayTitle)}</strong>`
            : `<strong>${esc(s.displayTitle)}</strong>`;
        const badgeHtml = s.domainTheme
          ? `<span class="cmd-dom-badge" style="background:${s.domainTheme.color}; color:#ffffff;">${renderDomainIconSvg(s.domainTheme.icon, 13)}</span>`
          : `<span class="cmd-s-cat cmd-cat-${esc(norm(s.category))}">${esc(s.category)}</span>`;
        return `
          <button type="button" class="cmd-suggest-item${activeCls}" data-cmd-idx="${idx}" role="option" aria-selected="${idx === activeIndex ? 'true' : 'false'}">
            ${badgeHtml}
            <span class="cmd-s-main">
              <span class="cmd-s-title">${titleHtml}</span>
              <span class="cmd-s-detail">${esc(s.detail)}</span>
            </span>
            <span class="cmd-s-enter" aria-hidden="true">${s.executeOnClick ? '↵' : 'Tab'}</span>
          </button>`;
      })
      .join('');

    const activeRow = listEl.querySelector('.cmd-suggest-item.active');
    activeRow?.scrollIntoView({ block: 'nearest' });
  }

  function showOutput(msg, isError = false) {
    if (!outputEl) return;
    outputEl.textContent = msg;
    outputEl.classList.toggle('is-error', isError);
    outputEl.classList.remove('hidden');
  }

  function clearOutput() {
    if (!outputEl) return;
    outputEl.textContent = '';
    outputEl.classList.add('hidden');
    outputEl.classList.remove('is-error');
  }

  function acceptCompletion(item = null) {
    if (!input) return false;
    if (ghostCompletion && !item) {
      input.value = ghostCompletion;
      activeIndex = 0;
      renderSuggestions();
      return true;
    }
    const target = item || currentSuggestions[activeIndex];
    if (!target) return false;
    input.value = target.insertText;
    activeIndex = 0;
    renderSuggestions();
    return true;
  }

  async function execute(rawLine) {
    const clean = String(rawLine ?? '').trim();
    if (!clean) return { ok: false, message: '' };
    const { cmdRaw, argRaw } = parseCommandInput(clean);
    const cmd = findCommand(cmdRaw);
    if (!cmd) {
      showOutput(`Unknown command "${cmdRaw}". Type "help" to list available commands.`, true);
      return { ok: false, message: `Unknown command "${cmdRaw}"` };
    }
    pushHistory(clean);
    try {
      const result = (await cmd.run(argRaw, ctx)) || { ok: true, close: true };
      if (!result.ok) {
        showOutput(result.message || `Command "${cmd.name}" failed.`, true);
        return result;
      }
      if (result.close) {
        if (input) input.value = '';
        if (ghostEl) ghostEl.innerHTML = '';
        close();
        if (result.message) ctx.toast?.(result.message);
      } else if (result.message) {
        openDropdownOnly();
        showOutput(result.message, false);
      }
      return result;
    } catch (err) {
      const msg = err?.message || String(err);
      openDropdownOnly();
      showOutput(`Error: ${msg}`, true);
      return { ok: false, message: msg };
    }
  }

  function isOpen() {
    return Boolean(dropdownEl && !dropdownEl.classList.contains('hidden'));
  }

  function openDropdownOnly() {
    if (!dropdownEl) return;
    dropdownEl.classList.remove('hidden');
    barEl?.setAttribute('aria-expanded', 'true');
    barEl?.classList.add('is-open');
    if (clearBtn) clearBtn.classList.remove('hidden');
  }

  function open(prefill = null) {
    if (!dropdownEl || !input) return;
    openDropdownOnly();
    clearOutput();
    if (typeof prefill === 'string') {
      input.value = prefill;
    }
    activeIndex = 0;
    historyIdx = -1;
    renderSuggestions();
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }

  function close() {
    if (!dropdownEl) return;
    lastClosedAt = Date.now();
    dropdownEl.classList.add('hidden');
    barEl?.setAttribute('aria-expanded', 'false');
    barEl?.classList.remove('is-open');
    if (clearBtn) clearBtn.classList.toggle('hidden', !(input && input.value.length));
    if (document.activeElement === input) input?.blur();
  }

  function toggle() {
    if (isOpen()) close();
    else open(null);
  }

  // =========================================================================
  // EVENT WIRING
  // =========================================================================

  barEl?.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  input?.addEventListener('focus', () => {
    if (Date.now() - lastClosedAt < 120) return;
    if (!isOpen()) {
      openDropdownOnly();
      activeIndex = 0;
      historyIdx = -1;
      renderSuggestions();
    }
  });

  clearBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (input) input.value = '';
    if (ghostEl) ghostEl.innerHTML = '';
    clearOutput();
    close();
  });

  document.addEventListener('click', (e) => {
    if (isOpen() && barEl && !barEl.contains(e.target)) {
      close();
    }
  });

  input?.addEventListener('input', () => {
    if (!isOpen()) openDropdownOnly();
    activeIndex = 0;
    historyIdx = -1;
    clearOutput();
    renderSuggestions();
  });

  input?.addEventListener('keydown', async (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      acceptCompletion();
      return;
    }

    if (e.key === 'ArrowRight' && ghostCompletion && input.selectionStart === input.value.length && input.selectionEnd === input.value.length) {
      e.preventDefault();
      acceptCompletion();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!input.value.trim() && historyIdx >= 0) {
        historyIdx--;
        input.value = historyIdx >= 0 ? history[historyIdx] : '';
        renderSuggestions();
        return;
      }
      if (currentSuggestions.length) {
        activeIndex = (activeIndex + 1) % currentSuggestions.length;
        renderSuggestions();
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!input.value.trim() && history.length) {
        historyIdx = Math.min(history.length - 1, historyIdx + 1);
        input.value = history[historyIdx];
        renderSuggestions();
        return;
      }
      if (currentSuggestions.length) {
        activeIndex = (activeIndex - 1 + currentSuggestions.length) % currentSuggestions.length;
        renderSuggestions();
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const raw = input.value.trim();
      if (!raw) {
        const picked = currentSuggestions[activeIndex];
        if (picked) {
          if (picked.executeOnClick) await execute(picked.insertText);
          else acceptCompletion(picked);
        }
        return;
      }
      const { cmdRaw, argRaw, hasSpace } = parseCommandInput(raw);
      const exactCmd = findCommand(cmdRaw);
      const active = currentSuggestions[activeIndex];

      // If user hasn't typed a full valid command yet, or is selecting a suggested argument
      if (!exactCmd && active) {
        if (active.executeOnClick) await execute(active.insertText);
        else acceptCompletion(active);
        return;
      }
      if (exactCmd && hasSpace && active && active.kind === 'arg') {
        if (!active.executeOnClick) {
          acceptCompletion(active);
          return;
        }
        if (norm(argRaw) !== norm(active.displayTitle) && norm(raw) !== norm(active.insertText)) {
          // Complete with highlighted suggestion and execute immediately
          await execute(active.insertText);
          return;
        }
      }
      if (exactCmd && !hasSpace && exactCmd.completeArgs && active && active.kind === 'cmd' && !argRaw) {
        // Commands requiring args expand with trailing space unless they support 0 args
        if (['show', 'hide', 'open', 'map', 'view', 'mode', 'sort'].includes(exactCmd.name)) {
          acceptCompletion(active);
          return;
        }
      }
      await execute(raw);
    }
  });

  listEl?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-cmd-idx]');
    if (!btn) return;
    const idx = Number(btn.dataset.cmdIdx);
    const item = currentSuggestions[idx];
    if (!item) return;
    if (item.executeOnClick) {
      await execute(item.insertText);
    } else {
      acceptCompletion(item);
      input?.focus();
    }
  });

  listEl?.addEventListener('mousemove', (e) => {
    const btn = e.target.closest('[data-cmd-idx]');
    if (!btn) return;
    const idx = Number(btn.dataset.cmdIdx);
    if (Number.isInteger(idx) && idx !== activeIndex) {
      activeIndex = idx;
      const items = listEl.querySelectorAll('.cmd-suggest-item');
      items.forEach((el, i) => {
        el.classList.toggle('active', i === activeIndex);
        el.setAttribute('aria-selected', i === activeIndex ? 'true' : 'false');
      });
      if (input) {
        ghostCompletion = computeGhostCompletion(input.value, currentSuggestions);
        if (ghostCompletion) {
          const raw = input.value;
          ghostEl.innerHTML = `<span class="cmd-ghost-typed">${esc(raw)}</span><span class="cmd-ghost-rest">${esc(ghostCompletion.slice(raw.length))}</span>`;
        } else {
          ghostEl.innerHTML = '';
        }
      }
    }
  });

  // Global keyboard shortcuts: Ctrl+K / Cmd+K or "/"
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      toggle();
      return;
    }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) return;
      if (!isOpen()) {
        e.preventDefault();
        open('');
      }
    }
  });

  const api = {
    register,
    execute,
    getSuggestions: computeSuggestions,
    open,
    close,
    toggle,
    isOpen,
    getHistory: () => [...history],
    getCommands: () => [...commands],
  };

  window.contentusCommands = api;
  return api;
}
