param([ValidateRange(3,30)][int]$Samples=10)
$ErrorActionPreference='Stop'
$url='http://127.0.0.1:18081/ProAni/'
$times=@();for($i=0;$i -lt $Samples;$i++){
 $out=& curl.exe -s --max-time 5 -o NUL -w '%{http_code} %{time_total}' $url
 if($LASTEXITCODE -ne 0 -or $out -notmatch '^401 ([0-9.]+)$'){throw 'Expected running local gate to reject guest'}
 $times+=[double]::Parse($Matches[1],[Globalization.CultureInfo]::InvariantCulture)*1000;Start-Sleep -Milliseconds 100
}
$sorted=@($times|Sort-Object);$p95=$sorted[[Math]::Ceiling($Samples*0.95)-1]
[pscustomobject]@{Samples=$Samples;MeanMs=[Math]::Round(($times|Measure-Object -Average).Average,2);P95Ms=[Math]::Round($p95,2);Scope='Unauthenticated gate only'}|Format-List
& docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}' proanihome-gate-1 proanihome-web-1 proanihome-db-1
if($LASTEXITCODE -ne 0){throw 'Docker stats failed'}
