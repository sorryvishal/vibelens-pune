param([ValidateSet('run','test','build','webtest','stress','site','auth')][string]$Action='run')
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'VibeLens'
$keys = 'VIBELENS_PROXY_TOKEN','Path','PGPASSFILE','CARGO_TARGET_DIR','VIBELENS_DB_PASSWORD','VIBELENS_DB','VIBELENS_PORT'
$previous = @{}
foreach ($key in $keys) { $previous[$key] = [Environment]::GetEnvironmentVariable($key) }
Push-Location $PSScriptRoot
try {
    $tools = Join-Path $root 'build-tools\mingw64\bin'
    $env:Path = "$tools;$HOME\.cargo\bin;$root\pgsql\bin;$env:Path"
    $env:CARGO_TARGET_DIR = if ($Action -in 'site','run') { Join-Path $root 'pilot-target' } else { Join-Path $root 'phase1-target' }
    cargo build --locked -j 4
    if ($LASTEXITCODE) { throw 'API build failed' }
    if ($Action -eq 'build') { return }
    & "$PSScriptRoot\db.ps1" start
    $env:PGPASSFILE = Join-Path $root 'private-db\pgpass.conf'
    $entry = Get-Content $env:PGPASSFILE | Where-Object { $_ -like '127.0.0.1:5432:vibelens:vibelens:*' }
    if (!$entry) { throw 'Local database credential not found' }
    $env:VIBELENS_DB_PASSWORD = $entry.Split(':',5)[4]
    $tokenFile = Join-Path $root 'private-db\proxy-token'
    if ($Action -in 'run','site') {
        if (!(Test-Path -LiteralPath $tokenFile)) {
            $bytes = New-Object byte[] 32
            $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
            try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
            [IO.File]::WriteAllText($tokenFile, [Convert]::ToBase64String($bytes))
        }
        $env:VIBELENS_PROXY_TOKEN = [IO.File]::ReadAllText($tokenFile)
    } else {
        $env:VIBELENS_PROXY_TOKEN = [Guid]::NewGuid().ToString('N')
    }
    $exe = Join-Path $env:CARGO_TARGET_DIR 'debug\vibelens-api.exe'
    if ($Action -eq 'auth') {
        node tests/api.mjs $exe --auth
    } elseif ($Action -eq 'stress') {
        npm.cmd --prefix ../frontend run build -- --mode pilot --outDir dist-pilot
        if ($LASTEXITCODE) { throw 'Isolated pilot build failed' }
        node tests/api.mjs $exe --stress
    } elseif ($Action -eq 'webtest') {
        try {
            $env:VL_TEST_BUILD='1'
            npm.cmd --prefix ../frontend run build
            if ($LASTEXITCODE) { throw 'Isolated website build failed' }
        } finally { Remove-Item Env:VL_TEST_BUILD -ErrorAction SilentlyContinue }
        node tests/api.mjs $exe --web
    } elseif ($Action -eq 'test') {
        node tests/api.mjs $exe
    } else {
        $env:VIBELENS_DB = 'vibelens_api'
        $env:VIBELENS_PORT = '8787'
        if ($Action -eq 'site') {
            $api = Start-Process -FilePath $exe -PassThru -WindowStyle Hidden
            try {
                $ready = $false
                for ($i=0; $i -lt 60; $i++) {
                    if ($api.HasExited) { throw 'API stopped during startup. Check PostgreSQL and port 8787.' }
                    try {
                        $health = Invoke-RestMethod -Uri 'http://127.0.0.1:8787/api/health' -Headers @{Authorization="Bearer $env:VIBELENS_PROXY_TOKEN"} -TimeoutSec 2
                        if ($health.status -eq 'ok') { $ready = $true; break }
                    } catch { Start-Sleep -Milliseconds 250 }
                }
                if (!$ready) { throw 'Local database did not become ready' }
                foreach ($key in $keys) { [Environment]::SetEnvironmentVariable($key, $previous[$key]) }
                npm.cmd --prefix ../frontend run preview
            } finally {
                if (!$api.HasExited) { Stop-Process -InputObject $api }
            }
        } else { & $exe }
    }
    if ($LASTEXITCODE) { throw 'API command failed' }
} finally {
    foreach ($key in $keys) { [Environment]::SetEnvironmentVariable($key, $previous[$key]) }
    Pop-Location
}
