@echo off
REM CumHen web host - serves the chain and captures console logs
cd /d "%~dp0"
echo.
echo  ============================
echo   CumHen 14.04 web host
echo  ============================
echo.
echo  Local:   http://localhost:8000/
echo  PS4:     http://YOUR-PC-IP:8000/cumhen/
echo.
echo  Find your IP with:  ipconfig
echo  Logs are written to: web\logs\
echo.
python serve.py
