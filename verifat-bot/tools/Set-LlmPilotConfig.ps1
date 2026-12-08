<#
.SYNOPSIS
Menyimpan konfigurasi LLM pilot veriFAT secara terenkripsi (DPAPI Windows) di .pilot\connection\llm.xml.
#>
param(
    [ValidateSet('gemini', 'openai_compat')]
    [string]$Provider = 'gemini',

    [string]$Model = 'gemini-3.5-flash-lite',

    [ValidateSet('router', 'analyst')]
    [string]$Mode = 'analyst',

    [string]$BaseUrl = '',

    [int]$MaxDailyCalls = 200,

    [int]$TimeoutSec = 8,

    [ValidateSet('interactive', 'poll', 'text')]
    [string]$InteractiveMode = 'text',

    [ValidateSet('0', '1')]
    [string]$VoiceEnabled = '1',

    [ValidateSet('0', '1')]
    [string]$InvoiceOcrEnabled = '1',

    [switch]$Enable,

    [switch]$Disable
)

$ErrorActionPreference = 'Stop'
$bot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$state = Join-Path $bot '.pilot\connection'
$llmFile = Join-Path $state 'llm.xml'
$null = New-Item -ItemType Directory -Path $state -Force

$enabledFlag = if ($Disable) { '0' } elseif ($Enable) { '1' } else { '1' }

$apiKeySecure = $null
if ($Provider -eq 'gemini' -and $enabledFlag -eq '1') {
    $apiKeySecure = Read-Host -Prompt 'Masukkan Gemini API Key (tidak akan ditampilkan)' -AsSecureString
    if (-not $apiKeySecure -or $apiKeySecure.Length -eq 0) {
        throw 'API Key Gemini wajib diisi untuk mengaktifkan penyedia gemini.'
    }
} else {
    $apiKeySecure = ConvertTo-SecureString 'local-empty' -AsPlainText -Force
}

$config = [PSCustomObject]@{
    Enabled       = $enabledFlag
    Provider      = $Provider
    Model         = $Model
    Mode          = $Mode
    BaseUrl       = $BaseUrl
    MaxDailyCalls   = "$MaxDailyCalls"
    TimeoutSec      = "$TimeoutSec"
    InteractiveMode   = $InteractiveMode
    VoiceEnabled      = $VoiceEnabled
    InvoiceOcrEnabled = $InvoiceOcrEnabled
    ApiKey            = $apiKeySecure
}

$config | Export-Clixml -LiteralPath $llmFile
Write-Output "Konfigurasi LLM tersimpan terenkripsi di $llmFile (Enabled=$enabledFlag, Provider=$Provider, Model=$Model, Mode=$Mode, InteractiveMode=$InteractiveMode, Voice=$VoiceEnabled, InvoiceOCR=$InvoiceOcrEnabled)."
