$ErrorActionPreference = "Continue"
Get-AppxPackage -Name "SplayerWidgets" | Remove-AppxPackage
$Certificate = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "SplayerWidgets.cer"
if (Test-Path $Certificate) {
  $cert = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($Certificate)
  if ($cert -and $cert.Thumbprint) {
    Remove-Item "Cert:\LocalMachine\TrustedPeople\$($cert.Thumbprint)" -Force -ErrorAction SilentlyContinue
    Remove-Item "Cert:\CurrentUser\TrustedPeople\$($cert.Thumbprint)" -Force -ErrorAction SilentlyContinue
  }
  $cert.Dispose()
}
