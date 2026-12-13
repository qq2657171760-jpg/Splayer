$ErrorActionPreference = 'Stop'
$musicPlayer = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $musicPlayer '..\..'))
$nativeRoot = Join-Path $repoRoot 'native/sift'
$project = Join-Path $nativeRoot 'Sift.Service/Sift.Service.csproj'
$resources = Join-Path $musicPlayer 'resources/sift'
$sourceCommit = 'ec7c773bd7debe19caa46fb99844bd71c11ab016'
$tempRoot = Join-Path $env:TEMP ('splayer-sift-' + $sourceCommit)
$archive = Join-Path $env:TEMP ('sift-' + $sourceCommit + '.zip')

if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
  throw 'Sift requires the .NET 10 SDK. Install it from https://dotnet.microsoft.com/download/dotnet/10.0.'
}

$codecRoot = Join-Path $nativeRoot 'tools/codec'
$vorbisRoot = Join-Path $nativeRoot 'tools/vorbis'
if (-not (Test-Path (Join-Path $codecRoot 'flac.exe')) -or
    -not (Test-Path (Join-Path $vorbisRoot 'vorbisenc.dll'))) {
  Write-Host "[build-sift] Fetching pinned Sift codec payload ($sourceCommit)"
  if (-not (Test-Path $archive)) {
    Invoke-WebRequest -Uri "https://github.com/qq2657171760-jpg/Sift/archive/$sourceCommit.zip" -OutFile $archive
  }
  if (Test-Path $tempRoot) { Remove-Item $tempRoot -Recurse -Force }
  New-Item -ItemType Directory -Path $tempRoot -Force | Out-Null
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [System.IO.Compression.ZipFile]::ExtractToDirectory($archive, $tempRoot)
  $upstream = Get-ChildItem -LiteralPath $tempRoot -Directory | Select-Object -First 1
  if (-not $upstream) { throw 'The pinned Sift source archive did not contain its root folder.' }

  $licenses = Join-Path $codecRoot 'licenses'
  New-Item -ItemType Directory -Path $licenses,$vorbisRoot -Force | Out-Null
  Copy-Item -LiteralPath (Join-Path $upstream.FullName 'tools/codec/flac.exe'),(Join-Path $upstream.FullName 'tools/codec/libFLAC.dll') -Destination $codecRoot -Force
  Copy-Item -Path (Join-Path $upstream.FullName 'tools/codec/licenses/*') -Destination $licenses -Force
  Copy-Item -Path (Join-Path $upstream.FullName 'tools/vorbis/*.dll') -Destination $vorbisRoot -Force
  Copy-Item -LiteralPath (Join-Path $upstream.FullName 'LICENSE'),(Join-Path $upstream.FullName 'THIRD-PARTY-NOTICES.md') -Destination $nativeRoot -Force
}

if (-not (Test-Path -LiteralPath $project -PathType Leaf)) {
  throw "Sift service project not found at '$project'. Expected repository root '$repoRoot'."
}

New-Item -ItemType Directory -Path $resources -Force | Out-Null
Write-Host '[build-sift] Publishing the self-contained Windows process-loopback service'
dotnet publish $project -c Release -r win-x64 --self-contained true -p:PublishSingleFile=false -o $resources
if ($LASTEXITCODE -ne 0) { throw 'Sift service publish failed.' }
if (-not (Test-Path (Join-Path $resources 'Sift.Service.exe'))) { throw 'Sift.Service.exe was not produced.' }
Write-Host "[build-sift] Ready: $resources/Sift.Service.exe"
