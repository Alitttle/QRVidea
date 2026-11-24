@echo off
rem Internal launcher for QRVidea: binds all interfaces so both the PC (127.0.0.1)
rem and phones on the same Wi-Fi (LAN IP) can reach the app.
rem Arg 1 = LAN IP. Content is ASCII-only to avoid encoding issues.
cd /d "%~dp0"

set "QRVEO_BIND_HOST=0.0.0.0"
if "%~1"=="" (set "QRVEO_PUBLIC_BASE_URL=http://127.0.0.1:8765") else (set "QRVEO_PUBLIC_BASE_URL=http://%~1:8765")

set "PY=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if not exist "%PY%" set "PY=python"

"%PY%" -u server.py 1>"%~dp0data\server.log" 2>"%~dp0data\server-error.log"
