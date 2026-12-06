$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$php='C:\xampp\php\php.exe'
function Read-Secret([string]$Prompt){$s=Read-Host $Prompt -AsSecureString;$p=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s);try{[Runtime.InteropServices.Marshal]::PtrToStringBSTR($p)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p);$s.Dispose()}}
$data=@{date=(Read-Secret 'Existing meeting date (8 digits)');hoa=(Read-Secret 'Existing PIN hoa (6 digits)');huong=(Read-Secret 'Existing PIN huong (6 digits)')}
try{$data|ConvertTo-Json -Compress|& $php .\tests\privacy-http-test.php;$http=$LASTEXITCODE}finally{$data.Clear();Remove-Variable data -ErrorAction SilentlyContinue}
if($http -ne 0){throw 'Privacy HTTP failed. Do not commit.'}
Write-Host 'PASS 12/12 privacy HTTP' -ForegroundColor Green
