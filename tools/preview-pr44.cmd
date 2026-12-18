@echo off
chcp 65001 >nul
rem Предпросмотр рисования 23.5 из PR #44 (ветка claude/drawing235-tradingview-08fgbz), двойным щелчком.
rem Рабочую копию не трогает: ветку не переключает, файлы на dev не меняет.
rem Кладёт собранную страницу из ветки PR в отдельную папку lab\dist\23-5-pr44 (git её не видит)
rem и открывает её на том же сервере 23.5: http://127.0.0.1:8735/23-5-pr44/ ; обычный экран остаётся на /23-5/.
rem Повторный запуск берёт свежую версию ветки. Убрать предпросмотр: удалить папку lab\dist\23-5-pr44.

set BR=claude/drawing235-tradingview-08fgbz
set OUT=lab\dist\23-5-pr44
rem файл лежит в tools\ репозитория - берём этот репозиторий; иначе (скачан отдельно) - рабочую копию на ноутбуке
set REPO=%~dp0..
if not exist "%REPO%\lab\server.py" set REPO=C:\Users\Admin\Claude\dr-idr

cd /d "%REPO%" || (echo Не нашёл папку %REPO% & pause & exit /b 1)
where git >nul 2>nul || (echo Не найден git & pause & exit /b 1)

echo Скачиваю ветку PR #44...
git fetch origin %BR% || (echo Не удалось скачать ветку & pause & exit /b 1)

if not exist "%OUT%" mkdir "%OUT%"
> "%OUT%\.gitignore" echo *
git show FETCH_HEAD:lab/dist/23-5/index.html > "%OUT%\index.html" || (echo Нет index.html в ветке & pause & exit /b 1)
git show FETCH_HEAD:lab/dist/23-5/d24.js > "%OUT%\d24.js" || (echo Нет d24.js в ветке & pause & exit /b 1)
rem «От этой свечи» читает библиотеку по относительному пути anchor\ - даём ту же папку, что у /23-5/ (ссылка, не копия)
if not exist "%OUT%\anchor" if exist "lab\dist\23-5\anchor" mklink /J "%OUT%\anchor" "%CD%\lab\dist\23-5\anchor" >nul
for /f %%c in ('git rev-parse --short FETCH_HEAD') do echo Предпросмотр собран из коммита %%c

curl -s -o nul http://127.0.0.1:8735/23-5/ || (
  echo Сервер 23.5 не запущен, запускаю...
  call start-dr-lab-23-5.cmd -NoBrowser
)

start "" http://127.0.0.1:8735/23-5-pr44/
echo Открыл http://127.0.0.1:8735/23-5-pr44/  (обычный экран остаётся на /23-5/)
timeout /t 8 >nul
