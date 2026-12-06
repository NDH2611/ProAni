param([Parameter(Mandatory=$true)][string]$Source)
$ErrorActionPreference='Stop'
$one=Read-Host 'Existing backup passphrase' -AsSecureString
$two=Read-Host 'MariaDB root password (Enter if empty)' -AsSecureString
$a=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($one);$b=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($two)
try{
 $p=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($a);$r=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($b)
 @($p,$r) | & 'C:\xampp\php\php.exe' (Join-Path $PSScriptRoot 'restore-db-drill.php') $Source
 if($LASTEXITCODE -ne 0){throw 'Restore DB drill failed.'}
}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($a);[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b);$p=$null;$r=$null;$one.Dispose();$two.Dispose()}
