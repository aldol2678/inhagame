// Life RPG on an account in a real browser, against the disposable local stack only:
//
//   LIFE_RPG_SUPABASE_JS=<@supabase/supabase-js>/dist/umd/supabase.js node scripts/life-rpg-browser-local.mjs pc phone
//
// The feature is closed wherever the migration is applied. This opens it in the local database for the run and closes
// it again. Keys are passed in memory, never logged or written down.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';

const cli = process.env.PUBLIC_LOCAL_SUPABASE_CLI || 'supabase', workdir = process.env.PUBLIC_LOCAL_SUPABASE_WORKDIR || process.cwd();
const env = { ...process.env, LIFE_RPG_LOCAL_QA: '1' };
delete env.SUPABASE_ACCESS_TOKEN; delete env.SUPABASE_DB_PASSWORD;
const local = JSON.parse(execFileSync(cli, ['--workdir', workdir, 'status', '-o', 'json'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
assert.match(local.API_URL ?? '', /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
assert.match(local.DB_URL ?? '', /^postgres(?:ql)?:\/\/[^@]*@(127\.0\.0\.1|localhost):\d+\//);
for (const key of ['API_URL', 'DB_URL', 'ANON_KEY']) { assert.ok(local[key], key); env[key] = local[key]; }
assert.ok(env.LIFE_RPG_SUPABASE_JS, 'LIFE_RPG_SUPABASE_JS: the supabase-js build the World would load');
const names = process.argv.slice(2);
assert.ok(names.length && names.every(name => ['pc', 'phone'].includes(name)), 'pc, phone or both');

function sql(query) {
  const args = ['-v', 'ON_ERROR_STOP=1', '-Atq', '-c', query], options = { encoding: 'utf8' };
  try { execFileSync('psql', [env.DB_URL, ...args], options); }
  catch (error) {
    if (error.code !== 'ENOENT' || !env.PSQL_FALLBACK_CONTAINER) throw error;
    execFileSync('docker', ['exec', env.PSQL_FALLBACK_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', ...args], options);
  }
}
const gate = open => sql(`update private.world_life_rpg_runtime set progress_enabled=${open}, buying_enabled=${open}`);
let failed = true;
gate(true);
try {
  // Each size has a member of its own, so both can go round at once behind the one opened gate.
  const codes = await Promise.all(names.map(name => new Promise((resolve, reject) => {
    spawn(process.execPath, ['apps/world/tests/browser/life-loop-rpg-smoke.mjs', name, 'account'], { env, stdio: 'inherit' }).once('error', reject).once('exit', resolve);
  })));
  failed = codes.some(code => code !== 0);
} finally { gate(false); }
process.exit(failed ? 1 : 0);
