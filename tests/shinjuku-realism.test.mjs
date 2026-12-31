import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Shinjuku active une foule 3D ancrée au niveau réel de la chaussée', () => {
  const world = read('src/world/ShinjukuWorld.js');
  const people = read('src/world/PedestrianSystem.js');
  assert.match(world, /new PedestrianSystem\\(this\\.scene, crowdSize, \\{ groundY: anchor\\.y \\?\\? 0, centerX: anchor\\.x \\?\\? 0, centerZ: anchor\\.z \\?\\? 0, renderer: this\\.renderer \\}\\)/);
  assert.match(world, /this\.pedestrians\.update\(delta, _state\.x, _state\.z\)/);
  assert.match(people, /this\.groundY/);
  assert.match(people, /animations\.find\(c\s*=>\s*\/walk\/i/);
});

test('Le trafic Shinjuku suit les deux sens de circulation de la route locale', () => {
  const traffic = read('src/world/TrafficSystem.js');
  const game = read('src/core/Game.js');
  assert.match(game, /corridor: this\.world\.spawnPoint/);
  assert.match(traffic, /corridorDistance/);
  assert.match(traffic, /playerSpeed/);
  assert.match(traffic, /this\.corridor\.yaw/);
  assert.match(traffic, /corridorDirection/);
  assert.doesNotMatch(traffic, /mint\.gg/);
});

test('La rue de Shinjuku charge des accessoires japonais CC0 et des scènes fusionnées', () => {
  const world = read('src/world/ShinjukuWorld.js');
  const assets = read('src/world/ShinjukuStreetAssets.js');
  const manifest = read('scripts/download-assets.mjs');
  for (const id of ['PedestrianSystem', 'ShinjukuStreetAssets', 'startStreetLife']) assert.ok(world.includes(id), id + ' absent');
  for (const file of ['cherry-tree.glb', 'drink-vending-machine.glb', 'izakaya-alley.glb', 'japanese-school-street.glb', 'realistic-black-car.glb', 'apartment-block.glb', 'tokyo-shop-facade.glb', 'japanese-ac-unit.glb']) {
    assert.ok(assets.includes(file), file + ' absent du loader Shinjuku');
  }
  assert.match(assets, /mergeGeometries/);
  assert.match(assets, /InstancedMesh/);
  assert.match(assets, /apartment-block/);
  assert.match(assets, /shopFacade/);
  for (const id of ['japanese-cherry-tree', 'drink-vending-machine']) assert.ok(manifest.includes(id), id + ' absent du manifeste');
});

test('les anciennes sources Mint ne sont plus référencées dans le catalogue de voitures', () => {
  const cars = read('src/vehicle/CarModel.js');
  const installer = read('scripts/download-assets.mjs');
  assert.doesNotMatch(cars, /mint\.gg/);
  assert.doesNotMatch(installer, /mint\.gg/);
});
