$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Package = Join-Path $Root "SplayerWidgets.msix"
$Certificate = Join-Path $Root "SplayerWidgets.cer"

if (-not (Test-Path $Package) -or -not (Test-Path $Certificate)) {
  throw "Splayer Widgets package or signing certificate is missing."
}

# The development MSIX is signed by a self-signed code-signing certificate.
# Trust it as both a root and a trusted publisher for the current user before
# asking AppX deployment to validate the package signature.
$rootStore = "Cert:\CurrentUser\Root"
$publisherStore = "Cert:\CurrentUser\TrustedPeople"
Import-Certificate -FilePath $Certificate -CertStoreLocation $rootStore | Out-Null
Import-Certificate -FilePath $Certificate -CertStoreLocation $publisherStore | Out-Null

try {
  try {
    Add-AppxPackage -Path $Package -ForceUpdateFromAnyVersion
  }
  catch {
    # Development builds may be signed with a newly generated certificate.
    # Replace the existing package only when Windows rejects an in-place update.
    $existing = Get-AppxPackage -Name "SplayerWidgets"
    if (-not $existing) { throw }
    $existing | Remove-AppxPackage
    Add-AppxPackage -Path $Package
  }
  Write-Host "Splayer Windows Widget provider installed."
}
catch {
  Write-Warning "Windows Widget provider installation failed: $($_.Exception.Message)"
  throw
}
