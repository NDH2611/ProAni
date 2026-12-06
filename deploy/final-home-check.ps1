param([switch]$Recovery)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$php='C:\xampp\php\php.exe'
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\release-check.ps1 -Live
if($LASTEXITCODE -ne 0){throw 'Regression failed'}
& $php deploy/quota-review.php
if($LASTEXITCODE -ne 0){throw 'Quota review required'}
$task=Get-ScheduledTask -TaskName 'ProAni-Incremental-Offline-Backup' -ErrorAction Stop
$info=Get-ScheduledTaskInfo -TaskName $task.TaskName
if(!$task.Settings.RunOnlyIfIdle -or $task.Settings.WakeToRun -or $task.Settings.AllowStartIfOnBatteries -or !$task.Settings.StopIfGoingOnBatteries){throw 'Unexpected scheduler power or idle settings'}
if($task.State -eq 'Disabled'){throw 'Backup task disabled'}
$task.Actions|ForEach-Object {if($_.Arguments -notmatch '-Runtime Docker -Scheduled'){throw 'Unexpected backup task target'}}
$info|Select-Object LastRunTime,LastTaskResult,NextRunTime|Format-List
Write-Host 'PASS scheduler configuration; automatic execution not certified'
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\verify-latest.ps1
if($LASTEXITCODE -ne 0){throw 'Backup verification failed'}
if($Recovery){& powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\recovery-drill.ps1;if($LASTEXITCODE -ne 0){throw 'Recovery failed'}}
& node deploy/secret-review.mjs
if($LASTEXITCODE -eq 1){throw 'Secret scan incomplete'}
if($LASTEXITCODE -eq 2){Write-Warning 'Git findings require manual review; do not publish or merge until resolved'}else{Write-Host 'No matches in scanned text; manual review still required'}
Write-Host 'DONE technical checks; Passkey, licensing, legal review and scheduled execution are NOT certified.'
