# Local-only Compose publication

SignalDesk is not yet authenticated. Its development Compose file now publishes
all four host ports explicitly on **127.0.0.1**, rather than implicitly on all
host interfaces:

| Service | Host binding | Container port |
| --- | --- | --- |
| Frontend | 127.0.0.1:3000 | 3000 |
| Java API | 127.0.0.1:8080 by default; configurable locally | 8080 |
| Node AI | 127.0.0.1:4000 | 4000 |
| PostgreSQL | 127.0.0.1:5432 | 5432 |

The existing localhost links still work on the Docker host. A phone or another
computer on the LAN is intentionally not given access through these publications.
Do not open firewall rules, switch to wildcard bindings or add a public tunnel to
work around this before authentication, authorisation and usage controls exist.

Internal service networking is unchanged: Java still connects to `postgres:5432`
and Node at `node-ai:4000`. The PostgreSQL named volume is retained. Apply from the
repository root without deleting the volume:

```powershell
docker compose up -d --build
docker compose ps
```

Inspect the port column locally for the loopback host bindings. A plain container
restart does not apply a changed publication; Compose must recreate the affected
containers. Do not use `down -v` or delete volumes to make this change.

## Automated checks

`scripts/compose-bindings.test.mjs` checks the source contract and tests a
validator against normalized Compose fixtures. CI also executes:

```sh
docker compose config --format json | node scripts/check-compose-bindings.mjs
```

The validator rejects wildcard/missing host bindings, additional publications,
changed container ports/protocols and host-network mode. Only the Java host port
can change, and the validator must receive the same `JAVA_API_HOST_PORT` setting.
It accepts decimal ports 1024–65535 excluding the other services' 3000, 4000 and
5432 bindings. The default remains 8080. It processes resolved configuration
on stdin without printing it; full Compose output may contain private environment
values and must not be pasted into chat or logs. Adding a new service or another
publication still needs review and tests. CI checks normalized default and 8081
configurations with `--derived-api-origin`, requiring the compiled frontend API
destination to match the selected local host port. Explicit hosted API origins
remain permitted by the ordinary binding check; the extra flag is for the local
derivation acceptance check, not general deployment validation.

## If another program already uses port 8080

Do not terminate an unknown process or disable a VPN/security service. In the
repository root, edit the existing private `.env` file, retaining its other values:

```dotenv
JAVA_API_HOST_PORT=8081
NEXT_PUBLIC_API_URL=
```

An empty or unset `NEXT_PUBLIC_API_URL` now derives `http://localhost:8081` from
`JAVA_API_HOST_PORT`. An existing explicit `NEXT_PUBLIC_API_URL` still wins: clear
an old `http://localhost:8080` value or update it to `http://localhost:8081`.
No API key belongs in either setting. Do not commit or share private dotenv files.
Do not overwrite your existing `.env` with the updated example.

Then rebuild/recreate the affected services so the browser receives the new origin:

```powershell
docker compose up -d --build java-api frontend
docker compose ps
curl.exe http://localhost:8081/api/health
```

Open `http://localhost:3000`; the Java health check above should return HTTP 200.
Java still listens on 8080 inside its container; do not change its internal target,
database address, Node address or CORS frontend origin. The database volume is
untouched. If 8081 is also occupied, choose another unused allowed port. Port
configuration does not discover free ports or stop conflicting programs.

PowerShell session variables take precedence over `.env`. If you previously set
either variable in that terminal, remove only those session overrides before
relying on `.env`:

```powershell
Remove-Item Env:JAVA_API_HOST_PORT -ErrorAction SilentlyContinue
Remove-Item Env:NEXT_PUBLIC_API_URL -ErrorAction SilentlyContinue
```

If you previously edited the Compose mapping directly, preserve and review that
local diff before pulling; Git may require you to merge it. The new variable makes
future port selection a private configuration change, not a tracked YAML edit.

This validates configuration, not actual listening sockets or a firewall. Docker
image builds, network reachability and host-specific acceptance remain separate.
Loopback publication is not user authentication, protection from local processes,
container-network isolation or a guarantee against daemon/direct-routing changes.
Docker documents additional caveats, including a localhost publication issue in
Engine releases older than 28.0.0. Keep Docker updated and inspect actual exposure.

References: [Docker port publication](https://docs.docker.com/engine/network/port-publishing/)
and [nested Compose interpolation](https://docs.docker.com/reference/compose-file/interpolation/).

