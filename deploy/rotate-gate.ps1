param([Parameter(Mandatory=$true)][ValidateSet('hoa','huong')][string]$Account)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$runtimeDir='C:\xampp\proani-private\home-runtime'
if(!(Test-Path "$runtimeDir\ready.txt")){throw 'Ready runtime required'}
$lock=[IO.File]::Open("$runtimeDir\operations.lock",'OpenOrCreate','ReadWrite','None')
try{
 $env:PROANI_PRIVATE_DIR=($runtimeDir+'\private').Replace('\','/');$env:PROANI_CONFIG_DIR=($runtimeDir+'\config').Replace('\','/')
 $dc=@('compose','-p','proanihome','-f','deploy/compose.yaml','-f','deploy/compose.home.yaml')
 $ts='C:\Program Files\Tailscale\tailscale.exe';$state=(& $ts funnel status|Out-String).Trim();if($LASTEXITCODE -ne 0 -or $state -notmatch '^No serve config\s*$'){throw 'Turn off Funnel first'}
 $runningOutput = & docker ps --filter 'label=com.docker.compose.project=proanihome' --format '{{.Names}}'
 $dockerExit = $LASTEXITCODE
 if ($dockerExit -ne 0) { throw "Docker status check failed (exit $dockerExit). Keep Docker Desktop open." }
 $running = @($runningOutput | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
 if ($running.Count -gt 0) { throw 'Stop all running ProAni containers first.' }
 if((Read-Host "Rotate $Account outer token and invalidate the old token? Type ROTATE") -cne 'ROTATE'){throw 'Cancelled'}
 # Remove only stopped stateless gate so next start binds replacement file.
 & docker @dc rm -f gate;if($LASTEXITCODE -ne 0){throw 'Cannot remove stopped gate'}
 & 'C:\xampp\php\php.exe' deploy/gate-rotate.php $Account;if($LASTEXITCODE -ne 0){throw 'Rotation failed'}
 Write-Host 'PASS rotation; start explicitly. Inner sessions/PIN are not revoked by this operation.'
}finally{$lock.Dispose()}
