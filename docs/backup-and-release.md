# Stage 7D — offline incremental snapshots and release checklist

## Backup

For the active Docker Home runtime, use `deploy/proani.ps1 -Action Backup` for a verified manual snapshot or `-Action ConfigureBackup` to set up the optional schedule. Follow [Home operations](home-operations.md) for starting and stopping the site.
Use one authoritative runtime only. Do not run XAMPP Apache while the Docker copy is authoritative. Never start another writer during backup. The new snapshots use the existing encrypted v1 manifest and recovery tool; unchanged ciphertext is hard-linked on the same filesystem (NTFS supported in principle; test on the actual machine, including Docker bind mounts). Each snapshot has its own manifest, and previous directories may be retained indefinitely. No automatic pruning. A disk failure or shared ciphertext corruption may affect multiple snapshots: keep a separate encrypted copy on independent storage. The previous snapshot is fully verified; source files are hashed and the resulting snapshot fully verified, so this saves storage and encryption of unchanged entries, not necessarily read I/O or time. Reserve 20 GiB plus estimated new ciphertext and metadata. Quota planning is not a live global backup quota; old versions can grow indefinitely. Keep the passphrase offline; DPAPI is only usable by the Windows account on this machine.

Run from project root. Configure only after confirming the active runtime and stopping the old weekly task if it was registered. `deploy/backup-offline.ps1 -Runtime Xampp -Configure` registers an idle/AC scheduled eligibility check. `-RunNow` attempts an immediate backup; never interrupts a writer. XAMPP requires Apache stopped and MariaDB running. Docker requires `home-runtime/ready.txt`, only the home DB running, and Docker Desktop already open. It does not start Docker or stop a server automatically. To prepare a Docker maintenance window, disable the specific Funnel mapping first, stop gate and web, keep DB up; use the exact project and env variables in home-control.ps1. Schedule can skip indefinitely if conditions never occur. Verify the last-success timestamp; no automatic wake. `-Disable` removes only the new task. Do not enable both legacy and new schedules. Docker backup integration, scheduler, and Windows hard links require live tests.


The Docker web service uses a lock on its container filesystem to serialize media uploads. Keep a single web container for the private store. The offline backup container has its own lock, so the host backup workflow checks that web and gate are stopped before it reads the store. XAMPP continues to use the lock in its media directory.

Restore: use `tests/backup-tool.php verify SNAPSHOT` and `extract SNAPSHOT EMPTY_DEST` with passphrase on stdin, or `deploy/home-control.ps1 -Action Prepare -Backup SNAPSHOT` for a fresh runtime. Never replace an existing runtime in place. Full test restore into isolated runtime, verify exact images and both accounts. Backup covers users, shared books, media, date verifier, database config, privacy state; does not preserve sessions, rate limits, revision history, outer gateway credentials or logs. Set up Gateway TOTP keys for the restored runtime separately. Backup is not E2EE. Do not copy a live DB volume.

## Manual failover/failback
1. Disable public mapping/redirect or set gateway maintenance. Stop all writes at old origin. Confirm which copy is authoritative and take a final verified backup, unless old origin has failed.
2. If unavailable, use newest verified snapshot and explicitly accept loss since snapshot. Never assume the two origins can merge writes.
3. Restore into a separate empty runtime, verify both accounts and media, ensure disk quota/reserve, verify HTTPS, then switch gateway to the new origin. Keep old origin fenced off.
4. For failback, repeat in reverse with a fresh snapshot from the currently authoritative origin. No automated failover or distributed fencing is supplied. If old origin returns unexpectedly, leave it offline until reconciled. The Gateway state checks the HTTPS origin. Configure the restored runtime origin before switching the redirect.

## Release gates
- Run all local tests and authenticated fixture Docker tests. Test real HTTPS and proxy behavior before public use. Verify TOTP through the actual Gateway and confirm guest access is blocked.
- Benchmark local guest gateway with `deploy/home-benchmark.ps1`; it is not authenticated API throughput or browser performance. Measure full usage separately.
- Check `tests/audit-assets.ps1`; resolve asset licenses and scan full Git history for secrets with a trusted scanner, rotate exposed keys. Filename audit is not a secret scan. No claim of legal compliance or copyright clearance. Review consent, withdrawal, deletion handling and public privacy notice before real data use.
- Do not expose XAMPP/MariaDB. Keep gate loopback-only; tunnel activation and gateway DNS/Worker settings need manual account access. Do not enable paid services.
- Oracle migration, ARM64 permissions, actual storage size, cost settings, recovery and external access are still release blockers.
