$pidFile = Join-Path $PSScriptRoot 'data\server.pid'
if (-not (Test-Path -LiteralPath $pidFile)) { Write-Host 'No QRveo server PID was saved.'; exit }
$serverId = [int](Get-Content -LiteralPath $pidFile -Raw)
$server = Get-Process -Id $serverId -ErrorAction SilentlyContinue
$bundledPython = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
$isApp = $false
try { $isApp = (Invoke-WebRequest 'http://127.0.0.1:8765/' -TimeoutSec 2 -UseBasicParsing).Content -like '*QRveo*' } catch { }
if ($server -and $server.Path -eq $bundledPython -and $isApp) {
    Stop-Process -Id $serverId
    Write-Host 'QRveo local server stopped.'
} else {
    Write-Host 'Saved PID no longer belongs to the QRveo server.'
}
Remove-Item -LiteralPath $pidFile -Force
