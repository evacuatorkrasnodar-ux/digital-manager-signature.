@echo off
setlocal
cd /d "%~dp0\.."
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js not found. Install Node.js 22 or newer.
 pause
 exit /b 1
)
node -e "if(Number(process.versions.node.split('.')[0]) < 22) process.exit(1)"
if errorlevel 1 (
 echo Node.js 22 or newer is required.
 pause
 exit /b 1
)
echo SEYVEO V86 - selected regression exam
echo Run only after current voice preparation has finished.
echo Uses test fixtures and temporary loopback HTTP listeners.
echo Production-port integration is reserved for a separate isolated test.
echo Does not start the production voice or AI server.
node --test --test-concurrency=1 ^
 "tests/voice-dialogue-session.test.mjs" ^
 "tests/voice-turn-controller.test.mjs" ^
 "tests/intent-clarification.test.mjs" ^
 "tests/voice-character.test.mjs" ^
 "tests/voice-initiative.test.mjs" ^
 "tests/voice-expression.test.mjs" ^
 "tests/voice-recovery.test.mjs" ^
 "tests/voice-reply-router.test.mjs" ^
 "tests/living-dialogue.integration.test.mjs" ^
 "tests/living-dialogue-spoken.integration.test.mjs" ^
 "server/tests/agent-planner.test.mjs" ^
 "server/tests/intelligence-architecture.test.mjs" ^
 "server/knowledge-engine.test.mjs" ^
 "server/live-search.test.mjs" ^
 "server/intelligence/evidence-brief.test.mjs" ^
 "server/intelligence/research-planner.test.mjs" ^
 "server/tests/approved-learning.test.mjs" ^
 "server/tests/learning-queue.test.mjs" ^
 "server/seyveo-auto-school/auto-school.test.mjs" ^
 "server/tests/local-stream.test.mjs" ^
 "tools/test-personal-agenda.cjs" ^
 "tools/test-reminder-dialogue.cjs" ^
 "tools/test-music-connect-actions.cjs" ^
 "server/tests/check-seyveo-pc.test.mjs" ^
 "server/tests/chat-continuity.test.mjs" ^
 "server/tests/organizer-continuity.test.mjs" ^
 "server/tests/local-memory.test.mjs" ^
 "server/tests/iphone-private-gateway.test.mjs" ^
 "server/tests/seyveo-connect.test.mjs" ^
 "server/knowledge-v83-candidates.test.mjs" ^
 "server/tests/business-math.test.mjs" ^
 "server/tests/business-chat.test.mjs"
set "RESULT=%ERRORLEVEL%"
echo.
if "%RESULT%"=="0" (echo PASS: selected regression files) else (echo FAIL: review the failed tests above.)
pause
exit /b %RESULT%
