@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Ejecuta instalar primero.
  exit /b 1
)
".venv\Scripts\python.exe" servidor.py %*
exit /b %errorlevel%
