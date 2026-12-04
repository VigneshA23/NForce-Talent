-- Historical production-only credential rotation.
--
-- Credential-derived hashes are intentionally excluded from public source.
-- Production access repair is performed by the one-time deployment script,
-- which generates a fresh portable hash from an encrypted Actions secret.
SELECT 1;
