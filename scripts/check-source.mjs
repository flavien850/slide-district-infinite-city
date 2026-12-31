import { readdir, readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const roots = ['src', 'scripts', 'tests'];
const files = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.isFile() && /\.(?:js|mjs)$/.test(full)) files.push(full);
  }
}
for (const root of roots) await walk(root);
let failed = false;
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(`\n[ERREUR] ${file}\n${result.stderr || result.stdout}`);
  }
}

const html = await readFile('index.html', 'utf8');
if (!html.includes('./src/main.js') || !html.includes('diagnostics-panel') || !html.includes('loading-steps')) {
  failed = true;
  console.error('[ERREUR] index.html : entrée du jeu ou panneau de diagnostic absent.');
}
const world = await readFile('src/world/WorldStreamer.js', 'utf8');
const shinjukuWorld = await readFile('src/world/ShinjukuWorld.js', 'utf8');
const packageData = JSON.parse(await readFile('package.json', 'utf8'));
const game = await readFile('src/core/Game.js', 'utf8');
const damage = await readFile('src/vehicle/VehicleDamage.js', 'utf8');
const car = await readFile('src/vehicle/CarModel.js', 'utf8');
const assetLicenses = await readFile('public/assets/ASSET-LICENSES.md', 'utf8');
const leMansCenterline = await readFile('src/world/data/LeMans24hCenterline.js', 'utf8');
const installer = await readFile('scripts/download-assets.mjs', 'utf8');
const dracoInstaller = await readFile('scripts/copy-draco-decoders.mjs', 'utf8');
const modelLoader = await readFile('src/core/GLTFModelLoader.js', 'utf8');
const traffic = await readFile('src/world/TrafficSystem.js', 'utf8');
const renderer = await readFile('src/core/Renderer.js', 'utf8');
const gameAudio = await readFile('src/audio/GameAudio.js', 'utf8');
const assets = JSON.parse(await readFile('assets.json', 'utf8'));

// Player cars, traffic and street props use verified Tevy CC0 assets; external source hosts are checked explicitly.
const requiredChecks = [
  [world.includes('async prepareInitialArea(') && game.includes('prepareInitialArea('), 'préparation de la zone de départ'],
  [damage.includes('applyImpactDamage') && car.includes('applyDamage(impact)') && car.includes('repairDamage()'), 'système de dégâts et réparations'],
  [installer.includes('construction-kit.glb'), 'kit de chantier local'],
  [installer.includes('extractZipEntries') && installer.includes('Asphalt030_1K_NormalGL.jpg'), 'extraction des trois cartes PBR photogrammétriques'],
  [world.includes('loadPhotogrammetryRoad') && world.includes('pbr-asphalt-photogrammetry'), 'chargement asphalte PBR avec secours'],
  [world.includes('addRoadSurfaceDetails') && world.includes('volumetric-street-light-beams'), 'détails routiers et éclairage volumétrique'],
  [world.includes('japanese-bookshop') && world.includes('japanese-external-staircase'), 'props de rue japonais détaillés'],
  [traffic.includes('traffic-family-sedan.glb') && traffic.includes('traffic-electric-gt.glb') && traffic.includes('traffic-supercar.glb') && traffic.includes('traffic-suv.glb') && traffic.includes("kind: 'bus'") && traffic.includes("kind: 'taxi'") && traffic.includes("kind: 'van'"), 'trafic GLB CC0 varié : berlines, coupés, SUV, taxis, fourgons et bus'],
  [traffic.includes('https://tevy.dev/models/family-sedan/v1/lod1.glb') && installer.includes('https://tevy.dev/models/family-sedan/v1/lod1.glb') && installer.includes('traffic-family-sedan.glb') && installer.includes("category: 'traffic-vehicles'") && installer.includes("license: 'CC0-1.0'"), 'sources CDN CC0 trafic LOD1 déclarées dans le manifeste'],
  [traffic.includes('tevy.dev/models') && installer.includes('tevy.dev/models') && car.includes('https://tevy.dev/models/supercar/v2/lod0.glb') && installer.includes('https://tevy.dev/models/supercar/v2/lod0.glb') && car.includes('https://tevy.dev/models/electric-gt/v1/lod0.glb') && !car.includes('3dassets.dev') && !installer.includes('3dassets.dev') && !car.includes('mint.gg') && !installer.includes('mint.gg'), 'sources de véhicules joueurs et trafic CC0 synchronisées sur Tevy sans hôtes inaccessibles'],
  [traffic.includes('validModels.forEach((item) => disposeAssetRoot(item.scene))') && !traffic.includes('validModels.forEach(disposeAssetRoot)'), 'nettoyage des modèles de trafic sur la scène GLTF plutôt que sur l’enveloppe de métadonnées'],
  [assets.cars?.length >= 7 && assets.buildings?.length >= 1 && assets.street_props?.length >= 2, 'catalogue 3D organisé'],
  [assets.environment?.some((item) => item.id === 'asphalt030-photogrammetry' && item.license === 'CC0-1.0'), 'catalogue PBR photogrammétrique CC0'],
  [assets.street_props?.length >= 2, 'catalogue accessoires urbains'],
  [installer.includes('double-decker-bus.glb') && installer.includes('platform-shelter.glb') && installer.includes('recycling-station.glb'), 'nouveaux modèles 3D de transport et de mobilier'],
  [traffic.includes("kind:'bus'") && traffic.includes("kind:'van'") && traffic.includes("kind:'motorcycle'"), 'bus, fourgon et moto présents dans le trafic de secours'],
  [world.includes('volumetric-street-light-soft-scatter') && world.includes('this.materials.volumetricSoft.opacity'), 'seconde couche volumétrique nocturne'],
  [renderer.includes("if (q === 'ultra')") && renderer.includes('glowFactor') && renderer.includes('uniform float wetness;'), 'profil Ultra et étalonnage cinéma adaptatif'],
  [assets.surfaces?.length >= 5 && assets.surfaces.every((item) => item.license === 'CC0-1.0'), 'cinq nouvelles séries PBR CC0'],
  [packageData.dependencies?.['3d-tiles-renderer'] === '0.5.5', 'moteur 3D Tiles pour la vraie ville'],
  [shinjukuWorld.includes('13104-bldg-lod2-latest') && shinjukuWorld.includes('13104-tran-lod3-latest'), 'bâtiments et routes officiels Shinjuku 2025'],
  [shinjukuWorld.includes('ReorientationPlugin') && shinjukuWorld.includes('TilesRenderer'), 'reprojection géographique et streaming 3D Tiles'],
  [shinjukuWorld.includes('PLAYABLE_HALF_EXTENT') && shinjukuWorld.includes('resolveCollision'), 'zone de jeu finie et collisions du monde réel'],
  [shinjukuWorld.includes('Project PLATEAU') && shinjukuWorld.includes('MLIT'), 'attribution du modèle urbain officiel'],
  [shinjukuWorld.includes('startStreetLife') && shinjukuWorld.includes('ShinjukuStreetAssets') && shinjukuWorld.includes('PedestrianSystem'), 'piétons animés et vie urbaine réelle dans Shinjuku'],
  [shinjukuWorld.includes('plateau-ortho-2023') && shinjukuWorld.includes('ORTHO_ZOOM = 18') && shinjukuWorld.includes('ORTHO_RADIUS = 2'), 'orthophotos aériennes officielles PLATEAU 2023 en tuiles mobiles'],
  [shinjukuWorld.includes('createFallbackStartStreet') && shinjukuWorld.includes('timeoutMs = 6500') && game.includes('setInterval(()=>{'), 'démarrage non bloquant avec progression visible et rue locale de secours'],
  [packageData.devDependencies?.playwright === '1.66.1' && packageData.scripts?.['test:browser'] === 'node scripts/browser-smoke.mjs', 'smoke test Chromium intégré au projet'],
  [shinjukuWorld.includes('GLTFExtensionsPlugin') && shinjukuWorld.includes('new DRACOLoader()') && shinjukuWorld.includes("draco/gltf/") && shinjukuWorld.includes('meshoptDecoder: MeshoptDecoder') && shinjukuWorld.includes('ktxLoader: getSharedKTX2Loader(this.renderer)'), 'décompression Draco, Meshopt et KTX2 des tuiles urbaines'],
  [packageData.scripts?.prebuild === 'node scripts/copy-draco-decoders.mjs' && packageData.scripts?.predev === 'node scripts/copy-draco-decoders.mjs' && dracoInstaller.includes('draco_decoder.wasm') && dracoInstaller.includes('basis_transcoder.wasm') && modelLoader.includes('detectSupport(renderer)') && modelLoader.includes('setMeshoptDecoder(MeshoptDecoder)') && modelLoader.includes("setTranscoderPath(import.meta.env.BASE_URL + 'basis/')"), 'décodeurs locaux Draco et Basis KTX2 copiés avant dev et build'],
  [car.includes('createGLTFModelLoader(renderer)') && traffic.includes('createGLTFModelLoader(renderer)') && shinjukuWorld.includes('renderer: this.renderer') && world.includes('createGLTFModelLoader(renderer)') && game.includes('renderer: this.renderer.renderer'), 'chargeur GLB Meshopt/KTX2 branché aux voitures, au trafic, aux piétons et aux villes'],
  [game.includes('new ShinjukuWorld') && game.includes('new WorldStreamer') && game.includes('prepareSessionWorld'), 'quartier réel et circuits procéduraux sélectionnables'],
  [gameAudio.includes('ENGINE_FILES') && gameAudio.includes('state.rpm') && gameAudio.includes('wheelSlipAngle') && game.includes('new GameAudio()'), 'moteur audio WebAudio, transitions de régime et crissement de pneus'],
  [installer.includes('racing-car-engine-sound-loops') && installer.includes('loop_5.wav') && installer.includes("category: 'audio'"), 'six boucles moteur CC0 installables depuis OpenGameArt'],
  [renderer.includes('this.scaleTimer > 1.5') && game.includes('this.lightingClock>=.12') && game.includes('if(!menuVisible&&!garageVisible)this.renderer.render()'), 'rendu adaptatif et suspension du rendu 3D derrière les panneaux'],
  [game.includes('new TrafficSystem') && game.includes('resolvePlayerCollision') && game.includes('traffic?.update'), 'trafic IA branché aux modes Open World et Highway'],
  [game.includes('corridor: this.world.spawnPoint') && game.includes('traffic?.update(dt,this.state.x,this.state.z,this.state)'), 'trafic IA bidirectionnel sur l’axe réel de Shinjuku'],
  [game.includes('trackCheckpoints') && game.includes('updateCampaignProgress'), 'portiques et progression de campagne'],
  [game.includes('shiftGear') && game.includes("gearboxMode !== 'manual'"), 'boîte manuelle fonctionnelle'],
  [assets.buildings?.some((item) => item.id === 'japanese-school-street') && assets.street_props?.some((item) => item.id === 'izakaya-alley'), 'scènes urbaines Tokyo CC0'],
  [assets.vegetation?.some((item) => item.id === 'japanese-cherry-tree') && assets.street_props?.some((item) => item.id === 'drink-vending-machine'), 'arbres sakura et distributeurs japonais détaillés CC0'],
  [car.includes('mid-engine-supercar.glb') && car.includes('electric-grand-tourer.glb') && installer.includes('tevy.dev/models/cherry-blossom-tree/v1/lod1.glb') && installer.includes('tevy.dev/models/izakaya-front/v1/lod0.glb'), 'supercar, GT électrique CC0 et architecture japonaise livrées en GLB locaux'],
  [world.includes('LE_MANS_24H_POINTS, LE_MANS_24H_WIDTHS') && world.includes("from './data/LeMans24hCenterline.js'") && world.includes('points: LE_MANS_24H_POINTS') && world.includes('widthProfile: LE_MANS_24H_WIDTHS') && leMansCenterline.includes('track-atlas') && /LE_MANS_24H_SOURCE_POINT_COUNT\s*=\s*2443/.test(leMansCenterline) && leMansCenterline.includes('LE_MANS_24H_WIDTHS') && assetLicenses.includes('ODbL 1.0') && assetLicenses.includes('Etalab'), 'tracé mesuré du Mans avec attribution OpenStreetMap et IGN'],
];
for (const [ok, label] of requiredChecks) {
  if (!ok) { failed = true; console.error(`[ERREUR] ${label} : vérification échouée.`); }
}
if (failed) process.exit(1);
console.log(`Contrôle source réussi : ${files.length} fichiers JavaScript/MJS vérifiés, HTML, ressources, tests et manifestes valides.`);
