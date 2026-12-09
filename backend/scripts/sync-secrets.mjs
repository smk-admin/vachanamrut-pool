import { execSync } from 'node:child_process';
import { loadVarsForCli } from './load-vars.mjs';

const env = loadVarsForCli();
if (env !== 'prod') {
  console.error('[Secrets] Usage: node scripts/sync-secrets.mjs --prod');
  process.exit(1);
}

const SECRET_KEYS = ['DATABASE_URL', 'ADMIN_SECRET'];
const secrets = {};

for (const key of SECRET_KEYS) {
  const val = process.env[key];
  if (val && val.trim() && !val.includes('replace-with-')) {
    secrets[key] = val.trim();
  }
}

const secretNames = Object.keys(secrets);
if (secretNames.length === 0) {
  console.info('[Secrets] No secrets found in backend/.prod.vars to upload.');
  process.exit(0);
}

console.info(`[Secrets] Uploading ${secretNames.length} secrets (${secretNames.join(', ')}) to Cloudflare (PROD / profile: org)...`);

try {
  execSync('npx wrangler secret bulk --env prod --profile org', {
    input: JSON.stringify(secrets),
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  console.info('[Secrets] Successfully synced secrets to PROD.');
} catch {
  console.error('[Secrets] Failed to sync secrets to PROD.');
  process.exit(1);
}
