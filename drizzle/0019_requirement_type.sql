-- Internal NForce role/project versus external/client requirement. Existing rows were entered as client requirements.
ALTER TABLE requirements ADD COLUMN requirement_type TEXT NOT NULL DEFAULT 'External';
