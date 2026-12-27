# Research request/response boundary

The browser validates text input and an explicit boolean quote option before
fetching. Raw question/context limits are 500/12,000 characters; padding with
whitespace cannot bypass them. Trimmed questions still require three characters.

Only HTTP 200 is a research success. Successful JSON bodies are streamed within
64 KiB; error envelopes within 4 KiB. Decoded answers must be nonblank and no more
than 16,000 UTF-16 code units. Supported modes are demo/OpenAI/Gemini. An optional
status must be `insufficient_evidence`, and contextProvided must be boolean when
present. Legacy optional fields remain optional; arbitrary metadata is not
projected into the answer. New provider/status contracts need explicit review.

The existing request signal covers streamed body reading. Cancellation/timeouts
keep their safe categories without upstream exception text. Oversize or malformed
answers are rejected, never truncated into apparent success; unreadable error
envelopes fall back to existing fixed guidance. There is no automatic retry.

Exact-quote checks and evidence-status labels remain unchanged. A provider's
grounded flag is still not trusted as proof of claim support. These constraints
do not implement semantic scope enforcement, retrieval, authentication, persistent
token budgets or a guarantee that a provider call incurred no usage.
