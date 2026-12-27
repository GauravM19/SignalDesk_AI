# Saved-text page validation

The client now verifies that every search row follows the requested cursor and
the previous row in server order: saved time descending, then UUID ascending.
It retains up to nine fractional timestamp digits while comparing, rather than
collapsing records inside one millisecond. Equivalent timestamp spellings cannot
make a nonadvancing position look new. Calendar rollovers, trailing newlines and
instants outside the server cursor range are rejected.

The next cursor still must match the last returned row exactly. Search bodies
are streamed within 64 KiB under the existing ten-second deadline. Failed reads
stay generic, cancel excess output and do not invoke a model or retry a request.

This validates the returned paging contract, not database provenance, relevance
or an immutable snapshot. Concurrent edits can still move records between pages;
the existing append helper keeps first-seen excerpts and the 50-record UI cap.
Restart or refine the literal search after changes. No RSS or semantic retrieval
is introduced, and no PostgreSQL integration test is claimed by these client tests.
