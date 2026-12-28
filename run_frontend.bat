@echo off
title WhatsApp CRM - Frontend (Vite)
cd /d "%~dp0frontend"

echo ===================================================
echo   Starting WhatsApp CRM Frontend (Port 5173)...
echo ===================================================

call npm.cmd run dev
pause
