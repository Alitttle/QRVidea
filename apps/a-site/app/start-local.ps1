$ErrorActionPreference = 'Stop'
$serverUrl = 'http://127.0.0.1:8765/'
$dataDirectory = Join-Path $PSScriptRoot 'data'
New-Item -ItemType Directory -Path $dataDirectory -Force | Out-Null

# 探测局域网 IP（供手机访问）：优先 WLAN，取不到再退到任意非回环 IPv4
$lanIp = $null
try {
    $lanIp = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
        Where-Object {
            $_.IPAddress -notlike '127.*' -and
            $_.IPAddress -notlike '169.254.*' -and
            $_.InterfaceAlias -like '*WLAN*'
        } | Select-Object -First 1).IPAddress
} catch { }
if (-not $lanIp) {
    try {
        $lanIp = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
            Where-Object {
                $_.IPAddress -notlike '127.*' -and
                $_.IPAddress -notlike '169.254.*'
            } | Select-Object -First 1).IPAddress
    } catch { }
}
if (-not $lanIp) { $lanIp = '127.0.0.1' }
$mobileUrl = "http://${lanIp}:8765/"

function Test-QRveo {
    try {
        return (Invoke-WebRequest $serverUrl -UseBasicParsing -TimeoutSec 2).Content -match '<title>[^<]*(?:QRVidea|QRveo)'
    } catch { return $false }
}

if (-not (Test-QRveo)) {
    $pythonRuntime = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
    if (-not (Test-Path -LiteralPath $pythonRuntime)) {
        $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
        if (-not $pythonCommand) { throw 'Python 3.12 or later is required. Install Python and try again.' }
        $pythonRuntime = $pythonCommand.Source
    }

    # 启动交给 _run-mobile.bat：由 cmd 设置环境变量并重定向日志。
    # 这样绕开 PowerShell 5.1 环境块里 http_proxy/HTTP_PROXY 大小写重复导致的
    # "Item has already been added" 崩溃，python 的 stdout 也能直接写进文件。
    $launcher = Join-Path $PSScriptRoot '_run-mobile.bat'
    if (-not (Test-Path -LiteralPath $launcher)) { throw '_run-mobile.bat is missing.' }
    Start-Process -FilePath $launcher -ArgumentList @($lanIp) -WorkingDirectory $PSScriptRoot -WindowStyle Hidden

    for ($attempt = 0; $attempt -lt 40; $attempt++) {
        if (Test-QRveo) { break }
        Start-Sleep -Milliseconds 250
    }
    if (-not (Test-QRVidea)) { throw 'QRVidea did not respond. See app/data/server-error.log.' }

    # 端口反查真正的 python 进程写进 server.pid（stop-local.ps1 依赖它校验路径）
    $listener = Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($listener) {
        Set-Content -LiteralPath (Join-Path $dataDirectory 'server.pid') -Value $listener.OwningProcess
    }
}

Start-Process $serverUrl
Write-Host ""
Write-Host "QRVidea 已启动" -ForegroundColor Green
Write-Host "  电脑访问: $serverUrl" -ForegroundColor Cyan
Write-Host "  手机访问: $mobileUrl" -ForegroundColor Yellow
Write-Host "  (手机需连同一个 WiFi；首次可能弹防火墙提示，请点允许)" -ForegroundColor DarkGray
