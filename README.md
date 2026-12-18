# contentus_app

Standalone, zero-dependency deployable **Content Visualizer App** for `contentus.samaversum` with **Simple** and **Advanced** visualization modes, real **Supabase Auth** (Sign Up / Sign In / HttpOnly session cookies), and automatic startup sync from **Supabase** (`public.domains`, `public.users`, `public.contents`).

## Requirements

- Node.js `>= 20.0.0` (zero external npm packages required)
- Supabase project URL & publishable key (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`)

## Local Development

```bash
# Copy environment template and fill in your Supabase URL & publishable key
cp .env.example .env

# Run automated standalone verification tests
npm test

# Start the app (default: http://127.0.0.1:4174)
npm start
```

## Deploy Options

This directory (`contentus_app/`) is completely self-contained and can be deployed directly as its own repository or Docker build context.

### 1. Docker (Any VPS / Cloud Run / Container Host)

```bash
docker build -t contentus-app .
docker run -d \
  -p 4174:4174 \
  -e SUPABASE_URL=https://gumdaltwtnuujukqkeqb.supabase.co \
  -e SUPABASE_PUBLISHABLE_KEY=your_publishable_key \
  -v contentus_app_data:/app/data \
  contentus-app
```

### 2. Render (`render.yaml`)

1. Push `contentus_app/` as a Git repository (or set Root Directory to `contentus_app`).
2. Create a Blueprint / Web Service from `render.yaml`.
3. Set environment variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the Render dashboard.

### 3. Fly.io (`fly.toml`)

```bash
fly launch --no-deploy
fly volumes create contentus_app_data --region fra --size 1
fly secrets set SUPABASE_URL=https://gumdaltwtnuujukqkeqb.supabase.co SUPABASE_PUBLISHABLE_KEY=your_publishable_key
fly deploy
```

### 4. Railway (`railway.json`)

1. Connect the `contentus_app/` repo or folder in Railway (uses `Dockerfile` automatically).
2. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in Railway Variables (and optionally attach a volume at `/app/data`).

### 5. cPanel (Git™ Version Control + Setup Node.js App)

`contentus_app` has zero npm dependencies and requires no build step on cPanel.

1. Edit `.cpanel.yml` and replace `YOUR_CPANEL_USERNAME` with your cPanel username (and adjust `DEPLOYPATH` if your Node.js Application Root differs from `/home/YOUR_CPANEL_USERNAME/contentus_app`).
2. Push `contentus_app/` to GitHub or GitLab.
3. In cPanel → **Setup Node.js App**:
   - **Node.js version**: `20.x` (or newer)
   - **Application mode**: `Production`
   - **Application root**: `contentus_app`
   - **Application URL**: e.g. `contentus.samaversum.com`
   - **Application startup file**: `app.cjs`
   - **Environment variables**: set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `AUTO_SYNC_SUPABASE=true`
4. In cPanel → **Git™ Version Control**:
   - Clone your repository outside `public_html` (e.g. `/home/YOUR_CPANEL_USERNAME/repositories/contentus_app`).
   - Click **Manage → Pull or Deploy → Deploy HEAD Commit** (or add a webhook / GitHub Action to trigger deploys on every push). `.cpanel.yml` copies the updated files and touches `tmp/restart.txt` to reload the Node.js app automatically.

## Health Check & Key Routes

- `GET /` — Content Visualizer UI (starts in Simple Mode, toggleable to Advanced Mode)
- `GET /api/health` — Readiness/health JSON (`ok`, `domains`, `contents`, `supabase`)
- `GET /api/state` — Hydrated visualizer state
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` — Supabase Auth endpoints

## Access controls

Visitors can view public content. Saving preferences and interacting with content require a signed-in session and always act on that session's user. Public state excludes user profiles and private engine activity; signed-in state includes only the current user's profile. Remembered browser identity does not grant access.

Administrator operations are available only in the creator app (`npm run start:creator`). The visualizer exposes no deletion, suggestion, evolution, or explicit synchronization endpoints. Content refresh uses the public state endpoint and its automatic sync cache. Cross-origin POST requests are rejected.
