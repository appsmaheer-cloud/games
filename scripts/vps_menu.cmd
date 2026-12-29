@echo off
title VPS Manager - Laskar Birrul Walidain (maheerapps.my.id)
color 0E

set "VPS_HOST=139.190.109.197"
set "VPS_USER=maheer"
set "SSH_KEY=%USERPROFILE%\.ssh\maheerapps_key.pem"
set "APP_DIR=/opt/maheerapps/adventure-ayah-anak"
set "SSH_PORT=22"
for /f %%P in ('powershell -NoProfile -Command "$c=New-Object System.Net.Sockets.TcpClient; try{ if($c.BeginConnect('139.190.109.197',22,$null,$null).AsyncWaitHandle.WaitOne(1500,$false) -and $c.Connected){'22'} else {'2222'} }catch{'2222'}finally{$c.Close()}"') do set "SSH_PORT=%%P"

:MENU
cls
echo ============================================================================
echo   MENU KELOLA VPS GAME - LASKAR BIRRUL WALIDAIN (adventure.maheerapps.my.id)
echo ============================================================================
echo   Key  : %SSH_KEY%
echo   Host : %VPS_USER%@%VPS_HOST% (Port Otomatis: %SSH_PORT%)
echo ============================================================================
echo.
echo   [1] Masuk SSH VPS (Port Otomatis %SSH_PORT% + Tunnel NPM 18181)
echo   [2] Masuk SSH VPS (Port 2222 Manual)
echo   [3] Update Game di VPS Otomatis (git pull + rebuild Docker + cek health)
echo   [4] Cek Status Docker & Log Error Terakhir di VPS
echo   [5] Jalankan Backup Database Keluarga di VPS Sekarang
echo   [6] Cek Koneksi Port SSH (2222 & 22) dari WiFi Saat Ini
echo   [7] Buka Website Game & Panel Nginx Proxy Manager
echo   [0] Keluar
echo.
set /p PILIH=Pilih nomor [0-7]: 

if "%PILIH%"=="1" goto SSH_2222
if "%PILIH%"=="2" goto SSH_22
if "%PILIH%"=="3" goto UPDATE_VPS
if "%PILIH%"=="4" goto LOGS_VPS
if "%PILIH%"=="5" goto BACKUP_VPS
if "%PILIH%"=="6" goto TEST_PORT
if "%PILIH%"=="7" goto OPEN_WEB
if "%PILIH%"=="0" exit /b 0
goto MENU

:SSH_2222
echo.
echo [INFO] Membuka SSH Port %SSH_PORT% + Tunnel NPM (http://127.0.0.1:18181)...
ssh -4 -p %SSH_PORT% -o ConnectTimeout=8 -o ServerAliveInterval=30 -i "%SSH_KEY%" -L 18181:127.0.0.1:8181 -L 19443:127.0.0.1:9443 %VPS_USER%@%VPS_HOST%
echo.
pause
goto MENU

:SSH_22
echo.
echo [INFO] Membuka SSH Port 2222 Manual...
ssh -4 -p 2222 -o ConnectTimeout=8 -o ServerAliveInterval=30 -i "%SSH_KEY%" -L 18181:127.0.0.1:8181 %VPS_USER%@%VPS_HOST%
echo.
pause
goto MENU

:UPDATE_VPS
echo.
echo [INFO] Menjalankan update otomatis di VPS (Port %SSH_PORT%)...
ssh -4 -p %SSH_PORT% -o ConnectTimeout=8 -i "%SSH_KEY%" %VPS_USER%@%VPS_HOST% "cd %APP_DIR% && git pull origin main && sudo docker compose up -d --build && sudo docker network connect proxy adventure_ayah_anak_app 2>/dev/null || true && curl -s http://127.0.0.1:2567/health && echo ''"
echo.
echo [SELESAI] Jika muncul {"ok":true,...}, silakan refresh browser Anda.
pause
goto MENU

:LOGS_VPS
echo.
echo [INFO] Mengambil status container & 40 baris log terakhir...
ssh -4 -p %SSH_PORT% -o ConnectTimeout=8 -i "%SSH_KEY%" %VPS_USER%@%VPS_HOST% "sudo docker ps --filter name=adventure_ayah_anak_app && echo '--- LOG TERAKHIR ---' && sudo docker logs --tail 40 adventure_ayah_anak_app"
echo.
pause
goto MENU

:BACKUP_VPS
echo.
echo [INFO] Menjalankan backup database keluarga di VPS...
ssh -4 -p %SSH_PORT% -o ConnectTimeout=8 -i "%SSH_KEY%" %VPS_USER%@%VPS_HOST% "bash %APP_DIR%/scripts/backup_vps.sh && ls -lh %APP_DIR%/data/backups/"
echo.
pause
goto MENU

:TEST_PORT
echo.
echo [INFO] Menguji jalur WiFi saat ini ke %VPS_HOST%...
powershell -NoProfile -Command "foreach($p in 2222,22,80,443){ $r = Test-NetConnection -ComputerName '%VPS_HOST%' -Port $p -WarningAction SilentlyContinue; Write-Host ('Port ' + $p + ' : ' + ($(if($r.TcpTestSucceeded){'TERBUKA'}else{'TERBLOKIR / TIMEOUT'}))) }"
echo.
echo Catatan: Jika Port 2222 & 22 TERBLOKIR di WiFi Kantor, gunakan Hotspot HP / VPN.
pause
goto MENU

:OPEN_WEB
start https://adventure.maheerapps.my.id
start http://127.0.0.1:18181
goto MENU
