import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');

test('la nouvelle identité NIGHT FOR DRIFT est chargée sans casser les points d’entrée du jeu', async () => {
  const html = await read('index.html');
  const css = await read('src/ui/night-for-drift.css');
  const main = await read('src/main.js');
  const pkg = JSON.parse(await read('package.json'));
  assert.match(html, /<title>NIGHT FOR DRIFT — Neon Drift Experience<\/title>/);
  assert.match(html, /night-for-drift\.css/);
  assert.match(html, /class="night-for-drift"/);
  assert.ok(html.includes('NIGHT FOR DRIFT'));
  assert.ok(!html.includes('SLIDE DISTRICT'));
  assert.ok(css.includes('#main-menu .menu-showcase'));
  assert.ok(css.includes('#hud .drift-card'));
  assert.ok(css.includes('#garage .garage-layout'));
  assert.ok(css.includes('@media(max-width:820px)'));
  assert.ok(css.includes('@media(max-width:520px)'));
  assert.ok(main.includes('window.slideDistrict = game'));
  assert.ok(main.includes('window.nightForDrift = game'));
  assert.equal(pkg.name, 'night-for-drift');
});

test('la refonte conserve les commandes et les six modes jouables', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const browser = await read('scripts/browser-smoke.mjs');
  for (const id of ['game','main-menu','menu-session-panel','menu-car-preview-canvas','car-select','track-select','start-game','hud','speed-label','score-label','pause','resume-game','garage','garage-preview-canvas']) {
    assert.ok(html.includes('id="' + id + '"'), id);
  }
  for (const mode of ['freestyle','openworld','race','campaign','drift','highway']) assert.ok(html.includes('data-mode-pick="' + mode + '"'), mode);
  for (const label of ['PRACTICE TRACK','FREE ROAM','TIME CHALLENGE','COMBO TRIAL','DRIFT ARENA','NIGHT HIGHWAY']) assert.ok(html.includes('<strong>'+label+'</strong>'), label);
  assert.ok(game.includes('stepVehiclePhysics'));
  assert.ok(game.includes('DriftEffects'));
  assert.ok(browser.includes('NIGHT FOR DRIFT · Chromium gameplay smoke test'));
});