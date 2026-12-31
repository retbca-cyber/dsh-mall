param(
  [int]$Port = 8787,
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$url = "http://127.0.0.1:$Port"
$healthUrl = "$url/api/health"

function Get-Health {
  try {
    return Invoke-RestMethod -Uri $healthUrl -TimeoutSec 1 -ErrorAction Stop
  } catch {
    return $null
  }
}

function Find-Node {
  $candidates = New-Object System.Collections.Generic.List[string]
  if ($env:DSH_NODE) { $candidates.Add($env:DSH_NODE) }
  $command = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($command) { $candidates.Add($command.Source) }
  if ($env:ProgramFiles) { $candidates.Add((Join-Path $env:ProgramFiles "nodejs\node.exe")) }
  if (${env:ProgramFiles(x86)}) { $candidates.Add((Join-Path ${env:ProgramFiles(x86)} "nodejs\node.exe")) }
  if ($env:LOCALAPPDATA) { $candidates.Add((Join-Path $env:LOCALAPPDATA "Programs\nodejs\node.exe")) }
  if ($env:USERPROFILE) {
    $candidates.Add((Join-Path $env:USERPROFILE ".dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"))
    $runtimeRoot = Join-Path $env:USERPROFILE ".dsh\dsh-runtimes"
    if (Test-Path -LiteralPath $runtimeRoot) {
      Get-ChildItem -LiteralPath $runtimeRoot -Filter "node.exe" -Recurse -ErrorAction SilentlyContinue |
        Select-Object -First 12 |
        ForEach-Object { $candidates.Add($_.FullName) }
    }
  }

  $seen = @{}
  foreach ($candidate in $candidates) {
    if (-not $candidate -or $seen.ContainsKey($candidate)) { continue }
    $seen[$candidate] = $true
    if (-not (Test-Path -LiteralPath $candidate)) { continue }
    try {
      $version = & $candidate -p "process.versions.node" 2>$null
      if ($LASTEXITCODE -eq 0 -and $version -and ([int]($version.Split(".")[0]) -ge 22)) {
        return $candidate
      }
    } catch {
      continue
    }
  }
  return $null
}

$health = Get-Health
if ($health -and $health.service -eq "dsh-mall") {
  if (-not $NoBrowser) { Start-Process $url }
  Write-Host "DSH Mall is already running: $url"
  exit 0
}
if ($health) {
  Write-Error "Port $Port is already used by another service."
  exit 1
}

$node = Find-Node
if (-not $node) {
  Write-Error "Node.js 22+ was not found. Install Node.js or make DSH's bundled Node available."
  exit 1
}

$server = Start-Process -FilePath $node -ArgumentList @("server.mjs", "--port", "$Port", "--host", "127.0.0.1") -WorkingDirectory $root -WindowStyle Minimized -PassThru
$ready = $false
for ($i = 0; $i -lt 50; $i++) {
  Start-Sleep -Milliseconds 300
  $health = Get-Health
  if ($health -and $health.service -eq "dsh-mall") {
    $ready = $true
    break
  }
  if ($server.HasExited) { break }
}

if (-not $ready) {
  Write-Error "DSH Mall failed to start. Port $Port may be busy or the server exited early."
  exit 1
}

if (-not $NoBrowser) { Start-Process $url }
Write-Host "DSH Mall is running: $url"
Write-Host "Close the minimized DSH Mall console window to stop it."
