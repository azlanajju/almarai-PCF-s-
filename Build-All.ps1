# PCF Build Script - Builds all PCF solutions
# Run from: C:\Users\muhammad.ajlan\Desktop\PCF projects\Almarai
# Or place in project root and execute

# Set to "Continue" to keep building even when one fails
param([switch]$StopOnFirstFailure)
$BasePath = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }

$Builds = @(
    @{
        Name = "LogsheetFormFooter"
        SolutionDir = "LogsheetFormFooter\ALMLSFormFooterSolutionV1"
        PcfProj = "..\LogsheetFormFooter.pcfproj"
    },
    @{
        Name = "LogsheetFormHeader"
        SolutionDir = "LogsheetFormHeader\ALMLSFormHeaderSolutionV1"
        PcfProj = "..\LogsheetFormHeader.pcfproj"
    },
    @{
        Name = "Sidebar"
        SolutionDir = "PCF Sidebar\ALMPCFSidebarSolutionV1"
        PcfProj = "..\PCF Sidebar.pcfproj"
    },
    @{
        Name = "QR Code Generator"
        SolutionDir = "QR-From-Git\QR_Code_Generator\ALMQRCodeGeneratorSolutionV1"
        PcfProj = "..\QR_Code_Generator.pcfproj"
    },
    @{
        Name = "TemplateCreationPCF Type1"
        SolutionDir = "TemplateCreationPCF_Type1\ALMTemplateCreationType1SolutionV1"
        PcfProj = "..\TemplateCreationPCF_Type1.pcfproj"
    },
    @{
        Name = "TemplateCreationPCF Type2"
        SolutionDir = "TemplateCreationPCF_Type2\ALMTemplateCreationType2SolutionV1"
        PcfProj = "..\TemplateCreationPCF_Type2.pcfproj"
    },
    @{
        Name = "TemplateCreationPCF Type3"
        SolutionDir = "TemplateCreationPCF_Type3\ALMTemplateCreationType3SolutionV1"
        PcfProj = "..\TemplateCreationPCF_Type3.pcfproj"
    },
    @{
        Name = "TemplateCreationPCF Type4"
        SolutionDir = "TemplateCreationPCF_Type4\ALMTemplateCreationType4SolutionV1"
        PcfProj = "..\TemplateCreationPCF_Type4.pcfproj"
    },
    @{
        Name = "PCF Advanced Camera Control"
        SolutionDir = "PCF Image Annotator\ALMPCFCameraControlSolutionV1"
        PcfProj = "..\PCF Advaced Camera Control.pcfproj"
    },
    @{
        Name = "LogSheetFormPCF Type1"
        SolutionDir = "LogSheetFormPCF_Type1\ALMLogSheetFormType1SolutionV1"
        PcfProj = "..\LogSheetFormPCF.pcfproj"
    },
    @{
        Name = "LogSheetFormPCF Type2"
        SolutionDir = "LogSheetFormPCF_Type2\ALMLogSheetFormType2SolutionV1"
        PcfProj = "..\LogSheetFormPCF_Type2.pcfproj"
    },
    @{
        Name = "LogSheetFormPCF Type3"
        SolutionDir = "LogSheetFormPCF_Type3\ALMLogSheetFormType3SolutionV1"
        PcfProj = "..\LogSheetFormPCF_Type3.pcfproj"
    },
    @{
        Name = "LogSheetFormPCF Type4"
        SolutionDir = "LogSheetFormPCF_Type4\ALMLogSheetFormType4SolutionV1"
        PcfProj = "..\LogSheetFormPCF_Type4.pcfproj"
    }
)

$Failed = @()
$Success = @()

foreach ($build in $Builds) {
    $solutionPath = Join-Path -Path $BasePath -ChildPath $build.SolutionDir
    
    Write-Host "`n========================================" -ForegroundColor Cyan
    Write-Host " Building: $($build.Name)" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
    
    try {
        # Create solution folder if it doesn't exist
        if (-not (Test-Path $solutionPath)) {
            Write-Host "  Creating solution folder..." -ForegroundColor Yellow
            New-Item -ItemType Directory -Path $solutionPath -Force | Out-Null
        }
        
        Push-Location $solutionPath
        
        # pac solution init (only run if solution doesn't exist yet)
        $slnFile = Get-ChildItem -Filter "*.cdsproj" -ErrorAction SilentlyContinue
        if (-not $slnFile) {
            pac solution init --publisher-name "ALMQD" --publisher-prefix "almqd"
            if ($LASTEXITCODE -ne 0) { throw "pac solution init failed" }
        }
        
        # Add reference
        pac solution add-reference --path $build.PcfProj
        if ($LASTEXITCODE -ne 0) { throw "pac solution add-reference failed" }
        
        # Build
        msbuild /t:build /restore
        if ($LASTEXITCODE -ne 0) { throw "msbuild failed" }
        
        $Success += $build.Name
        Write-Host "  OK: $($build.Name)" -ForegroundColor Green
    }
    catch {
        Write-Host "  FAILED: $($build.Name)" -ForegroundColor Red
        Write-Host "  Error: $_" -ForegroundColor Red
        $Failed += $build.Name
        if ($StopOnFirstFailure) {
            Pop-Location
            break
        }
    }
    finally {
        Pop-Location
    }
}

# Summary
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host " Build Summary" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Succeeded: $($Success.Count)" -ForegroundColor Green
Write-Host "  Failed: $($Failed.Count)" -ForegroundColor $(if ($Failed.Count -gt 0) { "Red" } else { "Green" })
if ($Failed.Count -gt 0) {
    Write-Host "`n  Failed builds:" -ForegroundColor Red
    $Failed | ForEach-Object { Write-Host "    - $_" -ForegroundColor Red }
    exit 1
}
