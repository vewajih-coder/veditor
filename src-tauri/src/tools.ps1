# Installs, updates or repairs one tool from its official source. Started only by a button on System check.
# What to do comes in through the environment: TOOL_HOW (install, update, repair) and TOOL_ID, or TOOL_VENV for the Python tools.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$ProgressPreference = 'SilentlyContinue'

function Say($part, $text) { [Console]::Out.WriteLine('@@' + (@{ progress = $part; stage = $text } | ConvertTo-Json -Compress)) }
# A program that was just installed is on the Path of Windows, but not yet on the one this task started with.
function Find-Path { $env:PATH = ($env:TOOL_PATH, [Environment]::GetEnvironmentVariable('Path', 'Machine'), [Environment]::GetEnvironmentVariable('Path', 'User')) -join ';' }
function Run($what, $exe, $with) {
    # Programs may write notes to the second stream. Only their exit code says whether it went wrong.
    $ErrorActionPreference = 'Continue'
    & $exe @with 2>&1 | ForEach-Object { [Console]::Out.WriteLine("$_") }
    if ($LASTEXITCODE) { throw "Stopped at: $what. Check the internet connection and the free disk space, then try again." }
}
function Use-Winget($id, $how) {
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw "Windows' own installer, winget, is missing. Get App Installer from the Microsoft Store, then try again." }
    $with = @($(if ($how -eq 'update') { 'upgrade' } else { 'install' }), '--id', $id, '--exact', '--source', 'winget', '--silent', '--disable-interactivity', '--accept-package-agreements', '--accept-source-agreements')
    if ($how -eq 'repair') { $with += '--force' }
    $ErrorActionPreference = 'Continue'
    & winget @with 2>&1 | ForEach-Object { [Console]::Out.WriteLine("$_") }
    $code = $LASTEXITCODE
    # 0x8A15002B: nothing newer. 0x8A15010D: already there. 3010 and 0x8A150109: done, after a restart of Windows.
    if ($code -in 3010, -1978334967) { [Console]::Out.WriteLine('@@{"notice":"Restart Windows to finish this one."}') }
    elseif ($code -notin 0, -1978335189, -1978334963) { throw "The installer stopped with code $code. If Windows asked for permission, it needs a yes. Then try again." }
}

try {
    Find-Path
    if ($env:TOOL_VENV) {
        $venv = $env:TOOL_VENV
        $look = {
            $all = @("$env:LOCALAPPDATA\Programs\Python\Python311\python.exe", "$env:ProgramFiles\Python311\python.exe") + @(Get-Command python -All -ErrorAction SilentlyContinue | ForEach-Object Source)
            foreach ($p in $all) {
                # The one in WindowsApps only opens the Store.
                if ($p -and $p -notmatch 'WindowsApps' -and (Test-Path $p) -and ((& $p -c "import sys; print('%d.%d' % sys.version_info[:2])") -in '3.10', '3.11', '3.12')) { return $p }
            }
        }
        $base = & $look
        if (-not $base) {
            Say 0.02 'Installing Python 3.11'
            Use-Winget 'Python.Python.3.11' 'install'
            Find-Path
            $base = & $look
            if (-not $base) { throw 'Python was installed but did not answer. Restart VEditor and try again.' }
        }
        # Without its mark the folder does not count, so VEditor never uses one that is half made.
        Remove-Item "$venv\ready.json" -ErrorAction SilentlyContinue
        Say 0.05 'Making its own Python environment'
        Run 'making the Python environment' $base @('-m', 'venv', '--clear', $venv)
        $py = "$venv\Scripts\python.exe"
        $pip = @('-m', 'pip', 'install', '--disable-pip-version-check', '--no-input', '--progress-bar', 'off', '--timeout', '30', '--retries', '8', '-c', 'constraints.txt')
        Say 0.1 'Downloading PyTorch, the largest part'
        Run 'downloading PyTorch' $py ($pip + @('torch', 'torchaudio', '--index-url', "https://download.pytorch.org/whl/$env:TOOL_TORCH"))
        Say 0.6 'Downloading Whisper and the voice packages'
        Run 'downloading the packages' $py ($pip + @('-r', 'requirements.txt'))
        Say 0.95 'Trying them out'
        Run 'trying the packages' $py @('-c', 'import torch, torchaudio, faster_whisper, kokoro, qwen_tts, soundfile, scipy, PIL, huggingface_hub, en_core_web_sm')
        Set-Content "$venv\ready.json" '{"made by": "VEditor"}' -Encoding ascii
    }
    else {
        Say 0.1 "Downloading and installing. Windows may ask for your permission"
        Use-Winget $env:TOOL_ID $env:TOOL_HOW
        Say 0.95 'Trying it out'
        Find-Path
        if (-not (Get-Command $env:TOOL_EXE -ErrorAction SilentlyContinue)) { throw 'It was installed, but did not answer. Restart Windows and look again.' }
    }
    Say 1 'Ready'
}
catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
}
