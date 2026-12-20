$ErrorActionPreference = "Stop"

$InfraDir = $PSScriptRoot
$RepoRoot = Split-Path (Split-Path $InfraDir -Parent) -Parent
$EnvFile = Join-Path $InfraDir ".env"

function Resolve-GitExe {
    $cmd = Get-Command git -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $candidates = @(
        (Join-Path $env:LOCALAPPDATA "Programs\MinGit\cmd\git.exe"),
        "C:\Program Files\Git\cmd\git.exe",
        "C:\Program Files (x86)\Git\cmd\git.exe"
    )
    foreach ($item in $candidates) {
        if (Test-Path $item) { return $item }
    }
    return $null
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

$gitExe = Resolve-GitExe
if (-not $gitExe) {
    Write-Error "Perintah git tidak ditemukan. Pasang Git atau MinGit lalu jalankan ulang skrip ini."
    exit 1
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
    Write-Host "[veriFAT] Menarik pembaruan repositori dengan mode aman (git pull --ff-only)..."
    & $gitExe pull --ff-only
    if ($LASTEXITCODE -ne 0) {
        Write-Error "git pull --ff-only gagal. Periksa perubahan lokal atau konflik branch sebelum melanjutkan."
        exit 1
    }

    if (Test-Path $EnvFile) {
        Load-DotEnv -Path $EnvFile
        Write-Host "[veriFAT] Menjalankan migrasi PostgreSQL secara idempoten..."
        & $pythonExe -c "from web.backend.db import apply_migrations; print('[veriFAT] Migrasi:', apply_migrations())"
        if ($LASTEXITCODE -ne 0) {
            Write-Warning "[veriFAT] Migrasi PostgreSQL gagal. Pastikan kontainer PostgreSQL sedang berjalan."
        }
    } else {
        Write-Warning "[veriFAT] Berkas web/infra/.env belum ditemukan; langkah migrasi PostgreSQL dilewati."
    }

    $npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if (-not $npmCmd) { $npmCmd = Get-Command npm -ErrorAction SilentlyContinue }
    if ($npmCmd) {
        Write-Host "[veriFAT] Membangun ulang antarmuka frontend..."
        & $npmCmd.Source --prefix web/frontend run build
        if ($LASTEXITCODE -ne 0) {
            Write-Error "Build frontend gagal."
            exit 1
        }
    } else {
        Write-Warning "[veriFAT] Perintah npm tidak ditemukan; build frontend dilewati."
    }

    Write-Host "[veriFAT] Pembaruan selesai. Data PostgreSQL, DuckDB, dan berkas konfigurasi perusahaan tetap aman."
    Write-Host "[veriFAT] Jalankan web\infra\start-verifat.ps1 untuk menyalakan ulang server."
} finally {
    Pop-Location
}
