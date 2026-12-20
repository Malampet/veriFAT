param(
    [int]$Port = 8770,
    [string]$HostBind = "0.0.0.0",
    [switch]$Background,
    [switch]$AutoBuildFrontend
)

$ErrorActionPreference = "Stop"

$InfraDir = $PSScriptRoot
$RepoRoot = Split-Path (Split-Path $InfraDir -Parent) -Parent
$EnvFile = Join-Path $InfraDir ".env"
$ComposeFile = Join-Path $InfraDir "docker-compose.yml"
$StateDir = Join-Path $RepoRoot "state"

if (-not (Test-Path $EnvFile)) {
    Write-Error "Berkas web/infra/.env tidak ditemukan. Salin dari web/infra/.env.example lalu isi kredensial yang diperlukan."
    exit 1
}

function Load-DotEnv {
    param([string]$Path)
    Get-Content -Path $Path -Encoding UTF8 | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $parts = $line.Split("=", 2)
            $key = $parts[0].Trim()
            $val = $parts[1].Trim()
            if ($val.Length -ge 2 -and (($val.StartsWith('"') -and $val.EndsWith('"')) -or ($val.StartsWith("'") -and $val.EndsWith("'")))) {
                $val = $val.Substring(1, $val.Length - 2)
            }
            if ($key) {
                [Environment]::SetEnvironmentVariable($key, $val, "Process")
            }
        }
    }
}

function Mask-PhoneJid {
    param([string]$RawJid)
    if (-not $RawJid) { return "belum tertaut" }
    $local = ($RawJid.Split("@")[0]).Split(":")[0]
    $digits = ($local -replace "\D", "")
    if ($digits.StartsWith("0")) {
        $digits = "62" + $digits.Substring(1)
    }
    if ($digits.Length -lt 6) {
        return "terkonfigurasi"
    }
    return "+" + $digits.Substring(0, 3) + "***" + $digits.Substring($digits.Length - 3)
}

Load-DotEnv -Path $EnvFile

try {
    docker info *> $null
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Docker belum berjalan. Nyalakan Docker Desktop terlebih dahulu."
        exit 1
    }
} catch {
    Write-Error "Perintah docker tidak tersedia atau Docker Desktop belum berjalan."
    exit 1
}

Write-Host "[veriFAT] Menyalakan layanan PostgreSQL dan GoWA melalui Docker Compose..."
docker compose -f $ComposeFile --env-file $EnvFile up -d postgres gowa
if ($LASTEXITCODE -ne 0) {
    Write-Error "Gagal menyalakan PostgreSQL atau GoWA melalui Docker Compose."
    exit 1
}

Write-Host "[veriFAT] Menunggu PostgreSQL berstatus healthy..."
$pgReady = $false
for ($i = 0; $i -lt 30; $i++) {
    $status = (docker inspect verifat-web-postgres --format "{{.State.Health.Status}}" 2>$null)
    if ($status -eq "healthy") {
        $pgReady = $true
        break
    }
    Start-Sleep -Seconds 1
}
if (-not $pgReady) {
    Write-Error "PostgreSQL belum sehat setelah 30 detik."
    exit 1
}
Write-Host "[veriFAT] PostgreSQL siap."

$gowaBase = if ($env:GOWA_BASE_URL) { $env:GOWA_BASE_URL.TrimEnd("/") } else { "http://127.0.0.1:3010" }
$gowaUser = if ($env:GOWA_BASIC_AUTH_USER) { $env:GOWA_BASIC_AUTH_USER.Trim() } else { "" }
$gowaPass = if ($env:GOWA_BASIC_AUTH_PASSWORD) { $env:GOWA_BASIC_AUTH_PASSWORD.Trim() } elseif ($env:GOWA_BASIC_AUTH_PASS) { $env:GOWA_BASIC_AUTH_PASS.Trim() } else { "" }
$headers = @{}
if ($gowaUser -and $gowaPass) {
    $pair = "${gowaUser}:${gowaPass}"
    $b64 = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes($pair))
    $headers["Authorization"] = "Basic $b64"
}

Write-Host "[veriFAT] Memeriksa kesiapan gateway WhatsApp GoWA ($gowaBase)..."
$gowaReady = $false
$deviceSummary = "belum terhubung"
for ($i = 0; $i -lt 25; $i++) {
    try {
        $resp = Invoke-RestMethod -Uri "$gowaBase/app/devices" -Headers $headers -TimeoutSec 3
        if ($resp -and ($resp.code -eq "SUCCESS" -or $null -ne $resp.results)) {
            $gowaReady = $true
            $results = @($resp.results)
            $picked = $null
            if ($env:GOWA_DEVICE_ID) {
                $picked = $results | Where-Object { $_.device -eq $env:GOWA_DEVICE_ID } | Select-Object -First 1
            }
            if (-not $picked -and $results.Count -gt 0) {
                $picked = $results[0]
            }
            if ($picked -and $picked.jid) {
                $masked = Mask-PhoneJid -RawJid ([string]$picked.jid)
                $devName = if ($picked.name) { [string]$picked.name } else { [string]$picked.device }
                $deviceSummary = "$devName ($masked)"
            } else {
                $deviceSummary = "gateway aktif, belum ada perangkat WA tertaut"
            }
            break
        }
    } catch {
        Start-Sleep -Seconds 1
    }
}
if ($gowaReady) {
    Write-Host "[veriFAT] GoWA siap. Perangkat: $deviceSummary."
} else {
    Write-Warning "[veriFAT] GoWA belum merespons dalam 25 detik. Server web tetap dijalankan dan status dapat dipantau dari panel Admin."
}

$existing = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($existing) {
    $pids = $existing | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($procId in $pids) {
        if ($procId -and $procId -gt 0) {
            Write-Host "[veriFAT] Menghentikan proses lama pada port $Port (PID $procId)..."
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
        }
    }
    Start-Sleep -Milliseconds 600
}

$pythonExe = Join-Path $env:USERPROFILE ".verifat-web\Scripts\python.exe"
if (-not (Test-Path $pythonExe)) {
    $venvLocal = Join-Path $RepoRoot ".venv\Scripts\python.exe"
    if (Test-Path $venvLocal) {
        $pythonExe = $venvLocal
    } else {
        $pythonExe = "python"
    }
}

Push-Location $RepoRoot
try {
    Write-Host "[veriFAT] Memastikan migrasi PostgreSQL mutakhir..."
    & $pythonExe -c "from web.backend.db import apply_migrations; print('[veriFAT] Migrasi:', apply_migrations())"
    if ($LASTEXITCODE -ne 0) {
        Write-Warning "[veriFAT] Pemeriksaan migrasi PostgreSQL gagal. Periksa koneksi basis data dan VERIFAT_PG_DSN di web/infra/.env."
    }

    $distIndex = Join-Path $RepoRoot "web\frontend\dist\index.html"
    if ($AutoBuildFrontend -or -not (Test-Path $distIndex)) {
        $npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npmCmd) { $npmCmd = Get-Command npm -ErrorAction SilentlyContinue }
        if ($npmCmd) {
            Write-Host "[veriFAT] Membangun antarmuka frontend (web/frontend/dist)..."
            & $npmCmd.Source --prefix web/frontend run build
            if ($LASTEXITCODE -ne 0) {
                Write-Warning "[veriFAT] Build frontend gagal. Pastikan dependensi web/frontend sudah terpasang."
            }
        } else {
            Write-Warning "[veriFAT] Perintah npm tidak ditemukan sehingga build frontend dilewati."
        }
    }

    if ($Background) {
        if (-not (Test-Path $StateDir)) {
            New-Item -ItemType Directory -Path $StateDir -Force | Out-Null
        }
        $logOut = Join-Path $StateDir "verifat-web.log"
        $logErr = Join-Path $StateDir "verifat-web.err.log"
        $pidFile = Join-Path $StateDir "verifat-web.pid"
        $argsList = @("-m", "uvicorn", "web.backend.app:app", "--host", $HostBind, "--port", [string]$Port)
        $proc = Start-Process -FilePath $pythonExe -ArgumentList $argsList -WorkingDirectory $RepoRoot -RedirectStandardOutput $logOut -RedirectStandardError $logErr -PassThru -WindowStyle Hidden
        Set-Content -Path $pidFile -Value ([string]$proc.Id) -Encoding ASCII
        Write-Host "[veriFAT] Menunggu server web aktif di http://127.0.0.1:$Port (PID $($proc.Id))..."
        $webReady = $false
        for ($i = 0; $i -lt 30; $i++) {
            try {
                $health = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/v1/health" -TimeoutSec 3
                if ($health -and $health.ok -eq $true) {
                    $webReady = $true
                    Write-Host ("[veriFAT] Aktif. postgres={0} duckdb={1} whatsapp_bot={2}" -f $health.postgres, $health.duckdb, $health.whatsapp_bot.status)
                    break
                }
            } catch {
                Start-Sleep -Seconds 1
            }
        }
        if (-not $webReady) {
            Write-Warning "[veriFAT] Server web belum merespons /api/v1/health dalam 30 detik. Periksa $logErr."
        }
    } else {
        Write-Host "[veriFAT] Menjalankan server web pada http://${HostBind}:${Port}..."
        & $pythonExe -m uvicorn web.backend.app:app --host $HostBind --port $Port
    }
} finally {
    Pop-Location
}
