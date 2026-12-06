# ProAni — Stage 6.5 privacy operations (local)

No change to the main UI. The privacy API is authenticated and uses the existing CSRF session. This is an implementation baseline, not a certification of legal compliance.

## API
- GET /api/v1/privacy/notice: versioned notice.
- GET /api/v1/privacy/state: own consent and pending requests only.
- POST /api/v1/privacy/state: JSON `{"action":"consent","version":"2026-12-06-v1","accepted":true}` or accepted=false. Never set consent on behalf of the other user. Consent is not a condition of login at this stage.
- POST /api/v1/privacy/state: JSON `{"action":"request","type":"delete"}`. Types: access, export, correct, restrict, delete, withdraw. Pending requests are not execution of those rights. No automatic destruction of shared data.
- POST /api/v1/privacy/export: JSON `{"scope":"shared-books"}`. Returns shared book JSON and own privacy status, not credentials or encryption keys. Original files remain available via authenticated media URLs. Full portable media export is deferred.
- POST requires `X-CSRF-Token` from the current authenticated session, Content-Type application/json. Do not store tokens or export files in Git.

## Operational procedure
Each user must read the notice and make their own choice. Before cloud deployment implement actual restriction enforcement, a user-facing privacy entry point, request resolution and retention, and full export and deletion workflows. Withdrawal of consent is recorded, not automatically enforced by the existing book API; stop affected processing manually until the later workflow is available. For shared content, determine which data is affected and the lawful basis for retaining it; do not assume a second user's consent overrides statutory rights. Keep a minimal private record of resolution, and communicate the result. Do not claim this API alone fulfills legal obligations.

The privacy file is outside web root (proani-private/privacy-state.enc), encrypted under a separated HKDF key. New offline backups include it when present. Old backups remain readable. Restore drill does not yet restore privacy state automatically; verify/extract separately and reconcile newer withdrawal/deletion requests before restoring any old snapshot. No automatic backup expiry yet. Keep exports outside web root and do not publish them. No network calls or extra animation work are added to normal book rendering.
