@echo off
chcp 65001 >nul
title 사규도우미 - Git 동기화 (올리기 / 받기)
cd /d "%~dp0"

:MENU
cls
echo ==================================================
echo   사규도우미 - Git 동기화 (회사 / 집 / 팀원 공용)
echo ==================================================
echo.
echo   1. 최신 코드 받기     - 작업 시작 전 실행 (git pull)
echo   2. 작업 내용 올리기   - 작업 완료 후 실행 (git push)
echo   3. 변경된 파일 보기   - 현재 수정 상태 확인 (git status)
echo   4. 종료
echo.
set /p choice="번호를 선택하세요 (1-4): "

if "%choice%"=="1" goto PULL
if "%choice%"=="2" goto PUSH
if "%choice%"=="3" goto STATUS
if "%choice%"=="4" exit /b 0
goto MENU

:PULL
echo.
echo [안내] GitHub에서 최신 코드를 받아옵니다...
git pull origin main
echo.
pause
goto MENU

:PUSH
echo.
set "HAS_CHANGES="
for /f "delims=" %%i in ('git status --porcelain') do set "HAS_CHANGES=1"

if not defined HAS_CHANGES goto DO_PUSH_ONLY

set "msg="
set /p msg="작업 내용 한 줄 설명 (그냥 엔터치면 기본 문구로 저장): "
if "%msg%"=="" set "msg=작업 내용 업데이트"
echo.
echo [1/2] 변경된 파일을 저장(커밋)합니다...
git add .
git commit -m "%msg%"
echo.
echo [2/2] GitHub에 업로드(푸시)합니다...
goto DO_PUSH

:DO_PUSH_ONLY
echo [안내] 아직 올라가지 않은 커밋을 GitHub에 업로드합니다...

:DO_PUSH
git push -u origin main
echo.
pause
goto MENU

:STATUS
echo.
git status
echo.
pause
goto MENU
