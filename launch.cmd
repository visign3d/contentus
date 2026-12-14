@echo off
cd /d "%~dp0"
echo Starting contentus_app (Content Visualizer — starts in SIMPLE mode)...
start "" http://127.0.0.1:4174
node index.js
