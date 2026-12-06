param([string]$Project='C:\xampp\htdocs\ProAni',[string]$Php='C:\xampp\php\php.exe')
$ErrorActionPreference='Stop';Set-Location -LiteralPath $Project
Write-Host '===== READ-ONLY HASH BENCHMARK =====' -ForegroundColor Cyan
& $Php .\tests\performance-benchmark.php
if($LASTEXITCODE -ne 0){throw 'Performance benchmark failed.'}
Write-Host '===== AUTHENTICATION HTTP REGRESSION AND TIMINGS =====' -ForegroundColor Cyan
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\test-auth.ps1 -Project $Project -Php $Php
if($LASTEXITCODE -eq 3){Write-Host 'BLOCKED by existing login rate limit. No regression conclusion.' -ForegroundColor Yellow;exit 3}
if($LASTEXITCODE -ne 0){throw 'Authentication tests failed.'}
Write-Host 'Authentication regression: PASS. See hash engine and durations above.' -ForegroundColor Green
