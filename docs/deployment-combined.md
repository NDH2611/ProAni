# ProAni — deployment bundle (pre-production)

Install on the existing feature/backend-api branch after committing Stage 6.7. No live data, account keys, cloud resources or running services are modified. The installer copies deployment helpers and runs existing unit suites plus capacity and gateway tests. If an earlier Stage 7.1 copy was edited, stop rather than overwriting it. Commit only reviewed deployment files.

## One-time local Docker acceptance
Start Docker Desktop manually. Run `powershell -NoProfile -ExecutionPolicy Bypass -File deploy/test-docker-local.ps1` from the project. It creates a random isolated Compose project, synthetic secret files and a temporary database; port 18080 must be free. It cleans up fixture containers and volumes on exit. Quit Docker Desktop afterward. It does not test authenticated users or real data. Do not copy live XAMPP secrets into fixture. If HTTP authentication fails across Docker bridge, do not weaken HTTPS checks. Production TLS/proxy integration requires dedicated testing. Linux volume ownership must be provisioned for the PHP user without making keys world-readable. Pin verified ARM64/AMD64 image digests before production.

## Oracle setup (manual account gate)
Use only an Always Free account, home region resources marked Always Free, no paid upgrade. Check live console limits before allocating; proposed A1 1 OCPU / 6 GB and total 200 GB storage including boot. No public database port. Restrict SSH to administrative source and use a key. Do not run a public tunnel yet. Never format an unidentified device. Production config needs Linux paths, unique DB secrets, secure cookies, trusted proxy handling and strong browser authentication. The fixture config is NOT production config. No cloud installer is activated in this bundle.

## Gateway
`gateway.mjs` is a tested redirect template, not a deployed Worker. Configure PRIMARY_URL/STANDBY_URL with actual HTTPS ts.net URLs ending /ProAni/ and ACTIVE_ORIGIN=maintenance until each origin is verified. Manual switch only. Do not use this as authentication; direct origins must enforce strong authentication independently. Redirect changes browser origin, so passkeys need separate enrollment (or redesign to stable same-origin proxy). No automatic failover and no direct forwarding of cookies or data.

## Capacity / backups
Keep backups at C:\xampp\proani-private\backups, never under htdocs or Git. Capacity planner intentionally reserves enough space for two local media copies plus reserve; conservative provisional quota only. Existing encrypted backup format is full-copy, not yet incremental. Do not schedule it against a live writer or claim incremental deduplication. Weekly production backup still requires an authenticated remote snapshot publisher, consistent snapshot/lock, incremental transfer, verification, encrypted key custody, and successful restore drill. Windows Task Scheduler should run once weekly on AC and idle, never wake the PC, no Docker autostart; missed backups alert and retry only when eligible. Do not activate a job until its real backup command has passed end-to-end tests. Keep one older verified copy and an independent offline copy if possible. Do not compress already encrypted files; preserve originals.

## Release gates still open
- Oracle allocation and actual Linux/ARM64 runtime; cross-platform production secrets and storage permissions.
- Strong browser auth, HTTPS, trusted proxy configuration, firewall and direct-origin protection.
- Real weekly incremental backup, complete restore, explicit single-writer failover and failback.
- Enforced quota from measured cloud and local capacity, billing checks.
- Privacy rights execution, deletion lifecycle, key rotation, source/history secret audit, asset license evidence and final performance/security regression.
Do not upload personal data or expose production until gates pass. This package combines preparation and local verification tools; it is not a completed deployment.
