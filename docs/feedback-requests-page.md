# Feedback requests page

## Purpose

Feedback Requests is the Super Admin and HR Admin control center for the employee recollection workflow. Automatic feedback follow-ups are internal-only: they go to internal employees. The manual **Email feedback form** action on an interview can be used for any completed interview without Q&A, including external candidates' interviews; an external candidate appears in this queue once emailed.

## Current page behavior

- Shows completed interviews that are ready for a request.
- Separates past interviews that still need attendance confirmation.
- Shows received feedback and upcoming interviews without implying that an email was sent.
- Documents the approved timing policy: first request 48 hours after the interview ends, one reminder two days later, and link expiry after seven days.
- Provides a branded email preview using the employee, requirement, and client context.
- Opens the connected interview record for HR follow-through.
- States the privacy boundary: employees cannot see HR notes, client decisions, requirements, or other people.

## Required delivery infrastructure

The UI is intentionally honest while `emailConfigured` is false. Production delivery requires:

1. An approved company sender and secret API credential.
2. A public, token-protected feedback form that does not expose the private HR Site.
3. A persistent outbox with idempotency, retry, cancellation, and delivery-state fields.
4. An unattended external scheduler that calls `POST /api/feedback-dispatch` with `Authorization: Bearer $FEEDBACK_JOB_KEY` (hourly is enough).
5. Bounce/failure monitoring and an HR-visible retry path.

Until those controls are connected, no page action sends an email.
