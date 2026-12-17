-- Interview-level round result. Separate from the application-level client decision.
ALTER TABLE interviews ADD COLUMN round_result TEXT NOT NULL DEFAULT 'Pending';
