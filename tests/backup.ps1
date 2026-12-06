param([ValidateSet('create','verify','extract')][string]$Mode='create',[Parameter(Mandatory=$true)][string]$Source,[string]$Destination='')
$ErrorActionPreference='Stop'
if($Mode -eq 'create' -and (Get-Process httpd -ErrorAction SilentlyContinue)){throw 'Stop Apache in XAMPP first; leave MySQL running. Close other database writers.'}
if($Mode -eq 'extract' -and !$Destination){throw 'Specify a new recovery directory with -Destination.'}
$secure=Read-Host 'Backup passphrase (at least 16 ASCII characters, keep offline)' -AsSecureString
$b=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try{$pass=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($b);if($pass -notmatch '^[!-~]{16,128}$'){throw 'Use 16-128 printable ASCII characters without spaces.'};$php='C:\xampp\php\php.exe';$pass | & $php (Join-Path $PSScriptRoot 'backup-tool.php') $Mode $Source $Destination;if($LASTEXITCODE -ne 0){throw 'Backup operation failed.'}}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b);$pass=$null;$secure.Dispose()}
