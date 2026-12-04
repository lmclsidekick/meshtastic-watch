@echo off
rem Meshtastic Watch for Windows. Double-click this file, or run it from a terminal:
rem     run.cmd                    reconnects to the last radio (or pick one on the page)
rem     run.cmd serial COM4        a USB radio
rem     run.cmd ble                the first Bluetooth radio found
rem     run.cmd tcp 192.168.1.50   a WiFi radio
rem Settings (access token, phone alerts...) go in settings.cmd: copy settings.example.cmd to start one.
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org or run:
  echo     winget install OpenJS.NodeJS.LTS
  echo then open a new window and run this again.
  pause
  exit /b 1
)

rem (by full path: some setups don't run programs from the current folder by name)
if exist "%~dp0settings.cmd" call "%~dp0settings.cmd"

if not exist node_modules\ (
  echo First run: installing what Meshtastic Watch needs. This takes a minute...
  call npm.cmd install
  if errorlevel 1 (
    echo.
    echo npm install failed: see the messages above.
    pause
    exit /b 1
  )
)

if not exist node_modules\@abandonware\noble\build\Release\noble.node (
  echo Note: Bluetooth radios won't work until the Bluetooth module is built. USB and WiFi radios work now.
  echo To build it, install the Visual Studio Build Tools with "Desktop development with C++", then run:
  echo     npm.cmd rebuild @abandonware/noble
  echo See "Windows" in README.md.
  echo.
)

call npm.cmd start -- %*
if errorlevel 1 pause
