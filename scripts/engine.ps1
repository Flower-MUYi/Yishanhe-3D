# Optional, local-only Windows x64 installation. See engine/NNUE-License.md before use.
# Neither the published site nor the portable client redistributes either binary.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$destination = Join-Path $root 'engine'
$url = 'https://github.com/official-pikafish/Pikafish/releases/download/Pikafish-2026-09-06/Pikafish.2026-09-06.7z'
$sha = '41952bbfe2520faceb5902c69e6ab4845cc999841d2b49a95cc1be7867a25e5b'
$hashes = [ordered]@{
  'Pikafish-Windows-x86-64-universal.exe' = '0d57d64c212e78f96cba9e5e4f140d8872f8faa42ea631a27ab6c5db08509da3'
  'pikafish.nnue' = '7d13d73569a9b571ba0eb20cf1596247bc2a42738967e61afef6482b231e900e'
}
$needed = @()
foreach ($file in $hashes.Keys) {
  $target = Join-Path $destination $file
  if (!(Test-Path -LiteralPath $target -PathType Leaf)) { $needed += $file; continue }
  if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $hashes[$file]) {
    throw "Existing $file differs from the pinned release. Back it up and move it before continuing."
  }
}
if (!$needed.Count) {
  Write-Output 'Pikafish 2026-09-06 executable and NNUE already match their SHA-256 values.'
  return
}
if (!(Test-Path -LiteralPath (Join-Path $destination 'NNUE-License.md'))) {
  throw 'Missing engine/NNUE-License.md. Restore the release notices first.'
}
$staging = Join-Path $env:TEMP ('yishanhe-' + [System.Guid]::NewGuid().ToString('N'))
$archive = Join-Path $staging 'upstream.7z'
New-Item -ItemType Directory -Path $staging | Out-Null
try {
  Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $archive
  if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $sha) {
    throw 'Upstream archive checksum mismatch.'
  }
  $zip = Join-Path $env:ProgramFiles '7-Zip\7z.exe'
  if (Test-Path -LiteralPath $zip) { & $zip e $archive "-o$staging" -y @needed }
  else { tar.exe -xf $archive -C $staging @needed }
  if ($LASTEXITCODE -ne 0) { throw 'Please install 7-Zip and retry.' }
  foreach ($file in $needed) {
    $source = Join-Path $staging $file
    if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $hashes[$file]) {
      throw "Unexpected SHA-256 for $file."
    }
  }
  foreach ($file in $needed) {
    [IO.File]::Copy((Join-Path $staging $file), (Join-Path $destination $file), $false)
  }
  Write-Output 'Verified Pikafish and NNUE. Restart the local chess server and refresh the game.'
} finally {
  # Never recurse through a user-controlled tree or touch an existing installed binary.
  foreach ($file in @('upstream.7z') + $needed) {
    $temporary = Join-Path $staging $file
    if (Test-Path -LiteralPath $temporary -PathType Leaf) { Remove-Item -LiteralPath $temporary }
  }
  if (!(Get-ChildItem -LiteralPath $staging -Force)) { [IO.Directory]::Delete($staging, $false) }
}
