import { customAlphabet } from 'nanoid';
import { TOTAL } from '../data.js';
import { withClient, withTransaction } from '../db.js';
import { badRequest, json, notFound } from '../lib/http.js';
import { getPoolWindowStatus } from '../lib/pool.js';
import { utcToZonedLocal } from '../lib/time.js';
import { validatePoolInput } from '../lib/validate.js';

const generateSlug = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 12);

export async function handleCreatePool(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return badRequest('Invalid JSON body', 'INVALID_JSON');
  }

  const parsed = validatePoolInput(body);
  if (!parsed.ok) {
    return badRequest('Validation failed', 'VALIDATION_ERROR', { errors: parsed.errors });
  }

  const { name, timezone, startsAt, endsAt } = parsed.value;
  const origin = new URL(request.url).origin;

  const created = await withTransaction(env, async (client) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const slug = generateSlug();
      try {
        const { rows } = await client.query(
          `INSERT INTO pools (name, slug, timezone, starts_at, ends_at)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, name, slug, timezone, starts_at, ends_at, created_at, updated_at, now() AS db_now`,
          [name, slug, timezone, startsAt, endsAt]
        );
        return rows[0];
      } catch (err) {
        // 23505 = unique_violation on slug; retry
        if (err && err.code === '23505' && attempt < 4) {
          continue;
        }
        throw err;
      }
    }
    throw new Error('Failed to generate unique pool slug');
  });

  return json(
    {
      id: created.id,
      name: created.name,
      slug: created.slug,
      timezone: created.timezone,
      startsAt: new Date(created.starts_at).toISOString(),
      endsAt: new Date(created.ends_at).toISOString(),
      startLocal: utcToZonedLocal(created.starts_at, created.timezone),
      endLocal: utcToZonedLocal(created.ends_at, created.timezone),
      status: getPoolWindowStatus(created, created.db_now),
      publicUrl: `${origin}/p/${created.slug}`,
      createdAt: new Date(created.created_at).toISOString(),
      updatedAt: new Date(created.updated_at).toISOString(),
    },
    201
  );
}

export async function handleListPools(request, env) {
  const origin = new URL(request.url).origin;

  const pools = await withClient(env, async (client) => {
    const { rows } = await client.query(
      `SELECT
         p.id,
         p.name,
         p.slug,
         p.timezone,
         p.starts_at,
         p.ends_at,
         p.created_at,
         p.updated_at,
         now() AS db_now,
         COALESCE(stats.total_picked, 0)::int AS total_picked,
         COALESCE(stats.current_cycle, 1)::int AS current_cycle,
         COALESCE(comp.completed_cycles, 0)::int AS completed_cycles
       FROM pools p
       LEFT JOIN LATERAL (
         SELECT
           COUNT(*) FILTER (WHERE status = 'confirmed') AS total_picked,
           MAX(cycle) AS current_cycle
         FROM assignments a
         WHERE a.pool_id = p.id
       ) stats ON true
       LEFT JOIN LATERAL (
         SELECT COUNT(*) AS completed_cycles
         FROM (
           SELECT cycle
           FROM assignments a
           WHERE a.pool_id = p.id
             AND (a.status = 'confirmed' OR a.reserved_at >= now() - interval '10 minutes')
           GROUP BY cycle
           HAVING COUNT(*) >= $1
         ) c
       ) comp ON true
       ORDER BY p.created_at DESC`,
      [TOTAL]
    );

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      timezone: row.timezone,
      startsAt: new Date(row.starts_at).toISOString(),
      endsAt: new Date(row.ends_at).toISOString(),
      startLocal: utcToZonedLocal(row.starts_at, row.timezone),
      endLocal: utcToZonedLocal(row.ends_at, row.timezone),
      status: getPoolWindowStatus(row, row.db_now),
      publicUrl: `${origin}/p/${row.slug}`,
      totalPicked: row.total_picked,
      currentCycle: row.current_cycle,
      completedCycles: row.completed_cycles,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    }));
  });

  return json({ pools });
}

export async function handleUpdatePool(request, env, poolId) {
  let body;
  try {
    body = await request.json();
  } catch {
    return badRequest('Invalid JSON body', 'INVALID_JSON');
  }

  const parsed = validatePoolInput(body);
  if (!parsed.ok) {
    return badRequest('Validation failed', 'VALIDATION_ERROR', { errors: parsed.errors });
  }

  const { name, timezone, startsAt, endsAt } = parsed.value;
  const origin = new URL(request.url).origin;

  const updated = await withTransaction(env, async (client) => {
    const { rows } = await client.query(
      `UPDATE pools
       SET name = $2,
           timezone = $3,
           starts_at = $4,
           ends_at = $5,
           updated_at = now()
       WHERE id = $1
       RETURNING id, name, slug, timezone, starts_at, ends_at, created_at, updated_at, now() AS db_now`,
      [poolId, name, timezone, startsAt, endsAt]
    );
    return rows[0] ?? null;
  });

  if (!updated) return notFound();

  return json({
    id: updated.id,
    name: updated.name,
    slug: updated.slug,
    timezone: updated.timezone,
    startsAt: new Date(updated.starts_at).toISOString(),
    endsAt: new Date(updated.ends_at).toISOString(),
    startLocal: utcToZonedLocal(updated.starts_at, updated.timezone),
    endLocal: utcToZonedLocal(updated.ends_at, updated.timezone),
    status: getPoolWindowStatus(updated, updated.db_now),
    publicUrl: `${origin}/p/${updated.slug}`,
    createdAt: new Date(updated.created_at).toISOString(),
    updatedAt: new Date(updated.updated_at).toISOString(),
  });
}

export async function handlePoolAnalytics() {
  return notFound();
}
