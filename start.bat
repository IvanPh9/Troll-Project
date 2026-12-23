@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist ".env" (
  echo [Troll-Project] .env не знайдено — створюю з .env.example...
  copy ".env.example" ".env" >nul
)

docker info >nul 2>&1
if errorlevel 1 (
  echo [ПОМИЛКА] Docker Desktop не запущено. Запустіть Docker Desktop і повторіть ще раз.
  pause
  exit /b 1
)

echo [Troll-Project] Запуск PostgreSQL 18 + Backend-заглушка + Frontend...
docker compose up -d --build
if errorlevel 1 (
  echo [ПОМИЛКА] Не вдалося підняти контейнери. Перевірте логи вище.
  pause
  exit /b 1
)

for /f "usebackq eol=# tokens=1,* delims==" %%A in (".env") do (
  set "%%A=%%B"
)

echo.
echo ============================================================
echo   Усі сервіси запущено!
echo   Frontend (Nginx):    http://localhost:%FRONTEND_PORT%
echo   Backend (Spring):    http://localhost:%BACKEND_PORT%/api/health
echo   PostgreSQL (для ER): localhost:%TROLL_DB_PORT%
echo     DB Name:  %TROLL_DB_NAME%
echo     User:     %TROLL_DB_USER%
echo     Password: %TROLL_DB_PASSWORD%
echo     JDBC URL: %DB_EXTERNAL_JDBC_URL%
echo ============================================================
echo.
docker compose ps
echo.
pause
