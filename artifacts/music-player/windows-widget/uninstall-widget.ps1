$ErrorActionPreference = "Continue"
Get-AppxPackage -Name "SplayerWidgets" | Remove-AppxPackage
$Certificate = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "SplayerWidgets.cer"
if (Test-Path $Certificate) {
  $cert = Get-PfxCertificate -FilePath $Certificate
  if ($cert -and $cert.Thumbprint) {
    Remove-Item "Cert:\CurrentUser\TrustedPeople\$($cert.Thumbprint)" -Force -ErrorAction SilentlyContinue
  }
}
