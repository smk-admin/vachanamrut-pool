import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { withClient } from '../src/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(backendDir, '.env') });

let ADMIN_SECRET = process.env.ADMIN_SECRET;
if (!ADMIN_SECRET) {
  const devVarsPath = path.join(backendDir, '.dev.vars');
  if (fs.existsSync(devVarsPath)) {
    const devVars = fs.readFileSync(devVarsPath, 'utf8');
    const m = devVars.match(/^ADMIN_SECRET=(.+)$/m);
    if (m) ADMIN_SECRET = m[1].trim();
  }
}

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:8787';
const DB_ENV = {
  DATABASE_URL: process.env.DATABASE_URL,
  DB_SCHEMA: process.env.DB_SCHEMA || 'vachanamrut_pool',
};

if (!ADMIN_SECRET || !DB_ENV.DATABASE_URL) {
  console.error('Missing ADMIN_SECRET or DATABASE_URL');
  process.exit(1);
}

const createdPoolIds = [];

async function apiJson(urlPath, options = {}) {
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function isoLocalOffset(minutesOffset) {
  const d = new Date(Date.now() + minutesOffset * 60_000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

async function runWithConcurrency(items, concurrency, fn) {
  const results = new Array(items.length);
  let nextIdx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const i = nextIdx++;
      if (i >= items.length) break;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

try {
  // 1. Create active pool
  const activeCreate = await apiJson(`/api/${ADMIN_SECRET}/pools`, {
    method: 'POST',
    body: JSON.stringify({
      name: 'Concurrency Test Pool',
      timezone: 'UTC',
      startLocal: isoLocalOffset(-60),
      endLocal: isoLocalOffset(120),
    }),
  });
  assert.equal(activeCreate.status, 201, 'Create active pool should return 201');
  const pool = activeCreate.data;
  createdPoolIds.push(pool.id);
  console.log('PASS: Created active pool', pool.slug);

  // 2. Fire 262 parallel POST /pick requests (50 concurrent workers to fit local Postgres max_connections)
  const pickResults = await runWithConcurrency(
    Array.from({ length: 262 }),
    50,
    () => apiJson(`/api/p/${pool.slug}/pick`, { method: 'POST' })
  );
  for (const r of pickResults) {
    assert.equal(r.status, 200, `Expected 200 from pick, got ${r.status}: ${JSON.stringify(r.data)}`);
    assert.equal(r.data.cycle, 1, `Expected cycle 1, got ${r.data.cycle}`);
    assert.equal(typeof r.data.title, 'string', 'Pick should return Vachanamrut title');
    assert.ok(r.data.title.includes(' - '), 'Title should have "<chapter> - <number>" format');
  }
  const pickedNums = new Set(pickResults.map((r) => r.data.number));
  assert.equal(pickedNums.size, 262, 'All 262 picked numbers in cycle 1 must be unique');
  console.log('PASS: 262 parallel picks returned 262 unique numbers in cycle 1');

  // 3. Confirm all 262 with unique SMK-IDs (T00001..T00262)
  const confirmResults = await runWithConcurrency(
    pickResults,
    50,
    (r, idx) => {
      const smk = 'T' + String(idx + 1).padStart(5, '0');
      return apiJson(`/api/p/${pool.slug}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ token: r.data.token, smk }),
      });
    }
  );
  for (const r of confirmResults) {
    assert.equal(r.status, 200, `Expected 200 from confirm, got ${r.status}`);
  }
  console.log('PASS: Confirmed all 262 assignments');

  const expectedRound2Progress = { total: 262, round: 2, roundTaken: 0, readings: 262, devotees: 262 };
  const fullRound = await apiJson(`/api/p/${pool.slug}`);
  assert.equal(fullRound.status, 200);
  assert.deepEqual(fullRound.data.progress, expectedRound2Progress);

  // 4. Fire 10 more picks and verify cycle 2
  const cycle2Picks = await Promise.all(
    Array.from({ length: 10 }, () =>
      apiJson(`/api/p/${pool.slug}/pick`, { method: 'POST' })
    )
  );
  for (const r of cycle2Picks) {
    assert.equal(r.status, 200);
    assert.equal(r.data.cycle, 2, `Expected cycle 2, got ${r.data.cycle}`);
  }
  console.log('PASS: 10 additional picks landed in cycle 2');
  const pendingRound = await apiJson(`/api/p/${pool.slug}`);
  assert.equal(pendingRound.status, 200);
  assert.deepEqual(pendingRound.data.progress, expectedRound2Progress);
  console.log('PASS: Public progress advances before the first confirmation in round 2');

  // 5. Check analytics
  const ana = await apiJson(`/api/${ADMIN_SECRET}/pools/${pool.id}/analytics`);
  assert.equal(ana.status, 200);
  assert.equal(ana.data.completedCycles, 1, 'Expected completedCycles = 1');
  assert.equal(ana.data.currentCycle, 2, 'Expected currentCycle = 2');
  assert.equal(ana.data.currentCycleCount, 10, 'Expected currentCycleCount = 10');
  assert.equal(ana.data.totalPicked, 262, 'Expected totalPicked = 262');
  assert.equal(ana.data.reservedPending, 10, 'Expected reservedPending = 10');
  console.log('PASS: Analytics verified (completedCycles=1, currentCycleCount=10)');

  // 6. Test empty SMK-ID rejected, and flexible (3-digit / 4-char) SMK-ID accepted
  const badSmk = await apiJson(`/api/p/${pool.slug}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ token: cycle2Picks[0].data.token, smk: '   ' }),
  });
  assert.equal(badSmk.status, 400);
  assert.equal(badSmk.data.code, 'INVALID_SMK');
  console.log('PASS: Empty SMK-ID rejected with INVALID_SMK');

  const shortSmk = await apiJson(`/api/p/${pool.slug}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ token: cycle2Picks[1].data.token, smk: '123' }),
  });
  assert.equal(shortSmk.status, 200);
  assert.equal(shortSmk.data.smk, '123');
  assert.ok(shortSmk.data.title.includes(' - '));
  console.log('PASS: 3-digit SMK-ID accepted and returned chapter title');
  const confirmedRound = await apiJson(`/api/p/${pool.slug}`);
  assert.equal(confirmedRound.status, 200);
  assert.deepEqual(confirmedRound.data.progress, {
    ...expectedRound2Progress,
    roundTaken: 1,
    readings: 263,
    devotees: 263,
  });

  // 7. Test expired reservation (set reserved_at back 11 minutes via SQL)
  const expToken = cycle2Picks[0].data.token;
  await withClient(DB_ENV, (client, schema) =>
    client.query(
      `UPDATE ${schema}.assignments SET reserved_at = now() - interval '11 minutes' WHERE reservation_token = $1`,
      [expToken]
    )
  );
  const expConfirm = await apiJson(`/api/p/${pool.slug}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ token: expToken, smk: 'EXP001' }),
  });
  assert.equal(expConfirm.status, 409);
  assert.equal(expConfirm.data.code, 'RESERVATION_EXPIRED');
  console.log('PASS: Expired reservation rejected with RESERVATION_EXPIRED');

  // 8. Test upcoming pool -> POOL_NOT_STARTED
  const upcomingCreate = await apiJson(`/api/${ADMIN_SECRET}/pools`, {
    method: 'POST',
    body: JSON.stringify({
      name: 'Upcoming Test Pool',
      timezone: 'UTC',
      startLocal: isoLocalOffset(60),
      endLocal: isoLocalOffset(120),
    }),
  });
  assert.equal(upcomingCreate.status, 201);
  createdPoolIds.push(upcomingCreate.data.id);
  const upPick = await apiJson(`/api/p/${upcomingCreate.data.slug}/pick`, { method: 'POST' });
  assert.equal(upPick.status, 409);
  assert.equal(upPick.data.code, 'POOL_NOT_STARTED');
  console.log('PASS: Pick before start returned POOL_NOT_STARTED');

  // 9. Test ended pool -> POOL_ENDED, then edit dates to re-open
  const endedCreate = await apiJson(`/api/${ADMIN_SECRET}/pools`, {
    method: 'POST',
    body: JSON.stringify({
      name: 'Ended Test Pool',
      timezone: 'UTC',
      startLocal: isoLocalOffset(-120),
      endLocal: isoLocalOffset(-60),
    }),
  });
  assert.equal(endedCreate.status, 201);
  const endedPool = endedCreate.data;
  createdPoolIds.push(endedPool.id);

  const endPick = await apiJson(`/api/p/${endedPool.slug}/pick`, { method: 'POST' });
  assert.equal(endPick.status, 409);
  assert.equal(endPick.data.code, 'POOL_ENDED');
  console.log('PASS: Pick after end returned POOL_ENDED');

  const reopen = await apiJson(`/api/${ADMIN_SECRET}/pools/${endedPool.id}`, {
    method: 'PUT',
    body: JSON.stringify({
      name: 'Ended Test Pool',
      timezone: 'UTC',
      startLocal: isoLocalOffset(-120),
      endLocal: isoLocalOffset(60),
    }),
  });
  assert.equal(reopen.status, 200);
  const reopenedPick = await apiJson(`/api/p/${endedPool.slug}/pick`, { method: 'POST' });
  assert.equal(reopenedPick.status, 200);
  console.log('PASS: Editing end date re-opened pool and allowed picking');

  console.log('ALL CONCURRENCY AND EDGE-CASE TESTS PASSED');
} finally {
  if (createdPoolIds.length > 0) {
    await withClient(DB_ENV, (client, schema) =>
      client.query(`DELETE FROM ${schema}.pools WHERE id = ANY($1::uuid[])`, [createdPoolIds])
    );
  }
}
