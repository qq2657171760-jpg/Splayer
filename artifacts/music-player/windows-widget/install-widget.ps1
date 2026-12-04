$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Package = Join-Path $Root "SplayerWidgets.msix"
$Certificate = Join-Path $Root "SplayerWidgets.cer"

if (-not (Test-Path $Package) -or -not (Test-Path $Certificate)) {
  throw "Splayer Widgets package or signing certificate is missing."
}

# AppX deployment validates package trust in the Local Computer context.
# A CurrentUser certificate import is insufficient for MSIX deployment.
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = [Security.Principal.WindowsPrincipal]::new($identity)
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw "Install Splayer Widgets from an elevated PowerShell session. The signing certificate must be trusted in LocalMachine\TrustedPeople."
}

Import-Certificate -FilePath $Certificate -CertStoreLocation "Cert:\LocalMachine\TrustedPeople" | Out-Null

try {
  try {
    Add-AppxPackage -Path $Package -ForceUpdateFromAnyVersion
  }
  catch {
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
