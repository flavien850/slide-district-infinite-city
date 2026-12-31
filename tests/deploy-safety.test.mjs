import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('la publication suit le build et précède le contrôle Chromium post-déploiement', async () => {
  const workflow = await readFile(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const build = workflow.indexOf('      - name: Build optimized website');
  const publish = workflow.indexOf('      - name: Publish compiled website to gh-pages');
  const pages = workflow.indexOf('      - name: Enable GitHub Pages on the published branch');
  const chromium = workflow.indexOf('      - name: Install Chromium for no-credit browser QA');
  const smoke = workflow.indexOf('      - name: Run real Chromium gameplay smoke test');
  const report = workflow.indexOf('      - name: Upload browser screenshots and report');
  assert.ok(build >= 0 && publish > build, 'publication après build validé');
  assert.ok(pages > publish && chromium > pages, 'Chromium après activation Pages');
  assert.ok(smoke > chromium && report > smoke, 'QA Chromium et rapport conservés après publication');
  assert.ok(workflow.includes('timeout-minutes: 10'));
  assert.ok(!workflow.includes('continue-on-error: true'), 'un échec Chromium doit faire échouer le workflow');
});

test('le retour au menu nettoie la session et réactive Race', async () => {
  const game = await readFile(new URL('../src/core/Game.js', import.meta.url), 'utf8');
  assert.ok(game.includes('this.traffic?.dispose();this.traffic=null;'));
  assert.ok(game.includes('this.keys.clear();this.touchControls.clear();'));
  assert.ok(game.includes("$('campaign-progress')?.classList.add('hidden')"));
  assert.ok(game.includes("this.setMenuTab('race')"));
});

test('le job de publication possède un timeout borné et la QA Chromium est bloquante', async () => {
  const workflow = await readFile(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const smoke = await readFile(new URL('../scripts/browser-smoke.mjs', import.meta.url), 'utf8');
  assert.ok(workflow.includes('timeout-minutes: 15'));
  assert.ok(smoke.includes('BROWSER_QA_HARD_TIMEOUT=540000ms'));
  assert.ok(smoke.includes('}, 540000);'));
});
