# Provider-reported token usage

Research answers can now show input, output and total token counts reported by the
selected model provider. This adds visibility, **not a usage budget or billing cap**.
No new key, environment variable, SDK, database table or provider request is needed.

## What is counted

- Native Gemini: `usageMetadata.promptTokenCount`, `candidatesTokenCount` and
  `totalTokenCount`. All three must be present as non-negative safe integers.
  The total is kept exactly as reported, not recalculated. It can include thinking
  or tool-use tokens that are not part of the displayed candidate output count.
- OpenAI: the installed, non-streaming LangChain ChatOpenAI adapter's
  `usage_metadata.input_tokens`, `output_tokens` and `total_tokens`, if complete.
  The SDK transport is unchanged. No tokenizer-based estimate is substituted.
- Missing, partial, non-numeric or inconsistent counts are omitted. An answer with
  missing usage still succeeds. The UI says usage is unavailable, not zero.
- Only those reviewed numbers and `source: provider` are projected into the HTTP
  response; arbitrary model metadata, upstream bodies and credentials are not.
- Demo and missing-context responses have no provider usage field and do not call
  a live model. Starting, failing or cancelling a new browser request clears old
  counts, so they cannot be mistaken for that request's usage.

## Important limits

These are the final successful response's counts, **not** an account-wide daily
total, a monetary cost, remaining free allowance, or a record of every attempt.
Provider retries, failed requests, cancelled browser requests, other users and
other applications may consume allowance that is not shown here. Cancellation
does not guarantee that the provider stopped processing. Input counts can include
system instructions and supplied context, not only the visible question.

Provider token definitions differ. Do not use input plus output to overwrite a
larger reported total, infer hidden counts, or compare these fields as identical
cross-provider billing units. Existing rate/concurrency limits remain in force;
identity, persistent workspace budgets and usage history are still backlog items.
Answer grounding remains unverified. Default citations remain empty; optional
[quoted excerpts](context-citations.md) validate text matches only. A model-generated
citation abstention can still consume tokens and display reported usage.

## Local acceptance

Update and rebuild as usual, preserving your private `.env`. Ask a question with
non-sensitive sample context in the dashboard. If the provider supplies complete
usage, the answer displays its three counts and a quota/billing disclaimer. If
not, it displays the unavailable explanation. You do not need to make a live call
to run the repository tests; they use fake keys and mocked provider responses.

Automated checks cover native Gemini and the actual OpenAI SDK HTTP path with
mocked transports, absent/partial/malformed counts, projection/redaction, rendered
labels, state reset and cancellation races. They do not establish real provider
account usage, live browser accessibility, or available free-tier allowance.

## References

- [Gemini GenerateContent usage metadata](https://ai.google.dev/api/generate-content)
- [LangChain message usage metadata](https://docs.langchain.com/oss/javascript/langchain/messages)

