param([ValidateSet('start','stop','status','test','shell')][string]$Action='status')
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'VibeLens'
$bin = Join-Path $root 'pgsql\bin'
$data = Join-Path $root 'pgdata18'
$ctl = Join-Path $bin 'pg_ctl.exe'
$previous = $env:PGPASSFILE
try {
    $env:PGPASSFILE = Join-Path $root 'private-db\pgpass.conf'
    $connection = @('-X','-w','-P','pager=off','-h','127.0.0.1','-p','5432','-U','vibelens','-d','vibelens')
    if ($Action -eq 'stop') {
        & $ctl stop -D $data -m smart -w
        if ($LASTEXITCODE) { throw 'PostgreSQL did not stop. Close active connections.' }
        return
    }
    & $ctl status -D $data | Out-Null
    if ($LASTEXITCODE -ne 0) {
        if ($Action -eq 'status') { Write-Output 'Local PostgreSQL stopped'; return }
        $server = Start-Process -FilePath $ctl -WindowStyle Hidden -PassThru -ArgumentList @(
            'start','-D',('"{0}"' -f $data),'-l',('"{0}\server.log"' -f $data),'-w'
        )
        $server.WaitForExit()
        if ($server.ExitCode) { throw "PostgreSQL startup failed. See $data\server.log" }
    }
    $psql = Join-Path $bin 'psql.exe'
    switch ($Action) {
        'shell' { & $psql @connection }
        'test' { & $psql @connection -f "$PSScriptRoot\tests\0001_initial.sql" }
        default { & $psql @connection -c 'SELECT current_database(), current_user, inet_server_addr(), inet_server_port();' }
    }
    if ($LASTEXITCODE) { throw 'Database command failed' }
} finally {
    $env:PGPASSFILE = $previous
}
