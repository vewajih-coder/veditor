; The engine parts that System check downloaded are not files of the setup, so removing VEditor would leave them.
; It asks, and keeps them when nobody answers or when a newer version is being put in its place.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
  ${AndIf} $PassiveMode <> 1
    MessageBox MB_YESNO|MB_DEFBUTTON2 "Also remove the engine parts VEditor downloaded (about 5 GB)?$\r$\n$\r$\nChoose No if you are installing a newer version. Your projects, voices, models and settings stay either way." /SD IDNO IDNO keep_parts
      RMDir /r "$INSTDIR\engine\node_modules"
      RMDir /r "$INSTDIR\engine\.venv"
      RMDir /r "$INSTDIR\engine"
      RMDir "$INSTDIR"
    keep_parts:
  ${EndIf}
!macroend
