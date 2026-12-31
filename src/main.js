import { Game } from './core/Game.js';

const game = new Game();
window.slideDistrict = game; // rétrocompatibilité avec les outils QA existants
window.nightForDrift = game;
game.boot().catch((error) => {
  console.error(error);
  const loading = document.querySelector('#loading');
  loading.classList.remove('hidden');
  loading.querySelector('#loading-msg').textContent = `Impossible de démarrer : ${error.message}`;
  const panel = document.querySelector('#error-panel');
  panel.classList.remove('hidden');
  panel.textContent = `${error.message} — Vérifie que WebGL 2 et l'accélération graphique sont activés dans Chrome.`;
});
window.addEventListener('beforeunload', () => game.dispose());
