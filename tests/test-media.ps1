$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$php='C:\xampp\php\php.exe'
foreach($script in @('media-unit.php','pages-unit.php','pages-db-test.php','books-unit.php','books-db-test.php')) {
    & $php (Join-Path 'tests' $script)
    if($LASTEXITCODE -ne 0){throw "Test failed: $script"}
}
foreach($path in @('quota','file','upload')) {
    $method=if($path -eq 'upload'){'POST'}else{'GET'}
    $code=& curl.exe -s --max-time 10 -o NUL -w '%{http_code}' -X $method "http://localhost/ProAni/api/v1/media/$path"
    if($code -ne '401'){throw "Unauthorized media $path returned $code"}
    Write-Host "PASS unauthenticated media $path"
}
function Read-Secret([string]$Prompt){$s=Read-Host $Prompt -AsSecureString;$p=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s);try{[Runtime.InteropServices.Marshal]::PtrToStringBSTR($p)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p);$s.Dispose()}}
$data=@{date=(Read-Secret 'Existing meeting date (8 digits)');hoa=(Read-Secret 'Existing PIN hoa (6 digits)');huong=(Read-Secret 'Existing PIN huong (6 digits)')}
try{$data|ConvertTo-Json -Compress|& $php .\tests\media-http-test.php;$http=$LASTEXITCODE}finally{$data.Clear();Remove-Variable data -ErrorAction SilentlyContinue}
if($http -ne 0){throw 'HTTP tests not fully passed. Do not commit.'}
Write-Host 'PASS 70/70: media, page and book regression (including HTTP). Verify viewer and audio manually.' -ForegroundColor Green
