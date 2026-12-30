-- Client chosen for an external interview. Blank keeps showing the requirement's client.
ALTER TABLE interviews ADD COLUMN client_name TEXT NOT NULL DEFAULT '';
