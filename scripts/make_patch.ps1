param(
  [ValidateSet("mark", "pack")]
  [string]$Mode = "pack",

  [ValidateSet("all", "search", "revise", "guide", "main", "admin")]
  [string]$Area = "all"
)

$ErrorActionPreference = "Stop"
$root = (Get-Location).Path
$markerFile = Join-Path $root ".patch_baseline"

if ($Mode -eq "mark") {
  $nowIso = (Get-Date).ToString("o")
  [System.IO.File]::WriteAllText($markerFile, $nowIso, [System.Text.Encoding]::ASCII)
  Write-Host "[OK] Baseline saved at: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
  Write-Host "     Now edit your assigned menu files, then run [2] or [3] to create a patch ZIP."
  exit 0
}

# Determine baseline time (default: 12 hours ago if no baseline marker exists)
if (Test-Path $markerFile) {
  $rawTime = ([System.IO.File]::ReadAllText($markerFile)).Trim()
  $since = [DateTime]::Parse($rawTime)
  Write-Host "[INFO] Finding files modified after baseline: $($since.ToString('yyyy-MM-dd HH:mm:ss'))"
} else {
  $since = (Get-Date).AddHours(-12)
  Write-Host "[INFO] No baseline marker found. Finding files modified in the last 12 hours..."
}

$targetDirs = @("app", "components", "lib", "data")
$allowedExts = @(".ts", ".tsx", ".js", ".jsx", ".json", ".css")
$excludeFiles = @("data/patch_history.json", "data/uploaded_regulations.json")
$sharedCoreFiles = @(
  "app/page.tsx",
  "app/layout.tsx",
  "app/globals.css",
  "lib/types.ts",
  "lib/moduleCatalog.ts",
  "components/main/TopNavbar.tsx",
  "data/regulations.json",
  "data/glossary.json"
)

function Test-InArea {
  param([string]$RelUnix, [string]$SelectedArea)
  if ($SelectedArea -eq "all") { return $true }
  switch ($SelectedArea) {
    "search" {
      return ($RelUnix.StartsWith("components/search/") -or
              $RelUnix.StartsWith("app/api/search/") -or
              $RelUnix -eq "lib/rag.ts" -or
              $RelUnix -eq "lib/ai.ts")
    }
    "revise" {
      return ($RelUnix.StartsWith("components/revise/") -or
              $RelUnix.StartsWith("app/api/reason/") -or
              $RelUnix -eq "lib/diff.ts" -or
              $RelUnix -eq "lib/docxExport.ts" -or
              $RelUnix -eq "lib/procedure.ts")
    }
    "guide" {
      return $RelUnix.StartsWith("components/guide/")
    }
    "main" {
      return ($RelUnix.StartsWith("components/main/") -or
              $RelUnix -eq "app/page.tsx" -or
              $RelUnix -eq "app/layout.tsx" -or
              $RelUnix -eq "app/globals.css")
    }
    "admin" {
      return ($RelUnix.StartsWith("components/admin/") -or
              $RelUnix.StartsWith("app/api/admin/") -or
              $RelUnix.StartsWith("app/api/alio/") -or
              $RelUnix.StartsWith("app/api/regulations/"))
    }
  }
  return $false
}

Write-Host "[INFO] Selected area filter: $Area"

$changed = @()
foreach ($dir in $targetDirs) {
  $fullDir = Join-Path $root $dir
  if (-not (Test-Path $fullDir)) { continue }
  Get-ChildItem -Path $fullDir -Recurse -File | ForEach-Object {
    $ext = $_.Extension.ToLower()
    if ($allowedExts -contains $ext) {
      $rel = $_.FullName.Substring($root.Length + 1)
      $relUnix = $rel.Replace("\", "/")
      if ($excludeFiles -contains $relUnix) { return }
      if (-not (Test-InArea -RelUnix $relUnix -SelectedArea $Area)) { return }
      if ($_.LastWriteTime -gt $since) {
        $changed += [PSCustomObject]@{
          FullName = $_.FullName
          RelPath  = $rel
          RelUnix  = $relUnix
          IsShared = ($sharedCoreFiles -contains $relUnix)
        }
      }
    }
  }
}

if ($changed.Count -eq 0) {
  Write-Host "[INFO] No modified code files found for area '$Area' since $($since.ToString('yyyy-MM-dd HH:mm:ss'))."
  exit 0
}

Write-Host ""
Write-Host "Found $($changed.Count) modified file(s):"
$sharedHits = @()
foreach ($c in $changed) {
  if ($c.IsShared) {
    Write-Host "  - $($c.RelUnix)  [WARNING: Shared core file]"
    $sharedHits += $c.RelUnix
  } else {
    Write-Host "  - $($c.RelUnix)"
  }
}

if ($sharedHits.Count -gt 0) {
  Write-Host ""
  Write-Host "[WARNING] Shared core file(s) included: $($sharedHits -join ', ')"
  Write-Host "          Tell the main coordinator before applying so changes do not overwrite others."
}

$staging = Join-Path $env:TEMP ("sagyu_patch_" + [Guid]::NewGuid().ToString("N").Substring(0, 8))
New-Item -ItemType Directory -Path $staging -Force | Out-Null

try {
  foreach ($c in $changed) {
    $dest = Join-Path $staging $c.RelPath
    $destParent = Split-Path -Parent $dest
    if (-not (Test-Path $destParent)) {
      New-Item -ItemType Directory -Path $destParent -Force | Out-Null
    }
    Copy-Item -Path $c.FullName -Destination $dest -Force
  }

  $stamp = Get-Date -Format "yyyyMMdd_HHmmss"
  if ($Area -eq "all") {
    $zipName = "patch_$stamp.zip"
  } else {
    $zipName = "patch_${Area}_$stamp.zip"
  }
  $zipPath = Join-Path $root $zipName

  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [System.IO.Compression.ZipFile]::CreateFromDirectory($staging, $zipPath)

  Write-Host ""
  Write-Host "[SUCCESS] Created patch package: $zipName"
  Write-Host "          Send this single ZIP file to the main coordinator via messenger."
} finally {
  if (Test-Path $staging) {
    Remove-Item -Path $staging -Recurse -Force -ErrorAction SilentlyContinue
  }
}
