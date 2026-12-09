import pg from 'pg';

const SCHEMA_RE = /^[a-z_][a-z0-9_]*$/;

export function getSchema(env) {
  const schema = env.DB_SCHEMA || 'vachanamrut_pool';
  if (!SCHEMA_RE.test(schema)) {
    throw new Error(`Invalid DB_SCHEMA: ${schema}`);
  }
  return schema;
}

export async function withClient(env, fn) {
  const connectionString = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Missing database connection string');
  }

  const schema = getSchema(env);
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query(`SET search_path TO ${schema}, public`);
    return await fn(client);
  } finally {
    await client.end();
  }
}

export async function withTransaction(env, fn) {
  return withClient(env, async (client) => {
    await client.query('BEGIN');
    try {
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    }
  });
}
