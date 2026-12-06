param([Parameter(Mandatory=$true)][string]$Source)
$ErrorActionPreference='Stop'
$secure=Read-Host 'Existing backup passphrase' -AsSecureString
$b=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try{$pass=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($b);$pass | & 'C:\xampp\php\php.exe' (Join-Path $PSScriptRoot 'recovery-audit.php') $Source;if($LASTEXITCODE -ne 0){throw 'Recovery audit failed.'}}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b);$pass=$null;$secure.Dispose()}
