# Minimal static file server for previewing the site (no Python/Node needed).
param([int]$Port = 5500)

$root = Split-Path -Parent $PSScriptRoot
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Serving $root at http://localhost:$Port/"

$types = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.js' = 'text/javascript; charset=utf-8'; '.json' = 'application/json'
  '.md' = 'text/markdown; charset=utf-8'; '.svg' = 'image/svg+xml'
  '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'; '.pdf' = 'application/pdf'; '.ico' = 'image/x-icon'
  '.wav' = 'audio/wav'; '.mp3' = 'audio/mpeg'; '.m4a' = 'audio/mp4'; '.ogg' = 'audio/ogg'; '.csv' = 'text/csv; charset=utf-8'
}

while ($listener.IsListening) {
  try {
  $ctx = $listener.GetContext()
  $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
  if ($path -eq '' -or $path.EndsWith('/')) { $path += 'index.html' }
  # local tooling only: tools/voice-gen.html saves the recorded voice clips here (audio/voice/<key>.wav), nothing else can be written
  if ($ctx.Request.HttpMethod -eq 'PUT') {
    $name = [IO.Path]::GetFileName($path)
    if ($path -match '^audio/voice/[a-z0-9-]+\.wav$') {
      $dest = Join-Path $root ('audio\voice\' + $name)
      $fs = [IO.File]::Create($dest); $ctx.Request.InputStream.CopyTo($fs); $fs.Close()
      $ctx.Response.StatusCode = 201
    } else { $ctx.Response.StatusCode = 403 }
    $ctx.Response.Close(); continue
  }
  $file = [IO.Path]::GetFullPath((Join-Path $root $path))

  if ($file.StartsWith($root) -and (Test-Path $file -PathType Leaf)) {
    $bytes = [IO.File]::ReadAllBytes($file)
    $ext = [IO.Path]::GetExtension($file).ToLower()
    $ctx.Response.ContentType = if ($types[$ext]) { $types[$ext] } else { 'application/octet-stream' }
    $ctx.Response.Headers.Add('Cache-Control', 'no-store')
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  } else {
    $ctx.Response.StatusCode = 404
  }
  $ctx.Response.Close()
  } catch { Write-Host "request dropped: $($_.Exception.Message)" }   # a browser closing a connection early must not stop the server
}
