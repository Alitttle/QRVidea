$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$server = Join-Path $repoRoot 'tools\serve-b-admin.py'
if (-not (Test-Path -LiteralPath $server)) {
  throw "B admin server not found: $server"
}

python $server
