import crypto from 'node:crypto';
import { TOTAL } from '../data.js';

export async function pickNumber(client, pool, schema = 'vachanamrut_pool') {
  const poolId = typeof pool === 'string' ? pool : pool.id;

  // 1. Serialize picks per pool for the duration of this transaction.
  //    Must be its own statement before reading assignments so the next statement's
  //    MVCC snapshot sees any concurrent transaction that just committed.
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1::text, 0))', [
    poolId,
  ]);

  const token = crypto.randomUUID();

  // 2. Clean up stale reservations, determine active cycle, pick a free number, and reserve it.
  const { rows } = await client.query(
    `WITH deleted AS (
       DELETE FROM ${schema}.assignments
       WHERE pool_id = $1
         AND status = 'reserved'
         AND reserved_at < now() - interval '10 minutes'
       RETURNING id
     ),
     remaining AS (
       SELECT a.cycle, a.number
       FROM ${schema}.assignments a
       WHERE a.pool_id = $1
         AND a.id NOT IN (SELECT id FROM deleted)
     ),
     cycle_stats AS (
       SELECT COALESCE(MAX(cycle), 1)::int AS max_cycle
       FROM remaining
     ),
     active_cycle AS (
       SELECT
         CASE
           WHEN (SELECT COUNT(*) FROM remaining r WHERE r.cycle = cs.max_cycle) >= $2::int
           THEN cs.max_cycle + 1
           ELSE cs.max_cycle
         END AS cycle
       FROM cycle_stats cs
     ),
     picked AS (
       SELECT ac.cycle, gs.n AS number
       FROM active_cycle ac
       CROSS JOIN LATERAL (
         SELECT n
         FROM generate_series(1, $2::int) AS n
         WHERE n NOT IN (
           SELECT r.number FROM remaining r WHERE r.cycle = ac.cycle
         )
         ORDER BY random()
         LIMIT 1
       ) gs
     )
     INSERT INTO ${schema}.assignments (pool_id, cycle, number, status, reservation_token)
     SELECT $1, p.cycle, p.number, 'reserved', $3
     FROM picked p
     RETURNING number, cycle`,
    [poolId, TOTAL, token]
  );

  if (rows.length === 0) {
    throw new Error('No free numbers available in cycle');
  }

  return {
    number: Number(rows[0].number),
    cycle: Number(rows[0].cycle),
    token,
  };
}

export async function confirmAssignment(client, poolId, token, smk, schema = 'vachanamrut_pool') {
  const { rows: poolRows } = await client.query(
    `SELECT id, starts_at, ends_at, ended_early, now() AS db_now
     FROM ${schema}.pools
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
    `UPDATE ${schema}.assignments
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
     FROM ${schema}.assignments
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
