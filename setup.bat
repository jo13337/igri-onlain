@echo off
cd /d "%~dp0"
if exist .venv314\Scripts\python.exe goto deps
if exist "%LOCALAPPDATA%\Programs\Python\Python314\python.exe" (
  "%LOCALAPPDATA%\Programs\Python\Python314\python.exe" -m venv .venv314 || goto fail
) else (
  py -3.14 -m venv .venv314 || python -m venv .venv314 || goto fail
)
:deps
.venv314\Scripts\python.exe -c "import sys; sys.exit(sys.version_info[:2] != (3,14))" || goto fail
.venv314\Scripts\python.exe -m pip install -r requirements.txt || goto fail
.venv314\Scripts\python.exe -c "import server" || goto fail
echo Ready. Use create_admin.bat once, then start.bat
pause
exit /b 0
:fail
echo Installation failed. Check Python 3.14 and pip.
pause
exit /b 1
