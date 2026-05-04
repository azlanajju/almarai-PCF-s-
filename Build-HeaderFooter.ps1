# Build Header/Footer PCFs only
# Usage: ./Build-HeaderFooter.ps1 2
#        ./Build-HeaderFooter.ps1 -Version 2
# Creates: ALMLogsheetFormHeaderSolutionV2, ALMLogsheetFormFooterSolutionV2

param(
    [Parameter(Mandatory = $true, Position = 0)]
    [ValidateNotNullOrEmpty()]
    [string]$Version
)

# Normalize version: digits only (e.g. "2" -> "2", "v3" -> "3")
$VersionNum = $Version -replace '^\s*v?\s*', '' -replace '\s*$', ''
if ($VersionNum -notmatch '^\d+$') {
    Write-Host "Error: Version must be a number (e.g. 1, 2, 3). You passed: '$Version'" -ForegroundColor Red
    exit 1
}

$BasePath = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }
$SolutionSuffix = "SolutionV$VersionNum"

$Builds = @(
    @{
        Name = "LogsheetFormHeader"
        SolutionDir = "LogsheetFormHeader\ALMLogsheetFormHeader$SolutionSuffix"
        PcfProj = "..\LogsheetFormHeader.pcfproj"
    },
    @{
        Name = "LogsheetFormFooter"
        SolutionDir = "LogsheetFormFooter\ALMLogsheetFormFooter$SolutionSuffix"
        PcfProj = "..\LogsheetFormFooter.pcfproj"
    }
)

$Failed = @()
$Success = @()

Write-Host "`nBuilding Header/Footer PCFs with solution version: V$VersionNum" -ForegroundColor Cyan

foreach ($build in $Builds) {
    $solutionPath = Join-Path -Path $BasePath -ChildPath $build.SolutionDir

    Write-Host "`n========================================" -ForegroundColor Cyan
    Write-Host " Building: $($build.Name)" -ForegroundColor Cyan
    Write-Host " Path: $($build.SolutionDir)" -ForegroundColor Gray
    Write-Host "========================================" -ForegroundColor Cyan

    try {
        if (-not (Test-Path $solutionPath)) {
            Write-Host "  Creating solution folder..." -ForegroundColor Yellow
            New-Item -ItemType Directory -Path $solutionPath -Force | Out-Null
        }

        Push-Location $solutionPath

        $slnFile = Get-ChildItem -Filter "*.cdsproj" -ErrorAction SilentlyContinue
        if (-not $slnFile) {
            pac solution init --publisher-name "ALMQD" --publisher-prefix "almqd"
            if ($LASTEXITCODE -ne 0) { throw "pac solution init failed" }
        }

        pac solution add-reference --path $build.PcfProj
        if ($LASTEXITCODE -ne 0) { throw "pac solution add-reference failed" }

        msbuild /t:build /restore
        if ($LASTEXITCODE -ne 0) { throw "msbuild failed" }

        $Success += $build.Name
        Write-Host "  OK: $($build.Name)" -ForegroundColor Green
    }
    catch {
        Write-Host "  FAILED: $($build.Name)" -ForegroundColor Red
        Write-Host "  Error: $_" -ForegroundColor Red
        $Failed += $build.Name
    }
    finally {
        Pop-Location
    }
}

# Summary
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host " Build Summary (Header/Footer V$VersionNum)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Succeeded: $($Success.Count)" -ForegroundColor Green
Write-Host "  Failed: $($Failed.Count)" -ForegroundColor $(if ($Failed.Count -gt 0) { "Red" } else { "Green" })
if ($Failed.Count -gt 0) {
    Write-Host "`n  Failed builds:" -ForegroundColor Red
    $Failed | ForEach-Object { Write-Host "    - $_" -ForegroundColor Red }
    exit 1
}
