#!/usr/bin/env node
import { createConfig } from './src/config.js';
import { MemoryStore } from './src/store/memoryStore.js';
import { SupabaseClient, loadSupabaseCredentials } from './src/store/supabaseClient.js';

const config = createConfig();
const creds = loadSupabaseCredentials(config.supabasePath);
if (!creds.url || !creds.apiKey) {
  console.error('Supabase credentials not found in .env (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY) or supabase.txt.');
  process.exit(1);
}

const sb = new SupabaseClient(creds);
const store = new MemoryStore(config.memoryPath, { domainsPath: config.domainsPath });
await store.init();
const state = store.getState();

const probe = await sb.fetchContents(1);
if (!probe.ok) {
  console.error(`Tables not ready yet: ${probe.error}`);
  console.error('Push migration first from contentus_app:');
  console.error('  npm run sb:login');
  console.error('  npm run sb:link');
  console.error('  npm run sb:push');
  process.exit(2);
}

let domOk = 0;
for (const d of state.domains) if ((await sb.upsertDomain(d)).ok) domOk++;

let usrOk = 0;
for (const u of state.users) if ((await sb.upsertUser(u)).ok) usrOk++;

let cntOk = 0;
for (const c of state.contents) if ((await sb.upsertContent(c)).ok) cntOk++;

console.log(`Seeded Supabase (${creds.url}):`);
console.log(`  domains:  ${domOk}/${state.domains.length}`);
console.log(`  users:    ${usrOk}/${state.users.length}`);
console.log(`  contents: ${cntOk}/${state.contents.length}`);
