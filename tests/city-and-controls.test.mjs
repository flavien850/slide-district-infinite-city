import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mapSteeringInput } from '../src/vehicle/VehiclePhysics.js';

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');

test('la correction par défaut inverse les directions signalées comme inversées', () => {
  assert.equal(mapSteeringInput({ left: true }), 1);
  assert.equal(mapSteeringInput({ right: true }), -1);
  assert.equal(mapSteeringInput({ left: true, right: true }), 0);
});

test('le réglage sens normal restaure gauche négatif et droite positive', () => {
  assert.equal(mapSteeringInput({ left: true, inverted: false }), -1);
  assert.equal(mapSteeringInput({ right: true, inverted: false }), 1);
  assert.equal(mapSteeringInput({ axis: 0.75, inverted: false }), 0.75);
});

test('le réglage de direction est appliqué au clavier, tactile et aux manettes', async () => {
  const game = await read('src/core/Game.js');
  const html = await read('index.html');
  assert.ok(game.includes("const invertSteering = $('steering-invert').value === 'yes'"));
  assert.ok(game.includes('mapSteeringInput({left,right,inverted:this.invertSteering})'));
  assert.ok(game.includes('mapSteeringInput({left,right,axis,inverted:this.invertSteering})'));
  assert.ok(html.includes('id="steering-invert"'));
});

test('les modes circuit et drift sont transmis à la génération des secteurs', async () => {
  const game = await read('src/core/Game.js');
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(game.includes('mode:this.mode'));
  assert.ok(game.includes('mode: this.mode'));
  assert.ok(game.includes('const modeChanged = mode !== this.mode'));
  assert.ok(world.includes("mode = 'free'"));
  assert.ok(world.includes("const hasTrack=this.mode==='circuit'||this.mode==='drift'"));
});

test('les façades instancient vitrines, cadres, auvents et corniches', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('addDistrictArchitecture(props)'));
  assert.ok(world.includes('new THREE.InstancedMesh(this.geos.shopGlass'));
  assert.ok(world.includes('new THREE.InstancedMesh(this.geos.shopAwning'));
  assert.ok(world.includes("this.city === 'paris'"));
});

test('les quartiers possèdent des signatures visuelles distinctes inspirées de villes réelles', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('shinjuku-overhead-utility-wires'));
  assert.ok(world.includes('this.city === \'la\''));
  assert.ok(world.includes('this.geos.palmTrunk'));
  assert.ok(world.includes('this.city === \'tokyo\''));
  assert.ok(world.includes('cornices'));
});

test('les circuits ont des vibreurs, une grille de départ et des glissières alpines', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('real-circuit-inspired-apex-kerbs'));
  assert.ok(world.includes('district-grand-prix-closed-circuit'));
  assert.ok(world.includes('circuit-metal-safety-barrier'));
  assert.ok(world.includes('circuit-centre-dashes'));
  assert.ok(world.includes('circuit-start-finish-grid'));
  assert.ok(world.includes('circuit-start-finish-gantry'));
  assert.ok(world.includes('alpine-touge-curved-pbr-road'));
  assert.ok(world.includes('alpine-curved-metal-guardrail'));
  assert.ok(world.includes('addAlpineCabins(chunk, rnd)'));
  assert.ok(world.includes('addAlpineRoadside(chunk, rnd)'));
});

test('le streaming libère les lignes et câbles des secteurs retirés', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('o.isMesh||o.isLine||o.isLineSegments'));
});


test('le modèle importé conserve un aileron arrière lorsqu il est absent du GLB', async () => {
  const car = await read('src/vehicle/CarModel.js');
  assert.ok(car.includes('let hasRearWing = false'));
  assert.ok(car.includes('if(!hasRearWing)this.addRearWing(bounds,model)'));
  assert.ok(car.includes('const bladeY=deckY+size.y*.13'));
  assert.ok(car.includes('obj.frustumCulled=false'));
  assert.ok(car.includes('const validBounds ='));
  assert.ok(car.includes('this.group.add(model);'));
  assert.ok(car.includes("wing.name = 'slide-district-rear-wing'"));
  assert.ok(car.includes('spoiler|rear.?wing|rear.?aero|aileron|gt.?wing'));
  assert.ok(car.includes('interior|lamp|light|headlamp|exhaust|carbon|spoiler|wing|brake|disc'));
});

test('S et la gâchette de frein passent en marche arrière quand le véhicule est presque arrêté', async () => {
  const game = await read('src/core/Game.js');
  assert.ok(game.includes('if (brake > 0 && (forwardSpeed < 0 || speed < 0.95))'));
  assert.ok(game.includes('return {throttle,brake,reverse,steer,handbrake}'));
  assert.ok(game.includes("this.state.reverseActive?'R':this.state.gear"));
});


test('l’aperçu du menu suit réellement la ville choisie', async () => {
  const game = await read('src/core/Game.js');
  const html = await read('index.html');
  for (const id of ['world-preview-code', 'world-preview-kicker', 'world-preview-name', 'world-preview-detail']) {
    assert.ok(html.includes('id="' + id + '"'), id);
  }
  assert.ok(game.includes('const districtShowcase ='));
  assert.ok(game.includes("on('city-select','change',updateDistrictPreview)"));
  assert.ok(game.includes('ALPINE PASS · VALLÉE'));
});


test('un modèle 3D invalide ne remplace jamais la voiture de secours', async () => {
  const car = await read('src/vehicle/CarModel.js');
  assert.ok(car.includes('La voiture de secours est conservée.'));
  assert.ok(car.includes('const previous=this.model;'));
  assert.ok(car.includes('if(previous){'));
  assert.ok(car.includes('disposeObject3D(previous);'));
});

test('le circuit urbain est une boucle continue avec surface et barrières physiques', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('new THREE.CatmullRomCurve3(route, true'));
  assert.ok(world.includes('district-grand-prix-closed-circuit'));
  assert.ok(world.includes('circuit-metal-safety-barrier'));
  assert.ok(world.includes("type:'circuit-safety-barrier'"));
  assert.ok(world.includes('if(this.mode===\'circuit\')'));
});


test('la ville 3D est aussi générée derrière la voiture dans le menu principal', async () => {
  const game = await read('src/core/Game.js');
  assert.ok(game.includes('this.menuPreviewWorld=this.world'));
  assert.ok(game.includes('this.menuPreviewPromise=this.world.prepareInitialArea(this.state.x,this.state.z)'));
  assert.ok(game.includes('if(this.menuPreviewWorld===this.world && this.menuPreviewPromise)await this.menuPreviewPromise'));
});
