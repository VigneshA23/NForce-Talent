import {createHash, randomBytes, webcrypto} from 'node:crypto';

const password = process.env.HR_BOOTSTRAP_PASSWORD;
if (!password || [...password].length < 8 || [...password].length > 128) {
  throw new Error('HR_BOOTSTRAP_PASSWORD must contain 8–128 characters.');
}

const iterations = 310000;
const salt = randomBytes(16);
const material = await webcrypto.subtle.importKey(
  'raw',
  new TextEncoder().encode(password),
  'PBKDF2',
  false,
  ['deriveBits'],
);
const bits = await webcrypto.subtle.deriveBits(
  {name: 'PBKDF2', hash: 'SHA-256', salt, iterations},
  material,
  256,
);
const passwordHash = `pbkdf2:sha256:${iterations}:${salt.toString('hex')}:${Buffer.from(bits).toString('hex')}`;
const recoveryHash = createHash('sha256').update(randomBytes(32)).digest('hex');
const marker = 'hr_access_repair_2026_12_04';

// Every mutation is marker-guarded. The marker is written last, so a partially
// interrupted run can safely retry; completed deployments can never reset the
// account again.
process.stdout.write(`
INSERT INTO members (id, email, name, role, person_id, auth_id, active)
SELECT 'initial-hr-account', 'hr@nforceone.com', 'HR Administrator', 'hr', NULL, NULL, 1
WHERE NOT EXISTS (SELECT 1 FROM settings WHERE key='${marker}')
  AND NOT EXISTS (SELECT 1 FROM members WHERE lower(email)='hr@nforceone.com');

UPDATE members
SET name=CASE WHEN trim(name)='' THEN 'HR Administrator' ELSE name END,
    role='hr',
    active=1
WHERE lower(email)='hr@nforceone.com'
  AND NOT EXISTS (SELECT 1 FROM settings WHERE key='${marker}');

INSERT INTO portal_credentials (
  member_id, password_hash, recovery_hash, version, updated_at,
  temporary, temporary_expires_at
)
SELECT
  id,
  '${passwordHash}',
  '${recoveryHash}',
  1,
  CAST(strftime('%s','now') AS INTEGER)*1000,
  1,
  (CAST(strftime('%s','now') AS INTEGER)*1000)+86400000
FROM members
WHERE lower(email)='hr@nforceone.com'
  AND NOT EXISTS (SELECT 1 FROM settings WHERE key='${marker}')
ON CONFLICT(member_id) DO UPDATE SET
  password_hash=excluded.password_hash,
  recovery_hash=excluded.recovery_hash,
  version=portal_credentials.version+1,
  updated_at=excluded.updated_at,
  temporary=1,
  temporary_expires_at=excluded.temporary_expires_at;

DELETE FROM portal_sessions
WHERE member_id IN (SELECT id FROM members WHERE lower(email)='hr@nforceone.com')
  AND NOT EXISTS (SELECT 1 FROM settings WHERE key='${marker}');

DELETE FROM password_resets
WHERE member_id IN (SELECT id FROM members WHERE lower(email)='hr@nforceone.com')
  AND NOT EXISTS (SELECT 1 FROM settings WHERE key='${marker}');

DELETE FROM auth_limits
WHERE key IN (SELECT id || ':password' FROM members WHERE lower(email)='hr@nforceone.com')
  AND NOT EXISTS (SELECT 1 FROM settings WHERE key='${marker}');

INSERT OR IGNORE INTO settings(key,value) VALUES('${marker}','complete');
`);
