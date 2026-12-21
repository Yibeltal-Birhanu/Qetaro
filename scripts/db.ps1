param(
  [Parameter(Position = 0)]
  [ValidateSet("start", "stop", "status", "init")]
  [string]$Action = "start"
)

# Portable PostgreSQL for local development.
# Binaries live in .tools/postgres, data in .data/postgres, port 5433.
# If .tools/postgres is absent, the binaries shipped by
# @embedded-postgres/windows-x64 in node_modules are used instead.
# No Windows service, no administrator rights, safe to delete.
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$port = 5433

function Resolve-PgBin {
  $bundled = Join-Path $root ".tools\postgres\pgsql\bin"
  if (Test-Path (Join-Path $bundled "pg_ctl.exe")) { return $bundled }
  $embedded = Join-Path $root "node_modules\@embedded-postgres\windows-x64\native\bin"
  if (Test-Path (Join-Path $embedded "pg_ctl.exe")) { return $embedded }
  return $null
}

$pgBin = Resolve-PgBin
$dataDir = Join-Path $root ".data\postgres"
$logFile = Join-Path $root ".data\postgres.log"

function Get-PgCtl { Join-Path $pgBin "pg_ctl.exe" }

function Test-Ready {
  if (-not $pgBin) { return $false }
  if (-not (Test-Path (Join-Path $dataDir "PG_VERSION"))) { return $false }
  return $true
}

function Initialize-Data {
  if (-not $pgBin) {
    throw "PostgreSQL binaries not found. Run 'npm install', or extract .tools/postgres-binaries.zip to .tools/postgres."
  }
  if (Test-Path (Join-Path $dataDir "PG_VERSION")) { return }
  New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
  & (Join-Path $pgBin "initdb.exe") -D $dataDir -U postgres --auth=trust --encoding=UTF8 --locale=C | Out-Null
  # Local-only configuration: trust auth is acceptable because the server listens on loopback.
  Add-Content -Path (Join-Path $dataDir "postgresql.conf") -Value "`n# Qetaro local development`nlisten_addresses = '127.0.0.1'`nport = $port`nmax_connections = 50`n"
  Write-Host "Initialized database cluster at $dataDir"
}

# createdb is not shipped with the embedded binaries, so databases are created
# through this helper, which uses the project's Prisma dependency.
function Ensure-Database([string]$Name) {
  node (Join-Path $root "scripts\ensure-databases.mjs") $Name
  if ($LASTEXITCODE -ne 0) { throw "Could not ensure database $Name exists." }
}

switch ($Action) {
  "init" {
    Initialize-Data
  }
  "start" {
    if (-not (Test-Ready)) {
      throw "PostgreSQL binaries are missing. Run 'npm install' first, or extract .tools/postgres-binaries.zip to .tools/postgres."
    }
    Initialize-Data
    $status = & (Get-PgCtl) status -D $dataDir 2>&1
    if ($LASTEXITCODE -eq 0) {
      Write-Host "PostgreSQL already running on port $port"
    } else {
      & (Get-PgCtl) start -D $dataDir -l $logFile -w -o "-p $port" | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "Failed to start PostgreSQL. See $logFile" }
      Write-Host "PostgreSQL running on 127.0.0.1:$port"
    }
    Ensure-Database "qetaro_dev"
    Ensure-Database "qetaro_test"
  }
  "stop" {
    if (-not $pgBin -or -not (Test-Path (Get-PgCtl))) { Write-Host "Nothing to stop"; break }
    & (Get-PgCtl) stop -D $dataDir -m fast | Out-Null
    Write-Host "PostgreSQL stopped"
  }
  "status" {
    if (-not $pgBin -or -not (Test-Path (Get-PgCtl))) { Write-Host "Binaries missing"; break }
    & (Get-PgCtl) status -D $dataDir
  }
}
