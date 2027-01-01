# Paginated source browser

Open `/sources/browse` from the source library's bounded-browsing link. This page
requests `/api/sources/page`, never the legacy full source list or briefing list.
It loads 20 metadata rows at a time and stops at 200 visible records. Loaded counts
are not database totals. Its name/URL filter searches loaded rows only.

The browser is read-only. Existing management forms remain at `/sources`, and
Manage source links open versioned editing at `/sources/{uuid}`. This avoids
weakening uncertain-write refresh gates by substituting a partial page for a
complete management-list refresh. No saved text or model request is loaded here.

Client reads validate known metadata fields, strict UUID order, row count and the
last-row cursor. Responses have a 256 KiB stream limit and 15-second header/body
deadline. Load-more is explicit; cancellation/unmount suppress obsolete results.
Failed reads and restarts retain previous loaded records, with an error notice.
There are no automatic retries, hidden full-list requests or silently truncated
pages. The 200-record cap is shown explicitly, not passed off as a complete list.

Concurrent changes can affect traversal; restart after edits. This is not an
immutable snapshot, global search, relevance ranking, source ingestion or public
multi-tenant access. Large-list management and paginating briefing records remain
future work. Keep existing loopback bindings and non-sensitive sample data.

Tests check cursor/order/identity contracts, byte bounds, cancellation, immutable
page appends, the display cap, UI wiring and production route output. Interactive
browser/keyboard/mobile acceptance and real PostgreSQL checks remain separate.
