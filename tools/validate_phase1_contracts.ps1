param(
    [string]$VeriFatRoot = (Split-Path -Parent $PSScriptRoot),
    [string]$Python = "python"
)
& $Python (Join-Path $PSScriptRoot "validate_phase1_contracts.py") --root $VeriFatRoot
exit $LASTEXITCODE