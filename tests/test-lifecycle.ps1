param([ValidateSet('audit','verify','export')][string]$Mode='verify',[string]$Destination='')
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
if(Get-Process httpd -ErrorAction SilentlyContinue){throw 'Stop Apache in XAMPP; leave MySQL running. Close other writers before offline maintenance.'}
if($Mode -eq 'export'){
 if(!$Destination){throw 'Specify a NEW destination on a private encrypted disk outside XAMPP, Git and synced folders.'}
 $confirm=Read-Host 'Both users authorize shared export? Files are PLAINTEXT. Private encrypted destination confirmed? Type EXPORT to continue'
 if($confirm -cne 'EXPORT'){throw 'Export cancelled.'}
}
& 'C:\xampp\php\php.exe' (Join-Path $PSScriptRoot 'media-lifecycle.php') $Mode $Destination
if($LASTEXITCODE -ne 0){throw 'Media lifecycle check failed. No deletion performed.'}
