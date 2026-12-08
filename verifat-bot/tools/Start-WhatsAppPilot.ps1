$ErrorActionPreference = 'Stop'
$bot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$state = Join-Path $bot '.pilot\connection'
$secretFile = Join-Path $state 'connection.xml'
$name = 'verifat-bot-pilot-gowa'
$slot = 'verifat-bot-pilot'
$image = 'aldinokemal2104/go-whatsapp-web-multidevice@sha256:b895cf042eddee80d819a3245fcdde09ae71e57fc5ab074c6cd81504c4d64e44'
$port = 13011
$webPort = 18765
$python = Join-Path $env:USERPROFILE '.verifat-web\Scripts\python.exe'
if (-not (Test-Path $python)) { throw 'Python veriFAT Web belum tersedia.' }
$null = New-Item -ItemType Directory -Path $state -Force
if (-not (Test-Path $secretFile)) {
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $bytes = New-Object byte[] 32
        $rng.GetBytes($bytes)
        $pw = [BitConverter]::ToString($bytes).Replace('-','')
        $rng.GetBytes($bytes)
        $sign = [BitConverter]::ToString($bytes).Replace('-','')
        ConvertTo-SecureString "$pw/$sign" -AsPlainText -Force | Export-Clixml -LiteralPath $secretFile
    } finally { $rng.Dispose() }
}
$plain = [Net.NetworkCredential]::new('',(Import-Clixml -LiteralPath $secretFile)).Password
$pw, $sign = $plain.Split('/')
$env:APP_BASIC_AUTH = "pilot:$pw"
$env:WHATSAPP_WEBHOOK_SECRET = $sign
$instance = docker ps -a --filter "name=^/$name$" --format '{{.Names}}'
if ($LASTEXITCODE) { throw 'Docker Desktop belum tersedia.' }
if (-not $instance) {
    $null = docker run --detach --pull never --name $name --label 'verifat.role=isolated-pilot' --restart unless-stopped --publish '127.0.0.1:13011:3000' --mount 'type=volume,source=verifat-bot-pilot-session,target=/app/storages' --env APP_BASIC_AUTH --env WHATSAPP_WEBHOOK_SECRET --env TZ=Asia/Jakarta $image rest --port=3000 --os=veriFAT-Bot-Pilot --autoreply= --auto-mark-read=false --auto-download-media=false --ignore-status-media=true --full-history-sync=false --webhook="http://host.docker.internal:$webPort/webhooks/gowa" --webhook-events=message --webhook-ignore-jids=@g.us
    if ($LASTEXITCODE) { throw 'GoWA khusus bot belum bisa dimulai.' }
} else {
    $label = docker inspect --format '{{index .Config.Labels "verifat.role"}}' $name
    if ($label -ne 'isolated-pilot') { throw 'Nama kontainer sudah dipakai layanan lain.' }
    $null = docker start $name
    if ($LASTEXITCODE) { throw 'GoWA belum bisa dimulai.' }
}
$url = "http://127.0.0.1:$port/devices"
$headers = @{ Authorization = 'Basic ' + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($env:APP_BASIC_AUTH)) }
$devices = $null
foreach ($i in 1..25) {
    try { $devices = Invoke-RestMethod -Uri $url -Headers $headers -TimeoutSec 2; break }
    catch { Start-Sleep -Milliseconds 400 }
}
if (-not $devices -or $devices.code -notin 'SUCCESS','OK') { throw 'API khusus GoWA belum siap.' }
$protected = $false
try { $null = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 3 }
catch { $protected = [int]$_.Exception.Response.StatusCode -eq 401 }
if (-not $protected) { throw 'Akses tanpa autentikasi belum ditolak.' }
if (-not ($devices.results | Where-Object { $_.id -eq $slot })) {
    $null = Invoke-RestMethod -Method Post -Uri $url -Headers $headers -ContentType 'application/json' -Body (@{device_id=$slot}|ConvertTo-Json -Compress)
}
$env:VERIFAT_BOT_MODE = 'device-pilot'
$env:VERIFAT_BOT_BOOK = 'kas'
$env:VERIFAT_BOT_WAIT_FOR_LINK = '1'
$env:VERIFAT_BOT_SLOT = $slot
$env:VERIFAT_BOT_USER = 'pilot'
$env:VERIFAT_BOT_SECRET = $sign
$env:VERIFAT_BOT_PASSWORD = $pw
$env:VERIFAT_BOT_GOWA_PORT = "$port"
if (-not $env:VERIFAT_BOT_INTERACTIVE_MODE) {
    $env:VERIFAT_BOT_INTERACTIVE_MODE = 'text'
}
if (-not $env:VERIFAT_BOT_VOICE_ENABLED) {
    $env:VERIFAT_BOT_VOICE_ENABLED = '1'
}
if (-not $env:VERIFAT_BOT_INVOICE_OCR_ENABLED) {
    $env:VERIFAT_BOT_INVOICE_OCR_ENABLED = '1'
}
if (-not $env:VERIFAT_BOT_ALERTS_ENABLED) {
    $env:VERIFAT_BOT_ALERTS_ENABLED = '1'
}
if (-not $env:VERIFAT_BOT_ALERT_AP_TIME) {
    $env:VERIFAT_BOT_ALERT_AP_TIME = '08:00'
}
if (-not $env:VERIFAT_BOT_ALERT_CASH_TIME) {
    $env:VERIFAT_BOT_ALERT_CASH_TIME = '17:30'
}
$llmFile = Join-Path $state 'llm.xml'
if (Test-Path $llmFile) {
    $llmCfg = Import-Clixml -LiteralPath $llmFile
    $env:VERIFAT_BOT_LLM_ENABLED = "$($llmCfg.Enabled)"
    $env:VERIFAT_BOT_LLM_PROVIDER = "$($llmCfg.Provider)"
    $env:VERIFAT_BOT_LLM_MODEL = "$($llmCfg.Model)"
    $env:VERIFAT_BOT_LLM_MODE = "$($llmCfg.Mode)"
    if ($llmCfg.InteractiveMode) { $env:VERIFAT_BOT_INTERACTIVE_MODE = "$($llmCfg.InteractiveMode)" }
    if ($llmCfg.BaseUrl) { $env:VERIFAT_BOT_LLM_BASE_URL = "$($llmCfg.BaseUrl)" }
    if ($llmCfg.MaxDailyCalls) { $env:VERIFAT_BOT_LLM_MAX_DAILY_CALLS = "$($llmCfg.MaxDailyCalls)" }
    if ($llmCfg.TimeoutSec) { $env:VERIFAT_BOT_LLM_TIMEOUT_SEC = "$($llmCfg.TimeoutSec)" }
    if ($llmCfg.ApiKey -and "$($llmCfg.Provider)" -eq 'gemini') {
        $rawKey = [Net.NetworkCredential]::new('', $llmCfg.ApiKey).Password
        if ($rawKey -and $rawKey -ne 'local-empty') {
            $env:VERIFAT_BOT_LLM_API_KEY = $rawKey
        }
    }
}
$existing = Get-NetTCPConnection -State Listen -LocalPort $webPort -ErrorAction SilentlyContinue
if ($existing) {
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$($existing.OwningProcess)"
    if ($existing.LocalAddress -ne '127.0.0.1' -or $proc.CommandLine -notmatch 'wa_preview\.gateway:pilot_app') { throw 'Port webhook sedang digunakan aplikasi lain.' }
} else {
    $null = Start-Process -WindowStyle Hidden -FilePath $python -WorkingDirectory $bot -ArgumentList @('-B','-m','uvicorn','wa_preview.gateway:pilot_app','--factory','--host','127.0.0.1','--port',"$webPort",'--workers','1','--no-access-log') -RedirectStandardError (Join-Path $state 'backend.log') -RedirectStandardOutput (Join-Path $state 'backend.out') -PassThru
}
$ready = $false
foreach ($i in 1..25) {
    try { $null = Invoke-RestMethod -Uri "http://127.0.0.1:$webPort/webhooks/gowa" -Method Post -ContentType 'application/json' -Body '{}' -TimeoutSec 2 }
    catch { if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401) { $ready = $true; break } }
    Start-Sleep -Milliseconds 300
}
if (-not $ready) { throw 'Penerima webhook belum siap.' }
Write-Output "GoWA khusus siap di localhost $port. Webhook siap di localhost $webPort. Buku uji kas."
