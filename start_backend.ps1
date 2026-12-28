<#
.SYNOPSIS
WhatsApp CRM - Full Stack Launcher (Backend + Frontend)

.DESCRIPTION
Starts both Laravel backend server and Vite frontend dev server, and opens the browser.
#>

$Host.UI.RawUI.WindowTitle = "WhatsApp CRM - Full Stack Server"

Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host "                WHATSAPP CRM SAAS - FULL STACK RUNNER" -ForegroundColor Cyan
Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host ""

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

# Locate PHP
$PhpBin = $null
$PhpCheck = Get-Command php -ErrorAction SilentlyContinue
if ($PhpCheck) {
    $PhpBin = $PhpCheck.Source
} else {
    $SearchPaths = @(
        "C:\xampp\php\php.exe",
        "D:\xampp\php\php.exe",
        "E:\xampp\php\php.exe",
        "C:\laragon\bin\php\php-8.2*\php.exe",
        "C:\laragon\bin\php\php-8.3*\php.exe",
        "C:\php\php.exe",
        "C:\Program Files\PHP\php.exe"
    )
    foreach ($path in $SearchPaths) {
        $found = Get-Item $path -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($found) {
            $PhpBin = $found.FullName
            break
        }
    }
}

if (-not $PhpBin) {
    Write-Host "[ERROR] PHP executable could not be found!" -ForegroundColor Red
    Write-Host "Please install XAMPP / PHP or add php.exe to your PATH." -ForegroundColor Yellow
    Read-Host "Press Enter to exit..."
    exit 1
}

Write-Host "[OK] PHP Detected: $PhpBin" -ForegroundColor Green
Write-Host "[OK] Project Path: $ScriptDir" -ForegroundColor Green
Write-Host ""

# 1. Composer Check
if (-not (Test-Path "$ScriptDir\backend\vendor\autoload.php")) {
    Write-Host "[INFO] Backend dependencies not found. Running Composer install..." -ForegroundColor Yellow
    Set-Location "$ScriptDir\backend"
    & "$PhpBin" composer.phar install --no-interaction
    Set-Location $ScriptDir
}

# 2. Frontend NPM Check
if (Test-Path "$ScriptDir\frontend") {
    if (-not (Test-Path "$ScriptDir\frontend\node_modules")) {
        Write-Host "[INFO] Frontend dependencies not found. Running npm install..." -ForegroundColor Yellow
        Set-Location "$ScriptDir\frontend"
        cmd.exe /c "npm.cmd install"
        Set-Location $ScriptDir
    }
}

# 3. Copy dist if exists
if (-not (Test-Path "$ScriptDir\backend\public\admin.html")) {
    if (Test-Path "$ScriptDir\frontend\dist") {
        Copy-Item -Path "$ScriptDir\frontend\dist\*" -Destination "$ScriptDir\backend\public\" -Recurse -Force
    }
}

Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host " SERVICES STARTING:" -ForegroundColor White
Write-Host "  - Backend (Laravel)  : http://127.0.0.1:8000" -ForegroundColor Green
Write-Host "  - Frontend (Vite)    : http://localhost:5173" -ForegroundColor Green
Write-Host ""
Write-Host " ACCESS URLS:" -ForegroundColor White
Write-Host "  - Super Admin Panel  : http://localhost:5173/admin.html" -ForegroundColor Cyan
Write-Host "  - Tenant Panel       : http://localhost:5173/tenant.html" -ForegroundColor Cyan
Write-Host "  - Direct Backend API : http://127.0.0.1:8000/api/health" -ForegroundColor Cyan
Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host ""

# Start Frontend Vite Server in separate window
if (Test-Path "$ScriptDir\frontend") {
    Write-Host "[INFO] Launching Frontend Vite server in separate window..." -ForegroundColor Yellow
    Start-Process cmd.exe -ArgumentList "/k cd /d `"$ScriptDir\frontend`" && npm.cmd run dev"
}

# Open browser in background
Start-Job -ScriptBlock {
    Start-Sleep -Seconds 3
    Start-Process "http://localhost:5173/admin.html"
    Start-Process "http://localhost:5173/tenant.html"
} | Out-Null

Write-Host "[INFO] Starting Laravel Backend server in this window..." -ForegroundColor Yellow
Write-Host "[INFO] Press CTRL+C to stop the server." -ForegroundColor Yellow
Write-Host ""

# Run Laravel backend
Set-Location "$ScriptDir\backend"
& "$PhpBin" artisan serve --host=127.0.0.1 --port=8000