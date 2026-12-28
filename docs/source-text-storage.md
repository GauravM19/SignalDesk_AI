# Saved, user-supplied source text

Source metadata can now have one saved plain-text record, up to 12,000 characters.
The record is stored through JPA alongside the existing database, not in process
memory. It is **USER_SUPPLIED**, not fetched RSS content, indexed evidence or
verified text from the source URL. No outbound URL request is made by these APIs.

## API contract

Replace `{id}` with an actual source UUID from `/api/sources`.

| Method | Endpoint | Request | Success |
| --- | --- | --- | --- |
| GET | `/api/sources/{id}/text` | None | Saved text, sourceId, version, updatedAt and origin |
| POST | `/api/sources/{id}/text` | `{ "text": "Non-sensitive sample policy text." }` | 201; creates only if absent |
| PUT | `/api/sources/{id}/text` | `{ "text": "Replacement text.", "expectedVersion": 0 }` | Updated record and incremented version |
| DELETE | `/api/sources/{id}/text?expectedVersion=0` | None | 204; clears text, preserves source metadata |

Read the current version before replacing or clearing. Duplicate creates and
stale versions return 409, never an automatic overwrite. Unknown sources or
missing text return 404; malformed IDs, blank/oversized text and invalid versions
are rejected. Concurrent writes also use JPA optimistic locking. Do not blindly
retry writes after a network failure: a request may already have committed.

Source list/detail responses remain metadata-only and do not include saved text.
Source API responses use `Cache-Control: no-store`. Removing a source removes
its saved text in the same application transaction, rather than leaving an orphan.

## Dashboard workflow

1. Load the workspace and save source metadata if needed.
2. In **Saved source text**, choose the source and explicitly load its current text.
3. Enter non-sensitive text and create or replace it. Replacements use the loaded
   version; conflicts require a reload, not a blind retry.
4. **Use saved text in research** copies the saved version into research context
   and enables quoted excerpts. It does not submit a question or call the LLM.
   Different existing research context must be cleared deliberately first.
5. Review the context, then submit a research question when ready.

Unsaved edits block switching sources. Reload preserves a dirty draft alongside
the latest saved version for comparison; discard is an explicit local action.
Clearing requires confirmation and preserves source metadata. Workspace refreshes
and other writes are blocked while a text operation runs. Reads are cancelled on
navigation; writes can already have committed and are never automatically retried.
Drafts are not saved in browser storage: leaving the page can lose unsaved edits.

## Storage and verification

The `source_texts` table has a source foreign key, bounded content, version and
update timestamp. Existing sources are not populated with invented text. The
current application still uses Hibernate schema update, not versioned migrations.
Back up real data and review schema changes before any production use.

HTTP tests cover create/read/replace/clear, 409 conflicts, validation, metadata
non-disclosure, no-store headers and source deletion. A file-backed H2 restart
test checks stable content, source identity, version and timestamp. This is not
a real PostgreSQL migration, backup or integration verification.

This local prototype still has no authenticated workspace ownership. Keep its
loopback bindings, use only non-sensitive text and do not publish it as a shared
knowledge store. Authentication and per-workspace authorisation are required
before public access or multi-tenant retrieval. Saved text is not automatically
supplied to the LLM by this storage API alone. Frontend request tests cover strict
record validation, versioned writes, conflicts, uncertain outcomes and draft
reconciliation. A production build and static integration checks do not substitute
for live browser keyboard, viewport or PostgreSQL acceptance tests.

## Bounded browser confirmations

The saved-text client uses one 15-second deadline for request headers **and** the
complete JSON body. Successful read/create/replace envelopes are limited to
128 KiB of streamed bytes, including metadata and unknown fields; Content-Length
is only an early rejection hint, not a trusted byte count. This accommodates the
12,000-character text contract even with JSON escaping. Oversized bodies are
rejected, never truncated, and invalid UTF-8/JSON is not accepted as saved state.
Ignored error/404 bodies are cancelled without rendering upstream details.

An interrupted or malformed write confirmation is still an **uncertain outcome**:
the server may already have committed. The editor retains the draft and requires
a reload; no automatic retry or rollback is attempted. Clearing also rejects a
success header arriving after the deadline. Navigation cancels reads, not writes.
Mocked stream tests cover these paths, escaped/Unicode maximum-size records and
single-dispatch behaviour. They do not establish live browser/network fault
acceptance, PostgreSQL integration or server-side idempotency.

