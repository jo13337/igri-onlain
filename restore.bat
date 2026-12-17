@echo off
cd /d "%~dp0"
.venv314\Scripts\python.exe host.py restore
if errorlevel 1 pause
