$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
# Print paths only; never read private media or output secret values.
$paths=@(git ls-files -- assets)
if($LASTEXITCODE -ne 0){throw 'Git inventory failed'}
$assets=@($paths | Where-Object {$_ -match '\.(png|jpe?g|webp|gif|svg|ico|avif|mp3|wav|ogg|woff2?|ttf|otf|mp4)$'})
$assets | ForEach-Object {Write-Output "REVIEW LICENSE: $_"}
Write-Host "Asset inventory: $($assets.Count) tracked media/font files. License status NOT verified."
$private=@(git ls-files | Where-Object {$_ -match '(^|/)(\.env($|\.)|[^/]+\.local\.[^/]+$|proani-private/|backups?/)' -or $_ -match '\.(pem|key|pfx|p12|bak|bin)$' -or $_ -match '(^|/)media-config\.json$'})
if($private.Count){$private;throw 'Review unexpected tracked paths'}
Write-Host 'PASS tracked sensitive filename check (not content or history scan)'
