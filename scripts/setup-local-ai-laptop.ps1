<#
.SYNOPSIS
  SETU Local Offline AI & Hardware Check Helper (Tuned for Intel i3-1220P / 8 GB RAM / Windows 11)
.DESCRIPTION
  Checks live CPU, RAM, and Disk space before optionally verifying Ollama + a lightweight 1.5B coding model
  so an 8 GB RAM laptop stays fast and never hangs.
#>

param([switch]$CheckOnly)

Write-Host "=== SETU Laptop Hardware & Local AI Readiness Check ===" -ForegroundColor Cyan

$os = Get-CimInstance Win32_OperatingSystem
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$disk = Get-PSDrive C

$totalRamGb = [math]::Round($os.TotalVisibleMemorySize / 1MB, 2)
$freeRamGb = [math]::Round($os.FreePhysicalMemory / 1MB, 2)
$freeDiskGb = [math]::Round($disk.Free / 1GB, 2)

Write-Host ("CPU       : {0} ({1} logical cores)" -f $cpu.Name, $cpu.NumberOfLogicalProcessors)
Write-Host ("Total RAM : {0} GB | Free RAM Now: {1} GB" -f $totalRamGb, $freeRamGb)
Write-Host ("Free Disk : {0} GB on C:" -f $freeDiskGb)

if ($totalRamGb -lt 12) {
  $recommendedModel = "qwen2.5-coder:1.5b"
  Write-Host "Recommended Model (8 GB Safe): $recommendedModel (~1.3 GB RAM, fast on CPU)" -ForegroundColor Yellow
} else {
  $recommendedModel = "qwen2.5-coder:7b"
  Write-Host "Recommended Model (16 GB+ Ready): $recommendedModel" -ForegroundColor Green
}

$ollamaCmd = Get-Command ollama -ErrorAction SilentlyContinue
if (-not $ollamaCmd) {
  Write-Host "`n[INFO] Ollama is not installed yet." -ForegroundColor Yellow
  Write-Host "Install free open-source Ollama cleanly on Windows using:"
  Write-Host "  winget install Ollama.Ollama" -ForegroundColor Green
  Write-Host "Then re-run this script to pull $recommendedModel (takes ~1 GB disk, Rs 0 cost)."
  exit 0
}

Write-Host "`n[OK] Ollama detected at: $($ollamaCmd.Source)" -ForegroundColor Green

if ($CheckOnly) {
  Write-Host "CheckOnly mode complete. Run without -CheckOnly to pull $recommendedModel."
  exit 0
}

if ($freeRamGb -lt 1.3) {
  Write-Host "[WARN] Free RAM is below 1.3 GB ($freeRamGb GB). Close heavy Chrome tabs before running local AI." -ForegroundColor Red
  exit 1
}

Write-Host "Checking/Pulling lightweight model: $recommendedModel ..."
ollama pull $recommendedModel
if ($LASTEXITCODE -ne 0) {
  Write-Host "[ERROR] Failed to pull $recommendedModel." -ForegroundColor Red
  exit 1
}

Write-Host "`nSet in your local .env or Admin AI Settings tab:" -ForegroundColor Cyan
Write-Host "  LOCAL_OLLAMA_URL=http://127.0.0.1:11434"
Write-Host "  LOCAL_OLLAMA_MODEL=$recommendedModel"
Write-Host "`nDone! Keep other heavy apps closed while using offline local AI." -ForegroundColor Green
