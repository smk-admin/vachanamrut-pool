ALTER TABLE <schema>.assignments
  DROP CONSTRAINT IF EXISTS assignments_smk_format;

ALTER TABLE <schema>.assignments
  ALTER COLUMN smk_id TYPE text;

ALTER TABLE <schema>.assignments
  ADD CONSTRAINT assignments_smk_format
  CHECK (smk_id IS NULL OR length(btrim(smk_id)) BETWEEN 1 AND 32);
