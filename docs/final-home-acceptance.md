# ProAni v1.0.0 — Home Server release candidate

## Scope

v1.0.0: private personal use by two authorized people on the Windows Home Server. Docker + MariaDB + PHP + Node gateway, Tailscale Funnel HTTPS and Cloudflare redirect. The PC must be on, connected and the server running; no uptime guarantee. v1.0.1: Oracle migration, cloud quota, new HTTPS origin / Passkey enrollment, updated privacy notice and controlled failover/failback. Do not run two writable servers. Oracle is not required for v1.0.0.

## Copyright & Disclaimer / Bản quyền

ProAni là dự án cá nhân phục vụ học tập, nghiên cứu và thực hành phát triển web, cơ sở dữ liệu, mạng máy tính, an toàn thông tin. Không sử dụng cho kinh doanh, quảng cáo hoặc thu lợi nhuận. Hình ảnh, nhân vật, biểu tượng và tài nguyên của bên thứ ba thuộc chủ sở hữu tương ứng; dự án không tuyên bố quyền sở hữu. Việc sử dụng, chỉnh sửa và phân phối vẫn phụ thuộc giấy phép và pháp luật. Mục đích học tập không tự động cấp quyền sử dụng hoặc phân phối. Tài nguyên có vấn đề về quyền sẽ được xem xét, thay thế hoặc gỡ bỏ.

ProAni is a personal, non-commercial project for learning, research and technical practice. Third-party images, characters, icons and assets remain the property of their respective rights holders. No ownership or license is claimed. Use, modification and distribution remain subject to applicable rights and law. Educational purpose alone does not grant a license. Affected assets may be replaced or removed.

The 33 known local UI assets are **UNVERIFIED**, not declared licensed. See `docs/asset-rights.csv`. `deploy/private-assets.ps1 -Action Prepare` copies and checks all 33 files outside Git at `C:\xampp\proani-private\ui-assets`, retains ignored local build copies and stages removal from the Git index. This preserves the local visuals but does not erase assets from old public Git history, forks, caches or clones. Do not publish those assets or a public tag pointing to that history without rights. Restrict the existing repository (Settings → General → Danger Zone → Change repository visibility → Private) before pushing the final release, or later create a separate clean source-only public repository without old history. No force push or history rewrite is performed by the release tool. Restricting GitHub does not itself confer rights to use the assets in the private site. Obtain permission or replace any resource without adequate rights before distributing/using it beyond permitted scope. Keep the separate asset copy securely backed up; not included in regular data snapshots. Do not apply any source-code license to third-party assets.

The original main interface (index.html, animated hearts, images, layout, fonts and effects) is retained byte-for-byte. Existing external image requests remain as before and may disclose connection metadata to their hosts or stop working if the hosts remove the images. The separate privacy notice and Passkey pages are not part of the original interface. No privacy link is added to the occasion screen.

## Daily operations (PowerShell, C:\xampp\htdocs\ProAni)

Keep XAMPP Apache stopped when Docker is authoritative. Start Docker Desktop first. Use Administrator PowerShell for Funnel or Task Scheduler operations. Do not paste any credentials into chat, Git or screenshots.

```powershell
Set-Location C:\xampp\htdocs\ProAni
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Start
# In a separate Administrator PowerShell, foreground Funnel:
& 'C:\Program Files\Tailscale\tailscale.exe' funnel 18081
# Ctrl+C in the Funnel window to stop public access.
# Then run Stop to release ProAni containers only:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Stop
```

`Start -Public` is also available, but it holds the operations lock while the foreground Funnel runs; press Ctrl+C in that window before Stop/Backup. Quit Docker Desktop manually only when no other projects need it. No auto-start is enabled. Disconnect Tailscale from the tray when unused; closing its UI does not necessarily stop its Windows service. Do not expose Apache, DB, XAMPP dashboard, or the Passkey lab directly. The public Cloudflare URL is a redirect; the destination HTTPS hostname is the Passkey RP ID. Do not enter passwords over public HTTP.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Status
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Audit
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Benchmark
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action ConfigureBackup
# Ctrl+C Funnel first; Backup stops web/gate and leaves home stopped.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Backup
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\verify-latest.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\recovery-drill.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\scheduled-backup-review.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\scheduled-drill.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\private-assets.ps1 -Action Restore
```

The temporary scheduled drill runs on demand while plugged in, Docker Desktop open and website offline; it writes separate evidence and never pretends to be a natural unattended trigger. Normal schedule remains daily at 19:00, minimum seven days between successful snapshots, idle and AC only, user logged in, no wake, no automatic Docker start, no interruption of a running website. If conditions are not met the next successful backup may be later than seven days. A drill also updates last-success because it creates a real verified snapshot. Keep an independent encrypted copy on another disk; hard links on one disk are not independent backups. Keep recovery password separately; DPAPI is tied to this Windows account. Never use `down -v` on production. The recovery drill creates an isolated database and compares exact rows; prior live backup contained zero actual media objects. Quota local 107.73 GiB was reviewed; remeasure before Oracle.

## Passkey production candidate

The new gate requires existing independent 256-bit Basic token plus a real WebAuthn assertion or an Authenticator TOTP, then the existing ProAni date/PIN remains the inner login. A private, persistent per-account state file is mounted only to the gate. Enrollment uses a separate one-time 256-bit code issued locally by the admin; registration does not itself grant access. WebAuthn verification uses SimpleWebAuthn 14.1.0, exact HTTPS origin/RP ID, required user verification and account/session-bound expiring one-time challenges. Authenticated gate session is in RAM for at most 12 hours; cookie Secure, HttpOnly, SameSite=Strict; restart revokes sessions. Browser Basic authentication may remain cached. Use `/ProAni/_passkey/` → Khóa Passkey and close all browser windows on a shared device. No direct local HTTP production login; use the actual HTTPS link. Do not expose the lab.

The state file is in `home-runtime\config\passkeys\state.json`, not in regular application backups. It contains public credentials, counter, unconsumed enrollment hashes, TOTP seeds, hashed recovery codes and attempt state, not private device keys. Keep any separate copy protected; after loss/Oracle migration re-enroll with locally issued codes. Recovery is local administrator-controlled, never a public reset endpoint. If a device is lost, stop Funnel and containers, run Reset for that one account, give new one-time code privately, restart. The other credential remains unchanged. To change Basic password use existing rotate-gate script while stopped. Verify device identity before handing out reset codes. The app's inner session and password remain separate; do not share either user's credentials.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Status
# ONLY when stopped and Funnel off:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Reset -Account hoa
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\rotate-gate.ps1 -Account hoa
```

## Privacy and acceptance

Both users independently log in and read the v4 notice at `/ProAni/assets/privacy.html`, open this separate URL directly in the same authenticated browser after the original date/PIN login. No consent is recorded automatically. The new API policy refuses new book/media/shared-export requests until both current consents exist, and after either withdraws. Login, notice, state, rights requests remain available. In-flight requests and already downloaded copies cannot be revoked; administrator must process deletion, correction, restriction, rights access and backup handling manually. Do not invent consent or submit fake deletion requests on real accounts. Test synthetic withdrawal in the isolated fixture. Shared export contains references, not media bytes; both users must agree. Do not upload anyone's personal data without appropriate authority and consent. Server-side encryption is not E2EE. The routing uses third-party service providers. Review applicable Vietnamese privacy/copyright law and handling duties; this is not a legal compliance certification. Before Oracle, review cross-border processing and update notice. Keep a record of genuine requests and responses outside Git, minimize retention, protect backups and revoke access promptly if needed.

Before finalizing: test actual HTTPS enrollment and authentication with the chosen factor for each separate account/device, verify Basic alone cannot enter app or API, invalid enrollment code rejected, sign out Passkey and ensure it blocks access, restart gate and confirm credentials persist, check login/PIN, consent page and one harmless shared book operation. Both people must independently consent before using real shared content. Verify guest receives 401 and Cloudflare redirects 302; do not use HTTP bypass or turn off verification. The local WebAuthn lab and mock-policy tests do not prove real production WebAuthn. The isolated fixture uses legacy gate mode solely for API/consent regression and is not the production auth test. Real browser and Windows runtime tests remain required. Do not release if tests fail. Natural scheduled backup may remain pending with explicit limitation after successful on-demand task drill; use manual verified backups until natural evidence exists.

## Release workflow

`release-v100.ps1 -Action Prepare` runs the combined preparation, offline real backup drill, isolated fixture, then starts the new Home Server on loopback. Save the two enrollment codes printed once. `release-v100.ps1 -Action Finalize` requires both accounts to have an enrolled Passkey or a tested TOTP, both real current consents, operator confirmation of successful browser tests and restricted repo/rights, checks staged paths and heuristic secret scan, commits to feature branch, pushes, fast-forwards remote main only if possible without force, and tags `v1.0.0`. If remote main has diverged or is protected, use a reviewed pull request; no forced update. No GitHub release binaries are uploaded. Make the existing repository private before final push if old assets remain unlicensed. A private operational release is distinct from a legal certification or public distribution.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\release-v100.ps1 -Action Prepare
# Run after all real browser checks and repository review:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\release-v100.ps1 -Action Finalize
```

Previous Stage 7H / older notes describe historical v2 policy and lab-only authentication; this section supersedes them for v1.0.0. Keep the original 33-file evidence inventory. Version is a release candidate until the tag is actually created and pushed after acceptance.

See `docs/multi-device-login.md` for multi-device enrollment, consent checks, recovery and limitations.
