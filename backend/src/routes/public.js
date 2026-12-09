import { withClient, withTransaction } from '../db.js';
import { conflict, json, notFound } from '../lib/http.js';
import { getPoolWindowStatus, pickNumber } from '../lib/pool.js';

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

export async function handlePickNumber(request, env, slug) {
  const outcome = await withTransaction(env, async (client) => {
    const { rows } = await client.query(
      `SELECT id, starts_at, ends_at, now() AS db_now
       FROM pools
       WHERE slug = $1`,
      [slug]
    );
    if (rows.length === 0) {
      return { kind: 'not_found' };
    }

    const pool = rows[0];
    const status = getPoolWindowStatus(pool, pool.db_now);
    if (status === 'upcoming') {
      return {
        kind: 'not_started',
        startsAt: new Date(pool.starts_at).toISOString(),
      };
    }
    if (status === 'ended') {
      return {
        kind: 'ended',
        endsAt: new Date(pool.ends_at).toISOString(),
      };
    }

    const picked = await pickNumber(client, pool);
    return { kind: 'ok', data: picked };
  });

  if (outcome.kind === 'not_found') return notFound();
  if (outcome.kind === 'not_started') {
    return conflict('Pool has not started yet', 'POOL_NOT_STARTED', {
      startsAt: outcome.startsAt,
    });
  }
  if (outcome.kind === 'ended') {
    return conflict('Pool has ended', 'POOL_ENDED', {
      endsAt: outcome.endsAt,
    });
  }

  return json(outcome.data);
}

export async function handleConfirmAssignment() {
  return notFound();
}
