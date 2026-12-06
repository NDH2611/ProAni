$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$rows=@(Import-Csv -LiteralPath docs/asset-rights.csv)
$tracked=@(git ls-files -- assets | Where-Object {$_ -match '\.(png|jpe?g|webp|gif|svg|ico|avif|bmp|mp3|wav|ogg|m4a|mp4|webm|woff2?|ttf|otf)$'})
if($LASTEXITCODE -ne 0){throw 'Git inventory failed'}
$pending=0
foreach($p in $tracked){$match=@($rows|Where-Object {$_.path -ceq $p});if($match.Count -ne 1 -or $match[0].status -ne 'VERIFIED' -or !$match[0].source -or !$match[0].license -or !$match[0].evidence){$pending++;Write-Host "REVIEW LICENSE: $p"}}
Write-Host "Tracked asset paths: $($tracked.Count); unresolved: $pending. Manual evidence review required even if zero."
