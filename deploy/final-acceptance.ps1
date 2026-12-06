param([switch]$ScheduledTest)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
function Child($script){& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $script;if($LASTEXITCODE -ne 0){throw "Failed: $script"}}
Child '.\deploy\stage7h-check.ps1'
Child '.\deploy\verify-latest.ps1'
if($ScheduledTest){
 $task='ProAni-Incremental-Offline-Backup';$root='C:\xampp\proani-private\backups-incremental'
 $ts='C:\Program Files\Tailscale\tailscale.exe'
 $status=(& $ts funnel status|Out-String).Trim();if($LASTEXITCODE -ne 0 -or $status -ne 'No serve config'){throw 'Stop Funnel first'}
 $running=@(docker ps --filter 'label=com.docker.compose.project=proanihome' --format '{{.Names}}');if($LASTEXITCODE -ne 0 -or $running.Count){throw 'Stop home project first; keep Docker Desktop open'}
 if(Get-Process httpd -ErrorAction SilentlyContinue){throw 'Stop Apache first'}
 $stamp=Join-Path $root 'last-success.txt'
 if(Test-Path $stamp){$age=([datetime]::UtcNow-[datetimeoffset]::Parse((Get-Content $stamp -Raw)).UtcDateTime).TotalDays;if($age -lt 7){Write-Host ('PENDING: next eligible backup in {0:N1} days; no schedule or stamp changed' -f (7-$age));return}}
 $before=Get-ScheduledTaskInfo -TaskName $task
 Start-ScheduledTask -TaskName $task
 $deadline=(Get-Date).AddMinutes(3)
 do{Start-Sleep -Seconds 3;$state=(Get-ScheduledTask -TaskName $task).State;$info=Get-ScheduledTaskInfo -TaskName $task}while((Get-Date) -lt $deadline -and ($state -eq 'Running' -or $info.LastRunTime -le $before.LastRunTime))
 Child '.\deploy\scheduled-backup-review.ps1'
 Write-Host 'Manual task trigger only; unattended execution still requires a natural scheduled run.'
}
Write-Host 'Technical checks completed; browser and rights acceptance remain separate.'
