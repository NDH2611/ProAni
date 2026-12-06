$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
function Child($script){& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $script;if($LASTEXITCODE -ne 0){throw "Failed: $script"}}
& 'C:\xampp\php\php.exe' tests/privacy65-unit.php;if($LASTEXITCODE -ne 0){throw 'Privacy regression failed'}
& 'C:\xampp\php\php.exe' deploy/privacy-notice-test.php;if($LASTEXITCODE -ne 0){throw 'Notice regression failed'}
foreach($f in @('assets/privacy-page.js','deploy/passkey-lab/server.mjs','deploy/passkey-lab/browser.mjs')){& node --check $f;if($LASTEXITCODE -ne 0){throw "Node syntax failed: $f"}}
Child '.\deploy\scheduled-backup-review.ps1'
Child '.\deploy\asset-rights-review.ps1'
& git diff --check;if($LASTEXITCODE -ne 0){throw 'Git diff failed'}
Write-Host 'PASS automated regression and read-only reviews. Pending items above are not certified. Passkey lab dependency and real browser not tested.'
