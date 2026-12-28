@echo off
chcp 65001 >nul
rem Список жёлтых и белых RIZ, которые сейчас видны на твоём TradingView (оператор 19.12.2026), двойным щелчком.
rem Скачивает ветку PR #45, кладёт чтение RIZ в отдельную папку lab\dist\23-5-riz (git её не видит),
rem один раз читает TradingView ТОЛЬКО на чтение и печатает по NQ, ES, YM: цену, цифры, ТФ и время первой свечи по Киеву.
rem Рабочую копию, сервер 23.5 (8735) и TradingView не меняет; сервер не запускает. Окно ждёт нажатия клавиши.

set BR=claude/project-thread-kcieqy
set OUT=lab\dist\23-5-riz
set REPO=%~dp0..
if not exist "%REPO%\lab\server.py" set REPO=C:\Users\Admin\Claude\dr-idr

cd /d "%REPO%" || (echo Не нашёл папку %REPO% & pause & exit /b 1)
where git >nul 2>nul || (echo Не найден git & pause & exit /b 1)
where node >nul 2>nul || (echo Не найден node & pause & exit /b 1)

git fetch -q origin %BR% || (echo Не удалось скачать ветку & pause & exit /b 1)
if not exist "%OUT%" mkdir "%OUT%"
> "%OUT%\.gitignore" echo *
for %%f in (lab/riz235.py:riz235.py lab/tv_riz.mjs:tv_riz.mjs tools/list-riz.py:list-riz.py) do (
  for /f "tokens=1,2 delims=:" %%a in ("%%f") do (
    git show FETCH_HEAD:%%a > "%OUT%\%%b" || (echo Нет %%a в ветке & pause & exit /b 1)
  )
)
for /f %%c in ('git rev-parse --short FETCH_HEAD') do echo Чтение RIZ из коммита %%c
echo.

set PY=%LOCALAPPDATA%\Python\bin\python.exe
if not exist "%PY%" set PY=python
"%PY%" -B "%OUT%\list-riz.py"
echo.
pause
