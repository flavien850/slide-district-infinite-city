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
  assert.ok(game.includes('calculateSessionRewardBreakdown({'));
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
  assert.ok(world.includes("const initialRadius = this.mode === 'free' ? 0 : 1"));
  assert.ok(world.includes('this.scheduleChunks(cx, cz, initialRadius)'));
  assert.ok(world.includes('this.profile.far > 450 ? 2 : 1'));
});

test('Open World prépare un secteur jouable puis étend la ville après le démarrage', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes("const initialRadius = this.mode === 'free' ? 0 : 1"));
  assert.ok(world.includes('if (this.ready) this.updateAround(state.x, state.z)'));
  assert.ok(world.includes('this.lastRadius = radius'));
  assert.ok(world.includes('this.processChunkQueue(1)'));
});

test('les circuits reçoivent un portique de départ et une ligne de chronométrage', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('slide-district-start-finish-gantry'));
  assert.ok(world.includes('slide-district-start-finish-banner'));
  assert.ok(world.includes('start-finish-checkerboard'));
});

test('les véhicules de secours disposent de freins détaillés et de flancs de pneus', async () => {
  const car = await read('src/vehicle/CarModel.js');
  assert.ok(car.includes('fallback-brake-disc'));
  assert.ok(car.includes('fallback-brake-caliper'));
  assert.ok(car.includes('fallback-tyre-sidewall-ring'));
});

test('les circuits utilisent un tracé global complet au-delà des limites d un secteur de 120 m', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes("this.trackGroup.name = 'slide-district-global-circuit-layout'"));
  assert.ok(world.includes("const segments = Math.min(4096, Math.max(720, Math.ceil(curve.getLength() / (track.circuitType === 'endurance' ? 4.2 : 3.2))))"));
  assert.ok(world.includes('this.trackColliders.push({'));
  assert.ok(world.includes('[...(this.trackColliders ?? [])]'));
  assert.ok(world.includes("if(!this.trackLayoutBuilt)this.addCircuitLayout(chunk)"));
});

test('la collection expose les circuits XL et deux nouveaux tracés', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const html = await read('index.html');
  for (const id of ['fuji-touge-xl','harbor-grand-prix','forest-endurance','miami-bayside-gp','yokohama-night-dock']) {
    assert.ok(world.includes("'" + id + "'"),id);
    assert.ok(html.includes('value="' + id + '"'),id);
  }
  assert.ok(html.includes('39 CIRCUITS · 6 MODES · 12 VILLES'));
});

test('la course chronométrée valide trois tours et conserve le système de secteurs', async () => {
  const game = await read('src/core/Game.js');
  const html = await read('index.html');
  const career = await read('src/career/CareerProfile.js');
  assert.ok(html.includes('value="race"'));
  assert.ok(game.includes('const targetLaps = raceMode ? 3 : 2'));
  assert.ok(game.includes('formatRaceTime(performance.now() - this.sessionStartedAt)'));
  assert.ok(career.includes("mode==='race'?320"));
});

test('Shinjuku garde des arbres et du mobilier lorsque les couches PLATEAU complémentaires sont vides', async () => {
  const shinjuku = await read('src/world/ShinjukuWorld.js');
  assert.ok(shinjuku.includes('createProceduralVegetation()'));
  assert.ok(shinjuku.includes('createProceduralStreetFurniture()'));
  assert.ok(shinjuku.includes('updateSupplementalStreetLife()'));
  assert.ok(shinjuku.includes('this.loadedModels.vegetation>=10'));
  assert.ok(shinjuku.includes('this.loadedModels.streetFurniture>=8'));
});

test('les circuits portuaires utilisent une palette industrielle et des grues/conteneurs dédiés', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const facade = await read('src/world/CityFacadeMaterial.js');
  for(const id of ['port-drift','osaka-docklands','harbor-grand-prix']){
    const start=world.indexOf("'" + id + "': { label:");
    assert.ok(start>=0,id);
    assert.ok(world.slice(start,start+180).includes("city: 'port'"),id);
  }
  assert.ok(world.includes("port: { label: 'YOKOHAMA"));
  assert.ok(world.includes('yokohama-container-terminal-crane'));
  assert.ok(world.includes('port-trackside-gantry-crane'));
  assert.ok(facade.includes("else if (city === 'port')"));
  assert.ok(facade.includes("const isPort = city === 'port'"));
});

test('les grands circuits reçoivent un décor spécifique à leur environnement', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('addCircuitTracksideDressing(curve,track,halfWidth)'));
  assert.ok(world.includes("if(this.city==='alps'||this.city==='forest')"));
  assert.ok(world.includes("if(this.city==='desert')"));
  assert.ok(world.includes("if(this.city==='port')"));
});

test('les décors de col alpin en mode circuit sont attachés à la nouvelle piste globale', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes("if(this.city==='alps' && this.mode!=='circuit' && Math.abs(gx*7+gz*13)%3===0)"));
  assert.ok(world.includes("if(this.city==='alps'||this.city==='forest')"));
  assert.ok(world.includes('addCircuitTracksideDressing(curve,track,halfWidth)'));
  assert.ok(world.includes("if (this.city === 'alps') { if(this.mode!=='circuit')this.addAlpineRoadside(chunk,rnd); return; }"));
});

test('Shinjuku conserve sa rue provisoire jusqu’à un spawn PLATEAU raycastable et réaligne le joueur sans téléportation en conduite', async () => {
  const shinjuku = await read('src/world/ShinjukuWorld.js');
  const game = await read('src/core/Game.js');
  assert.ok(shinjuku.includes('onRealWorldReady = null'));
  assert.ok(shinjuku.includes('const realSpawn = this.findNearestRoad()'));
  assert.ok(shinjuku.includes('if (!realSpawn) return false'));
  assert.ok(shinjuku.includes('if (this.fallbackGroup) this.promoteFallbackStreetToNightDressing(realSpawn)'));
  assert.ok(shinjuku.includes('this.onRealWorldReady({ ...realSpawn }, previousSpawn)'));
  assert.ok(game.includes('handleLateShinjukuSpawn(spawn,previousSpawn)'));
  assert.ok(game.includes('distanceFromFallback > 22 || speed > 1.8'));
  assert.ok(game.includes('this.state.x = spawnX'));
  assert.ok(game.includes('this.car.group.position.set(spawnX, spawnY, spawnZ)'));
  assert.ok(game.includes('this.car.worldHeight = spawnY'));
  assert.ok(game.includes('this.cameraTarget.set(spawnX, spawnY + 3.6, spawnZ)'));
  const car = await read('src/vehicle/CarModel.js');
  assert.ok(car.includes('this.group.position.set(state.x,this.worldHeight+(state.heave??0),state.z)'));
  assert.ok(game.includes('this.keys, touchControls, input, throttle'));
  const handlerStart = game.indexOf('\n  handleLateShinjukuSpawn(');
  const handlerEnd = game.indexOf('\n  updateCamera(', handlerStart);
  assert.ok(handlerStart >= 0 && handlerEnd > handlerStart);
  assert.ok(!game.slice(handlerStart,handlerEnd).includes('this.resetCar()'));
  assert.ok(shinjuku.includes('this.raycaster.firstHitOnly = false'));
  assert.ok(shinjuku.includes('heightError > 12'));
});
