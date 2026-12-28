@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" goto preparar
".venv\Scripts\python.exe" -m pip install --no-index --disable-pip-version-check -r navegador\requirements.txt >nul 2>nul
if not errorlevel 1 goto abrir
:preparar
call instalar.cmd --solo-web
if errorlevel 1 goto error
:abrir
".venv\Scripts\python.exe" web.py %*
if not errorlevel 1 exit /b 0
:error
pause
exit /b 1
