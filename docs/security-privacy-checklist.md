# ProAni — Security & Privacy Review (Stage 6.4, 06/12/2026)

Scope: private, two-account personal website, no public registration, advertising, payments or public sharing. Review based on reconstructed Stage 6.3 installer sources and user-reported local regression results; not an independent pentest, legal opinion or ASVS certification. The original social-media checklist was not supplied; the following is a project-specific 20+20 checklist. Status refers to evidence before Stage 6.4 unless noted. No personal details, credentials or actual photos belong in this document.

## A. 20 security controls

| # | Control | Status / evidence | Required next action |
|---|---|---|---|
| 1 | Authentication | Date + six-digit PIN, two allowlisted accounts; 23/23 auth regression previously reported | Independent identity/device gate with MFA; PIN is not sufficient for public access |
| 2 | Credential hashing | Argon2id verifier in source | Audit actual hash configuration, date entropy and offline guessing; separate server-side pepper if justified; recovery and rotation |
| 3 | Brute force / DoS | Global DB bucket 12 attempts/300 s | Add upstream per-device/account controls, avoid shared lockout; do not expose login publicly |
| 4 | Authorization / IDOR | requireUser for all books and media; shared access intentional | Verify every route and revocation; no public media links; deny revoked sessions |
| 5 | Session security | HttpOnly, SameSite Strict, strict mode, session rotation, 30 min idle/12 h max | Verify Secure cookies and no loopback TLS bypass behind proxy, logout/cache/device revocation |
| 6 | CSRF / cross-origin | CSRF tested; new Fetch Metadata checks in 6.4 | Verify legitimate browser requests, test foreign origins, no permissive CORS |
| 7 | SQL injection | Native PDO prepares, restricted account | Negative tests for all inputs and account privileges; root never used by web app |
| 8 | XSS / browser isolation | Text inserted using DOM methods in inspected book editing paths; not exhaustive | Audit all DOM sinks and inline code, enforce full CSP after testing; current 6.4 CSP is API lockdown and document anti-framing only |
| 9 | Security headers | API no-store/nosniff previously; 6.4 adds anti-framing, referrer, CORP and robots headers | Test actual Apache response, enforce HSTS only after HTTPS deployment is verified |
| 10 | Transport encryption | Local HTTP intentionally allowed | TLS for every online route; upstream identity gate; block public origin; TLS DB if remote |
| 11 | Upload validation | finfo, image structure check, type and size limits, reject SVG and paths | Test pixel bombs, malformed files, audio/HTML polyglots; private temp folder, resource/time limits; keep originals |
| 12 | Media at rest and integrity | Sodium secretstream, dedup, quota; 6.4 verifies object identity and strict metadata | Atomic metadata publishing, key rotation, authenticated metadata, file permission audit |
| 13 | Book encryption | Previously plaintext DB JSON; 6.4 encrypts new writes, backward-compatible migration | Test real writes, migrate offline after fresh verified backup; rotate/retire older plaintext DB copies and binlogs securely |
| 14 | Secret/key isolation | Local config ignored and media outside webroot | Repo history secret audit, OS ACL, session/private temp ACL, key rotation/recovery; encryption is not E2EE |
| 15 | Dependency/supply chain | PHP/Apache/MariaDB/XAMPP versions known locally | Supported patched production OS/stack, inventory dependencies and licences; never deploy Windows XAMPP as production server |
| 16 | Logging/incident response | Generic errors; no secret values in inspected error handler | Minimal audit logs, no body/PIN/diary, redact media IDs where possible, retention, breach response runbook |
| 17 | Storage quota and resource DoS | Local quota and disk reserve tested | Concurrent requests, temporary upload storage, DB/log/backup usage, operation/egress budgets, prevent paid upgrades |
| 18 | Backup/recovery | Encrypted backup 5/5 audit, scratch DB 7/7 reported; backup contained no pages/media | Fresh nonempty fixture backup, restore media with original hashes and test account access; off-host copy; periodic restore |
| 19 | Deletion and client privacy | Page/media reference deletion only; legacy IndexedDB retained | Coordinated orphan GC with grace period and locking; local/browser cache cleanup, backup expiry and deletion ledger; do not delete originals silently |
| 20 | Network and release hardening | Local only; no independent penetration test | Private network, firewall, SSH keys, MFA, patching, secret scan, OWASP ASVS-based release tests; no online release until blockers resolved |

## B. 20 privacy / legal / copyright checks

These are recommended controls and applicability checks, not 20 separate statutory mandates. Actual obligations depend on role, data, subjects, and provider locations. Consult qualified Vietnamese counsel / competent authority before sending other people's data abroad or if the statutory assessment requirements are unclear.

| # | Check | Status / action |
|---|---|---|
| 1 | Applicable legal framework | Use Law 91/2025/QH15 and Decree 356/2025/ND-CP effective 01/01/2026; Decree 13 no longer current |
| 2 | Scope and roles | Document who determines processing and who operates cloud; personal use is not a blanket exemption |
| 3 | Data inventory | Account, date/PIN verifiers, diary, images, audio, metadata, logs, backup and client cache; record purposes, locations and access |
| 4 | Purpose limitation | Private shared memory only; no advertising, profiling, AI training or unrelated secondary use |
| 5 | Data minimization | No extra identity documents, phone, analytics, GPS collection or unnecessary tracking |
| 6 | Notice | Give both users plain-language explanation before use, including data, purpose, recipient, retention, rights and risks |
| 7 | Lawful basis and consent | Record freely given, specific and informed consent where relied upon; no fabricated consent, silence is not consent |
| 8 | Withdrawal/restriction | Provide direct way to request restriction, withdraw consent and block further access, assess lawful retention exceptions |
| 9 | Access and correction | Both users can read/edit authorized shared content; establish procedure for personal data requests and third-party rights |
| 10 | Data provision/export | Create user-readable export without credential hashes or another person's unrelated data; full admin backup is not this |
| 11 | Deletion | Delete eligible live records, orphan media and copies; respect joint content rights and applicable exceptions |
| 12 | Retention and backups | Agree retention schedule and documented secure disposal; reconcile deleted records during restore; no unlimited old backups by default |
| 13 | Image/voice and private life | Obtain permissions of depicted/recorded people as applicable; Civil Code Art. 32 and 38; do not assume relationship implies consent |
| 14 | Sensitive and child data | Identify if intimate, health, precise location, biometric identification or children's data is present; avoid unnecessary processing and apply extra obligations where applicable |
| 15 | Processors and cloud | Record vendor, regions, subprocessors, terms, security, deletion and transfer arrangements; no cloud approval yet |
| 16 | Cross-border transfer | Law Art. 20: assess transfer and 60-day filing where applicable; self-transfer of one's own data has exemption, not automatically the other person's data |
| 17 | Processing impact assessment | Art. 21: assess roles and applicable filing within 60 days from initial processing, not automatically exempt for personal project; update under Art. 22 where required |
| 18 | Breach response | Art. 23: notify competent authority within 72 hours for qualifying violations; prepare incident records, containment and appropriate user communication |
| 19 | Copyright for assets | Inventory original/licensed assets, author, source, licence, proof and permission scope; anime art, music, fonts, icons, stickers and edited WebP versions are not automatically free to reuse |
| 20 | Publication and licensing | Private repository recommended now; audit Git history, remove unauthorized assets or replace with licensed/original equivalents, add third-party notices; no public registration/commerce/UGC policy unless scope changes; assess extra obligations before expansion |

## Release gates

- Local: Stage 6.4 tests, fresh backup, offline migration, nonempty media recovery, delete/export workflows; no UI changes required for this patch.
- Before cloud: private repo, resolve asset licences and privacy/transfer applicability, confirm both users' informed agreement, private identity gate, supported server, cost caps, region and data flow.
- Production: TLS/secure cookies, network ACL, no public origin, rollback/recovery, real browser and HTTP security tests, cost control and final documentation. Do not represent test counts as security certification or legal compliance.

## Sources checked 06/12/2026

- Vietnamese Ministry of Public Security, Law 91/2025/QH15 effective 01/01/2026: https://bocongan.gov.vn/chinh-sach-phap-luat/bai-viet/luat-bao-ve-du-lieu-ca-nhan-chinh-thuc-co-hieu-luc-thi-hanh-tu-ngay-01-01-2026-1767186124
- Government, Decree 356/2025/ND-CP: https://vanban.chinhphu.vn/?docid=216387&pageid=27160
- Law 91/2025/QH15 full text, Arts. 4, 12, 14, 20–23: https://thuvienphapluat.vn/van-ban/Bo-may-hanh-chinh/Luat-Bao-ve-du-lieu-ca-nhan-2025-so-91-2025-QH15-625628.aspx
- Consolidated IP Law 160/2026/VBHN-LQ-VPQH, Arts. 20, 25: https://thuvienphapluat.vn/van-ban/so-huu-tri-tue/Van-ban-hop-nhat-160-2026-VBHN-LQ-VPQH-Luat-So-huu-tri-tue-728317.aspx
- OWASP ASVS 5.0.0: https://owasp.org/projects/ASVS
