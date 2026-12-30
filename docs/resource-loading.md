# Independent workspace page reads

`/sources` now fetches only `/api/sources`; `/briefings` fetches only
`/api/briefings/today`. A failure or oversized response in the unrelated list no
longer blocks the dedicated page. `/dashboard` still deliberately requires both
validated lists as one atomic overview snapshot.

All three paths share record projection/validation, a 15-second header/body
deadline, a streamed 2 MiB list bound, no-store requests and cancellation. Ignored
non-200 bodies are cancelled. Page sessions coalesce repeated refreshes, cancel
on unmount, suppress obsolete completions and retain the last confirmed records
on errors. Only a successful refresh releases uncertain-write recovery.

This is request isolation, not server-side pagination or a total-count API. The
Java endpoints still return full lists, so large resources can still exceed the
bound. No PostgreSQL integration, RSS ingestion, authentication or live browser
acceptance is implied. Tests cover actual request paths, isolated failures,
validation/byte limits, stalled-body cancellation and session recovery.
