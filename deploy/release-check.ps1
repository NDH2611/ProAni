param([switch]$Live)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$php='C:\xampp\php\php.exe'
function RunPhp($file){ & $php $file; if($LASTEXITCODE -ne 0){throw "Failed: $file"} }
function RunNode($file){ & node $file; if($LASTEXITCODE -ne 0){throw "Failed: $file"} }
foreach($f in @('deploy/backup-offline.ps1','deploy/proani.ps1','deploy/release-check.ps1','deploy/verify-latest.ps1','deploy/rotate-gate.ps1')){
 $tok=$null;$err=$null;$ast=[System.Management.Automation.Language.Parser]::ParseFile((Join-Path (Get-Location) $f),[ref]$tok,[ref]$err)
 if($err.Count){throw "Syntax failure: $f"}
 $bad=$ast.FindAll({param($n) $n -is [System.Management.Automation.Language.AssignmentStatementAst] -and $n.Left -is [System.Management.Automation.Language.VariableExpressionAst] -and $n.Left.VariablePath.UserPath -ieq 'HOME'},$true)
 if($bad.Count){throw "Reserved HOME assignment: $f"}
}
Write-Host 'PASS script parsing and HOME assignment check'
RunPhp 'tests/security67-unit.php'
RunPhp 'tests/privacy65-unit.php'
& $php deploy/capacity.php test;if($LASTEXITCODE -ne 0){throw 'Capacity test failed'}
RunPhp 'deploy/incremental-test.php'
RunPhp 'deploy/gate-rotate-test.php'
RunNode 'deploy/home-gate-test.mjs'
RunNode 'deploy/gateway-test.mjs'
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\audit-assets.ps1
if($LASTEXITCODE -ne 0){throw 'Asset inventory failed'}
if($Live){& powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\proani.ps1 -Action Audit;if($LASTEXITCODE -ne 0){throw 'Live audit failed'}}
git diff --check;if($LASTEXITCODE -ne 0){throw 'Git diff check failed'}
Write-Host 'PASS release regression checks; legal, asset licenses, Passkey and real recovery not certified'
