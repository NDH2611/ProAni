param([string]$Project = 'C:\xampp\htdocs\ProAni', [string]$Php = 'C:\xampp\php\php.exe')
$ErrorActionPreference = 'Stop'
# Native PHP deliberately exits nonzero in synthetic exception tests.
$PSNativeCommandUseErrorActionPreference = $false
$base = 'http://localhost/ProAni'
$results = [System.Collections.Generic.List[object]]::new()
function Add-Test([string]$Name, [bool]$Ok) {
    $results.Add([pscustomobject]@{Test=$Name;Result=if($Ok){'PASS'}else{'FAIL'}})
}
Push-Location -LiteralPath $Project
try {
    foreach ($file in Get-ChildItem -Path .\api,.\tests -Recurse -File -Filter *.php) {
        # Do not print credentials even if the private config has a syntax error.
        & $Php -l $file.FullName 2>$null | Out-Null
        Add-Test "PHP syntax: $($file.Name)" ($LASTEXITCODE -eq 0)
    }
    foreach ($port in @(80,3306)) {
        Add-Test "TCP $port" (Test-NetConnection 127.0.0.1 -Port $port -InformationLevel Quiet -WarningAction SilentlyContinue)
    }
    $tests = @(
        @('GET','/',200), @('GET','/api/v1/health',200), @('GET','/api/v1/health/database',200),
        @('POST','/api/v1/health',405), @('DELETE','/api/v1/health',405), @('POST','/api/v1/health/database',405),
        @('GET','/api/v1/unknown',404), @('GET','/api/health.php',404),
        @('GET','/api/core/router.php',403), @('GET','/api/core/database.php',403),
        @('GET','/api/core/error-handler.php',403), @('GET','/api/routes/health.php',403),
        @('GET','/api/config/database.example.php',403), @('GET','/api/config/database.local.php',403),
        @('GET','/database/001_init.sql',403), @('GET','/tests/error-handler-test.php',403),
        @('GET','/tests/test-foundation.ps1',403), @('GET','/.git/config',403), @('GET','/.gitignore',403),
        @('GET','/project_guide.pdf',403), @('GET','/recipients/',403)
    )
    foreach ($t in $tests) {
        $status = curl.exe -s --max-time 5 -o NUL -w '%{http_code}' -X $t[0] "$base$($t[1])"
        Add-Test "$($t[0]) $($t[1]) [$status/$($t[2])]" ($LASTEXITCODE -eq 0 -and "$status" -eq "$($t[2])")
    }
    foreach ($path in @('/api/v1/health','/api/v1/health/database')) {
        $checks = [ordered]@{'JSON healthy'=$false;'Content-Type JSON'=$false;'No-store'=$false;'Nosniff'=$false;'No PHP version'=$false;'No Apache version'=$false}
        try {
            $res = Invoke-WebRequest -Uri "$base$path" -UseBasicParsing -TimeoutSec 5
            $json = $res.Content | ConvertFrom-Json
            $checks['JSON healthy'] = $json.success -eq $true -and $json.data.status -eq 'healthy'
            $checks['Content-Type JSON'] = "$($res.Headers['Content-Type'])" -match 'application/json'
            $checks['No-store'] = "$($res.Headers['Cache-Control'])" -match 'no-store'
            $checks['Nosniff'] = "$($res.Headers['X-Content-Type-Options'])" -eq 'nosniff'
            $checks['No PHP version'] = -not $res.Headers['X-Powered-By']
            $checks['No Apache version'] = "$($res.Headers['Server'])" -eq 'Apache'
        } catch {}
        foreach ($key in $checks.Keys) { Add-Test "$key : $path" $checks[$key] }
    }
    foreach ($mode in @('exception','warning')) {
        # Redirect stderr via cmd? PHP log_errors writes to stderr on CLI; use a temp file instead.
        $err = [IO.Path]::GetTempFileName()
        try {
            $raw = (& $Php -d "error_log=$err" .\tests\error-handler-test.php $mode | Out-String).Trim()
            $code = $LASTEXITCODE
            $ok = $false
            try { $j = $raw | ConvertFrom-Json -ErrorAction Stop; $ok = $code -ne 0 -and $j.success -eq $false -and $j.message -eq 'Internal server error' -and $raw -notmatch 'Synthetic' } catch {}
            Add-Test "Safe CLI error: $mode" $ok
        } finally { Remove-Item -LiteralPath $err -Force -ErrorAction SilentlyContinue }
    }
    $probeName = 'audit_' + [Guid]::NewGuid().ToString('N') + '.php'
    $probePath = Join-Path $Project $probeName
    $body = [IO.Path]::GetTempFileName()
    $probe = @'
<?php
if (!in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1','::1'], true)) { http_response_code(403); exit; }
require __DIR__ . '/api/core/error-handler.php';
registerErrorHandling();
echo 'Synthetic partial output';
throw new RuntimeException('Synthetic private error');
'@
    try {
        [IO.File]::WriteAllText($probePath,$probe,[Text.UTF8Encoding]::new($false))
        $status = curl.exe -s --max-time 5 -o $body -w '%{http_code}' "$base/$probeName"
        Add-Test 'HTTP exception returns 500' ($LASTEXITCODE -eq 0 -and "$status" -eq '500')
        $raw = [IO.File]::ReadAllText($body)
        $ok = $false
        try { $j = $raw | ConvertFrom-Json -ErrorAction Stop; $ok = $j.success -eq $false -and $j.message -eq 'Internal server error' -and $raw -notmatch 'Synthetic|htdocs|Fatal error' } catch {}
        Add-Test 'HTTP 500 safe JSON' $ok
    } finally {
        Remove-Item -LiteralPath $probePath,$body -Force -ErrorAction SilentlyContinue
    }
    Add-Test 'Temporary HTTP probe removed' (!(Test-Path -LiteralPath $probePath))
    $raw = (& $Php .\tests\database-test.php | Out-String).Trim()
    $db = $null
    try { $db = $raw | ConvertFrom-Json -ErrorAction Stop } catch {}
    foreach ($key in @('database','account','prepared','least_privilege')) { Add-Test "PDO: $key" ($null -ne $db -and $db.$key -eq $true) }
    foreach ($path in @('api/config/database.local.php','assets/js/config.local.js')) {
        git check-ignore -q -- $path
        Add-Test "Git ignores $path" ($LASTEXITCODE -eq 0)
    }
    $private = @(git ls-files -- api/config/database.local.php assets/js/config.local.js recipients/ storage/ project_guide.pdf .env .env.local)
    Add-Test 'No specified private files tracked' ($private.Count -eq 0)
    git --no-pager diff --check
    Add-Test 'Git whitespace check' ($LASTEXITCODE -eq 0)
    Write-Host "`n===== FINAL RESULTS =====" -ForegroundColor Cyan
    $results | Format-Table -AutoSize
    $passed = @($results | Where-Object Result -eq 'PASS').Count
    $failed = $results.Count - $passed
    Write-Host "Passed: $passed/$($results.Count)"
    Write-Host "Failed: $failed" -ForegroundColor $(if($failed -eq 0){'Green'}else{'Red'})
    git --no-pager status --short
    if ($failed -gt 0) { Write-Warning 'Do not commit yet; report FAIL rows.' }
} finally { Pop-Location }
