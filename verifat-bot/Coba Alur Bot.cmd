@echo off
call "%~dp0Mulai Bot.cmd" --tur --webhook
if errorlevel 1 exit /b 1
echo.
echo Buka "Mulai Bot.cmd" untuk mengetik pesan sendiri.
pause
