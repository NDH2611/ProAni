$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$php='C:\xampp\php\php.exe'
& $php .\tests\pages-unit.php
if($LASTEXITCODE -ne 0){throw 'Page merge tests failed.'}
& $php .\tests\pages-db-test.php
if($LASTEXITCODE -ne 0){throw 'Page DB tests failed.'}
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\test-books.ps1
if($LASTEXITCODE -ne 0){throw 'Books regression failed.'}
Write-Host 'PASS page merge and Stage 4 regression. Verify two browser profiles.' -ForegroundColor Green
