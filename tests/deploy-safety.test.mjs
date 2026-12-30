import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('la publication attend les tests de jeu Chromium et le rapport QA', async () => {
  const workflow = await readFile(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const browserTest = workflow.indexOf('run: npm run test:browser');
  const reportUpload = workflow.indexOf('name: Upload browser screenshots and report');
  const publish = workflow.indexOf('name: Publish compiled website to gh-pages');
  assert.ok(browserTest >= 0, 'test navigateur présent');
  assert.ok(reportUpload > browserTest, 'rapport QA après le test navigateur');
  assert.ok(publish > reportUpload, 'publication uniquement après le test et son rapport');
});

test('le retour au menu nettoie la session et réactive Race', async () => {
  const game = await readFile(new URL('../src/core/Game.js', import.meta.url), 'utf8');
  assert.ok(game.includes('this.traffic?.dispose();this.traffic=null;'));
  assert.ok(game.includes('this.keys.clear();this.touchControls.clear();'));
  assert.ok(game.includes("$('campaign-progress')?.classList.add('hidden')"));
  assert.ok(game.includes("this.setMenuTab('race')"));
});
