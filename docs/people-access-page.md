# People & Access page

## Purpose

People & Access manages portal sign-in accounts without mixing them with Talent profiles. Super Admins and HR Admins can open it.

## Current account policy

There are exactly two business-facing roles: Super Admin (stored value `hr`) and HR Admin (stored value `admin`).

- Super Admin (stored as the `hr` role): highest access; manages every portal account and all operational records.
- HR Admin (stored as the `admin` role): all operational records, plus day-to-day administration of HR Admin accounts (create, disable, reactivate, email temporary access).
- HR Admin cannot create, assign, change, disable or delete a Super Admin, change its own account, delete accounts or issue reset links. The API enforces this (`lib/access-policy.ts`).
- `employee` and `recruiter` are legacy internal role values kept for existing data and migration compatibility. They cannot sign in, are not listed in People & Access and cannot be selected or assigned.
- Internal interviewers are assigned to individual interviews rather than receiving a permanent role.
- Employees and external candidates remain Talent profiles and do not require sign-in access.

## Included workflows

- Create an HR Admin account, or a Super Admin account when signed in as Super Admin.
- Search and filter accounts by status and role.
- See active, setup-pending, disabled, and legacy account totals.
- Issue or reissue a one-time temporary password that expires after 24 hours.
- Reset access for an established account.
- Change a role (Super Admin only), disable or reactivate an account, and immediately revoke existing sessions.
- Preserve at least one active Super Admin.
- Retain disabled and legacy accounts for audit history.

## Security rules

- Account-management operations are authorized again by the server.
- New-account creation accepts only `admin` or `hr` roles.
- Temporary passwords are emailed to the account holder and are never returned by the account-management API.
- Password and role changes revoke the affected user's active sessions.
- Super Admins cannot remove their own access; another Super Admin must make that change.

## Verification

- TypeScript compilation
- Production build
- Account-creation role restrictions
- Employee and legacy account isolation
- Super Admin and HR Admin permission boundaries, and self-lockout protection
- Browser review of status filters, account creation, access management, and temporary-password flows
