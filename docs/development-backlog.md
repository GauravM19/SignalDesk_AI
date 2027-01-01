# Meaningful development backlog

Updated 1 January 2027. This is planned work, not a claim of implemented features.
Prioritise complete, tested behaviours over commit-count targets.

1. **Usage controls:** add persistent user/workspace budgets and usage history
   once identity exists. Per-answer provider-reported counts are now displayed
   when complete; they are not a budget, cost or daily total. Current IP throttling and per-process concurrency are not a shared quota
   or provider spend cap. Do not enable billing or paid fallback automatically.
2. **Identity and authorisation:** introduce authenticated workspace ownership and
   cross-workspace denial tests before exposing write APIs or LLM access publicly.
   Keep backend services private; CORS and per-process IP throttling are not identity.
3. **Source ingestion:** implement authorised, SSRF-safe RSS fetching with strict
   redirect/address rules, time/size bounds and honest per-source sync states.
   Source registration stores metadata. A separate versioned API can now store
   user-supplied text; the dashboard can load/edit it and explicitly copy a saved
   version into research context. It does not fetch the feed URL or establish content provenance.
   Never label manually saved text as indexed or synchronised RSS content.
   Sources can now be renamed without deleting their text, with a current-name
   comparison and conflict recovery; see [source renaming](source-renaming.md).
4. **Retrieval and citations:** persist content/chunks, implement retrieval and
   evidence-linked responses, then evaluate citation attribution/faithfulness.
   Literal phrase lookup over manually saved text is now available with bounded
   excerpts and an explicit research handoff; see [saved-text search](saved-text-search.md).
   It is not semantic retrieval, feed ingestion or externally verified provenance.
   Explicit cursor paging now reaches later saved-text matches with bounded API
   pages and a 50-record UI cap. It is not an immutable snapshot or a total count.
   Opt-in exact quotes from caller-pasted context are now available, not source
   URL retrieval or evaluated claim support. Issue #2 remains open; do not invent
   source metadata or claim the retrieval work is complete.
5. **Database lifecycle:** add versioned PostgreSQL migrations, real PostgreSQL
   integration checks and a documented backup/restore procedure. Existing restart
   tests use H2, not a verified production PostgreSQL deployment.
6. **Briefing workflow:** generate from actual retrieved evidence, persist the
   generation result and provenance, then implement scheduling/delivery. Current
   records are saved draft configurations, not scheduled or delivered briefings.
   Confirmed draft-only deletion now supports cleanup; it is not cancellation of
   a delivery. Authenticated ownership and an editable/versioned draft lifecycle
   remain future work.
7. **Deployment acceptance:** host secrets, browser viewport/keyboard tests and
   deployment smoke checks. Build-time frontend origins and standalone artifact
   startup are now tested locally. Docker image/runtime checks remain separate. Do not
   claim public hosting, visual QA or free usage without executing those checks.

## Latest reliability work

Gemini now uses native GenerateContent in a LangChain runnable rather than the
OpenAI-compatible route. Mocked wire-level tests check request formatting and
unusable responses; a live LLM request using the user's private key is deliberately
not part of repository tests. Finish live local acceptance without sharing `.env`.

Provider failures now have controlled access/request/quota/timeout/output categories
and local frontend guidance. Unknown failures stay generic. Tests exercise fake
Gemini HTTP responses and OpenAI SDK error metadata without exposing upstream text.

Real model calls now have a bounded per-process concurrency gate. Busy requests do
not invoke the provider, and slots recover after completion/failure. This is not a
daily allowance or a promise of free hosting/AI usage.

Private dotenv variants are ignored by Git and each Docker build context. A
tracked-filename check and regression fixtures run before app CI jobs. This is not
general secret scanning and cannot prevent the first exposure from a forced push.

Research requests can now be cancelled from either page. Shared lifecycle tests
cover stale completions, duplicate submits and unmount cleanup. Live browser and
provider cancellation acceptance remain separate; no zero-usage guarantee is made.

The AI HTTP contract now requires JSON on known POST routes, rejects unexpected
payload fields and uses no-store response headers. This does not implement the
planned app-specific semantic scope policy or user/workspace authorisation.

## Next acceptance gates

- Java now has official checksum-pinned Maven wrapper launchers and CI uses the
  wrapper with JDK 21; see [Java build setup](java-build.md). Windows execution,
  live PostgreSQL and migration/query-plan acceptance remain separate checks.

- `/sources/browse` now offers read-only bounded source traversal, with explicit
  load-more, cancellation and a disclosed 200-record display cap. Existing write
  workflows remain unchanged; see [source browser](source-browser.md). Large-list
  management, briefing pagination and live browser acceptance remain unfinished.

- A bounded UUID-keyset source metadata API is now available at `/api/sources/page`;
  legacy complete-list APIs remain unchanged. See [source pagination](source-pagination.md).
  Actual PostgreSQL query-plan/integration checks remain separate.

- Each completed research answer now displays its own submitted question, context
  length and quote-request option, independent of later form edits. No extra full
  context is retained; see [request association](research-submission.md). This is
  not semantic grounding, persisted chat or a context-change detector.

- Metadata creates/rename and source/draft removals now share deadline-aware
  acknowledgement handling. Bounded JSON failures preserve uncertain-write
  recovery, not retries; see [write confirmations](metadata-write-confirmations.md).
  Server-side idempotency and live network fault injection remain unfinished.

- Source rows now link to `/sources/{uuid}` for metadata and versioned manually
  supplied text editing. Missing/error states preserve existing local drafts;
  see [source details](source-details.md). Live browser editing and provenance
  verification remain separate acceptance work.

- Dedicated source and briefing pages now load their own resource independently;
  the overview remains atomic. See [resource loading](resource-loading.md).
  Server-side pagination and live browser fault acceptance remain unfinished.

- `/sources` now offers explicit CSV export of the full loaded metadata snapshot,
  with formula-like cell protection and byte/record limits. It excludes saved
  text and is not a database backup; see [source export](source-export.md).
  Browser save and spreadsheet-import acceptance remain separate checks.

- A dedicated `/sources` metadata library now reuses create, search, rename and
  acknowledged deletion workflows, with refresh-gated write recovery. Saved text
  tools remain linked on the dashboard; see [source library](source-library-page.md).
  Ingestion and server-side list pagination remain unfinished.

- Saved-text read/write confirmations now use bounded streamed JSON within the
  existing deadline. Unconfirmed writes still require reload, not retries; see
  [source text storage](source-text-storage.md). Live fault injection and
  server-side idempotency remain separate work.

- Research answers now offer a user-triggered plain-text download preserving the
  displayed evidence label and validated quotes. Browser dispatch is not a saved
  file guarantee or persistent chat history; see [answer download](answer-download.md).

- Research responses now enforce bounded streamed envelopes, known modes/status
  shapes and a decoded-answer limit. This is not semantic scope or faithfulness
  verification; see [research response contract](research-response-contract.md).

- Saved-text pages now verify strict cursor/row ordering with fractional timestamp
  precision and a 64 KiB response bound. This is not an immutable database snapshot
  or semantic retrieval; see [page validation](saved-text-page-validation.md).

- Workspace list bodies now have a streamed 2 MiB per-response bound and remain
  inside the shared read deadline. Large lists fail explicitly, not as partial
  data; server pagination is still required. See [workspace read contract](workspace-read-contract.md).

- Connection-check response bodies now have a streamed 8 KiB bound, strict UTF-8
  parsing and cancellation through the existing five-second deadline. This is not
  a global response limit or provider/database readiness check. See
  [health response limits](health-response-limits.md).

- Workspace reads now reject malformed/duplicate IDs and invalid bounded fields,
  and project only the documented UI fields. This is not authorisation, list
  pagination or a total-response memory limit. See [workspace read contract](workspace-read-contract.md).

- A focused `/research` page now has real URL navigation, bounded context input,
  existing cancellation/quote/usage controls and best-effort draft warnings. This
  is not persisted chat history or automatic saved-source retrieval. See
  [workspace pages](workspace-pages.md). Live browser/device QA remains pending.

- `/briefings` now manages real drafts independently with confirmation and
  refresh-gated recovery; `/settings` provides explicit Java/AI health checks and
  truthful setup guidance. Draft detail routes,
  shared session-state navigation and a broader visual redesign remain work.
  New pages do not imply database/provider access checks or public readiness.

- Java's local host port is now configurable without editing tracked Compose
  source, and an empty frontend API origin follows that port at build time. CI
  checks default/alternate normalized configurations. Host-specific Docker
  acceptance is still separate; this does not discover free ports, publish the
  app, authenticate users or verify the blocked PostgreSQL integration draft.

- Source removal now explicitly acknowledges deletion of saved text before the
  UI dispatches DELETE. This is consent UX, not authorisation or undo. See
  [source-removal consent](source-removal-consent.md) for tests and limitations.

- Context replacement now has a confirmed, local clear action that preserves
  saved sources and the prior answer. See [context reset](research-context-reset.md).
  Live keyboard/focus acceptance and persisted conversation history are separate.

- The dashboard now checks configured AI-service mode through an explicit health
  read without a model call. It does not establish provider access or free quota;
  see [AI service status](ai-service-status.md). Live provider and browser CORS
  acceptance remain separate from mocked frontend checks.

- Unsaved source text, rename drafts and named creation forms now request a native
  navigation warning. This is not autosave or mobile crash recovery; see
  [unsaved edits](unsaved-edits.md). Browser keyboard/mobile acceptance remains
  pending, and unsent research context is not persisted.

- Unconfirmed source/draft creation and source removal now latch a local refresh
  requirement before more workspace writes. Form inputs remain available after
  recovery. See [uncertain-write recovery](uncertain-write-recovery.md). This is
  not server-side idempotency or a persistent operation log; browser network
  fault-injection and cross-client acceptance remain pending.

- Define allowed/denied/unclear research intents and a held-out scope evaluation
  set before claiming an application-specific assistant. A keyword blacklist is
  not a semantic boundary, and any extra model classifier must fit the free usage
  budget. Do not silently add a paid classifier or provider fallback.
- Authorisation and real ingestion/retrieval need end-to-end isolation, SSRF and
  evidence tests before release. Do not create placeholder functionality or split
  unverified work into commits merely to meet a daily count target.
- Visual redesign and new public pages await the user's design input. Existing
  branding remains unchanged apart from the functional cancellation control.

Workspace loading now has static accessible metric skeletons and explicit retry
recovery. Both create handlers require a validated initial snapshot. Browser
fault-injection and keyboard acceptance remain pending, not implied by unit tests.

Development Compose publications now use explicit loopback bindings. CI validates
the normalized Compose configuration without printing environment values. Runtime
network exposure, identity and public deployment remain separate acceptance gates.

Workspace reads now share a cancellation owner and deadline. Navigation suppresses
late responses; failure cancels the sibling list request. This does not roll back
or retry record writes. Native Gemini output is now incrementally byte-bounded
and cancelled on deadline while reading the body, with mocked stream coverage.
Neither change establishes live provider, browser navigation or public deployment
acceptance. Next functional priority remains authorised source ingestion and
retrieval with genuine evidence, rather than invented sync states or citations.

Research answers now expose validated provider-reported token counts, when
available, through both Gemini and OpenAI adapters. The UI clears old counts on
new requests/cancellation and explains unavailable metadata rather than inventing
zero. See [token usage](token-usage.md). Persistent budgets, identity, real source
ingestion/retrieval and public deployment acceptance remain unfinished.











