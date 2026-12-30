# Metadata write confirmations

Source creation, source renaming and briefing draft creation now share a single
15-second request deadline that includes successful JSON body consumption. Their
acknowledgements use a streamed 32 KiB bound with strict UTF-8/JSON parsing. Rejected
status bodies are cancelled without rendering upstream text. Source/draft removals
also reject headers arriving after their request deadline and cancel ignored bodies.

A malformed, oversized, interrupted or late acknowledgement is **unconfirmed**,
not a failed transaction: the server may already have committed. Existing UI
recovery keeps form edits, blocks additional writes and requires a successful
refresh. No write is automatically retried or rolled back. A timely documented
400 validation response remains an ordinary rejection, not invented success.

Confirmed source records retain reviewed fields only. Draft acknowledgements now
also project known fields, enforce bounded summary/timestamp fields, and reject
trailing-newline UUIDs and non-exact HH:mm input. These checks do not provide
server-side idempotency, authenticated ownership or cross-client consistency.

Mocked streams cover stuck bodies, oversized/invalid data, cancellation, late
headers, destructive requests, maximum escaped fields and one-dispatch behaviour.
Production build and frontend tests are not live browser/network fault injection
or PostgreSQL transaction acceptance. The denied PostgreSQL draft remains unverified.
