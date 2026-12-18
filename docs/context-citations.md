# Opt-in quoted context excerpts

SignalDesk can display up to three **verbatim excerpts from text you paste**.
This is not saved-source ingestion, web retrieval, a source URL citation, or a
faithfulness/hallucination evaluation. Issue #2 remains open for genuine
source-linked retrieval and citation cards.

## Use the workflow

1. Open `/dashboard`, expand **Optional source context**, and paste non-sensitive
   source text. The same 12,000-character request limit applies.
2. Tick **Require exact quoted excerpts**. It is off by default; demo/plain-text
   behaviour is unchanged when it is not selected.
3. Ask a question. With a configured real provider, the same model invocation
   requests a JSON answer with passage IDs and exact quotes. No separate model
   verification/classifier request is added. Provider definitions, existing retry
   settings and token costs still apply; the extra prompt/JSON can change usage.
4. Accepted excerpts appear under **Quoted passages**, with a clear claim-support
   disclaimer. They refer to the submitted text, not later edits in the textarea.

With no nonblank context, the service abstains before invoking a provider. Demo
mode does not invent references or call a real model. A real model returning no
citations produces a controlled insufficient-evidence response; its unsupported
answer is discarded. That model invocation may still consume tokens, and any
valid provider-reported usage remains visible on the abstention.

## Contract and validation

`POST /ai/chat` optionally accepts `citationMode: "quotes"`. It must be that
literal string, not a boolean, and does not permit caller-supplied citations.
Plain requests omit the field and retain their old response behaviour.

The server divides submitted context into consecutive chunks of up to 1,200
Unicode code points, labelled P1 through at most P10. This is a deterministic
chunker, not semantic retrieval. Every chunk is supplied to the model as JSON
data alongside the question. It does not fetch a URL or read the source database.
Quotes crossing a chunk boundary are not accepted under a different passage ID.

The provider must return exactly `answer` and `citations`, each reference having
exactly `id` and `quote`. Up to three unique passage IDs and 12–400-character
quotes are allowed. Blank/oversized answers, malformed JSON, markdown wrappers,
unexpected metadata, invented IDs, wrong passages, modified quotes and duplicate
references fail safely with `AI_PROVIDER_OUTPUT_UNUSABLE`; there is no silent
fallback to an uncited generated answer. An empty citation list abstains.

The client independently checks ID and exact substring against the context
sent with that request. It projects only ID and quote, uses escaped text and never
turns model text into HTML or an external link. Research lifecycle handling clears
old references on a new request, error or cancellation and ignores late results.

Successful quoted responses have `citationVerification: "verbatim_only"`,
`grounded: false`, and `groundingStatus: "unverified"`. An exact excerpt proves
that text appeared in a submitted passage, **not** that the text is true, relevant,
sufficient, authoritative, or supportive of each generated claim. No source
title, URL, retrieval score or grounded badge is invented.

## Verification and remaining gates

**Copy answer** now exports the displayed answer together with its evidence-status
label, passage IDs, exact quoted excerpts and the claim-support disclaimer. Plain
answers retain the existing answer-and-label format. This is a plain-text clipboard
action, not an automatic download or AI call. Only ID and quote fields are exported;
extra reference metadata is ignored rather than inventing source links. Malformed
references stop copying instead of silently dropping citations. Clipboard denial
still offers manual copying. Review the text before sharing: source excerpts may
contain information you supplied and are not verified claims.

Unit and mocked HTTP tests cover both provider paths, passage construction,
Unicode, exact matching, malformed/forged references, abstention, legacy requests,
client revalidation, escaped rendering and cancellation/stale-state behaviour.
These tests do not measure a live model's citation accuracy or hallucination rate.
No private key or paid model request is required for repository tests.

Before calling this production RAG, implement authenticated source ingestion,
stored content/provenance, authorised retrieval, real source-linked references and
held-out claim-support evaluation. Keyboard, viewport and live provider acceptance
remain separate checks, not established by CSS contracts or mocked responses.

