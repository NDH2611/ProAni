$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$base='C:\xampp\proani-private';$backups=Join-Path $base 'backups-incremental'
$id=[guid]::NewGuid().ToString('N');$name='proanirecovery'+$id;$dir=Join-Path $base ('recovery-drill-'+$id)
$oldP=$env:PROANI_PRIVATE_DIR;$oldC=$env:PROANI_CONFIG_DIR;$ptr=[IntPtr]::Zero;$secret=$null;$pass=$null;$lock=$null;$created=$false;$composeStarted=$false;$clean=$false
function DC { & docker compose -p $name -f deploy/compose.yaml -f deploy/compose.home.yaml @args; if($LASTEXITCODE -ne 0){throw 'Recovery compose command failed'} }
try {
 & docker info --format '{{.ServerVersion}}';if($LASTEXITCODE -ne 0){throw 'Docker not ready'}
 $lock=[IO.File]::Open((Join-Path $backups 'weekly.lock'),'OpenOrCreate','ReadWrite','None')
 $latest=Get-ChildItem -LiteralPath $backups -Directory -Filter 'snapshot-*'|Where-Object {Test-Path (Join-Path $_.FullName 'verified.txt')}|Sort-Object Name -Descending|Select-Object -First 1
 if(!$latest){throw 'No verified snapshot'}
 $secret=(Get-Content -LiteralPath (Join-Path $backups 'passphrase.dpapi') -Raw).Trim()|ConvertTo-SecureString
 $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret);$pass=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
 if(Test-Path -LiteralPath $dir){throw 'Recovery directory exists'}
 New-Item -ItemType Directory -Path $dir|Out-Null;$created=$true
 $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 & icacls.exe $dir /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F'|Out-Null;if($LASTEXITCODE -ne 0){throw 'ACL failed'}
 $pass|& 'C:\xampp\php\php.exe' deploy/recovery-prepare.php $latest.FullName $dir
 if($LASTEXITCODE -ne 0){throw 'Restore preparation failed'}
 $env:PROANI_PRIVATE_DIR=($dir+'\private').Replace('\','/');$env:PROANI_CONFIG_DIR=($dir+'\config').Replace('\','/')
 $cfg=DC config --format json|Out-String|ConvertFrom-Json
 if(@($cfg.services.web.ports|Where-Object {$_}).Count -or @($cfg.services.db.ports|Where-Object {$_}).Count){throw 'Unexpected exposed ports'}
 if($cfg.volumes.db_data.name -ne ($name+'_db_data')){throw 'Unexpected database volume'}
 $composeStarted=$true
 DC up -d --no-deps --wait --wait-timeout 180 db
 # Run only a one-shot PHP process. No gateway or Apache listener is started.
 $seed=(Join-Path $dir 'seed.json')+':/tmp/proani-home-seed.json:ro'
 $import=(Join-Path (Get-Location) 'deploy/home-import.php')+':/tmp/recovery-import.php:ro'
 DC run --rm --no-deps -T --entrypoint php -v $seed -v $import web /tmp/recovery-import.php
 Write-Host 'PASS isolated database restore and exact row comparison'
 $clean=$true
}finally{
 try{if($composeStarted){DC down -v --remove-orphans}}finally{
  $env:PROANI_PRIVATE_DIR=$oldP;$env:PROANI_CONFIG_DIR=$oldC
  if($ptr -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)};if($secret){$secret.Dispose()};$pass=$null;if($lock){$lock.Dispose()}
 }
}
if($clean -and $created){Remove-Item -LiteralPath $dir -Recurse -Force;Write-Host 'PASS isolated recovery files removed; production untouched'}
