# Home-first deployment (Stage 7B)

Oracle registration can wait. Current XAMPP is the active local server; do not expose port 80/3306 or use Funnel against XAMPP. Run `deploy/home-local-check.ps1` while Apache and MySQL are on. Run `deploy/test-docker-local.ps1` only with Docker Desktop started, as an isolated fixture. Stop Docker after testing. The Docker fixture is not a migration of the active XAMPP data.

## Optional offline weekly snapshot

`powershell -ExecutionPolicy Bypass -File deploy/home-weekly-backup.ps1 -Configure` registers a daily eligibility check at 19:00 (actual snapshot at most every seven days). Uses Windows Task Scheduler idle and default AC-power conditions, no wake, interactive user only. DPAPI protects the stored passphrase under that Windows account; retain the original separately. The snapshot skips if Apache is running or MariaDB is unavailable. This is intended only for the current XAMPP database, with all other writers stopped. Do not use while a separate deployment is writing this database. For a manual run, close all tabs, stop Apache, keep MySQL running, and use `-RunNow`; restart Apache afterward. `-Disable` removes the task. Backups stay outside htdocs. No deletion or retention pruning is automatic. This is a FULL encrypted snapshot using the existing verified backup format, not incremental. Monitor disk space, especially as media grows. No cloud backup is configured. If the PC is off or busy, a backup can be overdue. For production, implement incremental storage and independent backup before large uploads.

## Release blockers

- Docker runtime and authenticated two-account test; real data migration and restore drill.
- Strong browser authentication (passkey or equivalent), trusted HTTPS proxy configuration and origin checks; do not enable public Funnel yet. Never publish XAMPP root. Do not trust arbitrary X-Forwarded-Proto.
- Cloudflare gateway template is redirect only, not access control. Passkeys are origin-bound; enroll separately if origins differ, or implement a stable authenticated origin.
- Full incremental backup and quota enforcement including retained snapshots, failover fencing, tested recovery on Windows/Linux.
- Legal/privacy requests execution, asset license evidence, Git secret history scan and performance benchmarks.
- Oracle account/resources and final deployment remain pending; no paid resource creation.
