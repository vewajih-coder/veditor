# Puts VEditor in the Start menu and on the desktop of this PC. Nothing is copied: the app stays where it was built, beside its
# engine, so a new build is used at once. Run it again after moving the folder. Nothing needs administrator rights.
#   powershell -ExecutionPolicy Bypass -File scripts\install.ps1            install
#   powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -Remove    take the shortcuts away again
param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$exe = Join-Path $root 'src-tauri\target\release\veditor.exe'
$links = 'Programs', 'Desktop' | ForEach-Object { Join-Path ([Environment]::GetFolderPath($_)) 'VEditor.lnk' }

if ($Remove) {
    foreach ($l in $links) { if (Test-Path -LiteralPath $l) { Remove-Item -LiteralPath $l; "Removed $l" } }
    'Your projects, styles, voices and settings are still there.'
    return
}
if (-not (Test-Path -LiteralPath $exe)) { throw 'VEditor is not built yet. Run: npm run app:build' }
if (-not (Test-Path -LiteralPath (Join-Path $root 'engine\render.mjs'))) { throw 'The engine folder is missing beside the app.' }
$shell = New-Object -ComObject WScript.Shell
foreach ($l in $links) {
    $s = $shell.CreateShortcut($l)
    $s.TargetPath = $exe
    $s.WorkingDirectory = $root
    $s.IconLocation = "$exe,0"
    $s.Description = 'Explainer videos from a topic, a script or your own footage'
    $s.Save()
    "Made $l"
}
