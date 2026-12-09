CREATE SCHEMA IF NOT EXISTS <schema>;

CREATE TABLE IF NOT EXISTS <schema>.pools (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  slug         text NOT NULL UNIQUE,
  timezone     text NOT NULL,
  starts_at    timestamptz NOT NULL,
  ends_at      timestamptz NOT NULL,
  ended_early  boolean NOT NULL DEFAULT false,
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pools_time_order CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS <schema>.assignments (
  id                bigserial PRIMARY KEY,
  pool_id           uuid NOT NULL REFERENCES <schema>.pools(id) ON DELETE CASCADE,
  cycle             integer NOT NULL CHECK (cycle >= 1),
  number            integer NOT NULL CHECK (number BETWEEN 1 AND 262),
  status            text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'confirmed')),
  smk_id            text,
  reservation_token text NOT NULL UNIQUE,
  reserved_at       timestamptz NOT NULL DEFAULT now(),
  confirmed_at      timestamptz,
  CONSTRAINT assignments_unique_pick UNIQUE (pool_id, cycle, number),
  CONSTRAINT assignments_smk_format CHECK (smk_id IS NULL OR length(btrim(smk_id)) BETWEEN 1 AND 32),
  CONSTRAINT assignments_confirmed_has_smk CHECK (status <> 'confirmed' OR smk_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS assignments_pool_cycle_idx ON <schema>.assignments (pool_id, cycle);
CREATE INDEX IF NOT EXISTS assignments_pool_smk_idx ON <schema>.assignments (pool_id, smk_id);
CREATE INDEX IF NOT EXISTS pools_window_idx ON <schema>.pools (starts_at, ends_at);
CREATE INDEX IF NOT EXISTS pools_archived_idx ON <schema>.pools (archived_at);

CREATE TABLE IF NOT EXISTS <schema>.schema_migrations (
  name       text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
