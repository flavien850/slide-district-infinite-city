import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('la préparation du quartier de départ existe et cède le temps de rendu au navigateur', async () => {
  const world = await readFile(new URL('../src/world/WorldStreamer.js', import.meta.url), 'utf8');
  const game = await readFile(new URL('../src/core/Game.js', import.meta.url), 'utf8');
  assert.match(world, /async prepareInitialArea\(/);
  assert.match(world, /processChunkQueue\(1\)/);
  assert.match(world, /requestAnimationFrame\(/);
  assert.ok(game.includes('this.menuPreviewPromise=this.world.prepareInitialArea('));
  assert.ok(game.includes('await this.menuPreviewPromise'));
  assert.ok(game.includes('if (!ready && !this.world.ready)'));
  assert.ok(world.includes('this.ready = true'));
});

test('le menu contient un panneau de diagnostic et un export de rapport', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const diagnostics = await readFile(new URL('../src/core/LoadDiagnostics.js', import.meta.url), 'utf8');
  assert.match(html, /id="diagnostics-panel"/);
  assert.match(html, /id="diagnostics-export"/);
  assert.match(diagnostics, /export\(\)/);
  assert.match(diagnostics, /webgl2:/);
});

test('les ressources distantes ont des chemins locaux de secours et un installateur', async () => {
  const car = await readFile(new URL('../src/vehicle/CarModel.js', import.meta.url), 'utf8');
  const people = await readFile(new URL('../src/world/PedestrianSystem.js', import.meta.url), 'utf8');
  const installer = await readFile(new URL('../scripts/download-assets.mjs', import.meta.url), 'utf8');
  assert.match(car, /localUrl/);
  assert.match(people, /localUrl/);
  assert.match(installer, /mid-engine-supercar\.glb/);
  assert.match(installer, /urban-street-01\.hdr/);
});


test('les bâtiments PBR et accessoires urbains CC0 disposent de modèles GLB locaux', async () => {
  const world = await readFile(new URL('../src/world/WorldStreamer.js', import.meta.url), 'utf8');
  const installer = await readFile(new URL('../scripts/download-assets.mjs', import.meta.url), 'utf8');
  const assets = JSON.parse(await readFile(new URL('../assets.json', import.meta.url), 'utf8'));
  assert.match(world, /loadDetailedWorldAssets\(/);
  assert.match(world, /applyDetailedAssetsToChunk\(/);
  assert.match(world, /assetShared = true/);
  assert.match(installer, /japanese-bookshop\.glb/);
  assert.match(installer, /japanese-external-staircase\.glb/);
  assert.match(installer, /modern-led-street-light\.glb/);
  assert.ok(assets.buildings.length >= 1);
  assert.ok(assets.street_props.length >= 2);
});

test('le panneau de diagnostic affiche les durées des ressources', async () => {
  const diagnostics = await readFile(new URL('../src/core/LoadDiagnostics.js', import.meta.url), 'utf8');
  assert.match(diagnostics, /formatDuration/);
  assert.match(diagnostics, /Durée :/);
  assert.match(diagnostics, /durationMs/);
});

test('le garage et la circulation utilisent plusieurs carrosseries GLB distinctes', async () => {
  const car = await readFile(new URL('../src/vehicle/CarModel.js', import.meta.url), 'utf8');
  const traffic = await readFile(new URL('../src/world/TrafficSystem.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const assets = JSON.parse(await readFile(new URL('../assets.json', import.meta.url), 'utf8'));
  for (const id of ['gt', 'sportSedan', 'suv', 'convertible']) assert.match(car, new RegExp(`${id}: \\{`));
  for (const id of ['traffic-family-sedan.glb','traffic-electric-gt.glb','traffic-supercar.glb','traffic-suv.glb','yellow-taxi-cab.glb','electric-delivery-van.glb','city-transit-bus.glb','blue-sport-bike.glb']) assert.ok(traffic.includes(id));
  assert.ok(car.includes('driftClassic'));
  assert.ok(car.includes('redCoupe'));
  assert.ok(car.includes('retroWedge'));
  for (const id of ['gt', 'sportSedan', 'suv', 'convertible']) assert.ok(html.includes(`value="${id}"`));
  assert.ok(assets.cars.length >= 7);
});


test('les commandes de lancement recompilent après installation des ressources et ne servent pas les sources brutes', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const linux = await readFile(new URL('../run-linux.sh', import.meta.url), 'utf8');
  const windows = await readFile(new URL('../run-windows.bat', import.meta.url), 'utf8');
  assert.equal(pkg.scripts['assets:install'], 'node scripts/download-assets.mjs && node scripts/copy-draco-decoders.mjs && npm run build');
  assert.equal(pkg.scripts.prebuild, 'node scripts/copy-draco-decoders.mjs');
  assert.equal(pkg.scripts.predev, 'node scripts/copy-draco-decoders.mjs');
  assert.match(linux, /npm run build/);
  assert.match(linux, /npm run preview/);
  assert.match(windows, /npm run build/);
  assert.match(windows, /npm run preview/);
});
