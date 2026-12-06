# Read-only authentication of all entries in newest completed incremental backup.
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$root='C:\xampp\proani-private\backups-incremental'
$credential=Join-Path $root 'passphrase.dpapi'
if(!(Test-Path -LiteralPath $credential)){throw 'ConfigureBackup first'}
$lock=[IO.File]::Open((Join-Path $root 'weekly.lock'),'OpenOrCreate','ReadWrite','None')
$secret=$null;$ptr=[IntPtr]::Zero;$pass=$null
try{
 $latest=Get-ChildItem -LiteralPath $root -Directory -Filter 'snapshot-*'|Where-Object {Test-Path (Join-Path $_.FullName 'verified.txt')}|Sort-Object Name -Descending|Select-Object -First 1
 if(!$latest){throw 'No completed incremental backup'}
 $secret=(Get-Content -LiteralPath $credential -Raw).Trim()|ConvertTo-SecureString
 $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret);$pass=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
 $pass|& 'C:\xampp\php\php.exe' tests/backup-tool.php verify $latest.FullName
 if($LASTEXITCODE -ne 0){throw 'Snapshot verification failed'}
 Write-Host 'PASS newest completed snapshot authenticated; database restore not tested by this command'
}finally{if($ptr -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)};if($secret){$secret.Dispose()};$pass=$null;$lock.Dispose()}
