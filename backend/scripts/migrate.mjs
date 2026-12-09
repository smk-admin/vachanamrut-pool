import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { loadVarsForCli } from './load-vars.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');

const env = loadVarsForCli();

const DATABASE_URL = process.env.DATABASE_URL;
const DB_SCHEMA = process.env.DB_SCHEMA || 'vachanamrut_pool';

if (!DATABASE_URL) {
  console.error('Error: DATABASE_URL is required in backend/.env or environment.');
  process.exit(1);
}

if (!/^[a-z_][a-z0-9_]*$/.test(DB_SCHEMA)) {
  console.error(`Error: Invalid DB_SCHEMA "${DB_SCHEMA}". Must match /^[a-z_][a-z0-9_]*$/`);
  process.exit(1);
}

const migrationsDir = path.join(backendDir, 'migrations');
const files = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort();

const needsInsecureSsl =
  DATABASE_URL.includes('sslmode=require') &&
  !DATABASE_URL.includes('uselibpqcompat=true');
const client = new pg.Client(
  needsInsecureSsl
    ? { connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } }
    : { connectionString: DATABASE_URL }
);
console.info(`[Migrate] Running migrations for environment: ${env.toUpperCase()} (schema: ${DB_SCHEMA})`);

try {
  await client.connect();

  await client.query(`CREATE SCHEMA IF NOT EXISTS ${DB_SCHEMA}`);
  await client.query(`
    CREATE TABLE IF NOT EXISTS ${DB_SCHEMA}.schema_migrations (
      name       text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const { rows: appliedRows } = await client.query(
    `SELECT name FROM ${DB_SCHEMA}.schema_migrations`
  );
  const applied = new Set(appliedRows.map((r) => r.name));

  let ranCount = 0;
  for (const file of files) {
    if (applied.has(file)) {
      console.log(`Skipping already applied migration: ${file}`);
      continue;
    }

    const rawSql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const sql = rawSql.replaceAll('<schema>', DB_SCHEMA);

    console.log(`Applying migration: ${file}...`);
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query(
        `INSERT INTO ${DB_SCHEMA}.schema_migrations (name) VALUES ($1)`,
        [file]
      );
      await client.query('COMMIT');
      ranCount++;
      console.log(`Applied migration: ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    }
  }

  if (ranCount === 0) {
    console.log('No pending migrations.');
  } else {
    console.log(`Successfully applied ${ranCount} migration(s).`);
  }
} finally {
  await client.end();
}
