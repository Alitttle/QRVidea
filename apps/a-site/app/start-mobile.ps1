# QRveo 启动脚本（允许手机访问）
# 与 start-local.ps1 的区别：绑定 0.0.0.0，并自动把公开地址设为局域网 IP，
# 这样手机扫码/访问都能打开。关闭窗口即停止服务。

$ErrorActionPreference = 'Stop'
$port = if ($env:QRVEO_PORT) { $env:QRVEO_PORT } else { '8765' }
$dataDirectory = Join-Path $PSScriptRoot 'data'
New-Item -ItemType Directory -Path $dataDirectory -Force | Out-Null

# 探测局域网 IP：优先 WLAN，其次任意非回环 IPv4
$lanIp = (Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.InterfaceAlias -like '*WLAN*' -and $_.IPAddress -notlike '169.254*' } |
    Select-Object -First 1).IPAddress
if (-not $lanIp) {
    $lanIp = (Get-NetIPAddress -AddressFamily IPv4 |
        Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
        Select-Object -First 1).IPAddress
}
if (-not $lanIp) { $lanIp = '127.0.0.1' }

# 检查端口占用
$inUse = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if ($inUse) {
    Write-Host ""
    Write-Host "  端口 $port 已被占用（PID $($inUse[0].OwningProcess)）。" -ForegroundColor Yellow
    Write-Host "  请先运行 stop-local.ps1，或关闭之前启动的窗口。"
    Write-Host ""
    Read-Host "按回车退出"
    exit 1
}

$env:QRVEO_BIND_HOST = '0.0.0.0'
$env:QRVEO_PUBLIC_BASE_URL = "http://${lanIp}:${port}"

Write-Host ""
Write-Host "  QRVidea 已启动（手机可访问）" -ForegroundColor Green
Write-Host "  电脑访问 : http://127.0.0.1:${port}/"
Write-Host "  手机访问 : http://${lanIp}:${port}/" -ForegroundColor Cyan
Write-Host "  说明     : 手机需连同一个 WiFi；关闭本窗口即停止服务"
Write-Host ""

$pythonRuntime = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
if (-not (Test-Path -LiteralPath $pythonRuntime)) {
    $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
    if (-not $pythonCommand) { throw '需要 Python 3.12 或更高版本' }
    $pythonRuntime = $pythonCommand.Source
}

Set-Location $PSScriptRoot
& $pythonRuntime -u server.py
