@echo off
setlocal
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" goto deps
py -3.12 -V >nul 2>&1
if not errorlevel 1 (
  py -3.12 -m venv .venv
  goto deps
)
set "PY=%LocalAppData%\Programs\Python\Python312\python.exe"
if exist "%PY%" goto crear
echo Se necesita Python 3.12 de 64 bits.
where winget >nul 2>&1 || goto falta
choice /C SN /M "Instalar Python 3.12 con WinGet"
if errorlevel 2 goto falta
winget install -e --id Python.Python.3.12 --scope user --source winget || goto falta
:crear
"%PY%" -m venv .venv || goto falta
:deps
if not exist ".venv\Scripts\python.exe" goto falta
set "DEPS=requirements.txt"
if /I "%~1"=="--solo-web" set "DEPS=navegador\requirements.txt"
".venv\Scripts\python.exe" -m pip install --only-binary=:all: -r "%DEPS%" || exit /b 1
if /I "%~1"=="--solo-web" exit /b 0
".venv\Scripts\python.exe" instalar.py %*
exit /b %errorlevel%
:falta
echo Instala Python 3.12 x64 con py.exe desde python.org y repite instalar.
exit /b 1
