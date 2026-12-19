param(
    [int]$Port = 8770,
    [switch]$StopDocker
)

$ErrorActionPreference = "Stop"

$InfraDir = $PSScriptRoot
$RepoRoot = Split-Path (Split-Path $InfraDir -Parent) -Parent
$ComposeFile = Join-Path $InfraDir "docker-compose.yml"
$PidFile = Join-Path $RepoRoot "state\verifat-web.pid"

$conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($conns) {
    $pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($procId in $pids) {
        if ($procId -and $procId -gt 0) {
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
            Write-Host "[veriFAT] Proses pada port $Port dihentikan (PID $procId)."
        }
    }
} else {
    Write-Host "[veriFAT] Tidak ada proses yang mendengarkan pada port $Port."
}

if (Test-Path $PidFile) {
    $storedPid = (Get-Content -Path $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if ($storedPid -match "^\d+$") {
        Stop-Process -Id ([int]$storedPid) -Force -ErrorAction SilentlyContinue
    }
    Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
}

if ($StopDocker) {
    Write-Host "[veriFAT] Menghentikan layanan Docker postgres dan gowa..."
    docker compose -f $ComposeFile stop postgres gowa
    if ($LASTEXITCODE -ne 0) {
        Write-Warning "[veriFAT] Gagal menghentikan sebagian layanan Docker."
    }
}
