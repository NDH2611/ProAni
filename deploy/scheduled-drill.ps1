$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$root='C:\xampp\proani-private\backups-incremental';$prod='ProAni-Incremental-Offline-Backup';$name='ProAni-Backup-Drill-'+[guid]::NewGuid().ToString('N').Substring(0,10)
$ts='C:\Program Files\Tailscale\tailscale.exe';$s=(& $ts funnel status|Out-String).Trim();if($LASTEXITCODE -ne 0 -or $s -ne 'No serve config'){throw 'Stop Funnel first'}
if(Get-Process httpd -ErrorAction SilentlyContinue){throw 'Stop XAMPP Apache first'}
$running=@(& docker ps --filter 'label=com.docker.compose.project=proanihome' --format '{{.Names}}');if($LASTEXITCODE -ne 0 -or $running.Count){throw 'Stop ProAni containers; keep Docker Desktop open'}
if((Get-ScheduledTask -TaskName $prod).State -eq 'Running'){throw 'Production backup already running'}
Add-Type -AssemblyName System.Windows.Forms
if([Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus -ne 'Online'){throw 'Connect AC power before drill'}
$original=Get-ScheduledTask -TaskName $prod
if($original.State -eq 'Disabled' -or !$original.Settings.RunOnlyIfIdle -or $original.Settings.WakeToRun -or $original.Settings.AllowStartIfOnBatteries -or !$original.Settings.StopIfGoingOnBatteries){throw 'Production scheduler settings require review'}
if((Read-Host 'Create one verified backup via a temporary on-demand task? Type DRILL') -cne 'DRILL'){throw 'Cancelled'}
$script=Join-Path $PSScriptRoot 'backup-offline.ps1';$action=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "'+$script+'" -Runtime Docker -Scheduled -RunNow -ScheduledDrill')
$settings=New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 4)
# No trigger: this tests Task Scheduler execution on demand, not idle scheduling.
$marker=Join-Path $root 'last-scheduled-drill.json';$start=[datetime]::UtcNow;$registered=$false
try{
 Register-ScheduledTask -TaskName $name -Action $action -Principal $original.Principal -Settings $settings|Out-Null;$registered=$true
 Start-ScheduledTask -TaskName $name
 $deadline=(Get-Date).AddMinutes(15)
 do{Start-Sleep -Seconds 3;$task=Get-ScheduledTask -TaskName $name;$info=Get-ScheduledTaskInfo -TaskName $name;if((Get-Date) -gt $deadline){throw 'Drill still pending or running; inspect task, do not interrupt backup'}}while($task.State -eq 'Running' -or $info.LastRunTime.ToUniversalTime() -lt $start.AddSeconds(-2))
 if($info.LastTaskResult -ne 0 -or !(Test-Path $marker)){throw 'Task did not produce successful backup evidence'}
 $record=Get-Content $marker -Raw|ConvertFrom-Json;if($record.kind -ne 'manual-task-drill' -or $record.runtime -ne 'Docker' -or $record.snapshot -notmatch '^snapshot-\d{8}-\d{6}-[a-f0-9]{8}$' -or ([datetimeoffset]::Parse($record.completedUtc)).UtcDateTime -lt $start){throw 'Stale or invalid drill evidence'}
 if(!(Test-Path (Join-Path (Join-Path $root $record.snapshot) 'verified.txt'))){throw 'Verified snapshot missing'}
 & powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\verify-latest.ps1;if($LASTEXITCODE -ne 0){throw 'Snapshot verification failed'}
 Write-Host 'PASS Task Scheduler executed real backup on demand; natural idle-triggered run remains pending.'
}finally{if($registered){$task=Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue;if($task -and $task.State -eq 'Running'){Write-Warning "Drill still running: $name; no future trigger configured. Remove only after completion."}else{Unregister-ScheduledTask -TaskName $name -Confirm:$false -ErrorAction SilentlyContinue}}}
