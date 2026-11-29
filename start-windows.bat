@echo off
REM Serves JobFit at http://localhost:8000/ so everything (including the bundled PDF reader) works offline.
cd /d "%~dp0"
start "" cmd /c "timeout /t 2 >nul & start http://localhost:8000/"
where py >nul 2>nul && (py -m http.server 8000 & goto :eof)
where python >nul 2>nul && (python -m http.server 8000 & goto :eof)
echo Python was not found. Install it from https://www.python.org/downloads/ or open index.html directly (PDF reading then needs internet).
pause
