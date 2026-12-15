# Workspace loading and recovery

## Read cancellation and navigation

Workspace refreshes now share one 15-second deadline and cancellation signal for
both list requests. Leaving the page aborts the active read; a late success or
failure cannot update a disposed workspace. Repeated refresh clicks are coalesced.
If either list fails, its sibling is cancelled and the last complete snapshot is
retained. Reads use `cache: 'no-store'`; this is not authentication or access control.

The effect creates a fresh read owner when remounted, including React development
effect replay. Explicit retry remains available. Creating or deleting records is
not cancelled, automatically retried, or undone by this read-only lifecycle change.
Unit tests use controlled late completions and abort signals; live browser
navigation and network fault-injection acceptance remain separate checks.

The dashboard distinguishes an initial load, a refresh of an existing snapshot,
an actual empty result and an unavailable API. Two static skeleton bars fill the
source/briefing metric cards during initial loading; they are hidden from assistive
technology, with readable loading labels and a status announcement instead.
The skeletons have no animation or invented metric values.

An initial failure explains that records are unavailable, not empty. **Retry
workspace load** is a separate labelled non-submit button; it does not automatically
retry, create records or show upstream exception details. Retry is disabled during
other writes or a removal confirmation. The header Refresh action remains available.
Retry schedules focus to the overview region before the error panel disappears.

A failed refresh preserves the previous source/briefing snapshot and explicitly
warns that it may be stale. Existing snapshot validation still requires both API
lists to succeed before replacing the records. Source and briefing creation now
both require a successful initial load in the handler and the disabled form state.
This prevents a source being appended to an unknown/failed workspace snapshot.
The source-removal confirmation remains independently usable for loaded records.

Tests cover rendered loading/error states, explicit retry callbacks, write guards,
page wiring and the actual production initial HTML. They do not replace manual
browser keyboard, screen-reader, offline-network or mobile acceptance checks.

