@echo off
setlocal EnableDelayedExpansion

:: ============================================================
:: 1. VERIFY THESE PATHS ONCE BEFORE YOUR FIRST RUN
:: ============================================================
set "LIVE_DIR=D:\Games\anesth6"
set "BACKUP_ROOT=C:\Users\Tomas\Desktop\ANESTH\BACKUP"
set "REPO_DIR=D:\Games\Anevia-Simulator-Repo"
set "WORK_DIR=%TEMP%\AneviaSimulator_release_builder"
set "GH_REPO=Atomicek12345/Anevia-Simulator"

set "SCRIPT_DIR=%~dp0"
if "%SCRIPT_DIR:~-1%"=="\" set "SCRIPT_DIR=%SCRIPT_DIR:~0,-1%"

:: ============================================================
:: 2. SAFETY CHECKS (ABORT IF ANY REQUIRED FILE IS MISSING)
:: ============================================================
if not exist "%LIVE_DIR%\index.html" (
    echo [ERROR] LIVE_DIR not found: "%LIVE_DIR%"
    pause
    exit /b 1
)

call :LocateServerFile "StartServer.ps1" SRV_PS1
if "%SRV_PS1%"=="" (
    echo [ERROR] StartServer.ps1 not found in "%SCRIPT_DIR%", "%LIVE_DIR%\NOTNEEDE", or "%LIVE_DIR%".
    pause
    exit /b 1
)
call :LocateServerFile "StartServer.py" SRV_PY
if "%SRV_PY%"=="" (
    echo [ERROR] StartServer.py not found in "%SCRIPT_DIR%", "%LIVE_DIR%\NOTNEEDE", or "%LIVE_DIR%".
    pause
    exit /b 1
)
call :LocateServerFile "StartServer.sh" SRV_SH
if "%SRV_SH%"=="" (
    echo [ERROR] StartServer.sh not found in "%SCRIPT_DIR%", "%LIVE_DIR%\NOTNEEDE", or "%LIVE_DIR%".
    pause
    exit /b 1
)

set /p "NEW_TAG=Enter new release tag (example: v5): "
if "%NEW_TAG%"=="" (
    echo [ERROR] Tag cannot be empty.
    pause
    exit /b 1
)
set /p "REL_TITLE=Enter release title (example: Release v5): "
if "%REL_TITLE%"=="" set "REL_TITLE=%NEW_TAG%"
set /p "REL_NOTES=Enter short release notes: "
if "%REL_NOTES%"=="" set "REL_NOTES=Updated Anevia Simulator build."

:: Build locale-safe timestamp
set "STAMP=%DATE%_%TIME%"
set "STAMP=%STAMP:/=-%"
set "STAMP=%STAMP:.=-%"
set "STAMP=%STAMP::=-%"
set "STAMP=%STAMP: =0%"
set "STAMP=%STAMP:,=-%"

:: ============================================================
:: 3. AUTOMATIC FULL BACKUP OF LIVE BUILD
:: ============================================================
set "BACKUP_DIR=%BACKUP_ROOT%\anesth6_%STAMP%"
echo [1/5] Creating safety backup at "%BACKUP_DIR%"...
robocopy "%LIVE_DIR%" "%BACKUP_DIR%" /E /NFL /NDL /NJH /NJS /NC /NS
if %ERRORLEVEL% GEQ 8 (
    echo [ERROR] Backup failed! Stopping immediately so nothing is changed.
    pause
    exit /b 1
)

:: ============================================================
:: 4. STAGE & PACKAGE AneviaSimulator.zip
:: ============================================================
echo [2/5] Staging files for AneviaSimulator.zip...
if exist "%WORK_DIR%" rmdir /s /q "%WORK_DIR%"
set "STAGE_DIR=%WORK_DIR%\stage"
set "ZIP_FILE=%WORK_DIR%\AneviaSimulator.zip"
mkdir "%STAGE_DIR%"

for %%D in (cases fonts images scripts styles) do (
    set "SRC_SUB="
    if exist "%LIVE_DIR%\%%D" set "SRC_SUB=%LIVE_DIR%\%%D"
    if "!SRC_SUB!"=="" if exist "%LIVE_DIR%\public\%%D" set "SRC_SUB=%LIVE_DIR%\public\%%D"
    if not "!SRC_SUB!"=="" (
        robocopy "!SRC_SUB!" "%STAGE_DIR%\%%D" /E /XF DebugSuite.js /NFL /NDL /NJH /NJS /NC /NS >nul
        if !ERRORLEVEL! GEQ 8 (
            echo [ERROR] Failed copying folder %%D from "!SRC_SUB!".
            pause
            exit /b 1
        )
    ) else (
        echo [WARN] Folder %%D not found in "%LIVE_DIR%", skipping.
    )
)

copy /y "%LIVE_DIR%\index.html" "%STAGE_DIR%\index.html" >nul
if errorlevel 1 (
    echo [ERROR] Failed copying index.html.
    pause
    exit /b 1
)

if exist "%LIVE_DIR%\lookup.html" (
    copy /y "%LIVE_DIR%\lookup.html" "%STAGE_DIR%\lookup.html" >nul
) else (
    echo [INFO] lookup.html not found in "%LIVE_DIR%", continuing without it.
)

copy /y "%SRV_PS1%" "%STAGE_DIR%\StartServer.ps1" >nul
copy /y "%SRV_PY%"  "%STAGE_DIR%\StartServer.py"  >nul
copy /y "%SRV_SH%"  "%STAGE_DIR%\StartServer.sh"  >nul

echo [3/5] Creating AneviaSimulator.zip (POSIX forward-slash paths)...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "$ErrorActionPreference = 'Stop';" ^
    "Add-Type -AssemblyName System.IO.Compression;" ^
    "Add-Type -AssemblyName System.IO.Compression.FileSystem;" ^
    "$stage = [System.IO.Path]::GetFullPath('%STAGE_DIR%').TrimEnd('\') + '\';" ^
    "$zipPath = '%ZIP_FILE%';" ^
    "if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force };" ^
    "$zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create);" ^
    "try {" ^
    "  foreach ($f in Get-ChildItem -LiteralPath $stage -Recurse -File) {" ^
    "    $rel = $f.FullName.Substring($stage.Length).Replace('\', '/');" ^
    "    [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, $rel, [System.IO.Compression.CompressionLevel]::Optimal);" ^
    "  }" ^
    "} finally { $zip.Dispose() }"

if not exist "%ZIP_FILE%" (
    echo [ERROR] Failed to create AneviaSimulator.zip!
    pause
    exit /b 1
)

:: Keep a local copy inside NOTNEEDE
if not exist "%LIVE_DIR%\NOTNEEDE" mkdir "%LIVE_DIR%\NOTNEEDE"
copy /y "%ZIP_FILE%" "%LIVE_DIR%\NOTNEEDE\AneviaSimulator.zip" >nul

:: ============================================================
:: 5. SYNC LIVE_DIR (EXCLUDING NOTNEEDE) TO REPO & PUSH FOR GITHUB PAGES
:: ============================================================
echo [4/5] Syncing game files to GitHub repository (excluding NOTNEEDE)...
if not exist "%REPO_DIR%\.git" (
    echo Cloning %GH_REPO% into "%REPO_DIR%"...
    gh repo clone "%GH_REPO%" "%REPO_DIR%"
    if errorlevel 1 (
        echo [ERROR] Failed to clone %GH_REPO% to "%REPO_DIR%".
        pause
        exit /b 1
    )
)

pushd "%REPO_DIR%"
git pull --ff-only
if errorlevel 1 (
    popd
    echo [ERROR] git pull failed in "%REPO_DIR%". Please resolve local changes or diverged history first.
    pause
    exit /b 1
)

:: Mirror core game subfolders so deleted/renamed files inside them are cleaned up
for %%D in (cases fonts images scripts styles) do (
    if exist "%LIVE_DIR%\%%D" (
        robocopy "%LIVE_DIR%\%%D" "%REPO_DIR%\%%D" /MIR /XF DebugSuite.js /NFL /NDL /NJH /NJS /NC /NS >nul
        if !ERRORLEVEL! GEQ 8 (
            popd
            echo [ERROR] Failed syncing folder %%D to "%REPO_DIR%".
            pause
            exit /b 1
        )
    )
)
if exist "%REPO_DIR%\scripts\DebugSuite.js" del /f /q "%REPO_DIR%\scripts\DebugSuite.js"

:: Copy all remaining files/folders from LIVE_DIR without touching README.md, LICENSE.md, etc.
robocopy "%LIVE_DIR%" "%REPO_DIR%" /E /XD NOTNEEDE profiles .git node_modules /XF *.bak *.tmp DebugSuite.js /NFL /NDL /NJH /NJS /NC /NS >nul
if %ERRORLEVEL% GEQ 8 (
    popd
    echo [ERROR] Failed syncing LIVE_DIR to "%REPO_DIR%".
    pause
    exit /b 1
)

git add -A
git diff --cached --quiet
if errorlevel 1 (
    git commit -m "Release %NEW_TAG%: %REL_TITLE%"
    if errorlevel 1 (
        popd
        echo [ERROR] git commit failed in "%REPO_DIR%".
        pause
        exit /b 1
    )
    git push
    if errorlevel 1 (
        popd
        echo [ERROR] git push failed in "%REPO_DIR%".
        pause
        exit /b 1
    )
    echo Repository pushed successfully!
) else (
    echo [INFO] No repository file changes to push.
)
popd

:: ============================================================
:: 6. CREATE NEW GITHUB RELEASE WITH AneviaSimulator.zip & INSTALLERS
:: ============================================================
echo [5/5] Publishing new GitHub release %NEW_TAG%...
set "EXTRA_ASSETS="
call :LocateAsset "AneviaSim-SetupWin.exe" WIN_EXE
if not "%WIN_EXE%"=="" set "EXTRA_ASSETS=%EXTRA_ASSETS% "%WIN_EXE%""
call :LocateAsset "linux_mac_installer.sh" SH_INST
if not "%SH_INST%"=="" set "EXTRA_ASSETS=%EXTRA_ASSETS% "%SH_INST%""

gh release create "%NEW_TAG%" "%ZIP_FILE%" %EXTRA_ASSETS% -R "%GH_REPO%" --title "%REL_TITLE%" --notes "%REL_NOTES%"
if errorlevel 1 (
    echo [ERROR] Failed to create release %NEW_TAG%.
    pause
    exit /b 1
)

rmdir /s /q "%WORK_DIR%"
echo.
echo ============================================================
echo DONE! Backup saved, repo pushed for GitHub Pages, and release %NEW_TAG% is live.
echo ============================================================
pause
exit /b 0

:LocateServerFile
set "%~2="
if exist "%SCRIPT_DIR%\%~1" ( set "%~2=%SCRIPT_DIR%\%~1" & exit /b 0 )
if exist "%LIVE_DIR%\NOTNEEDE\%~1" ( set "%~2=%LIVE_DIR%\NOTNEEDE\%~1" & exit /b 0 )
if exist "%LIVE_DIR%\%~1" ( set "%~2=%LIVE_DIR%\%~1" & exit /b 0 )
exit /b 0

:LocateAsset
set "%~2="
if exist "%SCRIPT_DIR%\%~1" ( set "%~2=%SCRIPT_DIR%\%~1" & exit /b 0 )
if exist "%LIVE_DIR%\NOTNEEDE\%~1" ( set "%~2=%LIVE_DIR%\NOTNEEDE\%~1" & exit /b 0 )
exit /b 0