@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "PYTHONUTF8=1"
set "PYTHONUNBUFFERED=1"
set "PY=.venv\Scripts\python.exe"
set "BASEPY=%LocalAppData%\Programs\Python\Python312\python.exe"
set "PATH=%ProgramFiles%\nodejs;%PATH%"
if exist "%PY%" goto entorno
py -3.12 -V >nul 2>&1
if not errorlevel 1 (
  py -3.12 -m venv .venv || exit /b 1
  goto entorno
)
if exist "%BASEPY%" goto crear
where winget >nul 2>&1 || goto falta
winget install -e --id Python.Python.3.12 --scope user --source winget || goto falta
:crear
if not exist "%BASEPY%" goto falta
"%BASEPY%" -m venv .venv || exit /b 1
:entorno
"%PY%" -c "import sys; sys.exit(0 if sys.maxsize>2**32 and sys.version_info[:2]==(3,12) else 1)" || goto falta
if /I "%~1"=="--visor" goto visor
if /I "%~1"=="--corregir" if exist ".venv\listo-v2" goto ejecutar
node -e "const [v,m]=process.versions.node.split('.').map(Number);process.exit(v>22||v===22&&m>=12?0:1)" >nul 2>&1
if not errorlevel 1 goto npm
where winget >nul 2>&1 || goto falta
winget install -e --id OpenJS.NodeJS.LTS --source winget || goto falta
node -e "const [v,m]=process.versions.node.split('.').map(Number);process.exit(v>22||v===22&&m>=12?0:1)" || goto falta
:npm
if not defined CARRIL_DATOS set "CARRIL_DATOS=%CD%\datos"
if not exist "%CARRIL_DATOS%\web" mkdir "%CARRIL_DATOS%\web"
node -e "const fs=require('node:fs'),path=require('node:path'),dir=path.join(process.env.CARRIL_DATOS,'web','node_modules','onnxruntime-web');process.exit(require(path.resolve(dir,'package.json')).version==='1.27.0'&&['wasm','webgpu'].every(p=>fs.existsSync(path.join(dir,'dist','ort.'+p+'.min.mjs')))?0:1)" >nul 2>&1
if not errorlevel 1 goto paquetes
call npm install --prefix "%CARRIL_DATOS%\web" --ignore-scripts --no-save --no-audit --no-fund onnxruntime-web@1.27.0 || exit /b 1
:paquetes
if exist ".venv\listo-v2" goto ejecutar
"%PY%" -m pip install --only-binary=:all: torch==2.8.0+cu126 --index-url https://download.pytorch.org/whl/cu126 || exit /b 1
"%PY%" -m pip install --only-binary=:all: -r requirements.txt || exit /b 1
"%PY%" -m playwright install chromium || exit /b 1
"%PY%" -m pip check || exit /b 1
echo instalado>".venv\listo-v2"
:ejecutar
"%PY%" entrenar.py %*
exit /b %errorlevel%
:visor
"%PY%" visor.py %*
exit /b %errorlevel%
:falta
echo Instala Python 3.12 x64 con py.exe y Node.js LTS 22.12 o superior. Abre otra consola y repite.
exit /b 1
