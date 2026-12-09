ALTER TABLE <schema>.pools
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

CREATE INDEX IF NOT EXISTS pools_archived_idx ON <schema>.pools (archived_at);
