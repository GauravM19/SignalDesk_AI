# Dedicated workspace pages

`/research` is a real Next.js route with its own title, navigation and focused
question/context editor. It reuses the existing bounded research request/session,
cancellation, quote checks, usage display and copy helpers. It does not fetch RSS
or automatically retrieve saved sources. The dashboard's existing explicit saved
text handoff remains available; its embedded research workflow is retained for
compatibility rather than silently moved and broken.

Questions, supplied context and answers are page-session data, not saved chats.
The research page and dashboard ask for a best-effort native warning before
leaving non-empty research inputs; mobile/browser termination is not guaranteed
to warn. Copy important material before navigating. No local/session storage,
model keys or paid calls are added. Clearing context is explicitly confirmed and
does not delete saved records or the previous answer.

The shared page shell uses full navigation URLs with one `aria-current=page`, a
skip link, visible focus styles and a single-column layout on narrow screens.
Production HTML/link tests and the existing request-lifecycle tests cover these
contracts. Source/layout checks are not live visual, keyboard or device QA.

## Briefing drafts

`/briefings` independently loads a complete workspace snapshot through the tested
shared read owner, showing unavailable counts during initial load rather than
inventing an empty list. It uses the existing validated creation and draft-only
deletion clients and explicit removal confirmation. Source records are not changed.
No generation, timezone scheduling or delivery is introduced.

Synchronous in-flight/recovery guards block duplicate local writes. Unconfirmed
creation/removal pauses mutations until a successful full refresh, preserves
creation form inputs and never automatically retries a POST/DELETE. The old
dashboard workflow remains compatible. Draft inputs are page-session data; a
best-effort navigation warning is not autosave or cross-tab idempotency.

## Settings and connection checks

`/settings` provides explicit, cancellable Java and AI-service health reads plus
configuration/help sections. Java health verifies `status: ok` and the expected
`signaldesk-api` identity, uses no-store and a five-second deadline, and returns
only availability. It does not verify database queries or authentication. The AI
check reports configured mode, not model credentials or free quota. No model is
invoked by either check; no polling, config-save endpoint or container restart is
added. Failures do not echo upstream bodies or arbitrary metadata.

The page references only build-time public API origins. Private keys remain in
server-side environment settings, not an input, browser storage or bundle. It
explains local port recovery and distinguishes page-session work from database
records. This is not a public deployment or an authenticated settings console.
