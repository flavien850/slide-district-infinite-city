import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Shinjuku active une foule 3D ancrée au niveau réel de la chaussée', () => {
  const world = read('src/world/ShinjukuWorld.js');
  const people = read('src/world/PedestrianSystem.js');
  assert.ok(world.includes('new PedestrianSystem(this.scene, crowdSize, { groundY: anchor.y ?? 0, centerX: anchor.x ?? 0, centerZ: anchor.z ?? 0, renderer: this.renderer })'));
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


test('Shinjuku place la végétation et les lampadaires au premier plan des trottoirs', () => {
  const assets = read('src/world/ShinjukuStreetAssets.js');
  assert.match(assets, /side \* \(14\.4 \+ \(index % 2\) \* \.65\)/);
  assert.match(assets, /side \* 11\.35/);
  assert.match(assets, /shinjuku-warm-practical-street-lighting/);
  assert.match(assets, /new THREE\.PointLight\(0xffd4a3, 118, 44, 2\)/);
  assert.match(assets, /this\.lightCount = distances\.length \* 2/);
});

test('la nuit conserve un éclairage ambiant lisible sans supprimer le contraste', () => {
  const renderer = read('src/core/Renderer.js');
  assert.match(renderer, /this\.hemi\.intensity = 0\.18 \+ day \* 0\.25/);
  assert.match(renderer, /this\.fill\.intensity = 0\.08 \+ night \* 0\.27/);
  assert.match(renderer, /toneMappingExposure = 0\.53/);
  assert.match(renderer, /scene\.environmentIntensity = 0\.36/);
});

test('la QA Chromium attend les modèles détaillés et mesure la vie 3D de Shinjuku', () => {
  const smoke = read('scripts/browser-smoke.mjs');
  assert.match(smoke, /streetAssetsReady = await page\.waitForFunction/);
  assert.match(smoke, /instanceBatches/);
  assert.match(smoke, /practicalLights/);
  assert.match(smoke, /Vie 3D haute définition/);
  assert.match(smoke, /scene\.streetLife\.peopleModels < 2/);
});


test('les modèles de Shinjuku chargent en parallèle avec un délai adapté au transfert GLB', () => {
  const assets = read('src/world/ShinjukuStreetAssets.js');
  const people = read('src/world/PedestrianSystem.js');
  const traffic = read('src/world/TrafficSystem.js');
  assert.match(assets, /Promise\.all\(ASSETS\.map/);
  assert.match(assets, /timeoutMs: 35000/);
  assert.match(people, /timeoutMs:candidate\.late\?18000:25000/);
  assert.match(traffic, /Promise\.all\(selectedModels\.map/);
  assert.match(traffic, /timeoutMs: kind === 'local' \? 22000 : 16000/);
});

test('la foule conserve une limite de densité compatible avec une fréquence fluide', () => {
  const world = read('src/world/ShinjukuWorld.js');
  assert.match(world, /Math\.min\(22, Math\.max\(12, this\.quality\?\.pedestrians \?\? 16\)\)/);
});


test('la vie urbaine détaillée démarre aussi sur la rue de secours jouable', () => {
  const world = read('src/world/ShinjukuWorld.js');
  assert.match(world, /if\(!this\.ready\|\|this\.disposed\|\|!readyAt\|\|performance\.now\(\)-readyAt<1800\)return/);
  assert.match(world, /if\(!this\.streetLifeStarted\)this\.startStreetLife\(\)/);
  assert.match(world, /this\.readySince = performance\.now\(\)/);
  assert.match(world, /this\.reanchorStreetLife\(realSpawn\)/);
});

test('la foule et les accessoires suivent le déplacement du spawn provisoire vers la chaussée PLATEAU', () => {
  const world = read('src/world/ShinjukuWorld.js');
  assert.match(world, /streetAssets\?\.root\?\.position\.add/);
  assert.match(world, /this\.pedestrians\.centerX\+=dx/);
  assert.match(world, /person\.root\.position\.add/);
});
