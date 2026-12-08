<#
.SYNOPSIS
Memicu atau menampilkan daftar aturan peringatan keuangan proaktif pada WhatsApp pilot lokal (127.0.0.1:18765).
#>
param(
    [string]$AlertType = 'ap_due_urgent',

    [switch]$Force,

    [switch]$List,

    [int]$WebPort = 18765
)

$ErrorActionPreference = 'Stop'
$bot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$secretFile = Join-Path $bot '.pilot\connection\connection.xml'
if (-not (Test-Path $secretFile)) {
    throw 'Konfigurasi koneksi pilot belum ditemukan. Jalankan Start-WhatsAppPilot.ps1 terlebih dahulu.'
}

$plain = [Net.NetworkCredential]::new('', (Import-Clixml -LiteralPath $secretFile)).Password
$_, $sign = $plain.Split('/')
$headers = @{ 'X-Admin-Secret' = $sign }

if ($List) {
    $rulesResp = Invoke-RestMethod `
        -Method Get `
        -Uri "http://127.0.0.1:$WebPort/admin/alerts/rules" `
        -Headers $headers `
        -TimeoutSec 15
    Write-Output ("Skema: $($rulesResp.schema_version), footer kutipan aktif: $($rulesResp.include_reply_hint)")
    foreach ($r in $rulesResp.rules) {
        $statusText = if ($r.enabled) { 'AKTIF' } else { 'NONAKTIF' }
        $aliases = ($r.chat_aliases -join ', ')
        Write-Output ("- $($r.alert_type) [$statusText] jadwal=$($r.schedule_wib) WIB alias=[$aliases]")
    }
    return
}

$types = if ($AlertType -eq 'all') {
    $null
} else {
    @($AlertType)
}

$payloadObj = @{
    force = [bool]$Force
}
if ($null -ne $types) {
    $payloadObj['alert_types'] = $types
}
$payload = $payloadObj | ConvertTo-Json -Compress

$resp = Invoke-RestMethod `
    -Method Post `
    -Uri "http://127.0.0.1:$WebPort/admin/alerts/run" `
    -Headers $headers `
    -ContentType 'application/json' `
    -Body $payload `
    -TimeoutSec 15

Write-Output ("Pemicu peringatan selesai: terkirim=$($resp.sent_count), dilewati=$($resp.skipped_count).")
