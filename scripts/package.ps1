# Signed Node.js plus a local-only browser build. Do not redistribute the optional Pikafish binary or NNUE.
param(
  [ValidateSet('dist', '.release-check/local')]
  [string]$BuildDir = 'dist'
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $node = (Get-Command node.exe).Source
  $version = & $node -p 'process.version'
  if ((& $node -p 'process.arch') -ne 'x64' -or [int]((& $node -p 'process.versions.node').Split('.')[0]) -lt 24) {
    throw 'Use Windows x64 Node.js 24 or newer.'
  }
  if ((Get-AuthenticodeSignature -LiteralPath $node).Status -ne 'Valid') {throw 'Node signature was not verified.'}
  if (!(Test-Path -LiteralPath "$BuildDir/index.html" -PathType Leaf)) {throw 'Build first: npm run build'}
  & $node ./scripts/notices.mjs
  if ($LASTEXITCODE -ne 0) {throw 'Collecting dependency licenses failed.'}
  $nodeLicense = Join-Path $root ".local/Node-$version-LICENSE.txt"
  if (!(Test-Path -LiteralPath $nodeLicense)) {
    Invoke-WebRequest -UseBasicParsing -Uri "https://raw.githubusercontent.com/nodejs/node/$version/LICENSE" -OutFile $nodeLicense
  }
  if ((Get-Item -LiteralPath $nodeLicense).Length -lt 50000 -or
      (Get-Content -LiteralPath $nodeLicense -First 1) -notmatch 'Node.js is licensed') { throw 'Invalid Node license text.' }
  $folder = Join-Path $root 'release'
  if (!(Test-Path -LiteralPath $folder)) {New-Item -ItemType Directory -Path $folder | Out-Null}
  $name = 'Yishanhe-3D'
  $out = Join-Path $folder "$name-Windows-x64.zip"
  $stream = [IO.File]::Open($out,[IO.FileMode]::Create,[IO.FileAccess]::Write)
  $archive = [IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Create,$false,[Text.Encoding]::UTF8)
  function Add-XiangqiEntry([string]$disk,[string]$entry){
    if ((Get-Item -LiteralPath $disk -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
      throw "Unexpected linked file: $entry"
    }
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$disk,"$name/"+$entry.Replace('\','/'),[IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
  try {
    $files = @(
      '启动弈山河.cmd','CREDITS.md','package.json',
      'scripts/serve.mjs','scripts/engine.ps1','src/game/rules.ts','src/game/variants.ts',
      'engine/Copying.txt','engine/NNUE-License.md','engine/AUTHORS','engine/README.md'
    )
    foreach ($file in $files){ Add-XiangqiEntry (Join-Path $root $file) $file }
    $dist = (Resolve-Path -LiteralPath $BuildDir).Path
    foreach ($f in Get-ChildItem -LiteralPath $dist -File -Recurse -Force) {
      $entry = $f.FullName.Substring($dist.Length+1).Replace('\','/')
      if ($entry -notmatch '^(?:index\.html|seal\.svg|(?:dawn|dusk|moon)\.png|(?:kai|brush)\.otf|openings\.json|(?:KAI-)?OFL\.txt|tb/[a-z]+\.json|assets/[\w.-]+\.(?:js|css))$') {
        throw "File not on local build allowlist: $entry"
      }
      Add-XiangqiEntry $f.FullName "dist/$entry"
    }
    Add-XiangqiEntry $node 'runtime/node.exe'
    Add-XiangqiEntry $nodeLicense 'runtime/Node-LICENSE.txt'
    Add-XiangqiEntry (Join-Path $root '.local/THIRD-PARTY.txt') 'THIRD-PARTY.txt'
    Add-XiangqiEntry (Join-Path $root 'docs/Windows.md') 'README.md'
  } finally {
    $archive.Dispose()
    $stream.Dispose()
  }
  $hash = (Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash.ToLowerInvariant()
  [IO.File]::WriteAllText("$out.sha256","$hash  $name-Windows-x64.zip",[Text.UTF8Encoding]::new($false))
  Write-Output "Packed $out"
  Write-Output $hash
} finally {
  Pop-Location
}
