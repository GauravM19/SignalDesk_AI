# Bounded source metadata API

`GET /api/sources/page` returns `{sources, hasMore, next}` with at most 20 metadata
rows. Follow `?after={next}` only when `hasMore` is true. `next` is the last returned
UUID, not an offset, timestamp, total count or secret token. Invalid cursor strings
return 400; a valid cursor beyond the current range returns an empty page.

The database query orders UUIDs ascending and reads at most 21 candidates using
the primary-key range. The look-ahead row determines `hasMore`; there is no count
query or unbounded `findAll` in this endpoint. Only id/name/type/url/status are
serialized, never saved text. The existing source no-store filter applies.
Legacy `/api/sources` remains unchanged for existing overview/write workflows.

Deleting a cursor row does not invalidate the range. This is not an immutable
snapshot: concurrent inserts before the cursor can be missed, inserts after it
may appear, and metadata can change between pages. Restart at the first page for
a fresh traversal. UUID order is not creation order or relevance ranking. There
is no server-side search, RSS ingestion or authenticated workspace ownership.

MockMvc tests use H2 in PostgreSQL compatibility mode and check empty, multi-page,
strict ordering, bounded size, deleted cursors, validation, metadata projection
and no-store behaviour. They are not actual PostgreSQL query-plan, migration or
integration verification. The denied PostgreSQL setup remains untouched.
