param([string]$Project='C:\xampp\htdocs\ProAni',[string]$Php='C:\xampp\php\php.exe')
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $Project
$passed=0
function Pass($s){$script:passed++;Write-Host "PASS $s" -ForegroundColor Green}
foreach($f in @('index.html','.htaccess','api/core/media.php','api/core/privacy.php','api/core/security-log.php','database/002_auth.sql','database/003_books.sql','database/004_page_revisions.sql','deploy/Dockerfile','deploy/compose.yaml','.dockerignore')){if(!(Test-Path -LiteralPath $f -PathType Leaf)){throw "Missing $f"}}
Pass 'Required source files'
foreach($f in @('tests/security67-unit.php','tests/security64-unit.php','tests/media-unit.php','tests/privacy65-unit.php','tests/lifecycle66-unit.php')){& $Php $f;if($LASTEXITCODE -ne 0){throw "Failed: $f"}}
Pass 'Five existing unit suites'
$vol=Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'"
if(!$vol){throw 'Cannot determine C: capacity'}
Write-Host ('C: free GiB: {0:N2}' -f ($vol.FreeSpace/1GB))
Write-Host ('Conservative initial media ceiling GiB: {0:N2} (planning only)' -f [math]::Max(0,[math]::Min(121,[math]::Floor(($vol.FreeSpace/1GB-20)*0.8))))
Pass 'Disk capacity measured'
if(Get-Command docker -ErrorAction SilentlyContinue){
  $env:PROANI_PRIVATE_DIR='C:/xampp/proani-private/stage71-fixture'
  $env:PROANI_CONFIG_DIR='C:/xampp/proani-private/stage71-fixture/config'
  try { & docker compose -f deploy/compose.yaml config --quiet; if($LASTEXITCODE -ne 0){throw 'Compose config invalid'};Pass 'Compose static configuration (no containers started)' }
  finally {Remove-Item Env:PROANI_PRIVATE_DIR,Env:PROANI_CONFIG_DIR -ErrorAction SilentlyContinue}
}else{Write-Host 'SKIP Compose validation: Docker CLI missing' -ForegroundColor Yellow}
& $Php deploy/capacity.php test
if($LASTEXITCODE -ne 0){throw 'Capacity unit failed'}
& $Php deploy/capacity.php 'C:\xampp'
if($LASTEXITCODE -ne 0){throw 'Capacity measurement failed'}
Pass 'Conservative backup capacity planning'
if(Get-Command node -ErrorAction SilentlyContinue){& node deploy/gateway-test.mjs;if($LASTEXITCODE -ne 0){throw 'Gateway unit failed'};Pass 'Gateway unit'}else{Write-Host 'SKIP gateway unit: Node missing'}
Write-Host "TOTAL: $passed/$passed executed checks PASS (Docker runtime NOT tested)"
