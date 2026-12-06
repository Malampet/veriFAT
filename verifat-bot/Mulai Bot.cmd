@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "botRuntime=%USERPROFILE%\.verifat-web\Scripts\python.exe"
if not exist "%botRuntime%" set "botRuntime=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if exist "%botRuntime%" (
  "%botRuntime%" -B -X utf8 -m wa_preview.replay %*
) else (
  py -3 -B -X utf8 -m wa_preview.replay %*
)
set "botResult=%errorlevel%"
if not "%botResult%"=="0" pause
popd
exit /b %botResult%
