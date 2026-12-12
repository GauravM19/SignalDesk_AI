# AI request throttling

The Node service limits POST requests under `/ai` to **30 per minute per remote
IP, per process** by default. Both chat and summarisation share the same budget.
Invalid requests and demo requests count too. The limiter runs before JSON parsing
and provider invocation. Health checks and CORS preflights remain available.

Configure in `.env` for Compose, or in the Node service's environment:

```dotenv
AI_REQUESTS_PER_MINUTE=30
```

The accepted range is 1–1000. Invalid explicit settings fail at startup rather
than disabling limits. Restart/recreate Node after changing the value. Rate-limit
responses use HTTP **429**, `Retry-After`, standard RateLimit headers and a safe JSON
body with `code: AI_RATE_LIMITED`. The frontend already displays a wait-and-retry
message for 429, rather than rendering it as an AI answer.

The implementation uses `express-rate-limit` with its in-process memory store and
IPv6 subnet grouping. Server restart resets counts; replicas do not share counts.
This is not durable abuse prevention, authentication or an account-wide token/
spend limit. OpenAI retries can make more than one upstream request per accepted
chat request; native Gemini currently makes one attempt without automatic retries.
Keep provider-side budget controls and private service access.

Express proxy trust is deliberately **false**. Client-supplied forwarding headers
must not choose quota identities. Behind a reverse proxy, clients may share the
proxy's remote IP and therefore its budget. Before public deployment, implement
authenticated user/workspace quotas at a trusted gateway and carefully configure
any known proxy hops; do not blindly enable `trust proxy: true`.

Regression tests use fake keys and mocked provider calls. They verify bounded
configuration, shared-route exhaustion, 429/Retry-After, non-invocation of the model
after exhaustion, available health/preflight routes and explicit key reset. No
paid provider requests or live traffic load tests are performed.

## Simultaneous provider calls

`AI_MAX_CONCURRENT` defaults to **2** and accepts integers 1–10. It limits active
real model calls in each Node process, across remote IPs. Invalid configuration
fails at startup. Compose forwards the value; changing it requires recreating Node.

When all slots are occupied, a contextual research request returns **503** with
`code: AI_BUSY` and `Retry-After: 3`, before invoking the provider. It is not queued
or automatically retried. Health, invalid-input responses, demo summarisation and
missing-evidence abstention do not occupy provider slots. IP request throttling
still applies independently to AI POSTs, including rejected busy requests.

Slots are released in `finally` after success or failure, including an OpenAI
retry sequence. Closing a browser request does not release a still-active upstream
call early; that call may still consume allowance until it completes or times out.
The gate does not cancel work on disconnect or guarantee zero usage after a timeout.

This is a per-process concurrency guard, **not** a shared daily quota, token budget,
account spend cap or authentication. Replicas multiply the available slots. Keep
provider-side free-tier limits and add authenticated shared usage budgets before
public deployment. Tests use deferred fake model calls to verify overload rejection,
slot recovery and disconnect behaviour; no live load test or paid request is made.


