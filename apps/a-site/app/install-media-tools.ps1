$ErrorActionPreference = 'Stop'
$toolsRoot = Join-Path $PSScriptRoot 'tools\ffmpeg'
New-Item -ItemType Directory -Path $toolsRoot -Force | Out-Null
$release = '9.0.2'
$archiveUrl = 'https://github.com/GyanD/codexffmpeg/releases/download/9.0.2/ffmpeg-9.0.2-essentials_build.7z'
# Pinned to the matching hash published by the build provider and GitHub release.
$expectedHash = '4705843ccaaf54257c16ad90f3e952ece33c17df964ecf7bfdbb0f49c7171077'
$archivePath = Join-Path $toolsRoot 'ffmpeg-essentials.7z'
if (-not (Test-Path -LiteralPath $archivePath) -or (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expectedHash) {
    Invoke-WebRequest $archiveUrl -OutFile $archivePath -UseBasicParsing -TimeoutSec 180
}
$actualHash = (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actualHash -ne $expectedHash) { throw 'FFmpeg checksum mismatch. The archive was not extracted.' }
$entries = & tar -tf $archivePath
if ($LASTEXITCODE -ne 0 -or ($entries | Where-Object { $_ -match '(^[/\\]|(^|[/\\])\.\.([/\\]|$)|^[A-Za-z]:)' })) { throw 'Invalid FFmpeg archive paths.' }
& tar -xf $archivePath -C $toolsRoot
if ($LASTEXITCODE -ne 0) { throw 'FFmpeg extraction failed.' }
@{ release=$release; archive_url=$archiveUrl; sha256=$actualHash; provider='Gyan Doshi; linked by ffmpeg.org/download.html'; license='GPLv3; see the extracted LICENSE and README'; installed_at=[DateTime]::UtcNow.ToString('o') } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $toolsRoot 'installation.json') -Encoding utf8
$ffmpeg = Get-ChildItem -LiteralPath $toolsRoot -Filter ffmpeg.exe -File -Recurse | Select-Object -First 1
$ffprobe = Get-ChildItem -LiteralPath $toolsRoot -Filter ffprobe.exe -File -Recurse | Select-Object -First 1
if (-not $ffmpeg -or -not $ffprobe) { throw 'FFmpeg tools were not found after extraction.' }
& $ffmpeg.FullName -version | Select-Object -First 1
& $ffprobe.FullName -version | Select-Object -First 1
Write-Output "SHA-256 verified: $actualHash"
