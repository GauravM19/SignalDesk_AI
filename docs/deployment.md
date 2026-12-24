# Deployment preparation, not a public deployment

The frontend builds a standalone Next.js server. `npm run build` now prepares its
static/public assets; `npm start` launches the generated server directly. The
Docker runtime copies that prepared artifact, runs as the non-root `node` user,
and does not retain the full source tree or build dependencies.

## Browser API origins are build-time settings

`NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_AI_URL` are public browser destinations,
not secrets or Docker-internal service names. Compose forwards them as frontend
build arguments before `next build`. Changing runtime container environment alone
does not replace already compiled browser URLs. Rebuild the frontend after changes.

Defaults remain `http://localhost:8080` and `http://localhost:4000` for local use.
In Compose, an empty/unset `NEXT_PUBLIC_API_URL` follows `JAVA_API_HOST_PORT`
(default 8080). An explicit browser origin overrides that local default. See
[port-conflict recovery](local-network.md#if-another-program-already-uses-port-8080)
before changing a host port; rebuilding the frontend is required. Standalone
frontend builds outside Compose retain their existing defaults and do not read
the Compose-only port setting.
Configured values must be HTTP(S) origins without credentials, paths, query strings
or fragments. Bad values fail the build with a safe variable-name-only message.
No key should ever be stored in a `NEXT_PUBLIC_*` setting or Docker build argument.

For a future hosted deployment, configure browser-reachable HTTPS origins and the
matching frontend origin in both backends' `ALLOWED_ORIGINS`. Keep provider keys
in runtime secret settings. Origin restrictions are not authentication.

From the repository root, after editing your existing private configuration:

```powershell
docker compose up -d --build frontend
```

For local frontend production checks, from `frontend/`:

```powershell
npm ci
npm run build
$env:HOSTNAME="127.0.0.1"
$env:PORT="3000"
npm start
```

## Verification and remaining gates

Tests launch the actual standalone output and request home, dashboard, a missing
route, CSS and JavaScript assets. Configuration tests reject ambiguous or
credential-bearing origins. Dockerfile/Compose wiring is checked as a source
contract; this is not a Docker image build, runtime inspection or live deployment.

Do not publish the prototype merely because a frontend artifact runs. User identity,
workspace authorisation, private backend networking, shared quotas, PostgreSQL
backup/restore and mobile/browser acceptance remain production work. No paid host,
custom domain or billing configuration is enabled by these changes.
The development Compose ports now bind to loopback only; see
[local networking](local-network.md). This reduces default host exposure but is
not an authenticated public deployment or a runtime network audit.

References: [Next.js standalone output](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)
and [environment variables](https://nextjs.org/docs/app/guides/environment-variables).


