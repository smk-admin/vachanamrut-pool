import { customAlphabet } from 'nanoid';
import { getTitle, TOTAL } from '../data.js';
import { withClient, withTransaction } from '../db.js';
import { badRequest, conflict, json, notFound } from '../lib/http.js';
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

  const created = await withTransaction(env, async (client, schema) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const slug = generateSlug();
      try {
        const { rows } = await client.query(
          `INSERT INTO ${schema}.pools (name, slug, timezone, starts_at, ends_at)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, name, slug, timezone, starts_at, ends_at, ended_early, created_at, updated_at, now() AS db_now`,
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

  const pools = await withClient(env, async (client, schema) => {
    const { rows } = await client.query(
      `SELECT
         p.id,
         p.name,
         p.slug,
         p.timezone,
         p.starts_at,
         p.ends_at,
         p.ended_early,
         p.created_at,
         p.updated_at,
         now() AS db_now,
         COALESCE(stats.total_picked, 0)::int AS total_picked,
         COALESCE(stats.current_cycle, 1)::int AS current_cycle,
         COALESCE(comp.completed_cycles, 0)::int AS completed_cycles
       FROM ${schema}.pools p
       LEFT JOIN LATERAL (
         SELECT
           COUNT(*) FILTER (WHERE status = 'confirmed') AS total_picked,
           MAX(cycle) AS current_cycle
         FROM ${schema}.assignments a
         WHERE a.pool_id = p.id
       ) stats ON true
       LEFT JOIN LATERAL (
         SELECT COUNT(*) AS completed_cycles
         FROM (
           SELECT cycle
           FROM ${schema}.assignments a
           WHERE a.pool_id = p.id
             AND (a.status = 'confirmed' OR a.reserved_at >= now() - interval '10 minutes')
           GROUP BY cycle
           HAVING COUNT(*) >= $1
         ) c
       ) comp ON true
       WHERE p.archived_at IS NULL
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

  const updated = await withTransaction(env, async (client, schema) => {
    const { rows } = await client.query(
      `UPDATE ${schema}.pools
       SET name = $2,
           timezone = $3,
           starts_at = $4,
           ends_at = $5,
           ended_early = false,
           updated_at = now()
       WHERE id = $1
       RETURNING id, name, slug, timezone, starts_at, ends_at, ended_early, created_at, updated_at, now() AS db_now`,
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

export async function handlePoolAnalytics(request, env, poolId) {
  const analytics = await withClient(env, async (client, schema) => {
    const { rows } = await client.query(
      `WITH pool_row AS (
         SELECT id, name, slug, timezone, starts_at, ends_at, ended_early, now() AS db_now
         FROM ${schema}.pools
         WHERE id = $1
       ),
       active_assignments AS (
         SELECT number, cycle, status
         FROM ${schema}.assignments
         WHERE pool_id = $1
           AND (status = 'confirmed' OR reserved_at >= now() - interval '10 minutes')
       ),
       summary AS (
         SELECT
           COUNT(*) FILTER (WHERE status = 'confirmed')::int AS total_picked,
           COUNT(*) FILTER (WHERE status = 'reserved')::int AS reserved_pending,
           COALESCE(MAX(cycle), 1)::int AS current_cycle
         FROM active_assignments
       ),
       completed AS (
         SELECT COUNT(*)::int AS completed_cycles
         FROM (
           SELECT cycle
           FROM active_assignments
           GROUP BY cycle
           HAVING COUNT(*) >= $2
         ) c
       ),
       current_nums AS (
         SELECT COALESCE(
           array_agg(a.number ORDER BY a.number ASC),
           '{}'::integer[]
         ) AS numbers
         FROM active_assignments a
         CROSS JOIN summary s
         WHERE a.cycle = s.current_cycle
       ),
       recent_rows AS (
         SELECT COALESCE(
           json_agg(
             json_build_object(
               'smk', r.smk_id,
               'number', r.number,
               'cycle', r.cycle,
               'confirmedAt', r.confirmed_at
             )
             ORDER BY r.confirmed_at DESC
           ),
           '[]'::json
         ) AS items
         FROM (
           SELECT smk_id, number, cycle, confirmed_at
           FROM ${schema}.assignments
           WHERE pool_id = $1 AND status = 'confirmed'
           ORDER BY confirmed_at DESC
           LIMIT 20
         ) r
       )
       SELECT
         p.id, p.name, p.slug, p.timezone, p.starts_at, p.ends_at, p.ended_early, p.db_now,
         s.total_picked, s.reserved_pending, s.current_cycle,
         c.completed_cycles,
         cn.numbers AS current_cycle_numbers,
         rr.items AS recent
       FROM pool_row p
       CROSS JOIN summary s
       CROSS JOIN completed c
       CROSS JOIN current_nums cn
       CROSS JOIN recent_rows rr`,
      [poolId, TOTAL]
    );

    if (rows.length === 0) return null;
    const row = rows[0];
    const currentCycle = row.current_cycle;
    const pickedSet = new Set((row.current_cycle_numbers || []).map(Number));
    const pickedNumbers = [];
    const remainingNumbers = [];

    for (let n = 1; n <= TOTAL; n++) {
      const entry = { number: n, title: getTitle(n) };
      if (pickedSet.has(n)) {
        pickedNumbers.push(entry);
      } else {
        remainingNumbers.push(entry);
      }
    }

    const currentCycleCount = pickedNumbers.length;
    const percentComplete = Math.round((currentCycleCount / TOTAL) * 1000) / 10;
    const recentItems = Array.isArray(row.recent) ? row.recent : [];

    return {
      pool: {
        id: row.id,
        name: row.name,
        slug: row.slug,
        status: getPoolWindowStatus(row, row.db_now),
      },
      totalPicked: row.total_picked,
      reservedPending: row.reserved_pending,
      currentCycle,
      completedCycles: row.completed_cycles,
      currentCycleCount,
      totalInCycle: TOTAL,
      percentComplete,
      pickedNumbers,
      remainingNumbers,
      recent: recentItems.map((r) => {
        const num = Number(r.number);
        return {
          smk: r.smk,
          number: num,
          title: getTitle(num),
          cycle: Number(r.cycle),
          confirmedAt: new Date(r.confirmedAt).toISOString(),
        };
      }),
    };
  });

  if (!analytics) return notFound();
  return json(analytics);
}

export async function handleArchivePool(request, env, poolId) {
  const outcome = await withTransaction(env, async (client, schema) => {
    const { rows } = await client.query(
      `SELECT id, starts_at, ends_at, ended_early, archived_at, now() AS db_now
       FROM ${schema}.pools
       WHERE id = $1`,
      [poolId]
    );
    if (rows.length === 0) return { kind: 'not_found' };

    const pool = rows[0];
    const status = getPoolWindowStatus(pool, pool.db_now);
    if (status !== 'ended') {
      return { kind: 'not_ended', status };
    }

    const { rows: updated } = await client.query(
      `UPDATE ${schema}.pools
       SET archived_at = COALESCE(archived_at, now()),
           updated_at = now()
       WHERE id = $1
       RETURNING id, archived_at`,
      [poolId]
    );

    return {
      kind: 'ok',
      id: updated[0].id,
      archivedAt: new Date(updated[0].archived_at).toISOString(),
    };
  });

  if (outcome.kind === 'not_found') return notFound();
  if (outcome.kind === 'not_ended') {
    return conflict('Only closed (ended) parayans can be archived', 'POOL_NOT_ENDED', {
      status: outcome.status,
    });
  }
  return json({ id: outcome.id, archivedAt: outcome.archivedAt });
}

export async function handleTogglePoolStatus(request, env, poolId) {
  let body;
  try {
    body = await request.json();
  } catch {
    return badRequest('Invalid JSON body', 'INVALID_JSON');
  }

  const action = body?.action;
  if (action !== 'end' && action !== 'activate') {
    return badRequest('action must be "end" or "activate"', 'INVALID_ACTION');
  }

  const origin = new URL(request.url).origin;

  const outcome = await withTransaction(env, async (client, schema) => {
    const { rows } = await client.query(
      `SELECT id, name, slug, timezone, starts_at, ends_at, ended_early, now() AS db_now
       FROM ${schema}.pools
       WHERE id = $1`,
      [poolId]
    );
    if (rows.length === 0) return { kind: 'not_found' };

    const pool = rows[0];
    let updatedRow;

    if (action === 'end') {
      const { rows: up } = await client.query(
        `UPDATE ${schema}.pools
         SET ended_early = true,
             updated_at = now()
         WHERE id = $1
         RETURNING id, name, slug, timezone, starts_at, ends_at, ended_early, created_at, updated_at, now() AS db_now`,
        [poolId]
      );
      updatedRow = up[0];
    } else {
      const nowMs = new Date(pool.db_now).getTime();
      const startMs = new Date(pool.starts_at).getTime();
      const endMs = new Date(pool.ends_at).getTime();

      if (endMs <= nowMs) {
        // End time has elapsed: set new window from now to now + 4 hours
        const { rows: up } = await client.query(
          `UPDATE ${schema}.pools
           SET starts_at = now(),
               ends_at = now() + interval '4 hours',
               ended_early = false,
               updated_at = now()
           WHERE id = $1
           RETURNING id, name, slug, timezone, starts_at, ends_at, ended_early, created_at, updated_at, now() AS db_now`,
          [poolId]
        );
        updatedRow = up[0];
      } else if (startMs > nowMs) {
        // Upcoming pool activated early: start now, keep existing end time
        const { rows: up } = await client.query(
          `UPDATE ${schema}.pools
           SET starts_at = now(),
               ended_early = false,
               updated_at = now()
           WHERE id = $1
           RETURNING id, name, slug, timezone, starts_at, ends_at, ended_early, created_at, updated_at, now() AS db_now`,
          [poolId]
        );
        updatedRow = up[0];
      } else {
        // Ended early while original window is still active: keep existing start & end time
        const { rows: up } = await client.query(
          `UPDATE ${schema}.pools
           SET ended_early = false,
               updated_at = now()
           WHERE id = $1
           RETURNING id, name, slug, timezone, starts_at, ends_at, ended_early, created_at, updated_at, now() AS db_now`,
          [poolId]
        );
        updatedRow = up[0];
      }
    }

    return { kind: 'ok', row: updatedRow };
  });

  if (outcome.kind === 'not_found') return notFound();
  const row = outcome.row;
  return json({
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
  });
}
