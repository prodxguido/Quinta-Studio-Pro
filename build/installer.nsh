!macro customInstall
  DetailPrint "Instalando integracion de QUINTA con Ableton Live..."
  ExecWait 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\ableton\Install-Integration.ps1" -DocumentsPath "$DOCUMENTS"' $0
  ${If} $0 != 0
    MessageBox MB_ICONSTOP "No se pudo instalar la integracion con Ableton (codigo $0). Revisá $DOCUMENTS\Ableton\QUINTA-install.log."
    Abort
  ${EndIf}
  DetailPrint "Instalando QUINTA MIDI y guia Max for Live..."
  ExecWait 'powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$INSTDIR\resources\ableton\Install-MidiDevice.ps1" -DocumentsPath "$DOCUMENTS" -Version "${VERSION}"' $0
  ${If} $0 != 0
    MessageBox MB_ICONEXCLAMATION "QUINTA se instalo, pero no se pudo instalar QUINTA MIDI (codigo $0). Abri Ayuda M4L en QUINTA y usa Instalar / reparar o Elegir User Library."
  ${EndIf}
!macroend
