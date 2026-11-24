@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================
echo   QRVidea - 启动（允许手机访问）
echo ============================================
echo.

rem 自动获取 WLAN 局域网 IP
set "IP="
for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 ^| Where-Object { $_.InterfaceAlias -like '*WLAN*' -and $_.IPAddress -notlike '169.254*' } ^| Select-Object -First 1).IPAddress"`) do set "IP=%%i"

if "%IP%"=="" (
  echo [警告] 未自动获取到 WLAN IP，请手动输入本机局域网 IP:
  set /p IP=IP:
)

if "%IP%"=="" (
  echo [错误] 没有 IP，退出
  pause
  exit /b 1
)

echo [信息] 本机局域网 IP : %IP%
echo [信息] 电脑访问     : http://127.0.0.1:8765/assets
echo [信息] 手机访问     : http://%IP%:8765/assets
echo.
echo [提示] 手机必须连同一个 WiFi；首次可能弹出防火墙询问，请点"允许访问"
echo.

set QRVEO_BIND_HOST=0.0.0.0
set QRVEO_PUBLIC_BASE_URL=http://%IP%:8765

"C:\Users\10349\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe" -u server.py

echo.
echo 服务已停止
pause
