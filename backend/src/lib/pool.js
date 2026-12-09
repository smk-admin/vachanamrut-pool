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
