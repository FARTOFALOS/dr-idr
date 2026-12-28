@echo off
chcp 65001 >nul
rem Обновить рабочую копию DR Lab на ноутбуке до свежей ветки dev двойным щелчком.
rem Только вперёд (fast-forward): ничего не сбрасывает и не чистит. Если git отказывается - останавливается
rem и показывает состояние. Убирает предпросмотр lab\dist\23-5-pr44, если он был.
rem Страница 23.5 - готовые файлы lab\dist\23-5: серверу перезапуск не нужен, достаточно Ctrl+F5 во вкладке 23.5.

set OUT=lab\dist\23-5-pr44
rem файл лежит в tools\ репозитория - берём этот репозиторий; иначе (скачан отдельно) - рабочую копию на ноутбуке
set REPO=%~dp0..
if not exist "%REPO%\lab\server.py" set REPO=C:\Users\Admin\Claude\dr-idr

cd /d "%REPO%" || (echo Не нашёл папку %REPO% & pause & exit /b 1)
where git >nul 2>nul || (echo Не найден git & pause & exit /b 1)

set CUR=
for /f %%b in ('git rev-parse --abbrev-ref HEAD') do set CUR=%%b
if /i not "%CUR%"=="dev" (
  echo Рабочая копия стоит на ветке "%CUR%", а не на dev. Ничего не меняю.
  pause & exit /b 1
)

echo Скачиваю dev...
git fetch origin dev || (echo Не удалось скачать dev & pause & exit /b 1)
git pull --ff-only origin dev
if errorlevel 1 (
  echo.
  echo git не смог просто перейти вперёд: на ноутбуке есть свои правки или свои коммиты. Ничего не сбрасываю.
  echo Состояние рабочей копии:
  git status
  pause & exit /b 1
)

if exist "%OUT%" (
  if exist "%OUT%\anchor" rmdir "%OUT%\anchor"
  rmdir /s /q "%OUT%"
  echo Предпросмотр 23-5-pr44 убран.
)

for /f %%c in ('git rev-parse --short HEAD') do echo Рабочая копия на dev, коммит %%c
echo Перезагрузите вкладку 23.5: Ctrl+F5.
timeout /t 15 >nul
