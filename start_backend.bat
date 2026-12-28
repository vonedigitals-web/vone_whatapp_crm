@echo off
setlocal enabledelayedexpansion
title WhatsApp CRM - Full Stack (Backend + Frontend)

echo ===============================================================================
echo               WHATSAPP CRM SAAS - FULL STACK RUNNER
echo ===============================================================================
echo.

:: Switch to root project directory
cd /d "%~dp0"

:: -----------------------------------------------------------------------------
:: 1. Locate PHP Binary
:: -----------------------------------------------------------------------------
set "PHP_BIN="

:: Check if php is in system PATH
where php >nul 2>nul
if %errorlevel% equ 0 (
    for /f "delims=" %%I in ('where php') do (
        if not defined PHP_BIN set "PHP_BIN=%%I"
    )
)

:: Check standard XAMPP / Laragon paths
if not defined PHP_BIN if exist "C:\xampp\php\php.exe" set "PHP_BIN=C:\xampp\php\php.exe"
if not defined PHP_BIN if exist "D:\xampp\php\php.exe" set "PHP_BIN=D:\xampp\php\php.exe"
if not defined PHP_BIN if exist "E:\xampp\php\php.exe" set "PHP_BIN=E:\xampp\php\php.exe"
if not defined PHP_BIN if exist "C:\php\php.exe" set "PHP_BIN=C:\php\php.exe"
if not defined PHP_BIN if exist "C:\Program Files\PHP\php.exe" set "PHP_BIN=C:\Program Files\PHP\php.exe"

:php_found
if not defined PHP_BIN (
    echo [ERROR] PHP executable not found!
    echo Please install XAMPP / PHP or add php.exe to your system PATH.
    echo.
    pause
    exit /b 1
)

echo [OK] PHP Detected: %PHP_BIN%
echo [OK] Project Path: %CD%
echo.

:: -----------------------------------------------------------------------------
:: 2. Ensure Backend Dependencies (Composer)
:: -----------------------------------------------------------------------------
if not exist "backend\vendor\autoload.php" (
    echo [INFO] Backend vendor dependencies not found. Installing...
    cd /d "%~dp0backend"
    "%PHP_BIN%" composer.phar install --no-interaction
    cd /d "%~dp0"
    if errorlevel 1 (
        echo [ERROR] Composer install failed.
        pause
        exit /b 1
    )
)

:: -----------------------------------------------------------------------------
:: 3. Ensure Environment File (.env)
:: -----------------------------------------------------------------------------
if not exist "backend\.env" (
    if exist "backend\.env.example" (
        echo [INFO] Creating .env from .env.example...
        copy "backend\.env.example" "backend\.env" >nul
        cd /d "%~dp0backend"
        "%PHP_BIN%" artisan key:generate
        cd /d "%~dp0"
    )
)

:: -----------------------------------------------------------------------------
:: 4. Ensure Frontend Dependencies (NPM)
:: -----------------------------------------------------------------------------
if exist "frontend" (
    if not exist "frontend\node_modules" (
        echo [INFO] Frontend node_modules not found. Running npm install...
        cd /d "%~dp0frontend"
        call npm.cmd install
        cd /d "%~dp0"
    )
)

:: -----------------------------------------------------------------------------
:: 5. Copy Frontend Dist Assets into Laravel Public Folder (Fallback)
:: -----------------------------------------------------------------------------
if not exist "backend\public\admin.html" (
    if exist "frontend\dist" (
        xcopy /E /I /Y "frontend\dist\*" "backend\public\" >nul 2>nul
    )
)

echo ===============================================================================
echo  SERVICES STARTING:
echo   - Backend (Laravel)  : http://127.0.0.1:8000
echo   - Frontend (Vite)    : http://localhost:5173
echo.
echo  ACCESS URLS:
echo   - Super Admin Panel  : http://localhost:5173/admin.html
echo   - Tenant Panel       : http://localhost:5173/tenant.html
echo   - Direct Backend API : http://127.0.0.1:8000/api/health
echo ===============================================================================
echo.

:: -----------------------------------------------------------------------------
:: 6. Launch Frontend Dev Server in New Window
:: -----------------------------------------------------------------------------
if exist "frontend" (
    echo [INFO] Launching Frontend (Vite) in a separate window...
    start "WhatsApp CRM - Frontend (Vite)" /d "%~dp0frontend" cmd /c "npm.cmd run dev"
)

:: -----------------------------------------------------------------------------
:: 7. Launch Browser automatically after 3 seconds
:: -----------------------------------------------------------------------------
start "" /b cmd /c "ping 127.0.0.1 -n 4 >nul && start http://localhost:5173/admin.html && start http://localhost:5173/tenant.html"

echo [INFO] Starting Backend Laravel Server in this window...
echo [INFO] Press CTRL+C to stop the backend.
echo.

:: -----------------------------------------------------------------------------
:: 8. Run Laravel Backend Server
:: -----------------------------------------------------------------------------
cd /d "%~dp0backend"
"%PHP_BIN%" artisan serve --host=127.0.0.1 --port=8000

if errorlevel 1 (
    echo.
    echo [ERROR] Laravel server stopped with an error.
    pause
)