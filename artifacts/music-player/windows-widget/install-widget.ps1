$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Package = Join-Path $Root "SplayerWidgets.msix"
$Certificate = Join-Path $Root "SplayerWidgets.cer"

if (-not (Test-Path $Package) -or -not (Test-Path $Certificate)) {
  throw "Splayer Widgets package or signing certificate is missing."
}

$cert = Import-Certificate -FilePath $Certificate -CertStoreLocation "Cert:\CurrentUser\TrustedPeople"
try {
  Add-AppxPackage -Path $Package -ForceUpdateFromAnyVersion
  Write-Host "Splayer Windows Widget provider installed."
}
catch {
  Write-Warning "Windows Widget provider installation failed: $($_.Exception.Message)"
  throw
}
