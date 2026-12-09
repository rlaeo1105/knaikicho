@echo off
title Sagyu Helper Patch Packager
cd /d "%~dp0"

:MENU
cls
echo ==================================================
echo   Sagyu Helper - Team Patch Packager
echo ==================================================
echo.
echo   1. Start Work          - Save current baseline timestamp
echo   2. Make Patch (All)    - Zip all modified files
echo   3. Make Patch by Menu  - Zip only your assigned menu
echo   4. Exit
echo.
set /p choice="Select number (1-4): "

if "%choice%"=="1" goto MARK
if "%choice%"=="2" goto PACK_ALL
if "%choice%"=="3" goto MENU_AREA
if "%choice%"=="4" exit /b 0
goto MENU

:MARK
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\make_patch.ps1" -Mode mark
echo.
pause
goto MENU

:PACK_ALL
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\make_patch.ps1" -Mode pack -Area all
echo.
pause
exit /b 0

:MENU_AREA
cls
echo ==================================================
echo   Select Assigned Menu Area
echo ==================================================
echo.
echo   1. search  (components/search + search API + RAG/AI)
echo   2. revise  (components/revise + reason API + Diff/Docx)
echo   3. guide   (components/guide)
echo   4. main    (components/main + app/page,layout,css)
echo   5. admin   (components/admin + admin/alio/upload API)
echo   6. Back
echo.
set /p areaChoice="Select menu (1-6): "

if "%areaChoice%"=="1" set "AREA=search" & goto PACK_AREA
if "%areaChoice%"=="2" set "AREA=revise" & goto PACK_AREA
if "%areaChoice%"=="3" set "AREA=guide" & goto PACK_AREA
if "%areaChoice%"=="4" set "AREA=main" & goto PACK_AREA
if "%areaChoice%"=="5" set "AREA=admin" & goto PACK_AREA
if "%areaChoice%"=="6" goto MENU
goto MENU_AREA

:PACK_AREA
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\make_patch.ps1" -Mode pack -Area %AREA%
echo.
pause
exit /b 0
