# Cancelling a research request

Both the landing demo and workspace research form show **Cancel research** while
waiting. Cancelling aborts the browser request, restores editable input, retains
the question/context and announces a status message rather than an AI answer.
The UI schedules focus back to the relevant question field after re-enabling it.

A shared session guard prevents duplicate in-flight requests and uses generation
IDs to ignore late results/errors from a cancelled request. A new run can start
without an older completion clearing its guard or overwriting its answer. Leaving
the page disposes the session, aborts its request and suppresses later updates.
The hook recreates sessions lazily after cleanup rather than reusing disposed work.

The HTTP helper combines caller cancellation with its 20-second deadline and
checks interruption while reading JSON, not just while waiting for headers.
User cancellation, timeout and malformed JSON remain different outcomes.

**Cancellation is not a provider billing or quota guarantee.** Google/OpenAI may
already be processing the request. The Node concurrency gate intentionally keeps
its slot until that upstream work settles; browser disconnect does not free it
early. No provider cancellation API, automatic retry or paid fallback is added.

Unit tests use deferred requests to check duplicate prevention, stale-response
suppression, cancellation, disposal and deliberate retry. Transport tests cover
pre-cancelled signals and cancellation/timeouts during response parsing. Source
contracts check page wiring and focus restoration. Real browser keyboard/mobile
interaction and live-provider cancellation behaviour remain unverified.
