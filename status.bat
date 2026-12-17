@echo off
cd /d "%~dp0"
.venv314\Scripts\python.exe host.py status
if errorlevel 1 pause
pause
