param([ValidateSet('Prepare','Check','Restore')][string]$Action='Check')
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$root='C:\xampp\proani-private\ui-assets';$rows=@(Import-Csv docs/asset-rights.csv);$paths=@($rows|ForEach-Object {$_.path})
if($paths.Count -ne 33 -or @($paths|Sort-Object -Unique).Count -ne 33 -or @($paths|Where-Object {$_ -notmatch '^assets/media/ui/[A-Za-z0-9-]+\.(png|webp)$'}).Count){throw 'Unexpected asset manifest'}
function Sha($p){(Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash}
if($Action -eq 'Prepare'){
 if(!(Test-Path $root)){New-Item -ItemType Directory -Path $root|Out-Null}
 $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 & icacls.exe $root /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F'|Out-Null;if($LASTEXITCODE -ne 0){throw 'Asset ACL failed'}
 foreach($p in $paths){if(!(Test-Path -LiteralPath $p -PathType Leaf)){throw "Missing local asset: $p"};$dst=Join-Path $root $p;New-Item -ItemType Directory -Path (Split-Path $dst) -Force|Out-Null;if(!(Test-Path -LiteralPath $dst)){Copy-Item -LiteralPath $p -Destination $dst};if((Sha $p) -ne (Sha $dst)){throw "Private copy mismatch: $p"}}
 $ignore=(Join-Path (Get-Location) '.gitignore');$content=if(Test-Path $ignore){[IO.File]::ReadAllText($ignore)}else{''};$block="# ProAni local-only third-party UI assets (rights unverified)";if(!$content.Contains($block)){[IO.File]::WriteAllText($ignore,$content.TrimEnd()+"`n`n"+$block+"`n"+(@($paths|ForEach-Object {'/'+$_}) -join "`n")+"`n",[Text.UTF8Encoding]::new($false))}
 $tracked=@(& git ls-files -- $paths);if($LASTEXITCODE -ne 0){throw 'Git inventory failed'}
 foreach($p in $paths){& git check-ignore --no-index -- $p|Out-Null;if($LASTEXITCODE -ne 0){throw "Asset not ignored: $p"}}
 if($tracked.Count){& git rm --cached -- @tracked;if($LASTEXITCODE -ne 0){throw 'Git removal failed; local copies preserved'}}
 Write-Host 'PASS private copies verified; future Git snapshots exclude these assets. Old Git history is unchanged.'
}elseif($Action -eq 'Restore'){
 foreach($p in $paths){$src=Join-Path $root $p;if(!(Test-Path -LiteralPath $src -PathType Leaf)){throw "Private copy missing: $p"};if(!(Test-Path -LiteralPath $p)){New-Item -ItemType Directory -Path (Split-Path $p) -Force|Out-Null;Copy-Item -LiteralPath $src -Destination $p};if((Sha $p) -ne (Sha $src)){throw "Restore mismatch: $p"}}
}
foreach($p in $paths){$src=Join-Path $root $p;if(!(Test-Path -LiteralPath $p -PathType Leaf) -or !(Test-Path -LiteralPath $src -PathType Leaf) -or (Sha $p) -ne (Sha $src)){throw "Local asset check failed: $p"};& git check-ignore --no-index -- $p|Out-Null;if($LASTEXITCODE -ne 0){throw "Asset not ignored: $p"}}
$tracked=@(& git ls-files -- $paths);if($LASTEXITCODE -ne 0 -or $tracked.Count){throw 'Private UI assets still tracked'}
Write-Host 'PASS 33 local UI files and separate copies; licensing and historical distribution NOT verified.'
