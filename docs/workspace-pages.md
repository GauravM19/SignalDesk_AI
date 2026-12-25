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
