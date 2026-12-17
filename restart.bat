@echo off
cd /d "%~dp0"
.venv314\Scripts\python.exe host.py restart
if errorlevel 1 pause
