import { withClient } from '../db.js';
import { json, notFound } from '../lib/http.js';
import { getPoolWindowStatus } from '../lib/pool.js';

export async function handleGetPool(request, env, slug) {
  const result = await withClient(env, async (client) => {
    const { rows } = await client.query(
      `SELECT name, timezone, starts_at, ends_at, now() AS db_now
       FROM pools
       WHERE slug = $1`,
      [slug]
    );
    if (rows.length === 0) return null;
    const pool = rows[0];
    return {
      name: pool.name,
      status: getPoolWindowStatus(pool, pool.db_now),
      startsAt: new Date(pool.starts_at).toISOString(),
      endsAt: new Date(pool.ends_at).toISOString(),
      timezone: pool.timezone,
    };
  });

  if (!result) return notFound();
  return json(result);
}

export async function handlePickNumber() {
  return notFound();
}

export async function handleConfirmAssignment() {
  return notFound();
}
