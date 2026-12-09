@echo off
chcp 65001 >nul
title 사규도우미 - 팀원 최초 설치 (GitHub 자동 내려받기)
cd /d "%~dp0"

echo ==================================================
echo   사규도우미 - 팀원 PC 최초 설치 도우미
echo ==================================================
echo.

where git >nul 2>&1
if errorlevel 1 goto NO_GIT

where node >nul 2>&1
if errorlevel 1 (
  echo [참고] Node.js가 아직 설치되어 있지 않습니다.
  echo        다운로드 완료 후 https://nodejs.org 에서 LTS 버전을 설치해 주세요.
  echo.
)

set "GIT_NAME="
for /f "delims=" %%i in ('git config --global user.name 2^>nul') do set "GIT_NAME=%%i"
if defined GIT_NAME goto CHECK_EMAIL

echo [1/3] 커밋 기록에 표시될 본인 정보를 입력해 주세요. (최초 1회)
set /p INPUT_NAME="이름 입력 (예: 홍길동): "
if not "%INPUT_NAME%"=="" git config --global user.name "%INPUT_NAME%"

:CHECK_EMAIL
set "GIT_EMAIL="
for /f "delims=" %%i in ('git config --global user.email 2^>nul') do set "GIT_EMAIL=%%i"
if defined GIT_EMAIL goto CHECK_FOLDER

set /p INPUT_EMAIL="GitHub 가입 이메일 입력: "
if not "%INPUT_EMAIL%"=="" git config --global user.email "%INPUT_EMAIL%"
echo.

:CHECK_FOLDER
if exist "knaikicho\.git" goto ALREADY_CLONED

echo [2/3] GitHub에서 사규도우미 프로젝트를 내려받습니다...
echo       * GitHub 로그인 창이 뜨면 [Sign in with your browser]를 눌러 승인해 주세요.
echo       * 비공개 저장소이므로 사전에 팀원 초대를 수락한 계정으로 로그인해야 합니다.
echo.
git clone https://github.com/fmssonggoon5-oss/knaikicho.git
if errorlevel 1 goto CLONE_ERR
goto DONE

:ALREADY_CLONED
echo [안내] 이미 knaikicho 폴더가 설치되어 있습니다. 최신 코드로 업데이트합니다...
echo.
cd /d "%~dp0knaikicho"
git pull origin main
if errorlevel 1 goto CLONE_ERR
goto DONE

:DONE
echo.
echo ==================================================
echo   [완료] 설치가 끝났습니다!
echo ==================================================
echo.
echo   생성된 폴더: %~dp0knaikicho
echo.
echo   1. 프로그램 실행: knaikicho 폴더 안의 [사규도우미_실행.bat] 더블클릭
echo   2. 작업 전/후 동기화: knaikicho 폴더 안의 [Git_동기화.bat] 더블클릭
echo      - 작업 시작 전: 1번 (최신 코드 받기)
echo      - 작업 완료 후: 2번 (작업 내용 올리기)
echo.
pause
exit /b 0

:NO_GIT
echo [오류] Git이 설치되어 있지 않습니다.
echo        아래 주소에서 Git을 먼저 설치한 뒤 이 파일을 다시 실행해 주세요.
echo        https://git-scm.com/download/win
echo.
pause
exit /b 1

:CLONE_ERR
echo.
echo [오류] GitHub에서 내려받는 중 문제가 발생했습니다.
echo        1. GitHub 팀원 초대(Collaborators)를 수락했는지 확인해 주세요.
echo        2. 로그인 창에서 초대받은 GitHub 계정으로 로그인했는지 확인해 주세요.
echo.
pause
exit /b 1
