<#
.SYNOPSIS
Mendaftarkan, memeriksa, atau menghapus tugas otomatis Windows Task Scheduler agar veriFAT Bot aktif saat login Windows.
#>
param(
    [ValidateSet('duckdb', 'live', 'kas', 'alpha')]
    [string]$Book = 'live',

    [string]$DuckDbPath = '',

    [string]$AccountingSyncCmd = '',

    [switch]$Status,

    [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$taskName = 'veriFAT-Bot-Pilot-LiveAutoStart'
$startScript = (Resolve-Path (Join-Path $PSScriptRoot 'Start-WhatsAppPilot.ps1')).Path

if ($Status) {
    $existing = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
    if (-not $existing) {
        Write-Output "Tugas '$taskName' belum terdaftar."
        return
    }
    $info = Get-ScheduledTaskInfo -TaskName $taskName
    Write-Output "Tugas: $($existing.TaskName)"
    Write-Output "Status: $($existing.State)"
    Write-Output "Terakhir jalan: $($info.LastRunTime)"
    Write-Output "Kode hasil terakhir: $($info.LastTaskResult)"
    return
}

if ($Uninstall) {
    $existing = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
    if ($existing) {
        Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
        Write-Output "Tugas '$taskName' berhasil dihapus."
    } else {
        Write-Output "Tugas '$taskName' tidak ditemukan."
    }
    return
}

$argParts = @(
    '-NoProfile',
    '-ExecutionPolicy', 'Bypass',
    '-WindowStyle', 'Hidden',
    '-File', "`"$startScript`"",
    '-Book', $Book,
    '-EnsureDocker'
)
if ($DuckDbPath) { $argParts += @('-DuckDbPath', "`"$DuckDbPath`"") }
if ($AccountingSyncCmd) { $argParts += @('-AccountingSyncCmd', "`"$AccountingSyncCmd`"") }

$currentUser = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ($argParts -join ' ')
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $currentUser
$principal = New-ScheduledTaskPrincipal -UserId $currentUser -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 2)

Register-ScheduledTask `
    -TaskName $taskName `
    -Action $action `
    -Trigger $trigger `
    -Principal $principal `
    -Settings $settings `
    -Description "Menyalakan Docker Desktop, GoWA, dan daemon veriFAT Bot otomatis saat login Windows (Book=$Book)." `
    -Force | Out-Null

Write-Output "Tugas '$taskName' berhasil didaftarkan (AtLogOn untuk $env:USERNAME, Book=$Book)."
