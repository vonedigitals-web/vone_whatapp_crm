@echo off
title WhatsApp CRM - Backend (Laravel)
cd /d "%~dp0backend"

echo ===================================================
echo   Starting WhatsApp CRM Backend (Port 8000)...
echo ===================================================

C:\xampp\php\php.exe artisan serve --host=127.0.0.1 --port=8000
if errorlevel 1 (
    php artisan serve --host=127.0.0.1 --port=8000
)
pause
