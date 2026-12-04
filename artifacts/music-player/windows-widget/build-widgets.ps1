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
$Pfx = Join-Path $Out "SplayerWidgets-signing.pfx"
$Cer = Join-Path $Out "SplayerWidgets.cer"
$Rsa = $null
$Cert = $null
try {
  # Create a short-lived code-signing certificate entirely through .NET.
  # This avoids New-SelfSignedCertificate, the Cert: PSDrive, and the
  # Microsoft.PowerShell.Security / PKI module dependencies on hosted runners.
  $Rsa = [System.Security.Cryptography.RSA]::Create(2048)
  $Request = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
    "CN=Splayer Widgets",
    $Rsa,
    [System.Security.Cryptography.HashAlgorithmName]::SHA256,
    [System.Security.Cryptography.RSASignaturePadding]::Pkcs1
  )
  $KeyUsage = [System.Security.Cryptography.X509Certificates.X509KeyUsageFlags]::DigitalSignature
  $Request.CertificateExtensions.Add(
    [System.Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new($KeyUsage, $true)
  )
  $EnhancedUsages = [System.Security.Cryptography.OidCollection]::new()
  [void]$EnhancedUsages.Add([System.Security.Cryptography.Oid]::new("1.3.6.1.5.5.7.3.3"))
  $Request.CertificateExtensions.Add(
    [System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($EnhancedUsages, $false)
  )
  $Cert = $Request.CreateSelfSigned(
    [System.DateTimeOffset]::UtcNow.AddMinutes(-5),
    [System.DateTimeOffset]::UtcNow.AddYears(2)
  )

  $PfxBytes = $Cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $SigningPassword)
  [System.IO.File]::WriteAllBytes($Pfx, $PfxBytes)
  $CerBytes = $Cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Cert)
  [System.IO.File]::WriteAllBytes($Cer, $CerBytes)

  & $SignTool.FullName sign /fd SHA256 /f $Pfx /p $SigningPassword $Msix
  if ($LASTEXITCODE -ne 0) { throw "signtool sign failed with exit code $LASTEXITCODE" }
}
finally {
  Remove-Item $Pfx -Force -ErrorAction SilentlyContinue
  if ($Cert) { $Cert.Dispose() }
  if ($Rsa) { $Rsa.Dispose() }
}

Write-Host "Windows Widgets package created: $Msix"
