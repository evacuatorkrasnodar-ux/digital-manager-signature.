@echo off
setlocal
cd /d "%~dp0\.."
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js not found. Install Node.js 22 or newer.
 pause
 exit /b 1
)
echo SEYVEO V61 - local regression exam
echo No live microphone, Ollama or internet provider required by this launcher.
node --test "tests/voice-dialogue-session.test.mjs" "tests/voice-turn-controller.test.mjs" "tests/intent-clarification.test.mjs" "tests/voice-character.test.mjs" "tests/voice-initiative.test.mjs" "tests/voice-expression.test.mjs" "tests/voice-recovery.test.mjs" "tests/voice-reply-router.test.mjs" "tests/living-dialogue.integration.test.mjs" "tests/living-dialogue-spoken.integration.test.mjs" "server/tests/agent-planner.test.mjs" "server/tests/intelligence-architecture.test.mjs" "server/knowledge-engine.test.mjs" "server/live-search.test.mjs" "server/intelligence/evidence-brief.test.mjs" "server/intelligence/research-planner.test.mjs" "server/tests/approved-learning.test.mjs" "server/tests/learning-queue.test.mjs" "server/seyveo-auto-school/auto-school.test.mjs" "server/tests/local-stream.test.mjs" "tools/test-personal-agenda.cjs" "tools/test-reminder-dialogue.cjs" "tools/test-music-connect-actions.cjs"
set "RESULT=%ERRORLEVEL%"
echo.
if "%RESULT%"=="0" (echo PASS: selected regression files) else (echo FAIL: review the failed tests above.)
pause
exit /b %RESULT%
