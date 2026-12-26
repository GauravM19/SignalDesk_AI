# Bounded connection-check responses

The Java API and AI-service diagnostics share a streaming JSON reader with an
8 KiB limit on decoded response-body bytes. It rejects excessive Content-Length
early and still counts actual bytes when the header is absent or dishonest.
Strict UTF-8 decoding handles split code points and rejects malformed encoding.
It never truncates a health response into a claimed success.

The existing five-second signal covers fetch and streamed body reading. Abort,
oversize output, malformed JSON and stream failures cancel unfinished readers and
release their locks. Non-200 diagnostic bodies are cancelled rather than parsed.
Both adapters keep fixed safe user messages, strict service identity checks and
known-field projection. No upstream payload or exception text is returned.

These explicit GETs do not invoke a model or inspect private environment values.
They do not prove database queries, provider credentials, quotas or deployment
readiness. This response limit is only for connection diagnostics, not all app
requests; total workspace-list and research-response limits remain separate work.
