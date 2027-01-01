# SignalDesk AI

SignalDesk is a full-stack research workspace prototype with a Next.js frontend,
a Java Spring Boot API, a Node.js/LangChain AI service and PostgreSQL.
It demonstrates source registration, context-based AI requests, validation,
error handling and automated tests. It is not yet a complete ingestion or RAG system.

## What works today

| Area | Implemented | Important limitation |
| --- | --- | --- |
| Web interface | Landing page, dashboard, source creation/removal, versioned saved-text editor, explicit text-to-research handoff, refresh and recovery pages | Saved text is manually supplied, never fetched automatically. Counts reflect loaded API records; evidence coverage is explicitly unmeasured. Final browser/mobile acceptance checks remain pending |
| Source API | Create/list/delete metadata, persist versioned user-supplied text and search saved phrases with bounded excerpts | URLs are not fetched or indexed. Text is manual input, not verified URL content; see [source text storage](docs/source-text-storage.md) and [saved-text search](docs/saved-text-search.md) |
| Storage | Source records and briefing drafts persist through JPA in PostgreSQL | The current development schema uses Hibernate update; versioned migrations and backups remain production work |
| Briefings | Create, persist/list and explicitly remove draft configurations with stable UUIDs | No generated content, scheduler or email delivery yet; `generatedAt` is null. See [draft removal](docs/briefing-draft-removal.md) |
| AI chat | Demo responses or OpenAI/Gemini generation from supplied context, with opt-in validated quoted excerpts | No automatic saved-source retrieval or claim-faithfulness verification; see [context citations](docs/context-citations.md). Provider availability/billing must be checked separately |
| Token visibility | Validated provider-reported input, output and total counts beside a completed research answer, when available | Missing counts remain unknown; this is not remaining free quota, a bill or a persistent usage budget. See [token usage](docs/token-usage.md) |
| Summarisation | Validated title input and an explicitly labelled deterministic demo (`mode: demo`, `contentSummarised: false`) | Does not fetch, summarise or index source content, even when an API key is configured; citations remain empty |
| Quality checks | TypeScript builds, HTTP regression tests and Java tests in CI | Provider tests use mocks, not paid OpenAI calls |

## Architecture

Source labels can be corrected without deleting saved text; see
[source renaming](docs/source-renaming.md) for its conflict/recovery workflow.

Unconfirmed source/briefing saves or source removal pause workspace writes until
a full refresh succeeds. Form entries are retained for review; no write is
automatically retried. See [uncertain-write recovery](docs/uncertain-write-recovery.md)
for the workflow, tests and limits; this is not an exactly-once guarantee.

The dashboard can search loaded source names, types and URLs. This is a local
metadata filter, not full-text feed retrieval. It preserves the saved-source
snapshot and disables filtering while a removal confirmation is active.

- Browser → Next.js frontend on port 3000.
- Browser → Java REST API on port 8080 → PostgreSQL on port 5432.
- Browser → Node AI service on port 4000 → the explicitly configured OpenAI or Gemini provider.
- The dashboard accepts optional pasted source context (up to 12,000 characters).
  It is caller-supplied text, not retrieval or verified evidence; do not paste secrets
  or personal data. Without context, configured models abstain. The landing demo
  continues to send questions without context. With no API key, both return demos.
- The pgvector-capable database image is present, but embeddings and vector search are not implemented.

## Run with Docker

From the repository root:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d --build
docker compose ps
```

For Bash, use `if [ ! -e .env ]; then cp .env.example .env; fi` instead.
Do not overwrite an existing `.env` containing your settings.

Open:

- [Landing page](http://localhost:3000)
- [Dashboard](http://localhost:3000/dashboard)
- [Dedicated research page](http://localhost:3000/research) — a separate URL, not a dashboard anchor. See [workspace pages](docs/workspace-pages.md) for session-data limits.
- [Briefing drafts page](http://localhost:3000/briefings) — create, review and remove actual saved draft configurations.
- [Settings & connections](http://localhost:3000/settings) — explicit read-only service checks and safe local configuration guidance; no browser key storage.
- [Java health](http://localhost:8080/api/health)
- [AI health](http://localhost:4000/health)

Development ports are [published only on 127.0.0.1](docs/local-network.md).
Access from another device is intentionally unavailable until safe public access
is designed. Internal container networking and the database volume are unchanged.

Docker Desktop must be running.

If Java cannot bind port 8080, use `JAVA_API_HOST_PORT=8081` in your private `.env`
and leave `NEXT_PUBLIC_API_URL` empty (or explicitly set it to the matching origin).
Rebuild Java and the frontend; no Compose source edit or process termination is
needed. Follow the [port-conflict recovery steps](docs/local-network.md#if-another-program-already-uses-port-8080),
including guidance for existing explicit frontend URLs and local YAML edits.

For other startup failures, inspect service logs locally (check for private data
before sharing them):

```powershell
docker compose logs --tail=100 java-api node-ai frontend
```

Stop services with `docker compose down`. Avoid `docker compose down -v`
unless you deliberately want to delete the database volume.

## Configuration and secrets

See [deployment preparation](docs/deployment.md) for build-time browser API origins
and the tested standalone frontend artifact. This does not publish the app.

- Set `AI_PROVIDER=demo` to guarantee no LLM calls. With no explicit provider,
  `OPENAI_API_KEY` retains the original auto-detection behaviour; no key means demo.
- Select `AI_PROVIDER=openai` with `OPENAI_API_KEY` and optional `OPENAI_MODEL`,
  or `AI_PROVIDER=gemini` with **both** `GEMINI_API_KEY` and `GEMINI_MODEL`.
  Then rebuild/recreate: `docker compose up -d --build node-ai`.
- Follow the [LLM setup and verification guide](docs/llm-providers.md).
  Gemini uses native GenerateContent through a text-only LangChain runnable;
  OpenAI retains ChatOpenAI. Existing Gemini `.env` settings do not need a new key.
  Health mode reflects configuration only; a real contextual request verifies connectivity.
- Never commit API keys or paste them into issues, screenshots or logs.
  See [environment-file hygiene](docs/secrets.md) and run
  `node scripts/check-secret-files.mjs` before committing. Git/Docker exclusions
  protect private dotenv variants; CI flags tracked private files but cannot undo
  a secret already exposed by a push. This is not a full credential scanner.
- `POSTGRES_DB`, `POSTGRES_USER` and `POSTGRES_PASSWORD` configure the Compose database.
  The example credentials are local-development defaults, not production secrets.
- Compose supplies `SPRING_DATASOURCE_*` to Java. The example's `DATABASE_URL`
  is not consumed by the current Compose configuration.
- Compose forwards the provider selector, model IDs and server-side keys to Node.
  `OPENAI_MODEL` defaults to `gpt-4o-mini`; `GEMINI_MODEL` has no guessed default.
  Free-tier eligibility, model availability and quota are provider/account-specific.
- `ALLOWED_ORIGINS` configures exact frontend origins for both backends (default:
  `http://localhost:3000`). See [origin restrictions](docs/origins.md). Unlisted
  browser origins are rejected, but CORS does not authenticate users or prevent
  Origin-less server requests; public access still requires real access controls.
- `AI_REQUESTS_PER_MINUTE` limits AI POST requests per remote IP in each Node
  process (default 30; valid range 1–1000). See [AI request limits](docs/ai-request-limits.md)
  for proxy, restart and multi-replica limitations. This is not a provider spend cap.
- `AI_MAX_CONCURRENT` bounds real model calls per Node process (default 2; range
  1–10). Excess requests return 503 `AI_BUSY` with safe wait-and-retry guidance;
  no provider call or automatic retry is made for a busy rejection. This does not
  replace daily quotas, token budgets or authentication.

## Run services separately

Use separate terminals, starting each command from the repository root.
Java requires a running PostgreSQL database; its connection settings are in
`java-service/src/main/resources/application.yml`.

```powershell
cd java-service
.\mvnw.cmd spring-boot:run
```

```powershell
cd node-ai
npm install
npm run dev
```

```powershell
cd frontend
npm install
npm run dev
```

If PowerShell blocks `npm.ps1`, use `npm.cmd` instead of changing the system's execution policy.

## Research API contract

`POST /ai/chat` accepts:

Send `Content-Type: application/json` and only the documented fields. The
[AI HTTP boundary](docs/ai-http-boundary.md) rejects unsupported media types and
unknown payload fields before generation. Node responses use no-store headers;
this is not authentication or a guarantee about provider-side data retention.

```json
{
  "question": "What is the support response target?",
  "context": "The support policy requires an initial response within two working days."
}
```

The context is caller-supplied text, not automatically retrieved evidence.
Research answers on both pages include a Copy answer action. It copies the
evidence-status label along with the answer, and shows manual-copy guidance if
browser clipboard permission or support is unavailable.
Both forms also support [cancelling research](docs/research-cancellation.md): input
is preserved and late answers cannot overwrite a newer run. Cancellation stops
waiting in the browser; it does not guarantee upstream work or quota use stops.

- Demo configuration: `mode: "demo"`, `grounded: false`.
- Key configured but context missing/blank: `status: "insufficient_evidence"`;
  the model is not invoked.
- Successful model response: `groundingStatus: "unverified"`, `grounded: false`,
  `contextProvided: true`, `mode: "openai"` or `"gemini"`. Supplying context does not prove faithfulness.
- `citations` remains empty in default mode. Optional `citationMode: "quotes"`
  returns exact-match excerpts from submitted context, not source URL citations
  or evaluated claim support. `grounded` stays false.
- Questions must contain 3–500 characters; context is limited to 12,000 characters.
- Invalid JSON returns 400, oversized JSON returns 413, unsupported encoding returns 415,
  and provider failures return safe error categories: 502 for access/request/output
  or unknown failures, 503 for provider quota, and 504 for provider timeouts.
  The UI shows local guidance, never upstream exception text or private context.
- Provider requests have a 15-second per-attempt timeout and a 1,024-token output cap.
  OpenAI permits at most one retry, so its total time may exceed 15 seconds.
  Native Gemini makes one attempt and rejects blocked, truncated or empty final text.

PowerShell example:

```powershell
$body = @{
  question = "What is the support response target?"
  context = "The support policy requires an initial response within two working days."
} | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:4000/ai/chat" -Method Post -ContentType "application/json" -Body $body
```

## Run checks

The frontend uses Next.js 16.5.1 and React 19.3.1, replacing the unsupported
Next.js 14.2.32 dependency flagged during installation. Node.js 20.9 or newer is
required; CI uses Node.js 22. The obsolete `next lint` script was removed because
that command no longer exists in Next.js 16. This dependency update is not a claim
that the entire prototype is production-secure. See the
[framework upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16).

For browser, keyboard and mobile acceptance checks, use the
[browser UI QA checklist](docs/browser-ui-qa.md). Its pending results are separate
from automated test results. Track implementation progress in the
[UI improvement tracker](docs/ui-improvements.md).
The [workspace recovery flow](docs/workspace-recovery.md) distinguishes initial
loading skeletons, unavailable records and stale snapshots, with an explicit retry
action. Creation forms wait for a validated initial workspace snapshot.

From `node-ai`:

```powershell
npm run build
npm test
```

From `frontend`: `npm run build`.
From `java-service`: `.\mvnw.cmd -B test` in PowerShell or `./mvnw -B test`
in Bash. A full JDK 21 is still required, but a separate Maven installation is
not. The wrapper downloads pinned Maven 3.9.9 on first use; see
[Java build setup](docs/java-build.md) for checksums, prerequisites and limits.

The Node HTTP tests use ephemeral localhost ports and mock provider responses.
They need no real API key and make no paid provider calls.

## Production roadmap

See the [prioritised development backlog](docs/development-backlog.md) for acceptance
boundaries and remaining reliability, retrieval and deployment work.

1. Add user authentication, workspace authorisation and private backend networking before public deployment. Origin restrictions and a per-process AI limiter are implemented, not a replacement for identity or shared quotas.
2. Implement authorised, SSRF-safe ingestion, chunking, embeddings and retrieval; registered source metadata is not indexed content.
3. Add real citation attribution and claim-level faithfulness evaluation; do not invent citation cards for empty evidence.
4. Implement briefing generation, scheduling and delivery on top of persisted draft configurations.
5. Add database migrations, backups, monitoring and deployment secrets management. Frontend build-time API origins and standalone startup are implemented; actual Docker image and browser/mobile acceptance checks remain pending.

The current services are intended for local development. Do not expose them publicly
without authentication and appropriate network controls.

Source creation validates nonblank names up to 255 characters, the implemented `RSS`
type, and HTTP(S) URLs up to 1,000 characters without credentials or fragments.
It rejects malformed IDs, unsupported schemes/types and invalid ports as client
errors rather than relying on a database failure. Registration does not fetch the
URL, prove feed validity or implement SSRF-safe ingestion. Source API lifecycle
tests use a temporary H2 database in PostgreSQL mode; production PostgreSQL
verification remains separate.

## Portfolio description

Built a full-stack research workspace prototype using Next.js, Java Spring Boot,
PostgreSQL and Node.js/LangChain, with persistent source metadata, context-based
AI generation, evidence-missing abstention, input validation and HTTP regression tests.

Author: Gaurav Mahale

## Briefing persistence contract

Use **Dashboard → Saved briefing drafts** to enter a title, topic and requested
time. Saving creates a draft only, shows confirmation after the API returns a
valid persisted record, and updates the list. Errors retain your input; refresh
before retrying an uncertain POST to avoid duplicates. Refresh, source writes and
draft creation share a write guard so an older workspace snapshot cannot overwrite
a just-created draft. The form stays disabled until the initial workspace loads.

`POST /api/briefings` accepts `title` and `topic` (nonblank, at most 200 characters)
and `time` (`HH:mm`). It trims the title/topic and returns **201 Created** with a
stable `id`, persisted `createdAt`, `status: DRAFT`, and `generatedAt: null`.
It does not claim to have scheduled or generated news. `GET /api/briefings/today`
is retained for compatibility, but lists **all saved configurations**, newest first,
not a filtered feed of today's generated briefings. An empty database returns `[]`.
The previous in-memory demo/configurations cannot be recovered automatically;
recreate any needed drafts once after upgrading. Do not remove the database volume.

Java regression tests cover HTTP validation, actual JPA storage and closing/reopening
an application against a temporary file database. These tests use **H2 in PostgreSQL
compatibility mode**, not a running PostgreSQL server. Live PostgreSQL/Docker upgrade
verification is still required before production deployment.














