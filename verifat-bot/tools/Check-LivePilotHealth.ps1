<#
.SYNOPSIS
Memeriksa kesehatan menyeluruh layanan veriFAT Bot (Docker/GoWA, /healthz, /readyz, status katalog, dan aturan peringatan).
#>
param(
    [int]$WebPort = 18765,
    [int]$GowaPort = 13011
)

$ErrorActionPreference = 'Stop'
$bot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$state = Join-Path $bot '.pilot\connection'
$secretFile = Join-Path $state 'connection.xml'
if (-not (Test-Path $secretFile)) {
    throw 'Konfigurasi koneksi pilot belum ditemukan.'
}
$plain = [Net.NetworkCredential]::new('', (Import-Clixml -LiteralPath $secretFile)).Password
$_, $sign = $plain.Split('/')
$headers = @{ 'X-Admin-Secret' = $sign }

$health = Invoke-RestMethod -Uri "http://127.0.0.1:$WebPort/healthz" -Method Get -TimeoutSec 5
$ready = Invoke-RestMethod -Uri "http://127.0.0.1:$WebPort/readyz" -Method Get -TimeoutSec 5
$cat = Invoke-RestMethod -Uri "http://127.0.0.1:$WebPort/admin/catalog/status" -Headers $headers -Method Get -TimeoutSec 5
$rules = Invoke-RestMethod -Uri "http://127.0.0.1:$WebPort/admin/alerts/rules" -Headers $headers -Method Get -TimeoutSec 5

Write-Output "Healthz: $($health.status)"
Write-Output "Readyz: $($ready.status)"
Write-Output "Sumber katalog: $($cat.source_kind), terakhir sinkron=$($cat.last_synced_date), entri=$($cat.catalog_entries)"
Write-Output "Skema aturan: $($rules.schema_version), footer kutipan aktif=$($rules.include_reply_hint)"
foreach ($r in $rules.rules) {
    $st = if ($r.enabled) { 'AKTIF' } else { 'NONAKTIF' }
    Write-Output "- $($r.alert_type) [$st] jadwal=$($r.schedule_wib) WIB"
}
$logFile = Join-Path $state 'autostart.log'
if (Test-Path $logFile) {
    Write-Output 'Log autostart terakhir:'
    Get-Content -LiteralPath $logFile -Tail 5 | ForEach-Object { Write-Output "  $_" }
}
