@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo [Troll-Project] Зупинка контейнерів (дані БД у volume troll_pg_data збережено)...
docker compose down
if errorlevel 1 (
  echo [ПОМИЛКА] Не вдалося зупинити контейнери.
  pause
  exit /b 1
)

echo.
echo Контейнери зупинено. Дані PostgreSQL збережено у volume "troll_pg_data".
pause
