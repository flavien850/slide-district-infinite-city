@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto :missing_node
where npm >nul 2>nul || goto :missing_npm

node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)"
if errorlevel 1 goto :old_node

if not exist node_modules\three\package.json goto :install
if not exist node_modules\.bin\vite.cmd goto :install
goto :check

:install
echo [1/4] Installation de Three.js et Vite...
echo Une connexion Internet est necessaire pour cette etape.
call npm install --no-audit --no-fund --fetch-retries=1 --fetch-timeout=90000
if errorlevel 1 goto :install_error

:check
echo [2/4] Verification du code...
call npm run check
if errorlevel 1 goto :check_error

echo [3/4] Tests automatises...
call npm test
if errorlevel 1 goto :check_error

echo [4/4] Compilation du site...
call npm run build
if errorlevel 1 goto :build_error

echo.
echo NIGHT FOR DRIFT est pret : http://127.0.0.1:4173
echo Garde cette fenetre ouverte. Ctrl+C pour arreter.
echo Pour installer les GLB, textures PBR et HDRI : npm run assets:download
start "" http://127.0.0.1:4173
timeout /t 2 /nobreak >nul
call npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
goto :eof

:missing_node
echo Node.js 22.12+ est necessaire. Installe-le depuis https://nodejs.org/
pause
exit /b 1

:missing_npm
echo npm est introuvable. Reinstalle Node.js en incluant npm.
pause
exit /b 1

:old_node
echo Version detectee :
node -v
echo Version requise : 22.12 ou plus recente.
pause
exit /b 1

:install_error
echo Installation npm echouee. Si tu vois EAI_AGAIN ou ENOTFOUND, verifie le reseau/DNS.
echo Teste avec : npm ping
echo Puis relance run-windows.bat.
pause
exit /b 1

:check_error
echo Un controle ou un test a echoue. Lis les erreurs avant de continuer.
pause
exit /b 1

:build_error
echo La compilation a echoue. Lis la premiere erreur Vite/Three.js affichee.
pause
exit /b 1
