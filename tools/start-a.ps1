$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$appDir = Join-Path $repoRoot 'apps\a-site\app'
if (-not (Test-Path -LiteralPath (Join-Path $appDir 'server.py'))) {
  throw "A site server.py not found: $appDir"
}

$env:QRVEO_PORT = $env:QRVEO_A_PORT
if (-not $env:QRVEO_PORT) { $env:QRVEO_PORT = '8765' }
$env:QRVEO_BACKEND_ADMIN_URL = 'http://127.0.0.1:8090'

Push-Location $appDir
try {
  python server.py
}
finally {
  Pop-Location
}
