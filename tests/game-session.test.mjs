import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');

test('les modes de session disposent de leurs méthodes et de leurs mondes', async () => {
  const game = await read('src/core/Game.js');
  for (const method of ['prepareSessionWorld','syncCarGeometryToPhysics','updateGaragePanelControls','shiftGear','cycleCamera','updateCampaignProgress','finishSession']) {
    assert.match(game, new RegExp('\\\\b' + method + '\\\\s*\\\\('), method);
  }
  assert.ok(game.includes('new ShinjukuWorld'));
  assert.ok(game.includes('new WorldStreamer'));
  assert.ok(game.includes('new TrafficSystem'));
  assert.ok(game.includes('resolvePlayerCollision'));
  assert.ok(game.includes('campaignCheckpointsHit'));
});

test('la physique prend en charge la boîte manuelle sans auto-shift', async () => {
  const physics = await read('src/vehicle/VehiclePhysics.js');
  const game = await read('src/core/Game.js');
  assert.match(physics, /gearboxMode !== 'manual'/);
  assert.match(physics, /clutchSlip/);
  assert.match(game, /this\\.state\\.gear\\s*=\\s*nextGear/);
  assert.match(game, /this\\.state\\.clutchSlip\\s*=\\s*0\\.22/);
});

test('la carrière récompense les sessions et plafonne le portefeuille', async () => {
  const career = await read('src/career/CareerProfile.js');
  const game = await read('src/core/Game.js');
  assert.match(career, /export function calculateSessionReward/);
  assert.match(game, /calculateSessionReward\\(\\{/);
  assert.match(game, /Math\\.min\\(999999999/);
  assert.match(game, /this\\.sessionPaid\\s*=\\s*true/);
});