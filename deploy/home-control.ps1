param([Parameter(Mandatory=$true)][ValidateSet('Prepare','Start','Stop','Status')][string]$Action,[string]$Backup,[string]$Project='C:\xampp\htdocs\ProAni')
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $Project
$root='C:\xampp\proani-private\home-runtime';$name='proanihome'
$php='C:\xampp\php\php.exe'
function CheckApache {if(Get-Process httpd -ErrorAction SilentlyContinue){throw 'Stop XAMPP Apache first. Only one runtime may write at a time.'}}
if($Action -eq 'Prepare'){
 CheckApache
 if(!$Backup -or !(Test-Path -LiteralPath $Backup -PathType Container)){throw 'Provide a fresh verified backup directory via -Backup'}
 if(Test-Path -LiteralPath $root){throw 'Runtime directory exists. No overwrite allowed.'}
 if((Read-Host 'Confirm fresh offline backup and that XAMPP will remain stopped during home runtime (type PREPARE)') -ne 'PREPARE'){return}
 New-Item -ItemType Directory -Path $root | Out-Null
 $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 & icacls.exe $root /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' | Out-Null
 if($LASTEXITCODE -ne 0){throw 'ACL setup failed; do not use directory'}
 $s=Read-Host 'Backup passphrase' -AsSecureString;$ptr=[IntPtr]::Zero
 try{$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s);$pass=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr);$pass | & $php deploy/home-provision.php $Backup $root;if($LASTEXITCODE -ne 0){throw 'Preparation failed; do not run partial directory'}}finally{if($ptr -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)};$pass=$null;$s.Dispose()}
 return
}
if(!(Test-Path -LiteralPath (Join-Path $root 'prepared.txt'))){throw 'Prepare runtime first'}
$oldP=$env:PROANI_PRIVATE_DIR;$oldC=$env:PROANI_CONFIG_DIR;$oldM=$env:PROANI_GATE_MODE
$env:PROANI_GATE_MODE='passkey'
$env:PROANI_PRIVATE_DIR=($root+'\private').Replace('\','/');$env:PROANI_CONFIG_DIR=($root+'\config').Replace('\','/')
function DC { & docker compose -p $name -f deploy/compose.yaml -f deploy/compose.home.yaml @args;if($LASTEXITCODE -ne 0){throw 'Home compose command failed'} }
try{
 if($Action -eq 'Status'){DC ps;return}
 if($Action -eq 'Stop'){
   Write-Host 'If Funnel was enabled, disable the ProAni mapping first (see docs/home-secure-edge.md).'
   DC stop;Write-Host 'PASS home containers stopped; data volume retained. Quit Docker Desktop if unused.';return
 }
 CheckApache
 if(!(Test-Path (Join-Path $root 'config/passkeys/state.json'))){throw 'Passkey state missing: run release setup before Start'}
 if(!(Test-Path (Join-Path $root 'ready.txt')) -and !(Test-Path (Join-Path $root 'seed.json'))){throw 'No import seed and no successful readiness marker; do not start'}
 $config=DC config --format json | Out-String | ConvertFrom-Json
 if(@($config.services.web.ports | Where-Object {$_}).Count -ne 0 -or @($config.services.db.ports | Where-Object {$_}).Count -ne 0){throw 'Unsafe backend port exposure'}
 $ports=@($config.services.gate.ports);if($ports.Count -ne 1 -or $ports[0].host_ip -ne '127.0.0.1' -or "$($ports[0].published)" -ne '18081'){throw 'Unsafe gate port'}
 try{
   DC up -d --build --wait --wait-timeout 180
   DC exec -T web php -r "require 'api/core/database.php'; database()->exec(file_get_contents('/usr/local/share/proani/005_tet.sql'));"
   DC exec -T web php -r "require 'api/core/database.php'; database()->exec(file_get_contents('/usr/local/share/proani/006_tet_countdown.sql'));"
   DC exec -T web php -r "require 'api/core/database.php'; database()->exec(file_get_contents('/usr/local/share/proani/007_tet_claim_window.sql'));"
   if(Test-Path -LiteralPath (Join-Path $root 'seed.json')){
     if(Test-Path (Join-Path $root 'ready.txt')){throw 'Unexpected seed; refuse duplicate import'}
     DC cp (Join-Path $root 'seed.json') 'web:/tmp/proani-home-seed.json'
     try{Get-Content -Raw -LiteralPath deploy/home-import.php | & docker compose -p $name -f deploy/compose.yaml -f deploy/compose.home.yaml exec -T web php;if($LASTEXITCODE -ne 0){throw 'Import failed; do not retry blindly'}}finally{DC exec -T web rm -f /tmp/proani-home-seed.json}
     Remove-Item -LiteralPath (Join-Path $root 'seed.json') -Force
     'Verified import completed' | Set-Content -LiteralPath (Join-Path $root 'ready.txt') -Encoding ASCII
   }
   $ready=$false;for($i=0;$i -lt 20;$i++){$code=& curl.exe -s --max-time 2 -o NUL -w '%{http_code}' http://127.0.0.1:18081/ProAni/;if($LASTEXITCODE -eq 0 -and "$code" -eq '401'){$ready=$true;break};Start-Sleep -Seconds 1};if(!$ready){throw 'Gate not rejecting guest'}
   Write-Host 'PASS home runtime running; LOOPBACK ONLY. No Funnel started.'
   Write-Host 'Do not start XAMPP Apache while Docker is the writable runtime.'
 }catch{try{DC stop}catch{Write-Warning 'Stop home project manually'};throw}
}finally{$env:PROANI_PRIVATE_DIR=$oldP;$env:PROANI_CONFIG_DIR=$oldC;$env:PROANI_GATE_MODE=$oldM}
