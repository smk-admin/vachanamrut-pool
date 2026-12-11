import { getTitle, TOTAL } from '../data.js';
import { withClient, withTransaction } from '../db.js';
import { badRequest, conflict, json, notFound } from '../lib/http.js';
import { confirmAssignment, getPoolWindowStatus, pickNumber } from '../lib/pool.js';
import { normalizeSmk } from '../lib/validate.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function handleGetPool(request, env, slug) {
  const result = await withClient(env, async (client, schema) => {
    // One round trip: pool metadata plus aggregate progress for the public page.
    // Only counts are returned; no SMK-IDs leave the database here.
    const { rows } = await client.query(
      `SELECT
         p.name, p.timezone, p.starts_at, p.ends_at, p.ended_early, now() AS db_now,
         COALESCE(s.readings, 0)::int AS readings,
         COALESCE(s.devotees, 0)::int AS devotees,
         COALESCE(s.round, 1)::int AS round,
         COALESCE(r.taken, 0)::int AS round_taken
       FROM ${schema}.pools p
       LEFT JOIN LATERAL (
         SELECT COUNT(*) AS readings,
                COUNT(DISTINCT smk_id) AS devotees,
                MAX(cycle) AS round
         FROM ${schema}.assignments a
         WHERE a.pool_id = p.id AND a.status = 'confirmed'
       ) s ON true
       LEFT JOIN LATERAL (
         SELECT COUNT(*) AS taken
         FROM ${schema}.assignments a
         WHERE a.pool_id = p.id AND a.status = 'confirmed' AND a.cycle = s.round
       ) r ON true
       WHERE p.slug = $1`,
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
      progress: {
        total: TOTAL,
        round: pool.round,
        roundTaken: pool.round_taken,
        readings: pool.readings,
        devotees: pool.devotees,
      },
    };
  });

  if (!result) return notFound();
  return json(result);
}

export async function handlePickNumber(request, env, slug) {
  const outcome = await withTransaction(env, async (client, schema) => {
    const { rows } = await client.query(
      `SELECT id, starts_at, ends_at, ended_early, now() AS db_now
       FROM ${schema}.pools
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

    const picked = await pickNumber(client, pool, schema);
    return {
      kind: 'ok',
      data: {
        ...picked,
        title: getTitle(picked.number),
      },
    };
  });

  if (outcome.kind === 'not_found') return notFound();
  if (outcome.kind === 'not_started') {
    return conflict('Parayan has not started yet', 'POOL_NOT_STARTED', {
      startsAt: outcome.startsAt,
    });
  }
  if (outcome.kind === 'ended') {
    return conflict('Parayan has ended', 'POOL_ENDED', {
      endsAt: outcome.endsAt,
    });
  }

  return json(outcome.data);
}

export async function handleConfirmAssignment(request, env, slug) {
  let body;
  try {
    body = await request.json();
  } catch {
    return badRequest('Invalid JSON body', 'INVALID_JSON');
  }

  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  if (!UUID_RE.test(token)) {
    return badRequest('Invalid reservation token', 'INVALID_TOKEN');
  }

  const smk = normalizeSmk(body?.smk);
  if (!smk) {
    return badRequest('SMK-ID is required (1 to 32 characters)', 'INVALID_SMK');
  }

  const outcome = await withTransaction(env, async (client, schema) => {
    const { rows } = await client.query(
      `SELECT id FROM ${schema}.pools WHERE slug = $1`,
      [slug]
    );
    if (rows.length === 0) {
      return { ok: false, code: 'POOL_NOT_FOUND' };
    }
    return confirmAssignment(client, rows[0].id, token, smk, schema);
  });

  if (!outcome.ok) {
    if (outcome.code === 'POOL_NOT_FOUND') return notFound();
    if (outcome.code === 'POOL_NOT_STARTED') {
      return conflict('Parayan has not started yet', 'POOL_NOT_STARTED', {
        startsAt: outcome.startsAt ? new Date(outcome.startsAt).toISOString() : undefined,
      });
    }
    if (outcome.code === 'POOL_ENDED') {
      return conflict('Parayan has ended', 'POOL_ENDED', {
        endsAt: outcome.endsAt ? new Date(outcome.endsAt).toISOString() : undefined,
      });
    }
    if (outcome.code === 'RESERVATION_EXPIRED') {
      return conflict('Reservation expired; please pick again', 'RESERVATION_EXPIRED');
    }
    return badRequest('Could not confirm assignment', outcome.code);
  }

  return json({
    number: outcome.number,
    title: getTitle(outcome.number),
    smk: outcome.smk,
  });
}
