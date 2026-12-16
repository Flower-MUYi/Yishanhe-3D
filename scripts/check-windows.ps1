# Verify only the kit produced by this working tree, before publishing it.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
  $zip = Join-Path $root 'release/Yishanhe-3D-Windows-x64.zip'
  $hash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
  $expected = (Get-Content -LiteralPath "$zip.sha256" -Raw).Split(' ')[0]
  if ($hash -ne $expected) {throw 'ZIP checksum mismatch.'}
  $parent = Join-Path $root ('.release-check/verify-' + $hash.Substring(0, 16))
  $folder = Join-Path $parent 'Yishanhe-3D'
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $archive = [IO.Compression.ZipFile]::OpenRead($zip)
  try {
    $files = $archive.Entries.FullName
    if (($files | Where-Object { $_ -notmatch '^Yishanhe-3D/[^:]+$' -or $_ -match '\.\.|\\|\.nnue$|\.env|Pikafish-.+\.exe$' })) {
      throw 'Unrecognised or restricted file in ZIP.'
    }
    if (($files | Where-Object { $_ -match '\.exe$' }) -ne 'Yishanhe-3D/runtime/node.exe') {
      throw 'Unexpected executable in ZIP.'
    }
    foreach ($entry in @('启动弈山河.cmd','dist/index.html','dist/OFL.txt','dist/KAI-OFL.txt','src/game/rules.ts','src/game/variants.ts','scripts/serve.mjs','runtime/node.exe','runtime/Node-LICENSE.txt','THIRD-PARTY.txt')) {
      if ($files -notcontains "Yishanhe-3D/$entry") { throw "Missing $entry" }
    }
    Write-Output "Verified $($files.Count) entries, SHA256 $hash"
  } finally { $archive.Dispose() }
  if (!(Test-Path -LiteralPath $parent)) {
    [IO.Compression.ZipFile]::ExtractToDirectory($zip, $parent)
  }
  $runtime = Join-Path $folder 'runtime/node.exe'
  $installed = (Get-Command node.exe).Source
  if ((Get-FileHash -LiteralPath $runtime).Hash -ne (Get-FileHash -LiteralPath $installed).Hash -or
      (Get-AuthenticodeSignature -LiteralPath $runtime).Status -ne 'Valid') {throw 'Packaged runtime mismatch.'}
  foreach ($file in @('启动弈山河.cmd','scripts/serve.mjs','src/game/rules.ts','src/game/variants.ts','package.json')) {
    if ((Get-FileHash -LiteralPath (Join-Path $root $file)).Hash -ne (Get-FileHash -LiteralPath (Join-Path $folder $file)).Hash) {
      throw "Kit is out of date: $file"
    }
  }
  & $installed ./scripts/check-windows.mjs $folder
  if ($LASTEXITCODE -ne 0) { throw 'Windows package verification failed.' }
} finally { Pop-Location }
