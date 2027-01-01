import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const traffic = await readFile(new URL('../src/world/TrafficSystem.js', import.meta.url), 'utf8');
const car = await readFile(new URL('../src/vehicle/CarModel.js', import.meta.url), 'utf8');
const pedestrians = await readFile(new URL('../src/world/PedestrianSystem.js', import.meta.url), 'utf8');

test('la circulation garde les géométries de feux dans la portée du véhicule et les libère', () => {
  assert.match(traffic, /const ownGeometries = \[\]/);
  assert.match(traffic, /ownGeometries\.push\(frontGeo, rearGeo\)/);
  assert.match(traffic, /ownMaterials,\s*ownGeometries,/);
  assert.match(traffic, /car\.ownGeometries\.forEach\(\(geometry\) => geometry\.dispose\(\)\)/);
  assert.doesNotMatch(traffic, /ownGeometries:\s*\[\s*frontGeo\s*,\s*rearGeo\s*\]/);
});

test('la voiture de secours utilise des matériaux privatifs pour éviter de détruire les matériaux partagés', () => {
  assert.match(car, /glassMat=glass\.clone\(\)/);
  assert.match(car, /darkMat=dark\.clone\(\)/);
  assert.match(car, /redMat=red\.clone\(\)/);
  assert.match(car, /whiteMat=white\.clone\(\)/);
  assert.match(car, /RoundedBoxGeometry\(shape\.roofW,\.10,shape\.roofL,4,\.04\),darkMat/);
  assert.match(car, /RoundedBoxGeometry\(shape\.cabinW,shape\.cabinH,shape\.cabinL,5,\.12\),paint/);
});

test('les mannequins instanciés sont ajoutés à la scène stockée par le système', () => {
  assert.match(pedestrians, /this\.scene = scene|this\.scene=scene/);
  assert.match(pedestrians, /m\.frustumCulled=false;this\.scene\.add\(m\)/);
  assert.doesNotMatch(pedestrians, /m\.frustumCulled=false;scene\.add\(m\)/);
});

const game = await readFile(new URL('../src/core/Game.js', import.meta.url), 'utf8');
const effects = await readFile(new URL('../src/effects/DriftEffects.js', import.meta.url), 'utf8');
const world = await readFile(new URL('../src/world/WorldStreamer.js', import.meta.url), 'utf8');
const shinjukuWorld = await readFile(new URL('../src/world/ShinjukuWorld.js', import.meta.url), 'utf8');


test('la qualité graphique fonctionne sur Shinjuku réel et sur les circuits procéduraux', () => {
  assert.match(game, /new ShinjukuWorld/);
  assert.match(game, /new WorldStreamer/);
  assert.match(game, /this\.world\?\.setQuality\?\.\(this\.renderer\.profile\)/);
  assert.match(game, /this\.world\.update\(dt,this\.state,this\.time,this\.weather\)/);
  assert.match(shinjukuWorld, /setResolutionFromRenderer/);
  assert.match(shinjukuWorld, /tiles\.update\(\)/);
  assert.match(shinjukuWorld, /PLAYABLE_HALF_EXTENT/);
});

test('le trafic IA est attaché aux modes Open World et Highway', () => {
  assert.match(game, /new TrafficSystem/);
  assert.match(game, /resolvePlayerCollision/);
  assert.match(game, /traffic\?\.update/);
  assert.match(game, /traffic\?\.dispose/);
  assert.match(game, /new ShinjukuWorld/);
});

test('les effets de drift libèrent leurs deux matériaux de particules et leurs textures', () => {
  assert.match(effects, /this\.smokeMaterial\.dispose\(\)/);
  assert.match(effects, /this\.sparkMaterial\.dispose\(\)/);
  assert.match(effects, /this\.texture\.dispose\(\)/);
});

test('le streamer libère la géométrie et le matériau de pluie', () => {
  assert.match(world, /this\.scene\.remove\(this\.rain\);\s*this\.rain\.geometry\?\.dispose\(\);\s*this\.rain\.material\?\.dispose\(\)/);
});


test('le trafic a des trajectoires variées et ne tourne qu aux carrefours sur un temps réel', () => {
  assert.match(traffic, /const ROAD_GRID = 120/);
  assert.match(traffic, /trafficSystemSequence/);
  assert.match(traffic, /positionSeed/);
  assert.match(traffic, /turnRandom/);
  assert.match(traffic, /atIntersection/);
  assert.match(traffic, /car\.turnTimer = 10 \+ car\.turnRandom\(\) \* 16/);
  assert.doesNotMatch(traffic, /Math\.random\(\)/);
});

test('les immeubles des quartiers ont huit profils de silhouettes procédurales', () => {
  assert.match(world, /const profileNames = \['slab', 'setback', 'twin-tower', 'terraced', 'podium-tower', 'offset-stack', 'courtyard', 'stepped'\]/);
  assert.match(world, /const lotsPerBlock = this\.city === 'tokyo' \? 3 : 2/);
  assert.match(world, /roofParapets\.name = 'procedural-roof-parapets'/);
  assert.match(world, /profileName === 'setback'/);
  assert.match(world, /profileName === 'twin-tower'/);
  assert.match(world, /profileName === 'terraced'/);
  assert.match(world, /for \(const mass of masses\)/);
  assert.match(world, /const roofMass = masses\.reduce/);
});

const packageData = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

test('le jeu charge le vrai Shinjuku 2025 en 3D Tiles et non un quartier procédural', () => {
  assert.equal(packageData.dependencies['3d-tiles-renderer'], '0.5.5');
  assert.match(shinjukuWorld, /13104-bldg-lod2-latest/);
  assert.match(shinjukuWorld, /13104-tran-lod3-latest/);
  assert.match(shinjukuWorld, /ReorientationPlugin/);
  assert.match(shinjukuWorld, /TilesRenderer/);
  assert.match(shinjukuWorld, /PLAYABLE_HALF_EXTENT/);
  assert.match(shinjukuWorld, /resolveCollision/);
  assert.match(shinjukuWorld, /Project PLATEAU/);
});

test('le jeu conserve la ville réelle et active les modes de circuit et de circulation', () => {
  assert.equal(packageData.dependencies['3d-tiles-renderer'], '0.5.5');
  assert.match(shinjukuWorld, /13104-bldg-lod2-latest/);
  assert.match(shinjukuWorld, /13104-tran-lod3-latest/);
  assert.match(shinjukuWorld, /ReorientationPlugin/);
  assert.match(shinjukuWorld, /TilesRenderer/);
  assert.match(shinjukuWorld, /PLAYABLE_HALF_EXTENT/);
  assert.match(shinjukuWorld, /resolveCollision/);
  assert.match(shinjukuWorld, /Project PLATEAU/);
  assert.match(game, /new ShinjukuWorld/);
  assert.match(game, /new WorldStreamer/);
  assert.match(game, /new TrafficSystem/);
});

test('le fond aérien réel PLATEAU 2023 est chargé en 25 tuiles glissantes autour de la voiture', () => {
  assert.match(shinjukuWorld, /plateau-ortho-2023/);
  assert.match(shinjukuWorld, /const ORTHO_ZOOM = 18/);
  assert.match(shinjukuWorld, /const ORTHO_RADIUS = 2/);
  assert.match(shinjukuWorld, /this\.orthoLatitudeScale/);
  assert.match(shinjukuWorld, /this\.orthoDesired/);
  assert.match(shinjukuWorld, /this\.orthoLoader\.load/);
  assert.match(shinjukuWorld, /texture\.colorSpace = THREE\.SRGBColorSpace/);
  assert.match(shinjukuWorld, /this\.orthoGroup\.remove/);
  assert.match(shinjukuWorld, /this\.orthoGeometry\.dispose/);
});


test('les roues dynamiques de la physique utilisent empattement et voie propres au véhicule', async () => {
  const physics = await readFile(new URL('../src/vehicle/VehiclePhysics.js', import.meta.url), 'utf8');
  assert.match(physics, /export function getWheelContactLayout/);
  assert.match(physics, /const wheelPositions = getWheelContactLayout\(s\)/);
  assert.doesNotMatch(physics, /const WHEEL_POS =/);
});

test('la déformation de carrosserie conserve la hauteur exacte du point de contact', async () => {
  assert.match(shinjukuWorld, /hit\.point\.x, hit\.point\.z, hit\.point\.y/);
  assert.match(shinjukuWorld, /x, y, z,/);
  assert.match(car, /Number\.isFinite\(impact\.y\)\?impact\.y:\.67/);
});

test('le monde et ses tuiles sont actualisés une seule fois après la caméra', () => {
  assert.ok(game.includes('this.car.update(this.state,dt,live?this.input:{brake:0});'));
  assert.ok(game.includes('this.updateCamera(dt);'));
  assert.ok(game.includes('if(this.world?.update)this.world.update(dt,this.state,this.time,this.weather);else this.world?.updateTiles?.();'));
  assert.equal((game.match(/this\.world\.update\(dt,this\.state,this\.time,this\.weather\)/g) || []).length, 1);
});

test('la météo humide modifie les matériaux des vraies routes PLATEAU et restaure leur finition sèche', async () => {
  assert.match(shinjukuWorld, /setWeather\(wetness = 0\)/);
  assert.match(shinjukuWorld, /applyRoadWetness\(tiles\.group\)/);
  assert.match(shinjukuWorld, /material\.roughness = baseline\.roughness/);
  assert.match(game, /this\.world\?\.setWeather\?\.\(wet\)/);
});

test('le sélecteur de peinture ne recolore pas par défaut les matériaux GLB génériques', () => {
  assert.match(car, /if\(likelyPaint&&!nonPaint&&sourceMaterial\.color\)/);
  assert.match(car, /player-car-paint/);
  assert.doesNotMatch(car, /likelyPaint\|\|\(!nonPaint&&obj\.isMesh\)/);
});


test('le modèle importé transmet ses vrais pivots de roues à la physique après mise à l’échelle', () => {
  assert.match(car, /getWorldPosition\(new THREE\.Vector3\(\)\)/);
  assert.match(car, /this\.group\.worldToLocal\(position\)/);
  assert.match(car, /getWheelLayout\(\)/);
  assert.match(game, /onModelChanged:\(vehicle\)=>\{if\(this\.car===vehicle\)\{this\.syncCarGeometryToPhysics\(vehicle\);this\.updateGaragePanelControls\(\);this\.garagePreview\?\.setVehicle\(vehicle\);this\.menuCarPreview\?\.setVehicle\(vehicle\);\}\}/);
  assert.match(game, /const layout = vehicle\.getWheelLayout\(\);/);
  assert.match(game, /setVehicleWheelLayout\(this\.state, layout\)/);
});

test('les animations GLB pilotent le volant et les ouvrants depuis le garage', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(car, /new THREE\.AnimationMixer\(model\)/);
  assert.match(car, /this\.steerAction\.time=/);
  assert.match(car, /this\.mixer\?\.update\(dt\)/);
  assert.match(car, /setPanelOpen\(panel,open\)/);
  assert.match(car, /door-open/);
  assert.match(car, /bonnet-open/);
  assert.match(car, /boot-open/);
  assert.match(game, /toggleGaragePanel\('doors'\)/);
  assert.match(html, /id="garage-doors-toggle"/);
  assert.match(html, /id="garage-bonnet-toggle"/);
  assert.match(html, /id="garage-boot-toggle"/);
});


test('Shinjuku ne bloque plus le démarrage si les tuiles officielles répondent lentement', () => {
  assert.ok(shinjukuWorld.includes('createFallbackStartStreet'));
  assert.ok(shinjukuWorld.includes('timeoutMs = 6500'));
  assert.ok(shinjukuWorld.includes('activateRealWorldIfReady'));
  assert.ok(shinjukuWorld.includes('disposeFallbackStreet'));
  assert.ok(game.includes('this.menuPreviewPromise=this.world.prepareInitialArea('));
  assert.ok(game.includes('await this.menuPreviewPromise'));
  assert.ok(game.includes('this.world.usingFallback'));
});

test('une erreur isolée de mise à jour des tuiles 3D ne peut plus interrompre la boucle de rendu', () => {
  assert.ok(shinjukuWorld.includes('layer.tiles.setResolutionFromRenderer'));
  assert.ok(shinjukuWorld.includes('this.failedLayers.set(layer.id, message)'));
  assert.ok(shinjukuWorld.includes('this.updateOrthophotos()'));
});

test('le projet possède un vrai smoke test Chromium sans navigateur TinyFish', async () => {
  const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const workflow = await readFile(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const browserTest = await readFile(new URL('../scripts/browser-smoke.mjs', import.meta.url), 'utf8');
  assert.equal(packageJson.devDependencies.playwright, '1.66.1');
  assert.equal(packageJson.scripts['test:browser'], 'node scripts/browser-smoke.mjs');
  assert.ok(/playwright install(?: --with-deps)? chromium/.test(workflow));
  assert.ok(workflow.includes('npm run test:browser'));
  assert.ok(workflow.includes('actions/upload-artifact@v4'));
  assert.ok(browserTest.includes('chromium.launch'));
  assert.ok(browserTest.includes("BROWSER_QA_IMAGE_' + name.toUpperCase()"));
});


test('les tuiles officielles PLATEAU sont décompressées avec Draco embarqué localement', async () => {
  const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const decoderScript = await readFile(new URL('../scripts/copy-draco-decoders.mjs', import.meta.url), 'utf8');
  assert.match(shinjukuWorld, /new DRACOLoader\(\)/);
  assert.match(shinjukuWorld, /new GLTFExtensionsPlugin\(/);
  assert.match(shinjukuWorld, /dracoLoader: this\.dracoLoader/);
  assert.match(shinjukuWorld, /autoDispose: false/);
  assert.match(shinjukuWorld, /setDecoderPath\(import\.meta\.env\.BASE_URL \+ 'draco\/gltf\/'\)/);
  assert.match(shinjukuWorld, /this\.dracoLoader\?\.dispose\(\)/);
  assert.ok(decoderScript.includes('draco_decoder.wasm'));
  assert.ok(decoderScript.includes('draco_wasm_wrapper.js'));
  assert.equal(packageJson.scripts.prebuild, 'node scripts/copy-draco-decoders.mjs');
  assert.equal(packageJson.scripts.predev, 'node scripts/copy-draco-decoders.mjs');
});

test('la commande S reste en marche arrière tant que reverseActive est vrai', async () => {
  const physics = await readFile(new URL('../src/vehicle/VehiclePhysics.js', import.meta.url), 'utf8');
  assert.match(physics, /reverseActive = false/);
  assert.match(physics, /reverseActive \|\| velocity < reverseThreshold/);
  assert.match(game, /reverseActive: this\.state\?\.reverseActive \?\? false/);
});

test('les véhicules joueurs principaux utilisent les GLB CC0 LOD0 et les pivots de roues Tevy', async () => {
  const car = await readFile(new URL('../src/vehicle/CarModel.js', import.meta.url), 'utf8');
  const manifest = await readFile(new URL('../scripts/download-assets.mjs', import.meta.url), 'utf8');
  const license = await readFile(new URL('../public/assets/ASSET-LICENSES.md', import.meta.url), 'utf8');
  assert.ok(car.includes("sports: { label: 'Coupé sportif · Apex Mid-engine'"));
  assert.ok(car.includes("localUrl: import.meta.env.BASE_URL + 'assets/models/mid-engine-supercar.glb'"));
  assert.ok(car.includes("url: 'https://tevy.dev/models/supercar/v2/lod0.glb'"));
  assert.ok(car.includes("gt: { label: 'Coupé GT · Midnight Touring'"));
  assert.ok(car.includes("url: 'https://tevy.dev/models/electric-gt/v1/lod0.glb'"));
  assert.ok(car.includes("wheel_fl:'wheel-front-left'"));
  assert.ok(car.includes('wheelNames.map(name=>pivots.get(name))'));
  assert.ok(car.includes('this.wheelSpinAxis=modelForwardAxis'));
  for (const path of ['supercar/v2/lod0.glb','rally-car/v1/lod0.glb','family-sedan/v1/lod0.glb','electric-gt/v1/lod0.glb','estate-car/v1/lod0.glb','suv/v1/lod0.glb','classic-coupe/v1/lod0.glb','muscle-car/v1/lod0.glb']) {
    assert.ok(manifest.includes('https://tevy.dev/models/'+path),path);
  }
  assert.ok(license.includes('CC0 1.0'));
  assert.ok(license.includes('Supercar à moteur central'));
});

test('le reset de la voiture ne met pas la simulation en pause et neutralise les anciennes commandes', () => {
  const start = game.indexOf('  resetCar({resetSessionStats=false}={}){');
  const end = game.indexOf('\n  readInput(){', start);
  const reset = game.slice(start, end);
  assert.ok(reset.includes('this.keys.clear()'));
  assert.ok(reset.includes('this.touchControls.clear()'));
  assert.ok(reset.includes('this.accumulator=0'));
  assert.ok(reset.includes('this.canvas?.focus?.({preventScroll:true})'));
  assert.equal(reset.includes('this.pause()'), false);
});

test('la lumière de jour conserve le contraste des véhicules et réduit le voile atmosphérique', async () => {
  const rendererSource = await readFile(new URL('../src/core/Renderer.js', import.meta.url), 'utf8');
  const citySource = await readFile(new URL('../src/world/ShinjukuWorld.js', import.meta.url), 'utf8');
  assert.ok(rendererSource.includes('this.renderer.toneMappingExposure = 0.53 + day * 0.045 + dusk * 0.025 - wet * 0.02'));
  assert.ok(rendererSource.includes('0.000006 + night * 0.000028 + wet * 0.000014'));
  assert.ok(rendererSource.includes('this.sun.intensity = 0.03 + day * 0.42 + dusk * 0.14;'));
  assert.ok(rendererSource.includes('this.bloomPass.threshold = Math.max(0.82'));
  assert.ok(citySource.includes('color: 0xc9d0d2'));
  assert.ok(citySource.includes('toneMapped: true'));
});

test('les commandes clavier du jeu sont capturées avant les contrôles du HUD', () => {
  assert.ok(game.includes("window.addEventListener('keydown',down,{capture:true,passive:false})"));
  assert.ok(game.includes("window.addEventListener('keyup',up,{capture:true})"));
  assert.ok(game.includes("window.removeEventListener('keydown',down,true)"));
});

test('la rue temporaire de Shinjuku crée un quartier dense et des collisions de secours', async () => {
  const shinjuku = await readFile(new URL('../src/world/ShinjukuWorld.js', import.meta.url), 'utf8');
  assert.ok(shinjuku.includes('shinjuku-fallback-architecture-block'));
  assert.ok(shinjuku.includes('shinjuku-fallback-shopfront-glass'));
  assert.ok(shinjuku.includes('shinjuku-fallback-neon-shop-sign'));
  assert.ok(shinjuku.includes('shinjuku-fallback-window-glass'));
  assert.ok(shinjuku.includes('shinjuku-fallback-vending-machine'));
  assert.ok(shinjuku.includes('shinjuku-fallback-parked-vehicle'));
  assert.ok(shinjuku.includes('shinjuku-fallback-pedestrian'));
  assert.ok(shinjuku.includes('shinjuku-fallback-overhead-utility-wire'));
  assert.ok(shinjuku.includes("obstacle.type??'bâtiment de secours'"));
  assert.ok(shinjuku.includes('this.fallbackColliders.push'));
});

test('la caméra du menu est immédiatement replacée derrière la voiture et regarde la rue', () => {
  assert.ok(game.includes('this.cameraTarget.set(this.state.x,3.6,this.state.z).addScaledVector(menuForward,-8.6)'));
  assert.ok(game.includes('this.cameraLook.set(this.state.x,1.43,this.state.z).addScaledVector(menuForward,5.5)'));
  assert.ok(game.includes('this.renderer.camera.lookAt(this.cameraLook)'));
});


test('les GLB statiques à maillage fusionné gardent quatre contacts physiques sans fausse animation de roues', () => {
  assert.match(car, /meshCount\.length >= 1/);
  assert.match(car, /wheelNodesAreVirtual=detectedWheelNodes\.length!==4/);
  assert.match(car, /physicsOnlyPivot=true/);
  assert.match(car, /4 points de contact physiques/);
});

test('R replace la voiture sans effacer le score accumulé; seule une nouvelle session remet le barème à zéro', async () => {
  const start = game.indexOf('  resetCar({resetSessionStats=false}={}){');
  const end = game.indexOf('\n  readInput(){', start);
  const reset = game.slice(start, end);
  assert.ok(game.includes('this.resetCar({resetSessionStats:true})'));
  assert.ok(reset.includes('if(resetSessionStats){this.score=0;this.bestCombo=1;this.driftSeconds=0;}'));
  assert.ok(reset.includes('this.combo=1;this.comboTime=0;'));
  assert.ok(reset.includes('this.wasDrifting=false'));
  assert.ok(game.includes('this.score+=this.driftScoreRate*dt'));
  assert.ok(game.includes("this.currentTechnique='TRANSITION'"));
  assert.ok(game.includes('this.combo=Math.min(8'));
});

test('une collision casse le multiplicateur sans effacer le score bancaire', () => {
  assert.ok(game.includes('if(collision.impactSpeed>4){this.combo=1;this.comboTime=0;'));
  assert.ok(game.includes("this.currentTechnique='COMBO CASSÉ'"));
});
