# Read-only: registration is not proof that a backup ran unattended.
$ErrorActionPreference='Stop'
$root='C:\xampp\proani-private\backups-incremental';$task=Get-ScheduledTask -TaskName 'ProAni-Incremental-Offline-Backup' -ErrorAction Stop
$info=Get-ScheduledTaskInfo -TaskName $task.TaskName
if($task.State -eq 'Disabled' -or !$task.Settings.RunOnlyIfIdle -or $task.Settings.WakeToRun -or $task.Settings.AllowStartIfOnBatteries -or !$task.Settings.StopIfGoingOnBatteries){throw 'Scheduler settings unsafe'}
if(@($task.Actions).Count -ne 1 -or $task.Actions[0].Arguments -notmatch '-Runtime Docker -Scheduled'){throw 'Unexpected scheduler action'}
$info|Select-Object LastRunTime,LastTaskResult,NextRunTime|Format-List
$path=Join-Path $root 'last-scheduled-success.json'
if(!(Test-Path -LiteralPath $path)){Write-Host 'PENDING no scheduled success evidence; task registration alone is not success';return}
$e=Get-Content -LiteralPath $path -Raw|ConvertFrom-Json
if($e.runtime -ne 'Docker' -or $e.snapshot -notmatch '^snapshot-\d{8}-\d{6}-[a-f0-9]{8}$'){throw 'Invalid scheduled evidence'}
$completed=[datetimeoffset]::Parse($e.completedUtc)
if(!(Test-Path -LiteralPath (Join-Path (Join-Path $root $e.snapshot) 'verified.txt'))){throw 'Scheduled snapshot missing verified marker'}
if($info.LastTaskResult -ne 0 -or $completed.UtcDateTime -lt $info.LastRunTime.ToUniversalTime() -or $completed.UtcDateTime -gt [datetime]::UtcNow.AddMinutes(1)){Write-Host 'REVIEW scheduled success marker exists but latest task run not matched';return}
Write-Host 'PASS scheduled-mode backup evidence matches most recent successful task run (not proof that it was unattended)'
