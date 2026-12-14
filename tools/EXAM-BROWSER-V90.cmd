@echo off
setlocal
cd /d "%~dp0\.."
echo SEYVEO Browser V90 - regression exam
echo Run after voice preparation and training have finished.
echo No production server restart, no web downloads, no production index changes.
where node >nul 2>nul
if errorlevel 1 exit /b 1
node -e "if(Number(process.versions.node.split('.')[0]) < 22) process.exit(1)"
if errorlevel 1 exit /b 1
where python >nul 2>nul
if errorlevel 1 exit /b 1
set "SEYVEO_SEARCH_PYTHON=python"
node --test --test-concurrency=1 "tests/browser-lightweight.test.mjs" "server/tests/seyveo-web-index.test.mjs" "mobile/tests/browser-session-core.test.mjs" "mobile/tests/browser-scroll-chrome.test.mjs"
if errorlevel 1 goto failed
pushd search-engine
python -m unittest -v test_index test_common_crawl_import test_archive_batch
set "RESULT=%ERRORLEVEL%"
popd
if not "%RESULT%"=="0" goto failed
echo PASS: selected fixture regression files. Device performance is not measured by this exam.
pause
exit /b 0
:failed
echo FAIL: review the failing test before release.
pause
exit /b 1
