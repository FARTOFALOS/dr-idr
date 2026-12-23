@echo off
chcp 65001 >nul
rem Предпросмотр жёлтых и белых RIZ на 23.5 (оператор 18.12.2026), двойным щелчком. Рабочую копию и рабочий экран не трогает.
rem Скачивает ветку PR, кладёт её страницу и чтение RIZ в отдельную папку lab\dist\23-5-riz (git её не видит)
rem и открывает предпросмотр рядом: http://127.0.0.1:8736/23-5/ ; рабочий экран остаётся на :8735/23-5/.
rem Предпросмотр ничего не пишет: свечи и всё остальное берёт у рабочего сервера 8735, в TradingView только читает.
rem В его окне раз в 30 секунд видно, какие жёлтые и белые RIZ он нашёл (сверить с TradingView). Закрыть окно - остановить.
rem Рисунки и настройки экрана в предпросмотре свои (другой адрес), рабочие не видны и не меняются.

set BR=claude/project-thread-kcieqy
set OUT=lab\dist\23-5-riz
set REPO=%~dp0..
if not exist "%REPO%\lab\server.py" set REPO=C:\Users\Admin\Claude\dr-idr
rem рабочий сервер поднимается только из рабочей копии, даже если этот файл запущен из папки ветки
set LIVE=C:\Users\Admin\Claude\dr-idr
if not exist "%LIVE%\start-dr-lab-23-5.cmd" set LIVE=%REPO%

cd /d "%REPO%" || (echo Не нашёл папку %REPO% & pause & exit /b 1)
where git >nul 2>nul || (echo Не найден git & pause & exit /b 1)

echo Скачиваю ветку предпросмотра...
git fetch origin %BR% || (echo Не удалось скачать ветку & pause & exit /b 1)
if not exist "%OUT%" mkdir "%OUT%"
> "%OUT%\.gitignore" echo *
for %%f in (lab/dist/23-5/index.html:index.html lab/dist/23-5/d24.js:d24.js lab/riz235.py:riz235.py lab/tv_riz.mjs:tv_riz.mjs tools/preview-riz.py:preview-riz.py) do (
  for /f "tokens=1,2 delims=:" %%a in ("%%f") do (
    git show FETCH_HEAD:%%a > "%OUT%\%%b" || (echo Нет %%a в ветке & pause & exit /b 1)
  )
)
for /f %%c in ('git rev-parse --short FETCH_HEAD') do echo Предпросмотр собран из коммита %%c

curl -s -o nul http://127.0.0.1:8735/23-5/ || (
  echo Сервер 23.5 не запущен, запускаю...
  call "%LIVE%\start-dr-lab-23-5.cmd" -NoBrowser
)

set PY=%LOCALAPPDATA%\Python\bin\python.exe
if not exist "%PY%" set PY=python
start "Предпросмотр RIZ 23.5" "%PY%" -B "%OUT%\preview-riz.py"
timeout /t 3 >nul
start "" http://127.0.0.1:8736/23-5/
echo Открыл http://127.0.0.1:8736/23-5/  (рабочий экран остаётся на :8735/23-5/)
timeout /t 8 >nul
