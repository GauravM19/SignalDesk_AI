# Recover from an unconfirmed workspace write

A lost response does not prove that a POST or DELETE failed. The database may
already have committed it. Repeating the action immediately can create a second
source or briefing, or act on an out-of-date source list.

Source creation, briefing creation and source removal now distinguish local
validation/API create-validation rejection from an unconfirmed dispatched write.
Network failures, unexpected acknowledgements, malformed creation responses and
other unconfirmed API outcomes raise `UnconfirmedWorkspaceWrite`. Source creation
requires the contract's 201 status rather than accepting any successful status.
No mutation is automatically retried; upstream response bodies are not displayed.

Source-creation acknowledgements now also require a UUID and the submitted name,
RSS type and URL, plus the current API's metadata-only `READY` value. Wrong or
incomplete metadata latches recovery instead of adding a different record to the
loaded list. Only the five reviewed source-list fields enter UI state; extra
response fields are ignored. This verifies acknowledgement shape/echoed values,
not workspace ownership, URL provenance or exactly-once creation.

The dashboard latches recovery synchronously before releasing the in-flight
write. Create/removal controls and the saved-text editor are paused, while a
review/refresh action stays available. Form values are retained. Starting or
failing a refresh does not clear the latch: both lists must form a validated,
complete snapshot. Inspect those records before deciding whether to retry.
Refreshing does not undo an action. A source already absent (404) remains an
explicit already-absent outcome, not a claim that this request deleted it.

Blank/invalid local inputs and explicit 400 creation rejections remain editable
without a refresh. Briefing deletion retains its existing separate refresh guard;
saved-text conflicts retain their load/version protection. Research reads do not
become writes, and this recovery flow invokes no AI provider.

## Limits and verification

Transport and recovery tests cover safe error classification, no retries, invalid
acknowledgements, editable validation, confirmed absence, latch behaviour across
failed/successful reads, explicit recovery controls and static dashboard wiring.
The production frontend build also runs existing HTTP/link/standalone tests.
These are not live browser fault-injection tests or proof of exactly-once writes.

The latch is local to this mounted dashboard, not a persistent transaction log or
server-side idempotency key. Navigation/reload starts another initial workspace
read; it does not reconcile operation IDs. Other tabs or clients can still write.
Authentication, idempotent creation and a versioned database lifecycle remain
future work. Yesterday's PostgreSQL integration draft is not included here.

