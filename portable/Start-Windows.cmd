@echo off
setlocal
set "arch="
set "cpu=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "cpu=%PROCESSOR_ARCHITEW6432%"
if /I "%cpu%"=="AMD64" set "arch=amd64"
if /I "%cpu%"=="ARM64" set "arch=arm64"
if not defined arch (
  echo ToolReader requires Windows x64 or ARM64.
  pause
  exit /b 1
)
"%~dp0bin\toolreader-windows-%arch%.exe"
if errorlevel 1 pause
