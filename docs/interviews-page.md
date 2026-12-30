# Interviews page

The Interviews page is the operational record for every client interview and internal demo. It is designed for Super Admins and HR Admins to understand what is upcoming, what is incomplete, and what the final outcome was without combining distinct sources of feedback.

## What the page includes

- Summary metrics for upcoming, attention-needed, completed, and client interviews.
- Filters for upcoming, attention-needed, completed, client, and internal demo records.
- Search across person, email, role, client, round, and interviewer.
- CSV export of the current filtered view.
- Attention rules for past interviews awaiting attendance, and completed interviews missing Q&A, an assessment or a round result. Interviews from before the workflow go-live time (`NEW_WORKFLOW_GO_LIVE_AT` in `lib/overview.ts`) keep the earlier rule: Q&A for internal candidates and an assessment for internal demos.
- Interview scheduling with explicit time zone handling and optional secure meeting link.
- Rescheduling for upcoming interviews while preserving the linked person and requirement.
- Attendance outcomes for completed, cancelled, candidate no-show, and rescheduled interviews.
- Employee feedback kept separate from HR notes, internal interviewer assessment, and the official client decision.
- HR interview notes with summary, strengths, improvement opportunities, next step, overall signal, author, and timestamp.
- Internal readiness assessment and controlled release of coaching feedback.
- Interview types: Internal (NForce One) and External (client). External interviews store the client name; earlier internal demo records stay readable.
- Clear disclosure that automatic two-day follow-up emails are not active until the company sender and scheduler are configured.

## Access rules

- Super Admins and HR Admins can schedule and reschedule interviews, confirm attendance, record HR notes, and record the official client decision.
- Employees can see only interviews connected to their profile or assigned to them as an internal interviewer.
- Employee-facing responses never include HR interview notes.
- An employee can submit one locked reflection only after attendance is marked completed.
- Only the assigned internal interviewer, a Super Admin or an HR Admin can submit an assessment, and self-assessment is blocked.

## Verification

The workflow verification script covers scheduling, rescheduling, time-zone-safe values, attendance gating, HR-only notes, employee privacy, self-assessment prevention, locked employee feedback, assessment release, every-round decision rule (with only Rejected or Withdrawn possible when there is no interview), and the separation of feedback from the official client decision.
