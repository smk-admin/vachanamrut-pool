import { customAlphabet } from 'nanoid';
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

export async function handleListPools() {
  return notFound();
}

export async function handleUpdatePool() {
  return notFound();
}

export async function handlePoolAnalytics() {
  return notFound();
}
