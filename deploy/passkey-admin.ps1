param([Parameter(Mandatory=$true)][ValidateSet('Init','Reset','Status','Totp','TotpReset','Recovery','RotateAll')][string]$Action,[ValidateSet('hoa','huong')][string]$Account,[string]$Origin='https://desktop-0mmlokd.taild56852.ts.net')
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$runtimeDir='C:\xampp\proani-private\home-runtime';$dir=Join-Path $runtimeDir 'config/passkeys'
if(!(Test-Path (Join-Path $runtimeDir 'ready.txt'))){throw 'Home runtime not ready'}
if($Action -eq 'Status'){& node deploy/passkey-production/admin.mjs Status $dir $Origin;if($LASTEXITCODE -ne 0){throw 'Status failed'};return}
$lock=[IO.File]::Open((Join-Path $runtimeDir 'operations.lock'),'OpenOrCreate','ReadWrite','None')
try{
 $ts='C:\Program Files\Tailscale\tailscale.exe';$f=(& $ts funnel status|Out-String).Trim();if($LASTEXITCODE -ne 0 -or $f -ne 'No serve config'){throw 'Stop Funnel before credential changes'}
 $runningOutput = & docker ps --filter 'label=com.docker.compose.project=proanihome' --format '{{.Names}}'
 $dockerExit = $LASTEXITCODE
 if ($dockerExit -ne 0) { throw "Docker status check failed (exit $dockerExit). Keep Docker Desktop open." }
 $running = @($runningOutput | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
 if ($running.Count -gt 0) { throw 'Stop all running ProAni containers first.' }
 if($Action -eq 'RotateAll'){
  if($Account){throw 'RotateAll applies to both accounts'}
  if((Read-Host 'Replace both accounts Passkeys, Authenticator keys and recovery codes? Type ROTATE BOTH') -cne 'ROTATE BOTH'){throw 'Cancelled'}
 }
 if($Action -eq 'Recovery'){if(!$Account){throw 'Select account'};if((Read-Host "Replace only the recovery codes for $Account? Type RECOVERY") -cne 'RECOVERY'){throw 'Cancelled'}}
 if($Action -eq 'Reset'){if(!$Account){throw 'Select account'};if((Read-Host "Revoke $Account Passkey so it can be added again after sign-in? Type RESET") -cne 'RESET'){throw 'Cancelled'}}
 if($Action -in @('Totp','TotpReset')){if(!$Account){throw 'Select account'};if((Read-Host 'Create or replace Authenticator setup key for $Account (existing key is retained for Totp)? Type TOTP') -cne 'TOTP'){throw 'Cancelled'}}
 if(!(Test-Path $dir)){New-Item -ItemType Directory -Path $dir|Out-Null}
 $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 & icacls.exe $dir /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F'|Out-Null;if($LASTEXITCODE -ne 0){throw 'ACL failed'}
 $arguments=@('deploy/passkey-production/admin.mjs',$Action,$dir,$Origin);if($Account){$arguments+=$Account};& node @arguments;if($LASTEXITCODE -ne 0){throw 'Passkey administration failed'}
}finally{$lock.Dispose()}
