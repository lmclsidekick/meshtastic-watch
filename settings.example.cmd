@echo off
rem Settings for run.cmd. Copy this file to settings.cmd, then remove "rem " from the lines you want.
rem run.cmd reads settings.cmd every time it starts. settings.cmd is not shared by git, so tokens stay on this PC.

rem --- Port for the page (default 3000)
rem set PORT=3000

rem --- Use the page from other devices: see "Access from other devices" in README.md
rem set BIND_ADDRESS=0.0.0.0
rem set ACCESS_TOKEN=pick-a-long-random-secret

rem --- Phone alerts: see "Phone alerts" in README.md (then run: npm.cmd run notify:test)
rem set NOTIFY_NTFY_URL=https://ntfy.sh/pick-a-long-random-topic
rem set NOTIFY_TELEGRAM_TOKEN=
rem set NOTIFY_TELEGRAM_CHAT=
rem set NOTIFY_WEBHOOK_URL=
rem set NOTIFY_KINDS=message,battery,quiet,back,new

rem --- History
rem set RETENTION_DAYS=7
rem set DATA_DIR=C:\path\to\meshtastic-watch-data

rem --- USB radios: use the Node serial library instead of Windows' own serial reader (see README, Windows)
rem set USB_READER=serialport
