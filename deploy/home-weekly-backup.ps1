param([switch]$Configure,[switch]$RunNow,[switch]$Disable)
$ErrorActionPreference='Stop'
$project='C:\xampp\htdocs\ProAni';$root='C:\xampp\proani-private\backups';$task='ProAni-Weekly-Offline-Backup';$php='C:\xampp\php\php.exe'
$credential=Join-Path $root 'weekly-passphrase.dpapi';$stamp=Join-Path $root 'last-success.txt'
if($Disable){Unregister-ScheduledTask -TaskName $task -Confirm:$false -ErrorAction SilentlyContinue;return}
if($Configure){
 New-Item -ItemType Directory -Path $root -Force | Out-Null
 # Restrict backup directory to current user, SYSTEM and administrators.
 $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 & icacls.exe $root /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' | Out-Null
 if($LASTEXITCODE -ne 0){throw 'Cannot protect backup directory'}
 $secret=Read-Host 'Backup passphrase (16-128 ASCII characters, no spaces; keep offline)' -AsSecureString
 $b=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
 try{if([Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) -notmatch '^[!-~]{16,128}$'){throw 'Invalid passphrase'}}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b)}
 $secret | ConvertFrom-SecureString | Set-Content -LiteralPath $credential -Encoding ASCII
 $secret.Dispose()
 $action=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "'+$PSCommandPath+'"')
 # Daily eligibility check; actual backup at most once per seven days.
 $trigger=New-ScheduledTaskTrigger -Daily -At 7pm
 $settings=New-ScheduledTaskSettingsSet -RunOnlyIfIdle -IdleDuration (New-TimeSpan -Minutes 10) -IdleWaitTimeout (New-TimeSpan -Hours 2) -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 4)
 $principal=New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
 Register-ScheduledTask -TaskName $task -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
 Write-Host 'PASS schedule registered; default battery restrictions, no wake; offline only.';return
}
if(!(Test-Path -LiteralPath $credential)){throw 'Configure first'}
if(!$RunNow -and (Test-Path -LiteralPath $stamp) -and ((Get-Date).ToUniversalTime()-[datetime]::Parse((Get-Content -LiteralPath $stamp -Raw))).TotalDays -lt 7){return}
# Never interrupt active server. Offline snapshot requires no other writers.
if(Get-Process httpd -ErrorAction SilentlyContinue){Write-Host 'SKIP Apache running';return}
if(!(Test-NetConnection 127.0.0.1 -Port 3306 -InformationLevel Quiet -WarningAction SilentlyContinue)){Write-Host 'SKIP MariaDB not running';return}
$lock=$null;$b=[IntPtr]::Zero;$secret=$null
try{
 $lock=[IO.File]::Open((Join-Path $root 'weekly.lock'),'OpenOrCreate','ReadWrite','None')
 $secret=(Get-Content -LiteralPath $credential -Raw).Trim() | ConvertTo-SecureString
 $b=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
 $pass=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($b)
 $dest=Join-Path $root ('snapshot-'+(Get-Date -Format yyyyMMdd-HHmmss)+'-'+[guid]::NewGuid().ToString('N').Substring(0,8))
 [Diagnostics.Process]::GetCurrentProcess().PriorityClass='BelowNormal'
 $pass | & $php (Join-Path $project 'tests\backup-tool.php') create $dest
 if($LASTEXITCODE -ne 0){throw 'Backup failed; previous backups retained'}
 (Get-Date).ToUniversalTime().ToString('o') | Set-Content -LiteralPath $stamp -Encoding ASCII
 Write-Host 'PASS encrypted snapshot created and verified by backup tool'
}finally{if($b -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b)};if($secret){$secret.Dispose()};$pass=$null;if($lock){$lock.Dispose()}}
