# Workspace snapshot read contract

The browser accepts a complete snapshot only when both list endpoints return HTTP
200 and valid records. Source and briefing IDs must be UUID-shaped and unique
within their respective lists, including case-only duplicates. This prevents
ambiguous React keys and record actions; it is not user/workspace authorisation.

Fields must be nonblank strings within explicit UI bounds: source name 255, type
20, URL 1000 and status 20; briefing title/topic 200, summary 2000, requested time
5 and status 20. Requested time uses HH:mm. Source URLs require explicit HTTP(S),
no credentials, fragments, whitespace, backslashes or port zero. This is metadata
validation, not SSRF-safe fetching or a claim that the URL exists.

Only documented UI fields are projected into the snapshot. Arbitrary response
metadata is not retained, and caller objects are not mutated. IDs and valid text
are not silently rewritten. No records are partially filtered out to manufacture
a successful refresh. An invalid list rejects the whole load, aborts its sibling
read and leaves recovery to the existing explicit refresh workflow.

These checks may reject legacy malformed data that previously rendered. Repair
the records through a reviewed data workflow; do not delete them automatically.
The summary bound is a read-contract limit, not a generated-content feature.
Each list response now has a streamed 2 MiB body-byte limit, including when its
Content-Length is absent or dishonest. The shared 15-second deadline covers body
reading, cancels unfinished streams and aborts the sibling on any failure. An
oversized list rejects the whole snapshot; records are not silently truncated.
Health checks retain their smaller 8 KiB limit through the shared reader.

This does not paginate lists, detect all secrets, establish
source provenance or freeze a database snapshot across independent HTTP reads.
