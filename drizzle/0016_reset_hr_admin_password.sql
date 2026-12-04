-- Historical production-only credential rotation.
--
-- Credential-derived hashes are intentionally excluded from public source.
-- Production access repair is performed by the one-time deployment script,
-- which reads the temporary password from an encrypted GitHub Actions secret.
SELECT 1;
