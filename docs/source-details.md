# Source detail route

Each validated source row links to `/sources/{uuid}`. The route rejects malformed
UUID paths with a 404; valid UUIDs render a client-loaded detail shell. The browser
loads only `/api/sources/{uuid}` with a 15-second header/body deadline and 64 KiB
stream bound, validates identity/metadata, and excludes arbitrary extra fields.
An API 404 is shown as a missing-source state, not an empty/new source. Other
failures pause writes and offer explicit metadata refresh. Because record existence
is checked client-side, a valid-but-missing UUID initially returns an HTTP 200 shell.

The detail page reuses versioned saved-text editing and optimistic name changes.
The source is preselected, but text loads only on user request. Refreshing metadata
does not remount the text editor, discard its local draft or reload its version.
If a previously loaded source disappears, the old metadata/editor stay visible and
disabled so the user can copy the draft before leaving. Rename uncertainty requires
a metadata refresh; text-write uncertainty still requires reloading saved text.

The separate Research page receives no automatic context or draft transfer. Copy
only non-sensitive text deliberately before submitting a question. No feed URL is
fetched, indexed or verified. Deletion remains in the source library with its
saved-text acknowledgement. Authentication and public deployment remain unfinished.

Checks include production HTTP routes/titles/invalid-path status, one-record wire
contracts, cancellation/size limits, row links and editor integration guards.
These are not live interactive editing, browser navigation or viewport acceptance.
