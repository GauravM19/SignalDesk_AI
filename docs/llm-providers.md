# LLM providers: explicit, server-side selection

SignalDesk can use **demo**, **OpenAI**, or **Gemini's native GenerateContent API**.
OpenAI uses LangChain ChatOpenAI. Gemini uses a text-only LangChain RunnableLambda
calling Google's native API with Node's built-in fetch; no extra SDK is needed.
This is context-based generation, not automatic source retrieval or verified RAG.

## Configure locally with Docker

From the repository root, create `.env` only if it does not already exist:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Choose exactly one configuration. The values shown as descriptions below are
placeholders to replace, not working credentials or model IDs.

**Gemini**:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your_private_Gemini_API_key
GEMINI_MODEL=a_compatible_model_ID_available_in_your_account
```

Create a key in [Google AI Studio](https://aistudio.google.com/api-keys).
Choose a text model supported by Google's [GenerateContent API](https://ai.google.dev/api/generate-content).
Use the bare model ID, not a `models/` path or URL.
`GEMINI_MODEL` is intentionally required: SignalDesk does not guess which model
is available on your account or promise free usage. Check the model's
[pricing](https://ai.google.dev/gemini-api/docs/pricing) and your project's quota
before making requests. A free tier, where eligible, is limited; enabling a key
does not make hosting, database storage or all models free.

**OpenAI**:

```dotenv
AI_PROVIDER=openai
OPENAI_API_KEY=your_private_OpenAI_API_key
OPENAI_MODEL=gpt-4o-mini
```

The default model is retained from the existing implementation; choose a compatible
Chat Completions model available to your account. This adapter does not implement
the Responses API. OpenAI API billing is separate from ChatGPT.

**Demo** (never calls a provider, even if keys exist):

```dotenv
AI_PROVIDER=demo
```

An unset/empty `AI_PROVIDER` preserves the old behaviour: a nonblank
`OPENAI_API_KEY` selects OpenAI; otherwise the service uses demo mode. Merely
setting `GEMINI_API_KEY` never silently switches provider. Explicit provider
selection with a missing key, missing Gemini model, or unknown provider fails at
startup rather than silently falling back or sending a key to the wrong host.

After saving:

```powershell
docker compose up -d --build node-ai
curl.exe http://localhost:4000/health
```

Health `mode` reports **configuration only**, not a successful provider connection.
If the service does not start, check `docker compose logs --tail=50 node-ai`.
Keep API keys out of screenshots, chat, commits and browser code. Use only
non-sensitive sample context until the selected provider's terms and your data
handling requirements have been reviewed.

## Verify an actual answer

Open `/dashboard`, enter a question and expand **Optional source context**. The
landing-page demo sends no context and will therefore abstain with a real provider.
Alternatively, run this from a second PowerShell terminal:

```powershell
$body = @{
  question = "What is the support response target?"
  context = "The sample support policy requires an initial response within two working days."
} | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:4000/ai/chat" -Method Post -ContentType "application/json" -Body $body
```

A successful response has `mode: gemini` or `mode: openai`, `contextProvided: true`,
`groundingStatus: unverified`, `grounded: false` and empty `citations` in default mode.
Do not mistake a model-generated answer for evaluated faithfulness.

The dashboard also offers opt-in [quoted context excerpts](context-citations.md).
These check exact strings against supplied passage IDs, not the truth or semantic
support of generated claims. No saved source content or URL is retrieved.

When complete provider metadata is available, the response also includes
`tokenUsage` with `source: provider`, `inputTokens`, `outputTokens` and
`totalTokens`. These are displayed beside the answer, not presented as a remaining
free allowance or bill. Missing counts remain unavailable. See
[token usage and its limits](token-usage.md).

Without nonblank context the model is not called. Provider failures expose only
controlled error categories, never upstream bodies, credentials or source text:

| HTTP | Code | Guidance |
| --- | --- | --- |
| 502 | `AI_PROVIDER_ACCESS_DENIED` | Check server-side key and account permissions; 403 is not proof that the key itself is invalid |
| 502 | `AI_PROVIDER_REQUEST_REJECTED` | Review model/settings; the category does not establish the exact rejected parameter |
| 503 | `AI_PROVIDER_QUOTA_EXHAUSTED` | Review free allowance/reset; no automatic paid fallback or billing change |
| 504 | `AI_PROVIDER_TIMEOUT` | Retry later rather than submitting repeatedly |
| 502 | `AI_PROVIDER_OUTPUT_UNUSABLE` | Try a shorter question or clearer context; safety restrictions are not disabled |
| 502 | `AI_PROVIDER_UNAVAILABLE` | Unknown/network/upstream failure; no private exception details |

The frontend maps recognised code/status pairs to its own reviewed text and keeps
unknown or malformed error responses generic. These categories aid troubleshooting;
they are not a provider connectivity check, billing guarantee or exact root-cause diagnosis.

## Limits and deployment boundary

- Only the two fixed official provider endpoints can be selected. Arbitrary
  base-URL overrides are not exposed as environment configuration.
- Per request: up to 500 question characters and 12,000 context characters,
  1,024 output tokens and a 15-second timeout. OpenAI allows at most one retry;
  Gemini makes one attempt without automatic retries (including 429/5xx failures).
  This is not an account-wide spend cap or a complete abuse control.
- The frontend's existing 20-second deadline may expire before a retried OpenAI
  request finishes. It does not imply that provider usage has been cancelled.
- Credentials are resolved once at startup; restart after changing them.
- For hosting, put secrets in the host's secret settings, never `NEXT_PUBLIC_*`.
  Add authentication, authorisation, restricted CORS and rate limits before
  exposing this prototype with a paid or quota-limited provider key.

## Verification

Native Gemini responses have a **64 KiB decoded-body limit**, enforced while
reading the stream, not just against `Content-Length`. Oversized declared or
actual bodies are cancelled and rejected. Split UTF-8 characters are supported;
invalid UTF-8/JSON is rejected. The existing 15-second provider deadline also
cancels a stalled response body after successful HTTP headers arrive.

Oversized/invalid output maps to `AI_PROVIDER_OUTPUT_UNUSABLE`; a deadline maps
to `AI_PROVIDER_TIMEOUT`. No partial answer or upstream body is returned. The
limit bounds application-buffered JSON, not transport buffers or provider token
usage. It is specific to the native Gemini adapter; the OpenAI SDK transport is
unchanged. Cancelling a read does not guarantee that provider work or allowance
consumption stops. No automatic retry or paid fallback is added.

Automated checks use fake keys and mocked transports/model responses. They verify
provider selection, SDK configuration, native Gemini URL/header/body formatting,
system/user message separation, evidence-missing abstention and honest response
labels. Gemini tests also cover redacted failures, cancellation, blocked/truncated
answers, malformed/empty responses and filtering of thought-only text.
**No live Gemini or OpenAI request has been executed by these tests.**

## Updating an existing Gemini setup

The previous Gemini implementation used Google's OpenAI-compatible route. A local
setup was observed to succeed through native GenerateContent while the LangChain
compatibility request failed with HTTP 400. This change removes that compatibility
dependency; it does not establish the exact reason for that upstream 400 or
guarantee availability for every key/model/account.

Keep your existing private `.env` and its Gemini settings. From the repository
root, with Docker Desktop running:

```powershell
git pull --rebase origin main
docker compose up -d --build node-ai
curl.exe http://localhost:4000/health
```

If Git reports local conflicts, resolve them before continuing; do not overwrite
your local settings. `/health` still confirms configured mode only. Use the sample
question **with context** above to confirm a live answer. Native Gemini now sends
the key only in `x-goog-api-key`, never in a URL or OpenAI Bearer header, and rejects
redirects. Non-2xx responses, network failures, blocked output, truncated output
and missing final text use the safe categories above at the app boundary.
There is no automatic fallback to a different provider or model, and the service
never logs upstream response bodies. Keep `.env` untracked and never share keys.





