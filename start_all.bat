@echo off
setlocal enabledelayedexpansion
title WhatsApp CRM - Full Stack Launcher

echo ===============================================================================
echo                WHATSAPP CRM SAAS - FULL SYSTEM LAUNCHER
echo ===============================================================================
echo.

cd /d "%~dp0"

echo [1/2] Launching Backend Server (PHP Laravel)...
start "WhatsApp CRM - Backend" cmd /c "call start_backend.bat"

echo [2/2] Opening Frontend Applications in Browser...
timeout /t 3 /nobreak >nul
start http://127.0.0.1:8000/admin.html
start http://127.0.0.1:8000/tenant.html

echo.
echo All services launched!
echo - Backend & Admin: http://127.0.0.1:8000/admin.html
echo - Tenant Portal:   http://127.0.0.1:8000/tenant.html
echo.
pause
