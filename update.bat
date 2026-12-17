@echo off
cd /d "%~dp0"
.venv314\Scripts\python.exe host.py update
if errorlevel 1 pause
