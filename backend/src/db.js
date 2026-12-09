import pg from 'pg';

const SCHEMA_RE = /^[a-z_][a-z0-9_]*$/;

export function getSchema(env) {
  const schema = env.DB_SCHEMA || 'vachanamrut_pool';
  if (!SCHEMA_RE.test(schema)) {
    throw new Error(`Invalid DB_SCHEMA: ${schema}`);
  }
  return schema;
}

function isTransientConnectError(err) {
  if (!err) return false;
  if (err.code === '53300') return true; // too_many_connections
  const msg = String(err.message || '');
  return (
    msg.includes('Connection terminated unexpectedly') ||
    msg.includes('too many clients') ||
    msg.includes('remaining connection slots') ||
    msg.includes('ECONNRESET')
  );
}

async function connectClient(connectionString, schema) {
  const maxAttempts = 6;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const client = new pg.Client({ connectionString });
    try {
      await client.connect();
      await client.query(`SET search_path TO ${schema}, public`);
      return client;
    } catch (err) {
      await client.end().catch(() => {});
      if (!isTransientConnectError(err) || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 50 + Math.floor(Math.random() * 150) * attempt;
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

export async function withClient(env, fn) {
  const connectionString = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Missing database connection string');
  }

  const schema = getSchema(env);
  const client = await connectClient(connectionString, schema);
  try {
    return await fn(client);
  } finally {
    await client.end().catch(() => {});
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
