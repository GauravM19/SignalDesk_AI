# Remove saved briefing drafts

The dashboard can permanently remove a saved draft configuration. This is record
cleanup, not cancellation of scheduled news: generation, scheduling and delivery
are still not implemented.

## Workflow

In **Saved briefing drafts**, choose **Remove draft**. The confirmation explains
that sources and saved source text remain. **Keep draft** cancels locally; only
**Confirm draft removal** sends a DELETE. Other workspace writes and refreshes
are blocked during a confirmation or deletion. The keep action receives initial
focus; cancellation restores the remove control, and completion focuses the
briefings heading. Live keyboard acceptance remains a separate check.

Success updates the loaded list and count. An already absent record is reported
as already absent, not as a new deletion. A failed or uncertain request keeps the
record visible, never retries automatically and requires a successful full
workspace refresh before another removal. A write may have committed before a
network failure: inspect the refreshed snapshot first.

## API

`DELETE /api/briefings/{uuid}` returns:

| Status | Meaning |
| --- | --- |
| 204 | Selected draft removed; no response body |
| 404 | Record absent, including a repeated removal |
| 409 | Record exists but is not a draft; nothing removed |
| 400 | Malformed UUID; nothing removed |

The `DRAFT` condition and deletion use one parameterised database statement in a
transaction, not a read followed by an unconditional delete. There is no
delete-all route. Briefing responses use `no-store`. Current drafts are immutable
after creation; if editing/versioning is added, include the revision in deletion
confirmation and its database condition too.

## Verification and limits

HTTP tests cover selected-only deletion, source preservation, list reads,
repeat/unknown/malformed IDs, no-store and a protected non-draft fixture. A
file-backed H2 restart test confirms the deleted draft stays absent while another
survives. These are not real PostgreSQL migration or backup tests. Frontend tests
cover transport outcomes, no retries, escaped rendering, confirmation/cancellation
callbacks, busy controls and static dashboard guards—not live browser acceptance.

Removal is permanent from this UI; there is no archive or undo. Authentication
and workspace ownership are still absent: keep loopback bindings and non-sensitive
local records until those controls and PostgreSQL integration checks exist.
No AI provider is involved in this workflow.
