$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$php='C:\xampp\php\php.exe';$passed=0
foreach($test in @('security67-unit.php','security64-unit.php','privacy65-unit.php','media-unit.php','lifecycle66-unit.php')){
 & $php (Join-Path $PSScriptRoot $test);if($LASTEXITCODE -ne 0){throw "Failed: $test"};$passed++
}
foreach($path in @('/','/api/v1/health/database','/api/v1/privacy/state','/tests/security67-unit.php','/api/core/security-log.php')){
 $expected=if($path -eq '/api/v1/privacy/state'){401}elseif($path -like '/tests/*' -or $path -like '/api/core/*'){403}else{200}
 $code=& curl.exe -sS --max-time 15 -o NUL -w '%{http_code}' ('http://localhost/ProAni'+$path)
 if($LASTEXITCODE -ne 0 -or $code -ne [string]$expected){throw "HTTP failed: $path ($code)"};Write-Host "PASS $path ($code)";$passed++
}
Write-Host "TOTAL: $passed/10 PASS" -ForegroundColor Green
