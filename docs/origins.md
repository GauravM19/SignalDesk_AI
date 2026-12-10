# Browser origin restrictions

Both the Java API and Node AI service read a comma-separated `ALLOWED_ORIGINS`.
The default is exactly `http://localhost:3000`. Example for a deployed frontend
plus local development:

```dotenv
ALLOWED_ORIGINS=https://your-actual-frontend.example,http://localhost:3000
```

Use actual origins, not the placeholder above. Credentials, paths, query strings,
fragments, wildcards and the literal `null` origin are rejected at startup.
Trailing slashes/default ports are canonicalised; each origin still matches
exactly. `http://127.0.0.1:3000` and `http://localhost:3000` are different origins.
The list is bounded to 20 entries. Restart/recreate both backends after a change.

Node denies unlisted Origin-bearing requests with a generic JSON 403 **before**
parsing bodies or invoking providers. It allows only GET/HEAD/POST through CORS.
Java uses Spring MVC's CORS checks for `/api/**`. Tests cover allowed preflights,
actual allowed requests and rejected cross-origin writes.

**This is not authentication, authorisation or a complete abuse defence.**
Origin-less requests from curl/other servers remain possible; a hostile client can
omit or spoof the Origin header. Never treat this allowlist as proof of identity.
Keep services private until real user access controls are implemented, especially
when an LLM key or customer data is configured. Do not enable wildcard origins to
work around deployment URL mistakes.
