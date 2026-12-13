# Windows release security

## CI artifacts are validation builds, not trusted public releases

The Windows workflow builds the installer, Sift service, WASAPI worker, and Widgets MSIX for validation. It scans the four payloads with Microsoft Defender and emits a SHA-256 manifest plus a security report.

These CI artifacts are **not Authenticode-signed with a publicly trusted publisher certificate**. The Widgets MSIX currently uses a short-lived self-signed certificate for development/testing; that certificate is not a public-trust publisher identity. Chrome Safe Browsing and Windows SmartScreen reputation are separate systems and a clean Defender scan or matching hash does not suppress their warnings.

Do not ask users to disable Chrome Safe Browsing, Microsoft Defender, or SmartScreen to install a validation build.

## Requirements before a public Windows release

1. Obtain a publicly trusted Windows code-signing certificate or an approved managed signing service (for example, an eligible open-source signing program).
2. Store signing credentials only as protected GitHub Actions secrets. Never commit a PFX, private key, password, or certificate secret to the repository.
3. Align the MSIX manifest `Identity Publisher` with the exact publisher identity in the trusted signing certificate. Sign the MSIX with that certificate; do not distribute the current ephemeral self-signed certificate as a public trust solution.
4. Sign the installer and shipped executable payloads with SHA-256 and an RFC 3161 timestamp.
5. Verify signatures with SignTool and fail the release if any required signature is missing or invalid.
6. Run Microsoft Defender scanning, generate SHA-256 checksums, and publish the signed files plus security report through a versioned GitHub Release.
7. Keep pull-request/CI artifacts clearly labelled as unsigned validation builds. Do not present them as production installers.

## Verify a downloaded artifact

After downloading the installer and its accompanying `SHA256SUMS.txt`, run in PowerShell from the extracted directory:

```powershell
Get-FileHash .\Splayer_Setup.exe -Algorithm SHA256
Get-AuthenticodeSignature .\Splayer_Setup.exe | Format-List Status,StatusMessage,SignerCertificate
```

Compare the SHA-256 value with the matching entry in `SHA256SUMS.txt`. A matching hash proves the file matches the published build manifest; it does not prove the publisher is trusted or that the file is harmless.
