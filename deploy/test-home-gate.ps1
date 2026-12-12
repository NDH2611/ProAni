param([string]$Project='C:\xampp\htdocs\ProAni',[ValidateRange(1024,65535)][int]$Port=18082,[switch]$KeepPreview)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $Project
$php='C:\xampp\php\php.exe'
if(!(Get-Command node -ErrorAction SilentlyContinue)){throw 'Node.js 22 or newer required for the tests'}
& node deploy/home-gate-test.mjs
if($LASTEXITCODE -ne 0){throw 'Gate unit failed'}
& node deploy/gateway-test.mjs
if($LASTEXITCODE -ne 0){throw 'Gateway unit failed'}
& docker info --format '{{.ServerVersion}}'
if($LASTEXITCODE -ne 0){throw 'Start Docker Desktop only for this test'}
$name='proanigatefixture'+[Guid]::NewGuid().ToString('N').Substring(0,12)
$dir=Join-Path $env:TEMP $name
New-Item -ItemType Directory -Path $dir | Out-Null
$oldP=$env:PROANI_PRIVATE_DIR;$oldC=$env:PROANI_CONFIG_DIR;$oldM=$env:PROANI_GATE_MODE
$oldG=$env:PROANI_GATE_PROJECT;$env:PROANI_GATE_MODE='legacy-fixture';$env:PROANI_GATE_PROJECT=$name
$override=Join-Path $dir 'compose.fixture.yaml'
function DC { & docker compose -p $name -f deploy/compose.yaml -f deploy/compose.home.yaml -f $override @args;if($LASTEXITCODE -ne 0){throw 'Fixture compose command failed'} }
$started=$false
try{
 & $php deploy/fixture-config.php $dir;if($LASTEXITCODE -ne 0){throw 'Fixture config failed'}
 & $php deploy/home-fixture-seed.php $dir;if($LASTEXITCODE -ne 0){throw 'Fixture seed failed'}
 @"
services:
  gate:
    image: ${name}-gate:local
    ports: !override
      - "127.0.0.1:${Port}:8080"
"@ | Set-Content -LiteralPath $override -Encoding ASCII
 $env:PROANI_PRIVATE_DIR=($dir+'\private').Replace('\','/');$env:PROANI_CONFIG_DIR=($dir+'\config').Replace('\','/')
 New-Item -ItemType Directory -Path (Join-Path $dir 'config/passkeys') -Force|Out-Null
 $config=DC config --format json | Out-String | ConvertFrom-Json
 if(@($config.services.web.ports | Where-Object {$_}).Count -ne 0 -or @($config.services.db.ports | Where-Object {$_}).Count -ne 0){throw 'Backend port exposure detected'}
 $ports=@($config.services.gate.ports);if($ports.Count -ne 1 -or $ports[0].host_ip -ne '127.0.0.1' -or "$($ports[0].published)" -ne "$Port"){throw 'Gate port not loopback only'}
 Write-Host 'PASS only authenticated gate has loopback published port'
 $started=$true;DC up -d --build --wait --wait-timeout 180
 $ready=$false;for($i=0;$i -lt 20;$i++){$code=& curl.exe -s --max-time 2 -o NUL -w '%{http_code}' "http://127.0.0.1:${Port}/ProAni/";if($LASTEXITCODE -eq 0 -and "$code" -eq '401'){$ready=$true;break};Start-Sleep -Seconds 1};if(!$ready){throw 'Gate not ready'}
 DC cp (Join-Path $dir 'seed.json') 'web:/tmp/proani-home-seed.json'
 try{Get-Content -Raw -LiteralPath deploy/home-import.php | & docker compose -p $name -f deploy/compose.yaml -f deploy/compose.home.yaml -f $override exec -T web php;if($LASTEXITCODE -ne 0){throw 'Fixture import failed'}}finally{DC exec -T web rm -f /tmp/proani-home-seed.json}
 & node deploy/home-http-test.mjs (Join-Path $dir 'fixture-tokens.json') "http://127.0.0.1:${Port}/ProAni/";if($LASTEXITCODE -ne 0){throw 'Authenticated Docker test failed'}
 Write-Host 'PASS isolated Docker edge and application regression'
 if($KeepPreview){
   $tokens=Get-Content -LiteralPath (Join-Path $dir 'fixture-tokens.json') -Raw | ConvertFrom-Json
   $preview="http://localhost:${Port}/ProAni/"
   Write-Host "PREVIEW READY - $preview"
   Write-Host "Cong thu: username hoa, password $($tokens.hoa)"
   Write-Host "Trong laptop: ngay 01012000, tai khoan Hoa, PIN 123456."
   Write-Host 'Tai khoan thu da dong y chia se, moi thay doi chi nam trong du lieu thu.'
   [void](Read-Host 'Giu terminal nay mo khi xem. Nhan Enter khi xong de tat preview')
 }
}finally{
 try{if($started){DC down -v --remove-orphans};Remove-Item -LiteralPath $dir -Recurse -Force}catch{Write-Warning "Fixture cleanup failed; retained only $name / $dir";throw}
 finally{$env:PROANI_PRIVATE_DIR=$oldP;$env:PROANI_CONFIG_DIR=$oldC;$env:PROANI_GATE_MODE=$oldM;$env:PROANI_GATE_PROJECT=$oldG}
}
Write-Host 'TOTAL: 5/5 groups PASS (gate, gateway, isolation, authenticated Docker, cleanup)'
Write-Host 'No real data or tunnel used. '
