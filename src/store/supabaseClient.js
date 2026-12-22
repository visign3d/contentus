import fs from 'node:fs';

/**
 * Lightweight zero-dependency Supabase PostgREST client for contentus.samaversum.
 * Reads URL & publishable key from B:\Samaversum\contentus\supabase.txt or env vars.
 * Gracefully degrades to local JSON cache when offline or before SQL schema is applied.
 */
export function loadSupabaseCredentials(supabaseTxtPath) {
  let url = process.env.SUPABASE_URL || '';
  let apiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '';

  if ((!url || !apiKey) && supabaseTxtPath && fs.existsSync(supabaseTxtPath)) {
    const lines = fs
      .readFileSync(supabaseTxtPath, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    for (const line of lines) {
      if (line.startsWith('http://') || line.startsWith('https://')) {
        if (!url) url = line.replace(/\/$/, '');
      } else if (!apiKey) {
        apiKey = line;
      }
    }
  }
  return { url: url.replace(/\/$/, ''), apiKey };
}

export class SupabaseClient {
  constructor({ url = '', apiKey = '', timeoutMs = 8000 } = {}) {
    this.url = url.replace(/\/$/, '');
    this.apiKey = apiKey;
    this.timeoutMs = timeoutMs;
    this.lastSyncStatus = {
      configured: Boolean(this.url && this.apiKey),
      connected: false,
      lastSyncedAt: null,
      lastError: null,
    };
  }

  configure({ url, apiKey } = {}) {
    if (typeof url === 'string') this.url = url.trim().replace(/\/$/, '');
    if (typeof apiKey === 'string') this.apiKey = apiKey.trim();
    this.lastSyncStatus.configured = Boolean(this.url && this.apiKey);
  }

  isConfigured() {
    return Boolean(this.url && this.apiKey);
  }

  getStatus() {
    return {
      ...this.lastSyncStatus,
      configured: this.isConfigured(),
      url: this.url ? this.url : null,
      hasKey: Boolean(this.apiKey),
    };
  }

  async #request(method, endpoint, body = null, extraHeaders = {}) {
    if (!this.isConfigured()) {
      return { ok: false, error: 'supabase_not_configured' };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(`${this.url}/rest/v1/${endpoint}`, {
        method,
        signal: controller.signal,
        headers: {
          apikey: this.apiKey,
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          ...extraHeaders,
        },
        body: body != null ? JSON.stringify(body) : undefined,
      });

      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = text;
      }

      if (!res.ok) {
        const msg = typeof data === 'object' && data?.message ? data.message : `Supabase HTTP ${res.status}`;
        this.lastSyncStatus.connected = false;
        this.lastSyncStatus.lastError = msg;
        return { ok: false, status: res.status, error: msg, data };
      }

      this.lastSyncStatus.connected = true;
      this.lastSyncStatus.lastSyncedAt = new Date().toISOString();
      this.lastSyncStatus.lastError = null;
      return { ok: true, data };
    } catch (err) {
      this.lastSyncStatus.connected = false;
      this.lastSyncStatus.lastError = err.message || 'network_error';
      return { ok: false, error: this.lastSyncStatus.lastError };
    } finally {
      clearTimeout(timer);
    }
  }

  async fetchContents(limit = 500) {
    const res = await this.#request('GET', `contents?select=*&order=created_at.desc&limit=${limit}`);
    if (!res.ok || !Array.isArray(res.data)) return res;
    return { ok: true, data: res.data.map(fromDbContent) };
  }

  async upsertContent(content) {
    return this.#request('POST', 'contents?on_conflict=id', toDbContent(content), {
      Prefer: 'resolution=merge-duplicates,return=minimal',
    });
  }

  async deleteContent(contentId) {
    return this.#request('DELETE', `contents?id=eq.${encodeURIComponent(contentId)}`);
  }

  async fetchDomains() {
    const res = await this.#request('GET', 'domains?select=*&order=name.asc');
    if (!res.ok || !Array.isArray(res.data)) return res;
    return { ok: true, data: res.data.map(fromDbDomain) };
  }

  async upsertDomain(domain) {
    return this.#request('POST', 'domains?on_conflict=id', toDbDomain(domain), {
      Prefer: 'resolution=merge-duplicates,return=minimal',
    });
  }

  async fetchUsers() {
    const res = await this.#request('GET', 'users?select=*&order=created_at.asc');
    if (!res.ok || !Array.isArray(res.data)) return res;
    return { ok: true, data: res.data.map(fromDbUser) };
  }

  async upsertUser(user) {
    return this.#request('POST', 'users?on_conflict=id', toDbUser(user), {
      Prefer: 'resolution=merge-duplicates,return=minimal',
    });
  }
}

function fromDbDomain(d) {
  return {
    ...d,
    iconUrl: d.icon_url || d.iconUrl || '',
    imageUrl: d.image_url || d.imageUrl || '',
  };
}

function toDbDomain(d) {
  return {
    id: d.id,
    name: d.name,
    tagline: d.tagline || '',
    audience: d.audience || '',
    voice: d.voice || '',
    pillars: d.pillars || [],
    platforms: d.platforms || [],
    keywords: d.keywords || [],
    constraints: d.constraints || [],
    ...(d.icon ? { icon: d.icon } : {}),
    ...(d.color ? { color: d.color } : {}),
    icon_url: d.iconUrl || d.icon_url || null,
    image_url: d.imageUrl || d.image_url || null,
    updated_at: new Date().toISOString(),
  };
}

function toDbUser(u) {
  const mode = u.preferredMode === 'grid' ? 'grid' : 'simple';
  return {
    id: u.id,
    username: u.username,
    display_name: u.displayName,
    role: u.role || 'creator',
    bio: u.bio || '',
    preferred_mode: mode === 'grid' ? 'advanced' : 'simple',
    favorite_domain_ids: u.favoriteDomainIds || [],
    saved_content_ids: u.savedContentIds || [],
    liked_content_ids: u.likedContentIds || [],
    filter_settings: {
      ...(u.filterSettings || {}),
      visualizerMode: mode,
    },
    taste_vector: u.tasteVector || { domains: {}, types: {} },
    created_at: u.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function fromDbUser(row) {
  const fs = row.filter_settings || {};
  const rawMode = fs.visualizerMode || row.preferred_mode || 'simple';
  const preferredMode = rawMode === 'grid' || rawMode === 'advanced' ? 'grid' : 'simple';
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name || row.username,
    role: row.role || 'creator',
    bio: row.bio || '',
    preferredMode,
    favoriteDomainIds: row.favorite_domain_ids || [],
    savedContentIds: row.saved_content_ids || [],
    likedContentIds: row.liked_content_ids || [],
    filterSettings: {
      domainId: 'all',
      type: 'all',
      savedOnly: false,
      minQuality: 0,
      sortBy: 'recommended',
      search: '',
      ...fs,
    },
    tasteVector: row.taste_vector || { domains: {}, types: {} },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toDbContent(c) {
  return {
    id: c.id,
    type: c.type,
    domain_id: c.domainId,
    user_id: c.userId,
    title: c.title,
    summary: c.summary || '',
    source_url: c.sourceUrl || '',
    payload: c.payload || {},
    tags: c.tags || [],
    status: c.status || 'published',
    origin: c.origin || 'manual',
    suggestion_id: c.suggestionId || null,
    creation_id: c.creationId || null,
    quality_score: c.qualityScore ?? 82,
    metrics: c.metrics || { views: 0, likes: 0, saves: 0, shares: 0, rating: null },
    evolution_meta: c.evolutionMeta || null,
    created_at: c.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function fromDbContent(row) {
  return {
    id: row.id,
    type: row.type,
    domainId: row.domain_id,
    userId: row.user_id,
    title: row.title,
    summary: row.summary || '',
    sourceUrl: row.source_url || '',
    payload: row.payload || {},
    tags: row.tags || [],
    status: row.status || 'published',
    origin: row.origin || 'manual',
    suggestionId: row.suggestion_id || null,
    creationId: row.creation_id || null,
    qualityScore: Number(row.quality_score ?? 82),
    metrics: row.metrics || { views: 0, likes: 0, saves: 0, shares: 0, rating: null },
    evolutionMeta: row.evolution_meta || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
