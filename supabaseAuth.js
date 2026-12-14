import crypto from 'node:crypto';

/**
 * Real Supabase Auth (GoTrue) + Authenticated Profile Client for contentus_app.
 * - Uses ONLY the Supabase publishable key (never service_role).
 * - Handles real email/password signup, login, token refresh, user verification, and logout.
 * - Uses the signed-in user's own JWT Bearer token when creating/updating their public.users row
 *   so Postgres RLS ((select auth.uid()) = auth_uid) enforces strict ownership.
 */
export class SupabaseAuthClient {
  constructor({ url = '', apiKey = '', timeoutMs = 10000 } = {}) {
    this.url = url.replace(/\/$/, '');
    this.apiKey = apiKey;
    this.timeoutMs = timeoutMs;
  }

  isConfigured() {
    return Boolean(this.url && this.apiKey);
  }

  async #authRequest(method, path, body = null, accessToken = null) {
    if (!this.isConfigured()) {
      return { ok: false, status: 503, error: 'Supabase Auth is not configured (check supabase.txt)' };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers = {
        apikey: this.apiKey,
        'Content-Type': 'application/json',
      };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
      const res = await fetch(`${this.url}/auth/v1/${path}`, {
        method,
        signal: controller.signal,
        headers,
        body: body != null ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = { message: text };
      }
      if (!res.ok) {
        const msg =
          data?.msg ||
          data?.error_description ||
          data?.message ||
          data?.error ||
          `Auth HTTP ${res.status}`;
        return { ok: false, status: res.status, error: String(msg), data };
      }
      return { ok: true, status: res.status, data };
    } catch (err) {
      return { ok: false, status: 502, error: err.message || 'auth_network_error' };
    } finally {
      clearTimeout(timer);
    }
  }

  async #restRequest(method, endpoint, body = null, accessToken = null, extraHeaders = {}) {
    if (!this.isConfigured()) return { ok: false, error: 'supabase_not_configured' };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(`${this.url}/rest/v1/${endpoint}`, {
        method,
        signal: controller.signal,
        headers: {
          apikey: this.apiKey,
          Authorization: `Bearer ${accessToken || this.apiKey}`,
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
        const msg = typeof data === 'object' && data?.message ? data.message : `REST HTTP ${res.status}`;
        return { ok: false, status: res.status, error: msg, data };
      }
      return { ok: true, data };
    } catch (err) {
      return { ok: false, error: err.message || 'rest_network_error' };
    } finally {
      clearTimeout(timer);
    }
  }

  async signUp({ email, password, displayName, username, bio = '' }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPass = String(password || '');
    const cleanName = String(displayName || '').trim();
    const cleanUsername = normalizeUsername(username || cleanName || cleanEmail.split('@')[0]);

    if (!isValidEmail(cleanEmail)) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }
    if (cleanPass.length < 8) {
      return { ok: false, status: 400, error: 'Password must be at least 8 characters.' };
    }
    if (!cleanName) {
      return { ok: false, status: 400, error: 'Display name is required.' };
    }

    const res = await this.#authRequest('POST', 'signup', {
      email: cleanEmail,
      password: cleanPass,
      data: { display_name: cleanName, username: cleanUsername },
    });
    if (!res.ok) return res;

    // Supabase GoTrue returns either { user, access_token, refresh_token } (auto-confirm)
    // or { id, email, ... } without access_token (email confirmation required).
    const authUser = res.data?.user || res.data;
    const accessToken = res.data?.access_token || null;
    const refreshToken = res.data?.refresh_token || null;
    const expiresIn = res.data?.expires_in || 3600;
    const emailConfirmationRequired = !accessToken;

    // Always assign default role 'explorer' on self-registration (never trust client role input)
    let profile = buildProfileObject({
      authUid: authUser.id,
      email: cleanEmail,
      username: cleanUsername,
      displayName: cleanName,
      role: 'explorer',
      bio,
    });

    if (accessToken && authUser?.id) {
      // Prefer the Supabase Postgres RPC function public.register_user_profile (SECURITY INVOKER)
      const rpcRes = await this.registerUserProfileRpc(
        { displayName: cleanName, username: cleanUsername, bio },
        accessToken
      );
      if (rpcRes.ok && rpcRes.profile) {
        profile = rpcRes.profile;
      } else {
        const upsertRes = await this.upsertUserProfile(profile, accessToken);
        if (!upsertRes.ok && upsertRes.error?.includes('duplicate key')) {
          profile.username = `${cleanUsername}_${crypto.randomBytes(2).toString('hex')}`;
          await this.upsertUserProfile(profile, accessToken);
        }
      }
    }

    return {
      ok: true,
      emailConfirmationRequired,
      session: accessToken
        ? { accessToken, refreshToken, expiresAt: Date.now() + expiresIn * 1000 }
        : null,
      authUser: { id: authUser?.id, email: authUser?.email || cleanEmail },
      profile,
    };
  }

  async signIn({ email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPass = String(password || '');
    if (!cleanEmail || !cleanPass) {
      return { ok: false, status: 400, error: 'Email and password are required.' };
    }

    const res = await this.#authRequest('POST', 'token?grant_type=password', {
      email: cleanEmail,
      password: cleanPass,
    });
    if (!res.ok) return res;

    const authUser = res.data.user;
    const accessToken = res.data.access_token;
    const refreshToken = res.data.refresh_token;
    const expiresAt = Date.now() + (res.data.expires_in || 3600) * 1000;

    // Fetch existing profile or create it on first post-confirmation sign-in
    let profile = await this.fetchUserProfileByAuthUid(authUser.id, accessToken);
    if (!profile) {
      const meta = authUser.user_metadata || {};
      profile = buildProfileObject({
        authUid: authUser.id,
        email: authUser.email || cleanEmail,
        username: normalizeUsername(meta.username || meta.display_name || cleanEmail.split('@')[0]),
        displayName: meta.display_name || cleanEmail.split('@')[0],
        role: 'explorer',
        bio: '',
      });
      const up = await this.upsertUserProfile(profile, accessToken);
      if (!up.ok && up.error?.includes('duplicate key')) {
        profile.username = `${profile.username}_${crypto.randomBytes(2).toString('hex')}`;
        await this.upsertUserProfile(profile, accessToken);
      }
    }

    return {
      ok: true,
      session: { accessToken, refreshToken, expiresAt },
      authUser: { id: authUser.id, email: authUser.email },
      profile,
    };
  }

  async refreshSession(refreshToken) {
    if (!refreshToken) return { ok: false, error: 'missing_refresh_token' };
    const res = await this.#authRequest('POST', 'token?grant_type=refresh_token', {
      refresh_token: refreshToken,
    });
    if (!res.ok) return res;
    return {
      ok: true,
      session: {
        accessToken: res.data.access_token,
        refreshToken: res.data.refresh_token,
        expiresAt: Date.now() + (res.data.expires_in || 3600) * 1000,
      },
      authUser: { id: res.data.user?.id, email: res.data.user?.email },
    };
  }

  async getUser(accessToken) {
    if (!accessToken) return { ok: false, error: 'missing_access_token' };
    return this.#authRequest('GET', 'user', null, accessToken);
  }

  async signOut(accessToken) {
    if (!accessToken) return { ok: true };
    return this.#authRequest('POST', 'logout', {}, accessToken);
  }

  async fetchUserProfileByAuthUid(authUid, accessToken) {
    const res = await this.#restRequest(
      'GET',
      `users?select=*&auth_uid=eq.${encodeURIComponent(authUid)}&limit=1`,
      null,
      accessToken
    );
    if (!res.ok || !Array.isArray(res.data) || !res.data.length) return null;
    return mapDbRowToProfile(res.data[0]);
  }

  async registerUserProfileRpc({ displayName, username, bio = '' }, accessToken) {
    const res = await this.#restRequest(
      'POST',
      'rpc/register_user_profile',
      {
        p_display_name: displayName,
        p_username: username,
        p_bio: bio || '',
      },
      accessToken
    );
    if (!res.ok || !res.data) return { ok: false, error: res.error || 'rpc_failed' };
    return { ok: true, profile: mapDbRowToProfile(res.data) };
  }

  async upsertUserProfile(profile, accessToken) {
    const mode = profile.preferredMode === 'grid' ? 'grid' : 'simple';
    const row = {
      id: profile.id,
      auth_uid: profile.authUid,
      email: profile.email,
      username: profile.username,
      display_name: profile.displayName,
      role: profile.role || 'explorer',
      bio: profile.bio || '',
      preferred_mode: mode === 'grid' ? 'advanced' : 'simple',
      favorite_domain_ids: profile.favoriteDomainIds || [],
      saved_content_ids: profile.savedContentIds || [],
      liked_content_ids: profile.likedContentIds || [],
      filter_settings: {
        ...(profile.filterSettings || {}),
        visualizerMode: mode,
      },
      taste_vector: profile.tasteVector || { domains: {}, types: {} },
      updated_at: new Date().toISOString(),
    };
    return this.#restRequest('POST', 'users?on_conflict=id', row, accessToken, {
      Prefer: 'resolution=merge-duplicates,return=minimal',
    });
  }
}

export function normalizeUsername(raw) {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  return cleaned || `user_${crypto.randomBytes(2).toString('hex')}`;
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function buildProfileObject({ authUid, email, username, displayName, role, bio }) {
  const now = new Date().toISOString();
  return {
    id: authUid,
    authUid,
    email,
    username,
    displayName,
    role: ['creator', 'curator', 'explorer'].includes(role) ? role : 'explorer',
    bio: String(bio || '').trim(),
    preferredMode: 'simple',
    favoriteDomainIds: [],
    savedContentIds: [],
    likedContentIds: [],
    filterSettings: {
      domainId: 'all',
      type: 'all',
      savedOnly: false,
      minQuality: 0,
      sortBy: 'recommended',
      search: '',
    },
    tasteVector: { domains: {}, types: {} },
    createdAt: now,
    updatedAt: now,
  };
}

function mapDbRowToProfile(row) {
  const fs = row.filter_settings || {};
  const rawMode = fs.visualizerMode || row.preferred_mode || 'simple';
  const preferredMode = rawMode === 'grid' || rawMode === 'advanced' ? 'grid' : 'simple';
  return {
    id: row.id,
    authUid: row.auth_uid,
    email: row.email || '',
    username: row.username,
    displayName: row.display_name || row.username,
    role: row.role || 'explorer',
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
