#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")"

print_help() {
  echo
  echo "NIGHT FOR DRIFT — lanceur Linux / Chromebook"
  echo "- Node.js 22.12+ et npm sont nécessaires."
  echo "- Le premier lancement installe Three.js et Vite, puis compile le jeu."
  echo "- Le jeu restera accessible sur http://127.0.0.1:4173."
  echo
}

fail() {
  echo
  echo "[ARRÊT] $1"
  print_help
  read -r -p "Appuie sur Entrée pour fermer… " _ || true
  exit 1
}

command -v node >/dev/null 2>&1 || fail "Node.js est introuvable. Installe Node.js 22.12+ depuis https://nodejs.org/."
command -v npm >/dev/null 2>&1 || fail "npm est introuvable. Réinstalle Node.js en incluant npm."

node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22||(major===22&&minor>=12)?0:1)" \
  || fail "Version Node.js $(node -v) détectée. Version requise : 22.12 ou plus récente."

if [ ! -f node_modules/three/package.json ] || [ ! -x node_modules/.bin/vite ]; then
  echo "[1/4] Installation des dépendances locales (Three.js + Vite)…"
  echo "Une connexion Internet est nécessaire uniquement pour cette installation."
  if ! npm install --no-audit --no-fund --fetch-retries=2 --fetch-timeout=90000; then
    echo
    echo "Diagnostic réseau : si le journal affiche EAI_AGAIN ou ENOTFOUND," 
    echo "le PC ne résout pas registry.npmjs.org (DNS/connexion), ce n'est pas un bug du jeu."
    echo "Teste avec : npm ping"
    fail "Installation Three.js/Vite impossible. Rétablis Internet/DNS puis relance ./run-linux.sh."
  fi
fi

echo
 echo "[2/4] Vérification du code…"
npm run check || fail "Le contrôle source a échoué. Lis le message ci-dessus."

echo
 echo "[3/4] Tests automatisés…"
npm test || fail "Un test a échoué. Le jeu n'est pas lancé pour éviter une session instable."

echo
 echo "[4/4] Compilation du site…"
npm run build || fail "La compilation Vite a échoué. Lis le premier message d'erreur affiché."

echo
 echo "NIGHT FOR DRIFT est prêt."
echo "Ouvre http://127.0.0.1:4173 dans Chrome."
echo "Garde ce terminal ouvert ; Ctrl+C arrête le serveur."
echo "Pour installer les GLB, textures PBR et HDRI locaux : npm run assets:download"
echo
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
