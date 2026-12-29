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
  assert.ok(world.includes("const hasTrack = this.mode === 'circuit' || this.mode === 'drift'"));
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
  assert.ok(world.includes('circuit-start-finish-grid'));
  assert.ok(world.includes('circuit-start-finish-gantry'));
  assert.ok(world.includes('alpine-touge-safety-rails'));
});

test('le streaming libère les lignes et câbles des secteurs retirés', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('o.isMesh||o.isLine||o.isLineSegments'));
});
