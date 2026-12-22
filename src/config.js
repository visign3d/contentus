import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const APP_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(APP_DIR, 'data');
export const UPLOADS_DIR = path.join(APP_DIR, 'uploads');
export const UI_DIR = path.join(APP_DIR, 'ui');
export const DEFAULT_DOMAINS_PATH = path.join(APP_DIR, 'domains.md');
export const DEFAULT_SUPABASE_PATH = path.join(APP_DIR, 'supabase.txt');

function loadDotEnv() {
  const envPath = path.join(APP_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

function parseBool(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return fallback;
}

export function createConfig(overrides = {}) {
  const isProd = process.env.NODE_ENV === 'production';
  const defaultHost = isProd || Boolean(process.env.PORT) ? '0.0.0.0' : '127.0.0.1';
  const defaultPort = Number(process.env.PORT ?? process.env.CONTENTUS_APP_PORT ?? 4174);

  return {
    port: Number(overrides.port ?? defaultPort),
    host: overrides.host ?? process.env.HOST ?? defaultHost,
    nodeEnv: overrides.nodeEnv ?? process.env.NODE_ENV ?? 'development',
    memoryPath: overrides.memoryPath ?? process.env.MEMORY_PATH ?? path.join(DATA_DIR, 'memory.json'),
    domainsPath: overrides.domainsPath ?? process.env.DOMAINS_PATH ?? DEFAULT_DOMAINS_PATH,
    supabasePath: overrides.supabasePath ?? process.env.SUPABASE_PATH ?? DEFAULT_SUPABASE_PATH,
    uploadsDir: overrides.uploadsDir ?? process.env.UPLOADS_DIR ?? UPLOADS_DIR,
    autoSyncSupabase: parseBool(
      overrides.autoSyncSupabase ?? process.env.AUTO_SYNC_SUPABASE,
      true
    ),
    supabaseSyncTtlMs: Number(
      overrides.supabaseSyncTtlMs ?? process.env.SUPABASE_SYNC_TTL_MS ?? 15000
    ),
    cpanelUploadUrl: overrides.cpanelUploadUrl ?? process.env.CPANEL_UPLOAD_URL ?? 'https://samaversum.com/uploads/upload.php',
    cpanelAuthToken: overrides.cpanelAuthToken ?? process.env.CPANEL_AUTH_TOKEN ?? '',
    cpanelDir: overrides.cpanelDir ?? process.env.CPANEL_DIR ?? '/public_html/uploads/contentus',
    cpanelPublicBaseUrl: overrides.cpanelPublicBaseUrl ?? process.env.CPANEL_PUBLIC_BASE_URL ?? 'https://samaversum.com/uploads/contentus',
    llmProvider: overrides.llmProvider ?? process.env.LLM_PROVIDER ?? 'auto',
    geminiApiKey: overrides.geminiApiKey ?? process.env.GEMINI_API_KEY ?? '',
    geminiModel: overrides.geminiModel ?? process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
    openaiApiKey: overrides.openaiApiKey ?? process.env.OPENAI_API_KEY ?? '',
    openaiBaseUrl: overrides.openaiBaseUrl ?? process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1',
    openaiModel: overrides.openaiModel ?? process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
    autoEvolveEvery: Number(overrides.autoEvolveEvery ?? process.env.AUTO_EVOLVE_EVERY ?? 3),
    explorationRate: Number(overrides.explorationRate ?? process.env.EXPLORATION_RATE ?? 0.28),
    qualityThreshold: Number(overrides.qualityThreshold ?? process.env.QUALITY_THRESHOLD ?? 84),
    maxRefineIterations: Number(overrides.maxRefineIterations ?? process.env.MAX_REFINE_ITERATIONS ?? 3),
  };
}
