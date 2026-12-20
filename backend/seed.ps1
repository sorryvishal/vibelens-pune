$ErrorActionPreference = 'Stop'
& "$PSScriptRoot/db.ps1" start
$root = Join-Path $env:LOCALAPPDATA 'VibeLens'
$original = $env:PGPASSWORD
try {
    $line = Get-Content "$root/private-db/pgpass.conf" | Where-Object { $_ -like '127.0.0.1:5432:vibelens:vibelens:*' }
    $env:PGPASSWORD = $line.Split(':',5)[4]
    & "$root/pgsql/bin/psql.exe" -X -v ON_ERROR_STOP=1 -w -h 127.0.0.1 -p 5432 -U vibelens -d vibelens_api -f "$PSScriptRoot/seeds/pune.sql"
    if ($LASTEXITCODE) { throw 'Seed transaction failed' }
} finally {
    $env:PGPASSWORD = $original
}
