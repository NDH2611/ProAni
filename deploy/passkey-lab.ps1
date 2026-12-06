$ErrorActionPreference='Stop'
$version=(& node --version|Select-Object -Last 1)
if($LASTEXITCODE -ne 0 -or $version -notmatch '^v(\d+)\.' -or [int]$Matches[1] -lt 22){throw 'Node 22+ required'}
$dir=Join-Path $env:TEMP ('proani-passkey-lab-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir|Out-Null
Copy-Item -Path (Join-Path $PSScriptRoot 'passkey-lab\*') -Destination $dir
Push-Location $dir
try {
 & npm.cmd install --ignore-scripts --no-fund --no-audit
 if($LASTEXITCODE -ne 0){throw 'Dependency install failed; no production changes'}
 & npm.cmd audit --omit=dev --audit-level=high
 if($LASTEXITCODE -ne 0){throw 'Dependency audit needs review'}
 Write-Host 'Open http://localhost:18783/ in browser. Test registration, authentication, replay. Ctrl+C to stop.'
 & node server.mjs
 if($LASTEXITCODE -ne 0){throw 'Lab server failed'}
}finally{Pop-Location;Write-Host ('Temporary lab directory: '+$dir)}
