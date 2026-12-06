$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$rows=@(Import-Csv docs/asset-rights.csv);$tracked=@(git ls-files -- assets | Where-Object {$_ -match '\.(png|jpe?g|webp|gif|svg|ico|avif|bmp|mp3|wav|ogg|m4a|mp4|webm|woff2?|ttf|otf)$'})
if($LASTEXITCODE -ne 0){throw 'Git inventory failed'}
foreach($r in $rows){if($r.status -ne 'VERIFIED' -or !$r.source -or !$r.license -or !$r.evidence){Write-Host "REVIEW LICENSE: $($r.path)"}}
Write-Host "Known asset inventory: $($rows.Count); currently tracked media/font paths: $($tracked.Count). Rights and old history require independent review."
