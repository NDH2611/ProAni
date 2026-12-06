param([string]$Project='C:\xampp\htdocs\ProAni',[string]$Php='C:\xampp\php\php.exe')
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $Project
function Read-Secret([string]$Prompt){
    $s=Read-Host $Prompt -AsSecureString
    $p=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
    try{[Runtime.InteropServices.Marshal]::PtrToStringBSTR($p)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p);$s.Dispose()}
}
$data=@{date=(Read-Secret 'Existing meeting date (8 digits)');hoa=(Read-Secret 'Existing PIN hoa (6 digits)');huong=(Read-Secret 'Existing PIN huong (6 digits)')}
try{
    $data | ConvertTo-Json -Compress | & $Php .\tests\auth-test.php
    if($LASTEXITCODE -eq 3){Write-Host 'BLOCKED by rate limit; retry after cooldown. Not a test regression.' -ForegroundColor Yellow;exit 3}
    if($LASTEXITCODE -ne 0){throw 'Authentication tests not fully passed.'}
}finally{$data.Clear();Remove-Variable data -ErrorAction SilentlyContinue}
