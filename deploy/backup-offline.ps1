param([ValidateSet('Xampp','Docker')][string]$Runtime='Xampp',[switch]$Configure,[switch]$Disable,[switch]$RunNow,[switch]$Scheduled,[switch]$ScheduledDrill)
$ErrorActionPreference='Stop'
if($ScheduledDrill -and (!$Scheduled -or !$RunNow -or $Runtime -ne 'Docker')){throw 'Invalid scheduled drill mode'}
$project=Split-Path $PSScriptRoot;$root='C:\xampp\proani-private\backups-incremental';$runtimeDir='C:\xampp\proani-private\home-runtime';$task='ProAni-Incremental-Offline-Backup';$php='C:\xampp\php\php.exe'
Set-Location -LiteralPath $project
$credential=Join-Path $root 'passphrase.dpapi';$stamp=Join-Path $root 'last-success.txt'
if($Disable){Unregister-ScheduledTask -TaskName $task -Confirm:$false -ErrorAction SilentlyContinue;return}
if($Configure){
 New-Item -ItemType Directory -Path $root -Force|Out-Null
 $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 & icacls.exe $root /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F'|Out-Null;if($LASTEXITCODE -ne 0){throw 'ACL failed'}
 if(!(Test-Path $credential)){
 $secret=Read-Host 'Backup passphrase (16-128 printable ASCII characters, no spaces; retain offline)' -AsSecureString
 $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
 try{if([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) -notmatch '^[!-~]{16,128}$'){throw 'Invalid passphrase'}}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
 $secret|ConvertFrom-SecureString|Set-Content -LiteralPath $credential -Encoding ASCII;$secret.Dispose()
 }else{Write-Host 'Existing DPAPI passphrase retained; not changed'}
 $action=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "'+$PSCommandPath+'" -Runtime '+$Runtime+' -Scheduled')
 $trigger=New-ScheduledTaskTrigger -Daily -At 7pm
 $settings=New-ScheduledTaskSettingsSet -RunOnlyIfIdle -IdleDuration (New-TimeSpan -Minutes 10) -IdleWaitTimeout (New-TimeSpan -Hours 2) -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 4)
 $principal=New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
 Register-ScheduledTask -TaskName $task -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force|Out-Null
 Write-Host 'PASS schedule configured; offline only, no wake, default AC restrictions';return
}
if(!(Test-Path $credential)){throw 'Configure backup first'}
if(!$RunNow -and (Test-Path $stamp) -and ((Get-Date).ToUniversalTime()-[datetime]::Parse((Get-Content $stamp -Raw))).TotalDays -lt 7){return}
if(Get-Process httpd -ErrorAction SilentlyContinue){Write-Host 'SKIP Apache running';return}
if($Runtime -eq 'Xampp' -and (Test-Path $runtimeDir)){throw 'Home runtime exists; XAMPP may be stale. Use Docker backup after confirming authoritative source.'}
if($Runtime -eq 'Xampp' -and !(Test-NetConnection 127.0.0.1 -Port 3306 -InformationLevel Quiet -WarningAction SilentlyContinue)){Write-Host 'SKIP database stopped';return}
$oldP=$env:PROANI_PRIVATE_DIR;$oldC=$env:PROANI_CONFIG_DIR;$lock=$null;$ptr=[IntPtr]::Zero;$secret=$null;$operationLock=$null;$startedDb=$false;$dc=$null
try{
 if($Scheduled -and $Runtime -eq 'Docker'){
  if(!(Test-Path (Join-Path $runtimeDir 'ready.txt'))){throw 'Home runtime not imported'}
  try{$operationLock=[IO.File]::Open((Join-Path $runtimeDir 'operations.lock'),'OpenOrCreate','ReadWrite','None')}catch [IO.IOException]{Write-Host 'SKIP operations busy';return}
 }
 $lock=[IO.File]::Open((Join-Path $root 'weekly.lock'),'OpenOrCreate','ReadWrite','None')
 $secret=(Get-Content $credential -Raw).Trim()|ConvertTo-SecureString;$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret);$pass=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
 $previous=Get-ChildItem -LiteralPath $root -Directory -Filter 'snapshot-*'|Where-Object {Test-Path (Join-Path $_.FullName 'verified.txt')}|Sort-Object Name -Descending|Select-Object -First 1
 $name='snapshot-'+(Get-Date -Format yyyyMMdd-HHmmss)+'-'+[guid]::NewGuid().ToString('N').Substring(0,8);$dest=Join-Path $root $name
 [Diagnostics.Process]::GetCurrentProcess().PriorityClass='BelowNormal'
 if($Runtime -eq 'Xampp'){$arguments=@('deploy/incremental-backup.php',$dest);if($previous){$arguments+=$previous.FullName};$pass|& $php @arguments;if($LASTEXITCODE -ne 0){throw 'Backup failed'}}
 else{
  if(!(Test-Path (Join-Path $runtimeDir 'ready.txt'))){throw 'Home runtime not imported'}
  if(!(Get-Process 'Docker Desktop' -ErrorAction SilentlyContinue)){Write-Host 'SKIP Docker Desktop stopped';return}
  $env:PROANI_PRIVATE_DIR=($runtimeDir+'\private').Replace('\','/');$env:PROANI_CONFIG_DIR=($runtimeDir+'\config').Replace('\','/')
  $dc=@('compose','-p','proanihome','-f','deploy/compose.yaml','-f','deploy/compose.home.yaml')
  $running=@(& docker @dc ps --status running --services);if($LASTEXITCODE -ne 0){throw 'Docker status failed'}
  if($running -contains 'web' -or $running -contains 'gate'){Write-Host 'SKIP website running';return}
  if($running -notcontains 'db'){
   if(!$Scheduled){Write-Host 'SKIP database stopped';return}
   $startedDb=$true
   & docker @dc up -d --no-deps --wait --wait-timeout 180 db;if($LASTEXITCODE -ne 0){throw 'Scheduled database start failed'}
  }
  $mounts=@('-v',($root+':/backup'),'-v',((Join-Path $project 'tests/backup-tool.php')+':/srv/xampp/htdocs/ProAni/tests/backup-tool.php:ro'),'-v',((Join-Path $project 'deploy/incremental-backup.php')+':/srv/xampp/htdocs/ProAni/deploy/incremental-backup.php:ro'))
  $arguments=@('/srv/xampp/htdocs/ProAni/deploy/incremental-backup.php',('/backup/'+$name));if($previous){$arguments+=('/backup/'+$previous.Name)}
  $pass|& docker @dc run --rm --no-deps -T --entrypoint php @mounts web @arguments;if($LASTEXITCODE -ne 0){throw 'Docker backup failed'}
 }
 if(!(Test-Path (Join-Path $dest 'verified.txt'))){throw 'No verified marker'}
 (Get-Date).ToUniversalTime().ToString('o')|Set-Content -LiteralPath $stamp -Encoding ASCII
 if($Scheduled){
  $evidence=Join-Path $root $(if($ScheduledDrill){'last-scheduled-drill.json'}else{'last-scheduled-success.json'})
  $temporary=$evidence+'.'+[guid]::NewGuid().ToString('N')+'.tmp'
  try{
   $record=[ordered]@{snapshot=$name;completedUtc=(Get-Date).ToUniversalTime().ToString('o');runtime=$Runtime;kind=$(if($ScheduledDrill){'manual-task-drill'}else{'scheduled-mode'})}
   [IO.File]::WriteAllText($temporary,($record|ConvertTo-Json -Compress),[Text.UTF8Encoding]::new($false))
   Move-Item -LiteralPath $temporary -Destination $evidence -Force
  }finally{if(Test-Path -LiteralPath $temporary){Remove-Item -LiteralPath $temporary -Force}}
 }
 Write-Host 'PASS verified incremental snapshot; old snapshots retained'
}finally{try{if($startedDb){& docker @dc stop db;if($LASTEXITCODE -ne 0){throw 'Scheduled database stop failed'}}}finally{$env:PROANI_PRIVATE_DIR=$oldP;$env:PROANI_CONFIG_DIR=$oldC;if($ptr -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)};if($secret){$secret.Dispose()};$pass=$null;if($lock){$lock.Dispose()};if($operationLock){$operationLock.Dispose()}}}
