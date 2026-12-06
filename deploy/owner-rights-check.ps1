$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$rows=@(Import-Csv docs/asset-rights-owner.csv);$inventory=@(Import-Csv docs/asset-rights.csv)
if($rows.Count -ne 33 -or $inventory.Count -ne 33){throw 'Asset manifest changed'}
foreach($p in $inventory){if(@($rows|Where-Object {$_.path -ceq $p.path -and $_.status -eq 'UNVERIFIED'}).Count -ne 1){throw 'Incorrect rights record'}}
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\private-assets.ps1 -Action Check;if($LASTEXITCODE -ne 0){throw 'Local asset verification failed'}
Write-Host 'PASS inventory only; 33 licenses remain unverified. Educational purpose is not a license.'
