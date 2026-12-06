param([string]$Project='C:\xampp\htdocs\ProAni')
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $Project
$base='http://127.0.0.1/ProAni'
$checks=@(@('/',200),@('/api/v1/health',200),@('/api/v1/health/database',200),@('/api/v1/books/diary',401),@('/api/v1/media/quota',401),@('/api/v1/privacy/state',401),@('/.git/HEAD',403),@('/api/config/database.local.php',403),@('/api/config/auth-date.local.php',403),@('/tests/backup-tool.php',403),@('/deploy/compose.yaml',403))
$pass=0;$fail=0
foreach($c in $checks){$code=& curl.exe -sS --max-time 10 -o NUL -w '%{http_code}' ($base+$c[0]); if($LASTEXITCODE -eq 0 -and "$code" -eq "$($c[1])"){Write-Host "PASS $($c[0])";$pass++}else{Write-Host "FAIL $($c[0]) expected $($c[1]) got $code";$fail++}}
Write-Host "TOTAL: $pass/$($checks.Count) PASS; $fail FAIL"
if($fail){exit 1}
