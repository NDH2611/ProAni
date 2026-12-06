param([Parameter(Mandatory=$true)][ValidateSet('Start','Stop','Status','Backup','ConfigureBackup','Benchmark','Audit')][string]$Action,[switch]$Public)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$runtimeDir='C:\xampp\proani-private\home-runtime';$back='C:\xampp\proani-private\backups-incremental';$ts='C:\Program Files\Tailscale\tailscale.exe'
if(!(Test-Path "$runtimeDir\ready.txt")){throw 'Existing imported home runtime required'}
$env:PROANI_PRIVATE_DIR=($runtimeDir+'\private').Replace('\','/');$env:PROANI_CONFIG_DIR=($runtimeDir+'\config').Replace('\','/')
$dc=@('compose','-p','proanihome','-f','deploy/compose.yaml','-f','deploy/compose.home.yaml')
function DC { & docker @dc @args;if($LASTEXITCODE -ne 0){throw 'Docker command failed'} }
function TS { & $ts @args;if($LASTEXITCODE -ne 0){throw 'Tailscale command failed'} }
function Child($script,$arguments){ & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $script @arguments;if($LASTEXITCODE -ne 0){throw "Failed: $script"} }
function Guest { $c=& curl.exe -s --max-time 10 -o NUL -w '%{http_code}' http://127.0.0.1:18081/ProAni/;if($LASTEXITCODE -ne 0 -or $c -ne '401'){throw 'Guest gate check failed'};Write-Host 'PASS local guest denied' }
function FunnelOff {
 $s=(TS funnel status|Out-String).Trim();if($s -match '^No serve config\s*$'){return}
 # Refuse to change another service or multiple mappings.
 $maps=@($s -split '\r?\n'|Where-Object {$_ -match 'proxy|tcp://|path |text:'});
 if($maps.Count -ne 1 -or $maps[0] -notmatch '^\s*\|--\s*/\s+proxy\s+http://127\.0\.0\.1:18081/?\s*$'){throw 'Unexpected Funnel configuration; inspect manually'}
 TS funnel --https=443 http://127.0.0.1:18081 off
 if((TS funnel status|Out-String).Trim() -notmatch '^No serve config\s*$'){throw 'Funnel shutdown not verified'}
}
function DockerReady { & docker info --format '{{.ServerVersion}}';if($LASTEXITCODE -ne 0){throw 'Open Docker Desktop first'} }
function Offline {if(Get-Process httpd -ErrorAction SilentlyContinue){throw 'Stop XAMPP Apache; Docker is authoritative'}}
function BackupNow {
 if(!(Test-Path "$back\passphrase.dpapi")){throw 'ConfigureBackup first'}
 Offline; DockerReady; FunnelOff
 $before=if(Test-Path "$back\last-success.txt"){Get-Content "$back\last-success.txt" -Raw}else{''}
 DC stop gate web; DC up -d --no-deps --wait db
 try{Child '.\deploy\backup-offline.ps1' @('-Runtime','Docker','-RunNow');$after=if(Test-Path "$back\last-success.txt"){Get-Content "$back\last-success.txt" -Raw}else{''};if(!$after -or $after -eq $before){throw 'No new verified backup; check log'}}finally{DC stop}
 Write-Host 'PASS backup verified; home stopped, volume preserved. Start explicitly to resume.'
}
# Serializes this wrapper, not external manual Docker commands.
$lock=[IO.File]::Open("$runtimeDir\operations.lock",'OpenOrCreate','ReadWrite','None')
try{
 switch($Action){
 'Start' { Offline;DockerReady;Child '.\deploy\home-control.ps1' @('-Action','Start');Guest;if($Public){$s=(TS funnel status|Out-String).Trim();if($s -notmatch '^No serve config\s*$'){throw 'Existing Funnel: inspect before starting another'};Write-Host 'Foreground Funnel; Ctrl+C to close.';TS funnel 18081} }
 'Stop' { FunnelOff;DockerReady;DC stop;Write-Host 'PASS stopped; quit Docker Desktop manually if no other projects need it' }
 'Status' { TS funnel status;DockerReady;DC ps;Guest }
 'ConfigureBackup' { Child '.\deploy\backup-offline.ps1' @('-Runtime','Docker','-Configure') }
 'Backup' { BackupNow }
 'Benchmark' { DockerReady;Child '.\deploy\home-benchmark.ps1' @() }
 'Audit' { DockerReady;Guest;$c=DC config --format json|Out-String|ConvertFrom-Json; if(@($c.services.web.ports|Where-Object {$_}).Count -or @($c.services.db.ports|Where-Object {$_}).Count){throw 'Backend port exposure'};$p=@($c.services.gate.ports);if($p.Count -ne 1 -or $p[0].host_ip -ne '127.0.0.1' -or "$($p[0].published)" -ne '18081'){throw 'Unexpected gate port'};Write-Host 'PASS compose isolation';git diff --check;if($LASTEXITCODE -ne 0){throw 'Git diff check failed'};Write-Host 'PASS Git diff check';Child '.\deploy\home-benchmark.ps1' @() }
 }
}finally{$lock.Dispose()}
