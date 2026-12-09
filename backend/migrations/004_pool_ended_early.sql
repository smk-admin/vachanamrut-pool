ALTER TABLE <schema>.pools
  ADD COLUMN IF NOT EXISTS ended_early boolean NOT NULL DEFAULT false;
