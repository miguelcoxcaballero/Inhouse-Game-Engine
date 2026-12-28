@echo off
setlocal
cd /d "%~dp0"
where py.exe >nul 2>nul
if errorlevel 1 (
  python servir.py %*
) else (
  py -3 servir.py %*
)
if errorlevel 1 (
  echo Comprueba que tienes Python 3 y que has extraido el ZIP completo.
  pause
  exit /b 1
)
