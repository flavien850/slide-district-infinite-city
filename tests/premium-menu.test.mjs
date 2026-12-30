import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');

test('le menu premium conserve les commandes du jeu et expose une navigation active', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const css = await read('src/ui/style.css');

  for (const id of ['main-menu', 'menu-session-panel', 'world-preview', 'city-select', 'mode-select', 'time-select', 'weather-select', 'car-select', 'steering-invert', 'quality-select', 'paint-select', 'start-game']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  for (const action of ['session', 'garage', 'diagnostics']) assert.ok(html.includes(`data-menu-action="${action}"`), action);
  for (const id of ['menu-car-name', 'menu-car-power', 'menu-car-drive', 'menu-car-power-fill', 'menu-paint-dot']) assert.ok(html.includes(`id="${id}"`), id);

  assert.ok(game.includes('updateMenuCarSummary'));
  assert.ok(game.includes("on('car-select','change'"));
  assert.ok(game.includes("on('paint-select','input'"));
  assert.ok(game.includes("button.dataset.menuAction==='garage'"));
  assert.ok(css.includes('.menu-showcase'));
  assert.ok(css.includes('.menu-nav-btn.is-active'));
  assert.ok(css.includes('@media(max-width:820px)'));
});

test('la sélection de ville reste honnête tant que seule la carte réelle Shinjuku est branchée', async () => {
  const html = await read('index.html');
  assert.match(html, /id="city-select" disabled/);
  assert.match(html, /Shinjuku — Tokyo · données réelles/);
});


test('la QA navigateur continue les contrôles de conduite quand le monde réel bascule en secours', async () => {
  const browser = await read('scripts/browser-smoke.mjs');
  assert.ok(browser.includes("if (!scene.realDataReady && !scene.usingFallback)"));
  assert.ok(browser.includes("status: scene.realDataReady ? 'passed' : 'warning'"));
  assert.ok(browser.includes('la rue locale de secours est active et les tests de conduite continuent'));
});
