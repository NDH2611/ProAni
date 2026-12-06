# Stage 6.6 — Offline media inventory, shared export and recovery rehearsal

This stage is intentionally non-destructive. No web route, front-end file, database row or existing media is changed. No worker, polling or scheduled task is installed. CLI-only maintenance must run with Apache and all other writers stopped, with MariaDB running.

## Commands (Windows XAMPP)

From the repository:

- `powershell -ExecutionPolicy Bypass -File .\tests\test-lifecycle.ps1 -Mode audit` inventories pairs and counts references across four decrypted books; no payload verification.
- `powershell -ExecutionPolicy Bypass -File .\tests\test-lifecycle.ps1 -Mode verify` additionally verifies each encrypted object's authentication and original SHA-256.
- `powershell -ExecutionPolicy Bypass -File .\tests\test-lifecycle.ps1 -Mode export -Destination 'D:\PrivateExports\ProAni-Export-001'` optionally exports shared books and referenced originals only. Parent must exist. Both users must approve; destination must be on a private encrypted volume with restricted ACL, outside Git, XAMPP and synced folders. Output is plaintext, not a backup. The script cannot enforce Windows ACL, disk encryption or consent truthfulness. It refuses an existing target and does not export account credentials or master keys. `books.json` contains original book rows and revision metadata; `manifest.json` maps media IDs to original files. The current user's private privacy-state export remains available through Stage 6.5 API. Do not publish the output.

## Safety and limits

- Inventory counts are advisory, not authorization to delete. Recent means either file was modified less than seven days ago. A previously deduplicated upload can have an old timestamp. A reference-free object may be pending in an offline client, so even old candidates must not be deleted automatically.
- Any invalid pair, unexpected entry or missing reference fails the live verification. Investigate and preserve originals; do not manually delete files to get PASS.
- Legacy inline data is counted; shared original export refuses to proceed if inline media exists. Migration is not implemented in this package. No migration is required if the live count is zero (browser-local content still needs separate review).
- Full authenticated verification is O(total media bytes). Run offline, never during normal browsing. Audit uses directory metadata only. Export verifies media twice and requires adequate free space; no quality change.
- Synthetic recovery test builds a separate encrypted backup and extracts into temporary storage, verifies the original PNG hash, and removes test files. It does not import the real DB or restore an entire real site. Existing Stage 6.3 DB restore remains separate. Full restore of real nonempty backup and Linux/cloud restoration remain release gates.
- Storage remains local. No cloud adapter, automatic deletion, or policy enforcement for withdrawal/restriction is provided here. These remain open before release.
- Plaintext export cleanup cannot guarantee secure erasure on SSD, backup or filesystem snapshots. Prefer existing encrypted backup for ordinary recovery. Keep keys/passphrases offline and never in Git. For a privacy request, record authorization, scope, actions and retention review separately.
