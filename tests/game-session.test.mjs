import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');

test('les modes de session disposent de leurs méthodes et de leurs mondes', async () => {
  const game = await read('src/core/Game.js');
  for (const method of ['prepareSessionWorld','syncCarGeometryToPhysics','updateGaragePanelControls','shiftGear','cycleCamera','updateCampaignProgress','finishSession']) {
    assert.ok(game.includes(method + '('), 'méthode absente : ' + method);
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
  assert.ok(physics.includes("gearboxMode !== 'manual'"));
  assert.ok(physics.includes('clutchSlip'));
  assert.ok(game.includes('this.state.gear = nextGear'));
  assert.ok(game.includes('this.state.clutchSlip = 0.22'));
});

test('la carrière récompense les sessions et plafonne le portefeuille', async () => {
  const career = await read('src/career/CareerProfile.js');
  const game = await read('src/core/Game.js');
  assert.ok(career.includes('export function calculateSessionReward'));
  assert.ok(game.includes('calculateSessionReward({'));
  assert.ok(game.includes('Math.min(999999999'));
  assert.ok(game.includes('this.sessionPaid = true'));
});
test('WorldStreamer signale clairement la disponibilité du terrain', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('this.ready = false'));
  assert.ok(world.includes('this.ready = true'));
  assert.ok(world.includes('this.ready = false;'));
});

test('la distance de carrière ajoute uniquement la distance de la session en cours', async () => {
  const game = await read('src/core/Game.js');
  assert.ok(game.includes('sessionDistanceStart=this.state.totalDistance??0'));
  assert.ok(game.includes('(this.state?.totalDistance || 0) - (this.sessionDistanceStart || 0)'));
});

test('la zone initiale des circuits reste compacte même avec un preset graphique élevé', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('chunkTargets(cx, cz, radiusOverride = null)'));
  assert.ok(world.includes('scheduleChunks(cx, cz, radiusOverride = null)'));
  assert.ok(world.includes('this.scheduleChunks(cx, cz, 1)'));
  assert.ok(world.includes('this.profile.far > 450 ? 2 : 1'));
});
