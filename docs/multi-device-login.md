## Multi-device authentication and shared consent (v1.0.0)

This section supersedes the earlier Passkey-only instructions. The original ProAni `index.html`, hearts, images, fonts, effects and layouts are not changed. Only the separate security and privacy pages are updated.

### Login on another browser/device

1. Open the existing HTTPS Cloudflare link. It redirects to the Tailscale HTTPS origin.
2. Enter your own username and existing 64-character Gateway password.
3. Choose a Passkey already available to this browser, OR enter the current six-digit code from your own Authenticator app. A browser does not need Google Password Manager or WebAuthn support to use TOTP. A compatible current browser with cookies, JavaScript and HTTPS is still necessary. Passkeys remain phishing-resistant; TOTP is a portable fallback but can be phished. Never enter codes on an unexpected host.
4. Enter the original date and personal ProAni PIN, unchanged.
5. Open the separate privacy page in the same authenticated browser at `/ProAni/assets/privacy.html`. Check the displayed ProAni username, read the current v4 notice, and choose whether to consent. Each person must independently choose for their own account. If both accept, the page says shared access is allowed. Use the return link or return to the original app. If waiting for the other person, use **Kiem tra lai trang thai** after they finish. A 403 before both have consented, or after withdrawal, is intentional. It is not a broken book or missing data. No automatic consent or access bypass is installed. Older consent versions are not reused because the notice now describes the additional authenticator state.

### Authenticator setup (once per person)

Stop the foreground Funnel with Ctrl+C. Keep Docker Desktop running and stop ProAni containers using the commands below (Administrator PowerShell). Do not run two writable runtimes. Only the administrator can create a setup key while the server is offline. Run `Totp` once per person, type `TOTP` when asked, save the setup key and recovery codes privately; do not post the output or screenshots. Existing Passkeys and Gateway passwords are retained. `Totp` does not overwrite an existing key. If already configured but the key is lost, use `TotpReset` for that account, only after verifying their identity; this revokes its prior TOTP key and recovery codes, not its Passkey.

```powershell
Set-Location C:\xampp\htdocs\ProAni
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Stop
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Totp -Account hoa
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Totp -Account huong
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Start
& 'C:\Program Files\Tailscale\tailscale.exe' funnel 18081
```

Each person adds a manual setup key in an RFC 6238-compatible Authenticator application, with account label ProAni plus their username, time-based (not counter-based), SHA-1, 6 digits, 30 seconds. No account in a new cloud service is required if using an offline authenticator. A current code can be read from the phone while signing in on any compatible browser, including another computer. Wait for the next code if the current one was already used. Keep clocks synchronized. Setup key is not the Gateway password, enrollment code, or six-digit changing code. Recovery codes are eight random 128-bit single-use codes; keep them offline, use only if the authenticator is unavailable. They are not meant for routine login. Resetting a lost authenticator:

```powershell
# With Funnel off and all ProAni containers stopped:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action TotpReset -Account hoa
# Reset only Passkey, retains TOTP:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Reset -Account hoa
```

Server-side TOTP policy: account-specific 160-bit seed, 30-second step, +/-1 window, persisted last accepted step to reject replays, five failed attempts per five minutes per account persisted in state, constant-time comparisons, recovery hashes and atomic state replacement, exact HTTPS Host/Origin, independent session cookie rotated on success. Basic authentication remains required on every request. No new npm dependencies. The private state is stored in the existing ACL-protected `home-runtime\config\passkeys\state.json` and is accessible to the gate and host administrator; TOTP secrets are not end-to-end encrypted or included in ordinary application backup. Keep a protected independent copy or re-enroll if state is lost. Do not add that file, keys or codes to Git. Stopping/restarting gate invalidates existing gate sessions; PHP login is separate. On shared devices use separate browser profiles and log out/close browser sessions. TOTP works without Passkey enrollment and does not replace date/PIN. Never share an account or its codes.

### Verify before tagging v1.0.0

```powershell
Set-Location C:\xampp\htdocs\ProAni
node deploy/passkey-production/policy-test.mjs
node deploy/passkey-production/totp-test.mjs
& C:\xampp\php\php.exe deploy/privacy-notice-test.php
& C:\xampp\php\php.exe deploy/privacy-access-test.php
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\passkey-admin.ps1 -Action Status
# Outputs only current consent status per account, no actual consent records:
Get-Content -Raw .\deploy\privacy-live-check.php | docker exec -i proanihome-web-1 php
```

Expected real consent output: `hoa: ACCEPTED`, `huong: ACCEPTED`, PASS. If PENDING, that individual must open the privacy page, choose for themselves and refresh. Do not submit consent using admin scripts. Test both people's actual factor, browser login, restart persistence, logout, books and media with harmless test data. Test TOTP in an alternative browser, including wrong code rejection and waiting for a fresh code; the Node policy test exercises real HMAC and HTTP against an isolated temporary state but does not prove Windows/HTTPS deployment. Existing Passkey tests use a mock verifier for policy. An earlier real Passkey lab and real production sign-in by one account do not prove both accounts or all browsers. The production release command remains `release-v100.ps1 -Action Finalize` and requires actual browser verification, both consent records, configured Passkey or successfully used TOTP for each account, backup evidence and rights/repository review. Do not finalize if any required check fails. Natural unattended backup, rights and legal compliance retain their documented limitations. Oracle and failover are deferred to v1.0.1.
