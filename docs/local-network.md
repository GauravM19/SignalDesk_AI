# Local-only Compose publication

SignalDesk is not yet authenticated. Its development Compose file now publishes
all four host ports explicitly on **127.0.0.1**, rather than implicitly on all
host interfaces:

| Service | Host binding | Container port |
| --- | --- | --- |
| Frontend | 127.0.0.1:3000 | 3000 |
| Java API | 127.0.0.1:8080 | 8080 |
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

`scripts/compose-bindings.test.mjs` checks the literal source contract and tests a
validator against normalized Compose fixtures. CI also executes:

```sh
docker compose config --format json | node scripts/check-compose-bindings.mjs
```

The validator rejects wildcard/missing host bindings, additional publications,
changed ports/protocols and host-network mode. It processes resolved configuration
on stdin without printing it; full Compose output may contain private environment
values and must not be pasted into chat or logs. The current four ports are a
deliberately strict policy; adding a new service or port needs review and tests.

This validates configuration, not actual listening sockets or a firewall. Docker
image builds, network reachability and host-specific acceptance remain separate.
Loopback publication is not user authentication, protection from local processes,
container-network isolation or a guarantee against daemon/direct-routing changes.
Docker documents additional caveats, including a localhost publication issue in
Engine releases older than 28.0.0. Keep Docker updated and inspect actual exposure.

Reference: [Docker port publication](https://docs.docker.com/engine/network/port-publishing/).
