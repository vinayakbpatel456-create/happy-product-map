# Minimal static file server for previewing the site (no Python/Node needed).
param([int]$Port = 5520)   # 5520 belongs to the Happy Product Map only (the portfolio uses 5510)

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
  # local tooling only: the pages in tools/ save voice clips and product pictures here, nothing else can be written
  if ($ctx.Request.HttpMethod -eq 'PUT') {
    $name = [IO.Path]::GetFileName($path)
    if ($path -match '^(audio/voice/([a-z0-9-]+\.wav|mine\.json)|img/products/[a-z0-9-]+\.webp|img/(map\.webp|lands\.png|drv\.webp)|_work/[a-z0-9_-]+\.(wav|webp))$') {
      $dest = Join-Path $root ($path -replace '/', '\')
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
    if ($path -like 'tools/*') { $ctx.Response.Headers.Add('Cross-Origin-Opener-Policy', 'same-origin'); $ctx.Response.Headers.Add('Cross-Origin-Embedder-Policy', 'credentialless') }   # lets the voice model use all CPU cores
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  } else {
    $ctx.Response.StatusCode = 404
  }
  $ctx.Response.Close()
  } catch { Write-Host "request dropped: $($_.Exception.Message)" }   # a browser closing a connection early must not stop the server
}
