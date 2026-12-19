@echo off
rem Double-click to put VEditor in the Start menu and on the desktop.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install.ps1" %*
pause
