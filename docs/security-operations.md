# Stage 6.7 operational controls

## Event log
Only authentication POST events and selected rejection/error status codes are recorded. UTC time, fixed event category and HTTP status are retained; no IP, account, URL parameters, cookies, PIN or content. Two 256 KiB files in the existing private directory, nonblocking lock. Best-effort logging can drop events under contention or disk errors; not a forensic or tamper-proof audit trail. Restrict OS permissions. Review Apache access/error logs separately (query strings and IPs may appear there). Do not publish logs. No timer or background task. Verify a guest 401 creates an entry locally, without printing private data. Establish retention and incident response before online use.

## Asset rights
Run `tests/audit-assets.ps1`; review each original asset and optimized derivative. Record source URL, author, license/version, permission for modification and redistribution, attribution and proof. Unknown does not mean public domain. Do not publish new unverified assets; review already published assets and Git history; removal of a current file does not remove historical copies. Repository visibility remains the owner's choice. Do not claim a license for assets you did not create. No assets removed by installer.

## Secrets and keys
Use a local content/history scanner such as Gitleaks after obtaining a trusted release; review results privately, never paste secret values. Filename check is not sufficient. Rotate exposed credentials even if history is later cleaned. Keep current media master key and encrypted backup offline. Do not regenerate the master key: book, media and privacy data depend on it. Actual key rotation requires verified backup, offline re-encryption of all stores, atomic cutover and isolated restore test; not implemented in this stage.

## Data lifecycle and deployment gate
Stage 6.6 is read-only; no deletion or cloud adapter implemented here. Before live deployment finish deletion and retention procedure for shared data, consent enforcement, local browser copies, backup expiry, asset licenses, and private network access. For cloud, use an explicit private data directory configuration and least-privilege service account. Do not expose XAMPP publicly. No paid provider enabled.

## Performance
Run existing `tests/test-performance.ps1` separately; compare same machine, data and settings before/after. Measure UI frame time and memory in browser DevTools; backend unit results do not establish FPS. Logging only selected events, no animation changes. File IO still has a cost; benchmark on target host.
