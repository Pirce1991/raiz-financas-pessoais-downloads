@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0install.ps1" -Package "%~dp0Raiz-Windows-Comecar-do-Zero.zip" -Uninstaller "%~dp0uninstall.ps1"

