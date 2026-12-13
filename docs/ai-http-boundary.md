# AI HTTP request and response boundary

The Node AI endpoints `/ai/chat` and `/ai/summarise` accept POST bodies with
`Content-Type: application/json` (including an optional UTF-8 charset). Missing
or unsupported media types return **415** `UNSUPPORTED_MEDIA_TYPE` before parsing
or provider invocation. Forms, plain text and `application/ld+json` are not part of
this API contract. Existing browser requests already send application/json.

Payloads must use the documented fields: `question` and optional `context` for
chat; `title` for the demo summary. Unknown fields are rejected with a controlled
message rather than silently ignored or reflected. Invalid envelopes/malformed
JSON return 400, oversized parsed bodies retain the 256 KB limit, and unsupported
body encodings retain their separate 415 response. These checks are not topic
classification, permission checks or a complete prompt-injection defence.

Media validation recognises the same case/trailing-slash form as Express routes.
It does not change unsupported methods into a media-type error or pretend an
unknown endpoint exists. Rate limits still run first for AI POSTs, so invalid
payloads cannot bypass the request budget by choosing a different media type.

All Node AI responses, including health and failures, send `Cache-Control:
no-store` and `X-Content-Type-Options: nosniff`. ETag generation and the Express
framework header are disabled. This discourages conforming HTTP caches from
retaining answers/errors and avoids unnecessary fingerprint headers. It does not
erase browser memory, provider records or application logs, and does not cover
the separate Java API or static frontend assets.

HTTP tests cover valid UTF-8 JSON, unsupported media types, unknown fields and
wrong envelopes, success/failure privacy headers, route/method compatibility and
rate-limit accounting. Providers are mocked; no real API key is used.
