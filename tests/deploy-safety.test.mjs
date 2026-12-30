import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('la publication attend le build, le test Chromium et le rapport QA', async () => {
  const workflow = await readFile(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const build = workflow.indexOf('      - name: Build optimized website');
  const chromium = workflow.indexOf('      - name: Install Chromium for no-credit browser QA');
  const smoke = workflow.indexOf('      - name: Run real Chromium gameplay smoke test');
  const report = workflow.indexOf('      - name: Upload browser screenshots and report');
  const publish = workflow.indexOf('      - name: Publish compiled website to gh-pages');
  const pages = workflow.indexOf('      - name: Enable GitHub Pages on the published branch');
  assert.ok(build >= 0 && chromium > build, 'Chromium installé après le build');
  assert.ok(smoke > chromium && report > smoke, 'test navigateur et rapport exécutés avant publication');
  assert.ok(publish > report && pages > publish, 'publication uniquement après QA valide');
});

test('le retour au menu nettoie la session et réactive Race', async () => {
  const game = await readFile(new URL('../src/core/Game.js', import.meta.url), 'utf8');
  assert.ok(game.includes('this.traffic?.dispose();this.traffic=null;'));
  assert.ok(game.includes('this.keys.clear();this.touchControls.clear();'));
  assert.ok(game.includes("$('campaign-progress')?.classList.add('hidden')"));
  assert.ok(game.includes("this.setMenuTab('race')"));
});

test('le job de publication possède un timeout borné et le navigateur QA ne peut pas bloquer le workflow', async () => {
  const workflow = await readFile(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const smoke = await readFile(new URL('../scripts/browser-smoke.mjs', import.meta.url), 'utf8');
  assert.ok(workflow.includes('timeout-minutes: 12'));
  assert.ok(smoke.includes('BROWSER_QA_HARD_TIMEOUT=300000ms'));
  assert.ok(smoke.includes('}, 300000);'));
});
