# ProAni — Stage 7.1 preparation

This is a local-only Docker template. It does not start Docker, install services, create a scheduled task, migrate data, or expose any port to the Internet. Existing XAMPP source and data remain unchanged. Do not run Compose with the live database/configuration. Docker runtime smoke test and isolated fixture provisioning are a separate acceptance gate. Images use maintained minor-version tags, not immutable digests; pin verified multi-architecture digests before release.

## Weekly cold standby policy
- Keep source in C:\xampp\htdocs\ProAni; private backups in C:\xampp\proani-private\backups; never place backup or keys in htdocs or Git.
- Plan a Windows Task Scheduler weekly job, only on AC and idle, no wake, stop on battery/idle end, no overlapping tasks. Retry missed backups when eligible, alert on stale backup. No Docker or tunnel autostart. Backup agent exits after completion; no resident process.
- Transfer only new encrypted media objects by content hash, and versioned consistent DB/config snapshots. Authenticate manifests, validate hashes, publish only complete verified snapshots. Keep previous verified snapshot; never delete the only good copy. No destructive mirror. No plaintext temporary data in webroot.
- Compression: low-cost lossless for SQL/JSON before encryption; do not recompress encrypted media, JPEG/WebP or audio. Original bytes preserved. Deduplication rather than aggressive compression. Rate limit transfer and run at low priority.
- Set media quota to the smaller of Oracle capacity and measured Windows backup/recovery capacity, accounting for temporary files, older snapshots and OS reserve. Never auto-expand or bill. Check free space before every backup and upload; stale backups and insufficient capacity must be surfaced. Weekly RPO is a target, not a guarantee (PC offline may extend it).
- Failover/failback: lock writes, verify latest backup, start only one writable origin, update stable gateway. Keep direct origin authentication; passkeys are origin-bound, so redirect-based failover needs separate enrollment or a stable same-origin proxy. No public tunnel until strong authentication, secure cookies, TLS/proxy trust, firewall and privacy requirements are validated.

## Remaining gates
7.1 isolated Docker smoke on Windows and ARM64 Linux; 7.2 Oracle capacity and private storage; 7.3 HTTPS and strong browser auth; 7.4 automated incremental backup; 7.5 restore/failover; 7.6 quota/cost guard; 8 final security/privacy/copyright/performance and README. No real personal data on cloud until all gates pass.
