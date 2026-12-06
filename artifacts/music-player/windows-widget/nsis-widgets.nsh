!macro customInstall
  DetailPrint "Registering the Splayer Windows Widgets provider..."
  nsExec::ExecToLog '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\widgets\install-widget.ps1"'
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\splayer"
  DetailPrint "Removing the Splayer Windows Widgets provider..."
  nsExec::ExecToLog '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\widgets\uninstall-widget.ps1"'
!macroend
