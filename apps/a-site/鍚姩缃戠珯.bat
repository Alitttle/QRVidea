@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0app"
title QRVidea 本地网站

echo ============================================
echo   QRVidea 本地网站启动器
echo ============================================
echo.

if not exist "server.py" (
    echo [错误] 没找到 server.py，请确认本文件与 app 文件夹放在一起。
    pause
    exit /b 1
)

set "PORT=8765"
set "QRVEO_PORT=8765"
set "QRVEO_BIND_HOST=0.0.0.0"
if not exist "data" mkdir "data"

rem ---- 1. 查找可用的 Python ----
set "PY="
py -3 -c "import sys" >nul 2>&1
if not errorlevel 1 set "PY=py -3"
if not defined PY (
    python -c "import sys" >nul 2>&1
    if not errorlevel 1 set "PY=python"
)
if not defined PY (
    echo [错误] 没有找到 Python。
    echo        请先安装 Python 3.12，安装时务必勾选 "Add python.exe to PATH":
    echo        https://www.python.org/downloads/windows/
    echo.
    pause
    exit /b 1
)

rem ---- 2. 检查版本（需要 3.9 以上，推荐 3.12）----
%PY% -c "import sys; sys.exit(0 if sys.version_info>=(3,9) else 1)" >nul 2>&1
if errorlevel 1 (
    echo [错误] Python 版本过低，需要 3.9 或更高版本（推荐 3.12）。
    %PY% -V
    echo.
    pause
    exit /b 1
)

echo   目录 : %CD%
echo   Python :
%PY% -V
echo   端口 : %PORT%
echo.

rem ---- 3. 端口占用检查 ----
set "BUSY="
for /f "tokens=*" %%A in ('netstat -ano ^| findstr /r /c:":%PORT% .*LISTENING"') do set "BUSY=1"
if defined BUSY (
    echo [提示] 端口 %PORT% 已在监听，网站可能已经启动。
    echo        正在直接打开浏览器 ...
    start "" "http://127.0.0.1:%PORT%/"
    echo.
    pause
    exit /b 0
)

rem ---- 4. 启动服务（独立窗口，最小化）----
echo [1/2] 正在启动服务 ...
start "QRVidea 服务 - 关闭此窗口即停止网站" /min cmd /c "%PY% -u server.py 1>>data\server.log 2>>data\server-error.log"

set "READY="
for /l %%i in (1,1,40) do (
    if not defined READY (
        netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul 2>&1
        if not errorlevel 1 (
            set "READY=1"
        ) else (
            ping -n 2 127.0.0.1 >nul
        )
    )
)

if not defined READY (
    echo [错误] 服务未能在 20 秒内启动。
    echo        请查看 app\data\server-error.log 末尾的报错信息。
    echo.
    pause
    exit /b 1
)

echo [2/2] 服务已就绪，正在打开浏览器 ...
start "" "http://127.0.0.1:%PORT%/"

set "LANIP="
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /c:"IPv4"') do (
    if not defined LANIP (
        set "TMP=%%A"
        set "TMP=!TMP: =!"
        echo !TMP! | findstr /r /c:"^192\.168\." /c:"^10\." /c:"^172\." >nul && set "LANIP=!TMP!"
    )
)

echo.
echo ============================================
echo   启动完成
echo   本机访问 : http://127.0.0.1:%PORT%/
if defined LANIP echo   手机访问 : http://!LANIP!:%PORT%/  ^(需同一 WiFi^)
echo.
echo   停止网站 : 关闭任务栏里最小化的 "QRVidea 服务" 窗口
echo   日志位置 : app\data\server.log
echo ============================================
echo.
pause
