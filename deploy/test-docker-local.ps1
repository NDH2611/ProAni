param([string]$Project='C:\xampp\htdocs\ProAni')
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $Project
if(!(Get-Command docker -ErrorAction SilentlyContinue)){throw 'Docker CLI missing'}
docker info --format '{{.ServerVersion}}'
if($LASTEXITCODE -ne 0){throw 'Start Docker Desktop manually for this test only'}
$name='proanifixture'+[Guid]::NewGuid().ToString('N').Substring(0,12)
$dir=Join-Path $env:TEMP $name
New-Item -ItemType Directory -Path $dir | Out-Null
$oldPrivate=$env:PROANI_PRIVATE_DIR;$oldConfig=$env:PROANI_CONFIG_DIR
function RunCompose { & docker compose -p $name -f deploy/compose.yaml @args; if($LASTEXITCODE -ne 0){throw 'Docker fixture command failed'} }
try {
    & 'C:\xampp\php\php.exe' deploy/fixture-config.php $dir
    if($LASTEXITCODE -ne 0){throw 'Fixture creation failed'}
    $env:PROANI_PRIVATE_DIR=($dir+'\private').Replace('\','/')
    $env:PROANI_CONFIG_DIR=($dir+'\config').Replace('\','/')
    RunCompose config --quiet
    RunCompose up -d --build --wait --wait-timeout 180
    $base='http://127.0.0.1:18080/ProAni'
    foreach($path in @('/','/api/v1/health','/api/v1/health/database')){
        $status=& curl.exe --silent --show-error --max-time 15 -o NUL -w '%{http_code}' ($base+$path)
        if($LASTEXITCODE -ne 0 -or $status -ne '200'){throw "Unexpected HTTP status: $path $status"}
        Write-Host "PASS $path"
    }
    foreach($path in @('/api/config/database.local.php','/api/core/media.php')){
        $status=& curl.exe --silent --show-error --max-time 15 -o NUL -w '%{http_code}' ($base+$path)
        if($LASTEXITCODE -ne 0 -or $status -ne '403'){throw "Private route not denied: $path"}
        Write-Host "PASS $path denied"
    }
    # Check from container loopback: HTTP authentication deliberately refuses non-loopback clients.
    $probe = @'
<?php
$c = stream_context_create(['http' => ['ignore_errors' => true, 'timeout' => 10]]);
file_get_contents('http://127.0.0.1/ProAni/api/v1/books/diary', false, $c);
$status = $http_response_header[0] ?? '';
echo $status, PHP_EOL;
exit(str_contains($status, ' 401 ') ? 0 : 1);
'@
    $probe | & docker compose -p $name -f deploy/compose.yaml exec -T web php
    if($LASTEXITCODE -ne 0){throw 'Guest rejection probe failed'}
    Write-Host 'PASS guest rejected'
    Write-Host 'TOTAL: 6/6 HTTP checks PASS (isolated fixture; not authenticated production regression)'
} finally {
    & docker compose -p $name -f deploy/compose.yaml down -v --remove-orphans
    if($LASTEXITCODE -eq 0){Remove-Item -LiteralPath $dir -Recurse -Force}else{Write-Warning "Fixture cleanup failed; retained $dir and project $name"}
    $env:PROANI_PRIVATE_DIR=$oldPrivate;$env:PROANI_CONFIG_DIR=$oldConfig
}
Write-Host 'Stop Docker Desktop manually when finished; XAMPP data unchanged.'
