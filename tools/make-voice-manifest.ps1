# Lists the recorded voice clips in audio/voice/ so the map plays them instead of the browser voice.
# Name each file after its key from voice-script.csv, e.g. intro-1.mp3, land-bath.mp3, take-colgate.mp3,
# then run:  powershell -File tools\make-voice-manifest.ps1
$root = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $root 'audio\voice'
if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
$map = [ordered]@{}
Get-ChildItem $dir -File | Where-Object { $_.Name -notlike 'me-*' -and $_.Name -notlike 'my-*' -and $_.Extension -in '.mp3', '.m4a', '.wav', '.ogg' } | Sort-Object Name | ForEach-Object { $map[$_.BaseName] = $_.Name }
$map | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $dir 'manifest.json')
Write-Host "$($map.Count) voice clips listed in audio/voice/manifest.json"
