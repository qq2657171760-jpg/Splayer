$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Publish = Join-Path $PSScriptRoot "publish"
$Stage = Join-Path $PSScriptRoot "stage"
$Out = Join-Path $Root "resources\widgets"
$Project = Join-Path $PSScriptRoot "SplayerWidgetProvider.csproj"

if ($env:OS -ne "Windows_NT") { throw "The Windows Widgets provider can only be packaged on Windows." }

Remove-Item $Publish, $Stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $Publish, $Stage, $Out | Out-Null
Remove-Item (Join-Path $Out "SplayerWidgets-signing.pfx") -Force -ErrorAction SilentlyContinue

dotnet publish $Project -c Release -r win-x64 --self-contained true -o $Publish -p:WindowsAppSDKSelfContained=true
if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed with exit code $LASTEXITCODE" }

Copy-Item (Join-Path $Publish "*") $Stage -Recurse -Force
New-Item -ItemType Directory -Force -Path (Join-Path $Stage "ProviderAssets"), (Join-Path $Stage "Public") | Out-Null
Copy-Item (Join-Path $Root "build\icon.png") (Join-Path $Stage "ProviderAssets\StoreLogo.png") -Force
Copy-Item (Join-Path $PSScriptRoot "Package.appxmanifest") (Join-Path $Stage "AppxManifest.xml") -Force
Copy-Item (Join-Path $PSScriptRoot "Public\*") (Join-Path $Stage "Public") -Recurse -Force

$SdkRoot = Join-Path ${env:ProgramFiles(x86)} "Windows Kits\10\bin"
$SdkBin = Get-ChildItem (Join-Path $SdkRoot "*\x64\makeappx.exe") | Sort-Object FullName -Descending | Select-Object -First 1
$SignTool = Get-ChildItem (Join-Path $SdkRoot "*\x64\signtool.exe") | Sort-Object FullName -Descending | Select-Object -First 1
if (-not $SdkBin -or -not $SignTool) { throw "Windows SDK makeappx.exe/signtool.exe was not found." }

$Msix = Join-Path $Out "SplayerWidgets.msix"
Remove-Item $Msix -Force -ErrorAction SilentlyContinue
& $SdkBin.FullName pack /d $Stage /p $Msix /o
if ($LASTEXITCODE -ne 0) { throw "makeappx pack failed with exit code $LASTEXITCODE" }

$SigningPassword = "SplayerWidgetBuildOnly"
$Cert = New-SelfSignedCertificate -Type Custom -Subject "CN=Splayer Widgets" -KeyUsage DigitalSignature -FriendlyName "Splayer Widgets build signing" -CertStoreLocation "Cert:\CurrentUser\My" -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3")
$Pfx = Join-Path $Out "SplayerWidgets-signing.pfx"
$Cer = Join-Path $Out "SplayerWidgets.cer"
try {
  # Export through the .NET certificate API. This avoids PowerShell's
  # Microsoft.PowerShell.Security module autoload dependency on hosted runners.
  $PfxBytes = $Cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $SigningPassword)
  [System.IO.File]::WriteAllBytes($Pfx, $PfxBytes)
  $CerBytes = $Cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Cert)
  [System.IO.File]::WriteAllBytes($Cer, $CerBytes)
  & $SignTool.FullName sign /fd SHA256 /f $Pfx /p $SigningPassword $Msix
  if ($LASTEXITCODE -ne 0) { throw "signtool sign failed with exit code $LASTEXITCODE" }
}
finally {
  Remove-Item $Pfx -Force -ErrorAction SilentlyContinue
  Remove-Item "Cert:\CurrentUser\My\$($Cert.Thumbprint)" -Force -ErrorAction SilentlyContinue
}

Write-Host "Windows Widgets package created: $Msix"
