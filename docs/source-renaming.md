# Rename a source without deleting its text

In the dashboard, select a source in **Rename a saved source**, enter a different
label, then save. Only the name changes; source identity, URL, creation timestamp
and saved text/version remain. Nothing is fetched or sent to an AI provider.

`PUT /api/sources/{uuid}/name` accepts `{ "name": "Support policy",
"expectedName": "Policy" }`. Names must be nonblank and at most 255 characters.
The database compares and replaces the name in one statement. A mismatched old
name returns 409, an absent source 404, and invalid/unchanged input 400.
This compares the current name, not a general revision covering all metadata.

The UI keeps a baseline name and protects dirty rename edits when switching
sources. After a conflict or uncertain response, refresh the workspace, then
explicitly load the latest name from that snapshot. A dirty replacement draft is
kept for review. No write is automatically retried. Existing shared workspace
locks and uncertain-write recovery also apply to renames.

H2 HTTP tests cover name changes, stored-text/identity/timestamp preservation,
stale updates and invalid IDs/input. Frontend tests cover the request contract,
acknowledgements, no retries, error privacy and static workflow integration.
This is not real PostgreSQL concurrency verification or live browser acceptance.
Authentication and workspace ownership remain required before public hosting.
