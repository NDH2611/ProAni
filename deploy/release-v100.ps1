param([Parameter(Mandatory=$true)][ValidateSet('Prepare','Finalize')][string]$Action)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$runtimeDir='C:\xampp\proani-private\home-runtime';$ts='C:\Program Files\Tailscale\tailscale.exe';$php='C:\xampp\php\php.exe'
function Child($path,$arguments=@()){& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $path @arguments;if($LASTEXITCODE -ne 0){throw "Failed: $path"}}
function CheckNative {if($LASTEXITCODE -ne 0){throw 'Native command failed'}}
if((git branch --show-current) -ne 'feature/backend-api'){throw 'Incorrect branch'}
if(!(Test-Path "$runtimeDir\ready.txt")){throw 'Ready home runtime required'}
if($Action -eq 'Prepare'){
 if((git rev-parse --short=7 HEAD) -ne '3484917'){throw 'Expected base commit 3484917'}
 if(Get-Process httpd -ErrorAction SilentlyContinue){throw 'Stop XAMPP Apache first'}
 & docker info --format '{{.ServerVersion}}';CheckNative
 $f=(& $ts funnel status|Out-String).Trim();CheckNative;if($f -ne 'No serve config'){throw 'Ctrl+C in foreground Funnel window first'}
 Child '.\deploy\private-assets.ps1' @('-Action','Prepare')
 & node deploy/passkey-production/policy-test.mjs;CheckNative
 & node deploy/passkey-production/totp-test.mjs;CheckNative
 & $php tests/privacy65-unit.php;CheckNative
 & $php deploy/privacy-notice-test.php;CheckNative
 & $php deploy/privacy-access-test.php;CheckNative
 & node deploy/home-gate-test.mjs;CheckNative
 & node deploy/gateway-test.mjs;CheckNative
 Push-Location deploy/passkey-production
 try{& npm.cmd install --package-lock-only --ignore-scripts --no-audit --no-fund;CheckNative;if(!(Test-Path package-lock.json)){throw 'Dependency lock missing'}}finally{Pop-Location}
 Child '.\deploy\proani.ps1' @('-Action','Stop')
 Child '.\deploy\scheduled-drill.ps1'
 Child '.\deploy\test-home-gate.ps1'
 if(!(Test-Path "$runtimeDir\config\passkeys\state.json")){Child '.\deploy\passkey-admin.ps1' @('-Action','Init')}else{Child '.\deploy\passkey-admin.ps1' @('-Action','Status')}
 Child '.\deploy\proani.ps1' @('-Action','Start')
 Child '.\deploy\final-home-check.ps1' @('-Recovery')
 Child '.\deploy\owner-rights-check.ps1'
 & git diff --check;CheckNative;& git diff --cached --check;CheckNative
 Write-Host 'PASS technical preparation. Keep setup keys and recovery codes private. Public HTTPS / both real factor and consent tests still required before v1.0.0.'
 return
}
if((git rev-parse --short=7 HEAD) -ne '3484917'){throw 'Expected base commit; do not duplicate release'}
if((Read-Host 'Confirm existing repository is PRIVATE (or all historic distribution rights independently verified). Type RIGHTS-REVIEWED') -cne 'RIGHTS-REVIEWED'){throw 'Publication blocked'}
if((Read-Host 'Both users tested actual HTTPS Passkey or TOTP enrollment/authentication, persistence after restart, logout, inner login and privacy page independently? Type BROWSER-PASS') -cne 'BROWSER-PASS'){throw 'Browser acceptance missing'}
& node deploy/passkey-production/admin.mjs Status "$runtimeDir\config\passkeys" 'https://desktop-0mmlokd.taild56852.ts.net';CheckNative
& node deploy/passkey-production/factor-readiness.mjs "$runtimeDir\config\passkeys\state.json";CheckNative
Get-Content -Raw deploy/privacy-live-check.php | & docker exec -i proanihome-web-1 php;CheckNative
Child '.\deploy\owner-rights-check.ps1'
if(!(Test-Path 'C:\xampp\proani-private\backups-incremental\last-scheduled-drill.json')){throw 'Scheduled-mode drill evidence missing'}
Child '.\deploy\verify-latest.ps1'
Child '.\deploy\proani.ps1' @('-Action','Audit')
& git diff HEAD --exit-code -- index.html;CheckNative
$files=@('README.md','VERSION','.gitignore','api/core/privacy.php','api/core/privacy-access.php','api/routes/books.php','api/routes/media.php','api/routes/privacy.php','assets/privacy.html','assets/privacy-page.js','deploy/compose.home.yaml','deploy/home-control.ps1','deploy/test-home-gate.ps1','deploy/home-http-test.mjs','deploy/backup-offline.ps1','deploy/privacy-notice-test.php','deploy/privacy-access-test.php','deploy/privacy-live-check.php','deploy/passkey-admin.ps1','deploy/rotate-gate.ps1','deploy/passkey-production/factor-readiness.mjs','deploy/passkey-production/totp-test.mjs','deploy/passkey-production/.dockerignore','deploy/passkey-production/Dockerfile','deploy/passkey-production/package.json','deploy/passkey-production/package-lock.json','deploy/passkey-production/entry.mjs','deploy/passkey-production/policy.mjs','deploy/passkey-production/policy-test.mjs','deploy/passkey-production/admin.mjs','deploy/passkey-production/browser.mjs','deploy/passkey-production/index.html','deploy/scheduled-drill.ps1','deploy/private-assets.ps1','deploy/asset-rights-review.ps1','deploy/owner-rights-check.ps1','deploy/final-acceptance.ps1','deploy/release-v100.ps1','docs/asset-rights-owner.csv','docs/final-home-acceptance.md','docs/multi-device-login.md')
$privatePaths=@(Import-Csv docs/asset-rights.csv|ForEach-Object {$_.path});$allowed=$files+$privatePaths
& git add -- @files;CheckNative
$staged=@(& git diff --cached --name-only);CheckNative
foreach($p in $staged){if($p -cnotin $allowed){throw "Unexpected staged path: $p"}}
$stillTracked=@(& git ls-files -- @privatePaths);CheckNative;if($stillTracked.Count){throw 'Private asset still tracked'}
& git diff --cached --check;CheckNative
$scan=@(& node deploy/secret-review.mjs);$result=$LASTEXITCODE;$scan;$json=$scan|Where-Object {$_ -match '^\s*\{.*"reviewFindings"'}|Select-Object -Last 1
if($result -ne 0 -or !$json -or ($json|ConvertFrom-Json).reviewFindings -ne 0){throw 'Secret findings require review'}
& git fetch origin --tags --prune;CheckNative
& git merge-base --is-ancestor origin/main HEAD;if($LASTEXITCODE -ne 0){throw 'Remote main diverged; use reviewed pull request'}
if(@(& git tag --list v1.0.0).Count -gt 0){throw 'v1.0.0 tag already exists'}
& git --no-pager diff --cached --stat;CheckNative
if((Read-Host 'Publish private v1.0.0 and fast-forward main (no force)? Type RELEASE') -cne 'RELEASE'){throw 'Cancelled'}
& git commit -m 'release: prepare ProAni v1.0.0 private home server';CheckNative
& git push origin feature/backend-api;CheckNative
& git push origin HEAD:refs/heads/main;CheckNative
& git tag -a v1.0.0 -m 'ProAni v1.0.0 - private home server';CheckNative
& git push origin refs/tags/v1.0.0;CheckNative
& git status --short;CheckNative
Write-Host 'PASS v1.0.0 tag pushed. Oracle and cross-server failover deferred to v1.0.1. Natural scheduled execution and third-party rights remain as documented.'
