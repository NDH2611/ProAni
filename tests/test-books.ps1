$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$php='C:\xampp\php\php.exe'
function Read-Secret([string]$Prompt){$s=Read-Host $Prompt -AsSecureString;$p=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s);try{[Runtime.InteropServices.Marshal]::PtrToStringBSTR($p)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p);$s.Dispose()}}
& $php .\tests\books-unit.php; $unit=$LASTEXITCODE
& $php .\tests\books-db-test.php; $db=$LASTEXITCODE
$data=@{date=(Read-Secret 'Existing meeting date (8 digits)');hoa=(Read-Secret 'Existing PIN hoa (6 digits)');huong=(Read-Secret 'Existing PIN huong (6 digits)')}
try{$data|ConvertTo-Json -Compress|& $php .\tests\books-http-test.php;$http=$LASTEXITCODE}finally{$data.Clear();Remove-Variable data -ErrorAction SilentlyContinue}
Write-Host "Suite exit codes: validation=$unit database=$db HTTP=$http (0=PASS)"
if($unit -ne 0 -or $db -ne 0 -or $http -ne 0){throw 'Books tests not fully passed. Do not commit yet.'}
Write-Host 'Books tests passed. Verify actual save and reload in two browser profiles.' -ForegroundColor Green
