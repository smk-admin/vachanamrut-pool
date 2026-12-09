import crypto from 'node:crypto';
import { TOTAL } from '../data.js';

export async function pickNumber(client, pool) {
  const poolId = typeof pool === 'string' ? pool : pool.id;

  // 1. Serialize picks per pool for the duration of this transaction.
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1::text, 0))', [
    poolId,
  ]);

  // 2. Clean up stale reservations older than 10 minutes.
  await client.query(
    `DELETE FROM assignments
     WHERE pool_id = $1
       AND status = 'reserved'
       AND reserved_at < now() - interval '10 minutes'`,
    [poolId]
  );

  // 3. Find the current highest cycle (default 1).
  const { rows: cycleRows } = await client.query(
    `SELECT COALESCE(MAX(cycle), 1)::int AS max_cycle
     FROM assignments
     WHERE pool_id = $1`,
    [poolId]
  );
  let cycle = cycleRows[0].max_cycle;

  // 4. Check how many numbers are used (reserved + confirmed) in this cycle.
  const { rows: countRows } = await client.query(
    `SELECT COUNT(*)::int AS used_count
     FROM assignments
     WHERE pool_id = $1 AND cycle = $2`,
    [poolId, cycle]
  );
  if (countRows[0].used_count >= TOTAL) {
    cycle += 1;
  }

  // 5. Pick a random free number from 1..262 in the active cycle.
  const { rows: pickRows } = await client.query(
    `SELECT n
     FROM generate_series(1, $3::int) AS n
     WHERE n NOT IN (
       SELECT number FROM assignments WHERE pool_id = $1 AND cycle = $2
     )
     ORDER BY random()
     LIMIT 1`,
    [poolId, cycle, TOTAL]
  );

  if (pickRows.length === 0) {
    throw new Error('No free numbers available in cycle');
  }

  const number = Number(pickRows[0].n);
  const token = crypto.randomUUID();

  // 6. Reserve the number.
  await client.query(
    `INSERT INTO assignments (pool_id, cycle, number, status, reservation_token)
     VALUES ($1, $2, $3, 'reserved', $4)`,
    [poolId, cycle, number, token]
  );

  return { number, cycle, token };
}

export async function confirmAssignment(client, poolId, token, smk) {
  const { rows: poolRows } = await client.query(
    `SELECT id, starts_at, ends_at, ended_early, now() AS db_now
     FROM pools
     WHERE id = $1`,
    [poolId]
  );

  if (poolRows.length === 0) {
    return { ok: false, code: 'POOL_NOT_FOUND' };
  }

  const pool = poolRows[0];
  if (pool.ended_early) {
    return { ok: false, code: 'POOL_ENDED', endsAt: pool.ends_at };
  }
  const nowMs = new Date(pool.db_now).getTime();
  const startMs = new Date(pool.starts_at).getTime();
  const endMs = new Date(pool.ends_at).getTime();

  if (nowMs < startMs) {
    return { ok: false, code: 'POOL_NOT_STARTED', startsAt: pool.starts_at };
  }
  if (nowMs >= endMs) {
    return { ok: false, code: 'POOL_ENDED', endsAt: pool.ends_at };
  }

  const { rows: updated } = await client.query(
    `UPDATE assignments
     SET status = 'confirmed',
         smk_id = $3,
         confirmed_at = now()
     WHERE pool_id = $1
       AND reservation_token = $2
       AND status = 'reserved'
       AND reserved_at >= now() - interval '10 minutes'
     RETURNING number, cycle, smk_id`,
    [poolId, token, smk]
  );

  if (updated.length > 0) {
    return {
      ok: true,
      number: Number(updated[0].number),
      cycle: Number(updated[0].cycle),
      smk: updated[0].smk_id,
    };
  }

  // Check if already confirmed (idempotent) or expired/missing.
  const { rows: existing } = await client.query(
    `SELECT number, cycle, status, smk_id
     FROM assignments
     WHERE pool_id = $1 AND reservation_token = $2`,
    [poolId, token]
  );

  if (existing.length > 0 && existing[0].status === 'confirmed') {
    return {
      ok: true,
      number: Number(existing[0].number),
      cycle: Number(existing[0].cycle),
      smk: existing[0].smk_id,
    };
  }

  return { ok: false, code: 'RESERVATION_EXPIRED' };
}

export function getPoolWindowStatus(pool, now) {
  if (pool.ended_early ?? pool.endedEarly) return 'ended';
  const nowMs = new Date(now).getTime();
  const startMs = new Date(pool.starts_at ?? pool.startsAt).getTime();
  const endMs = new Date(pool.ends_at ?? pool.endsAt).getTime();

  if (nowMs < startMs) return 'upcoming';
  if (nowMs >= endMs) return 'ended';
  return 'active';
}
