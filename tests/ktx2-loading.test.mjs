import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');

test('le chargeur GLB initialise Basis KTX2 une seule fois par moteur WebGL', async () => {
  const source = await read('src/core/GLTFModelLoader.js');
  assert.ok(source.includes("from 'three/addons/loaders/KTX2Loader.js'"));
  assert.ok(source.includes("from 'three/addons/libs/meshopt_decoder.module.js'"));
  assert.ok(source.includes('setMeshoptDecoder(MeshoptDecoder)'));
  assert.ok(source.includes('getSharedKTX2Loader(renderer, manager)'));
  assert.ok(source.includes('new WeakMap()'));
  assert.ok(source.includes("setTranscoderPath(import.meta.env.BASE_URL + 'basis/')"));
  assert.ok(source.includes('detectSupport(renderer)'));
  assert.ok(source.includes('loader.setKTX2Loader(transcoder)'));
  assert.ok(source.includes('transcoder.dispose()'));
});

test('les voitures, le trafic, les passants et les accessoires utilisent le chargeur KTX2', async () => {
  for (const file of [
    'src/vehicle/CarModel.js',
    'src/world/TrafficSystem.js',
    'src/world/PedestrianSystem.js',
    'src/world/ShinjukuStreetAssets.js',
  ]) {
    const source = await read(file);
    assert.ok(source.includes('createGLTFModelLoader(renderer)'), file);
    assert.equal(source.includes("from 'three/addons/loaders/GLTFLoader.js'"), false, file);
  }
  const game = await read('src/core/Game.js');
  const city = await read('src/world/ShinjukuWorld.js');
  assert.ok(game.includes('renderer:this.renderer.renderer,id:initialCarId'));
  assert.ok(game.includes('renderer:this.renderer.renderer,id,color:this.paint'));
  assert.ok(game.includes('renderer: this.renderer.renderer'));
  assert.ok(city.includes('renderer: this.renderer'));
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('createGLTFModelLoader(renderer)'));
  assert.ok(world.includes('new PedestrianSystem(scene, Math.min(quality.pedestrians, 22), { renderer })'));
  assert.ok(city.includes('meshoptDecoder: MeshoptDecoder'));
  assert.ok(city.includes('ktxLoader: getSharedKTX2Loader(this.renderer)'));
  assert.ok(game.includes('renderer: this.renderer.renderer'));
});

test('les deux fichiers Basis KTX2 sont copiés localement avant build et dev', async () => {
  const installer = await read('scripts/copy-draco-decoders.mjs');
  const pkg = JSON.parse(await read('package.json'));
  assert.ok(installer.includes('basis_transcoder.js'));
  assert.ok(installer.includes('basis_transcoder.wasm'));
  assert.ok(installer.includes("path.join(root, 'public/basis')"));
  assert.equal(pkg.scripts.prebuild, 'node scripts/copy-draco-decoders.mjs');
  assert.equal(pkg.scripts.predev, 'node scripts/copy-draco-decoders.mjs');
});
