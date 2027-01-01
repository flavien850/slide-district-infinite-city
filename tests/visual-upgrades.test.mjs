import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');

test('la ville ajoute flaques instanciées, plaques d’égout, réparations et microfissures', async () => {
  const source = await read('src/world/WorldStreamer.js');
  for (const token of ['puddleMeshes', 'geos.manhole', 'geos.patch', 'asphalt-micro-cracks', 'materials.puddle.opacity']) assert.ok(source.includes(token), token);
});

test('les lampadaires ont des faisceaux volumétriques pilotés par le cycle jour/nuit', async () => {
  const source = await read('src/world/WorldStreamer.js');
  assert.ok(source.includes('volumetric-street-light-beams'));
  assert.ok(source.includes('nightFactor'));
  assert.ok(source.includes('materials.volumetric.opacity'));
});

test('Tokyo peut recevoir une vitrine et un escalier japonais détaillés depuis le catalogue CC0', async () => {
  const source = await read('src/world/WorldStreamer.js');
  assert.ok(source.includes("'japanese-bookshop'"));
  assert.ok(source.includes("'japanese-external-staircase'"));
  assert.ok(source.includes('loadPhotogrammetryRoad'));
  assert.ok(source.includes("this.city === 'tokyo'"));
});

test('le trafic gère bus, taxi, fourgon et moto avec des échelles adaptées', async () => {
  const source = await read('src/world/TrafficSystem.js');
  for (const token of ['traffic-family-sedan.glb','traffic-electric-gt.glb','traffic-supercar.glb','traffic-suv.glb','yellow-taxi-cab.glb','electric-delivery-van.glb','city-transit-bus.glb','blue-sport-bike.glb']) assert.ok(source.includes(token),token);
  for (const token of ["kind:'taxi'","kind:'van'","kind:'bus'","kind:'motorcycle'",'length:7.7','length:2.25']) assert.ok(source.includes(token),token);
  assert.ok(source.includes('Promise.all(selectedModels.map'), 'chargement parallèle des modèles détaillés');
});

test('le changement de qualité met à jour le bloom sans conserver une ancienne intensité', async () => {
  const source = await read('src/core/Renderer.js');
  assert.ok(source.includes('this.bloomPass.strength = this.profile.bloomStrength'));
});

test('la chaussée charge les cartes photogrammétriques couleur, normale et rugosité sans bloquer la route procédurale', async () => {
  const source = await read('src/world/WorldStreamer.js');
  for (const token of ['Asphalt030_1K_', 'Color.jpg', 'NormalGL.jpg', 'Roughness.jpg', 'Promise.allSettled', 'material.normalMap = normal', 'material.roughnessMap = roughness']) assert.ok(source.includes(token), token);
  assert.ok(source.includes('Le matériau procédural reste actif.'));
});

test('les lampadaires, bornes, bancs et poubelles ont des volumes de collision', async () => {
  const source = await read('src/world/WorldStreamer.js');
  for (const token of ["type: 'street-lamp'", "type: 'bollard'", "type: 'bench'", "type: 'street-bin'", "type: 'detailed-street-lamp'"]) assert.ok(source.includes(token), token);
});


test('cinq nouvelles surfaces photogrammétriques remplacent progressivement les matériaux PBR', async () => {
  const source = await read('src/world/WorldStreamer.js');
  for (const token of ['Asphalt033_1K_', 'Concrete047A_1K_', 'Bricks105_1K_', 'Ground107_1K_', 'AsphaltDamage001_1K_', 'loadAdditionalPhotogrammetry', 'loadPhotogrammetrySet']) {
    assert.ok(source.includes(token), token);
  }
  assert.ok(source.includes('this.materials.asphaltAlt'));
  assert.ok(source.includes('this.materials.constructionGround'));
  assert.ok(source.includes('externalPbrTextures.push'));
});

test('les scènes Tokyo haute définition sont chargées à la demande et disposent de colliders', async () => {
  const source = await read('src/world/WorldStreamer.js');
  for (const token of ['japanese-school-street', 'izakaya-alley', 'insertTokyoLandmark', 'detailed-tokyo-landmark', 'slot.group.visible = false']) {
    assert.ok(source.includes(token), token);
  }
  assert.ok(source.includes('if (this.city !== \'tokyo\' || economy'));
});


test('les accessoires de rue CC0 sont téléchargés et chargés dans les secteurs', async () => {
  const downloader = await read('scripts/download-assets.mjs');
  const world = await read('src/world/WorldStreamer.js');
  const traffic = await read('src/world/TrafficSystem.js');
  for (const id of ['double-decker-bus', 'neon-transit-bench', 'slatted-park-bench', 'platform-shelter', 'recycling-station']) {
    assert.ok(downloader.includes(id), id);
  }
  for (const id of ['neon-transit-bench', 'slatted-park-bench', 'platform-shelter', 'recycling-station']) {
    assert.ok(world.includes(id), id);
  }
  assert.ok(downloader.includes('double-decker-bus.glb'));
  assert.ok(traffic.includes("kind:'bus'"));
});

test('le rendu propose un profil Ultra et un étalonnage cinéma adapté à la nuit et à la pluie', async () => {
  const renderer = await read('src/core/Renderer.js');
  const html = await read('index.html');
  assert.ok(renderer.includes("if (q === 'ultra')"));
  assert.ok(renderer.includes('this.bloomPass.strength = this.profile.bloomStrength * glowFactor'));
  assert.ok(renderer.includes('uniform float wetness;'));
  assert.ok(html.includes('value="ultra"'));
});

test('les faisceaux de lampadaires ont une couche volumétrique douce contrôlée par la nuit', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('volumetric-street-light-soft-scatter'));
  assert.ok(world.includes('this.materials.volumetricSoft.opacity'));
});


test('la météo humide pilote l’étalonnage cinéma du monde réel', async () => {
  const game = await read('src/core/Game.js');
  const renderer = await read('src/core/Renderer.js');
  assert.ok(game.includes("const wet=this.weather==='rain'?.72:0"));
  assert.ok(game.includes('this.renderer.updateLighting({time:this.time,wetness:wet,city:this.city})'));
  assert.ok(renderer.includes('this.gradePass.uniforms.wetness.value = wet'));
  assert.ok(renderer.includes('this.scene.environmentIntensity = 0.36 + day * 0.08 + night * 0.14 + wet * 0.06;'));
});

test('la fumée de pneus possède une transparence indépendante et une vraie courbe de dissipation', async () => {
  const effects = await read('src/effects/DriftEffects.js');
  assert.ok(effects.includes("setAttribute('aAlpha'"));
  assert.ok(effects.includes('lifeMax'));
  assert.ok(effects.includes('Math.sin(Math.PI*age)'));
  assert.ok(effects.includes('new THREE.ShaderMaterial'));
  assert.ok(effects.includes('gl_PointSize=clamp'));
});

test('la pluie utilise des traînées inclinées et un nombre de gouttes adapté au profil Ultra', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes("this.profile.name === 'ULTRA' ? 1800"));
  assert.ok(world.includes("new THREE.LineSegments(geo, mat)"));
  assert.ok(world.includes("streaks.name = 'cinematic-rain-streaks'"));
  assert.ok(world.includes('positions[offset + 4] = y - .78'));
});

test('les façades reçoivent des bandes néon instanciées et les fenêtres réagissent au cycle jour/nuit', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('city-neon-architectural-trims'));
  assert.ok(world.includes('new THREE.InstancedMesh(this.geos.neonTrim'));
  assert.ok(world.includes('this.materials.cityNeon.emissiveIntensity'));
  assert.ok(world.includes('this.materials.windowLit.emissiveIntensity'));
});

test('la caméra accompagne légèrement le mouvement latéral pendant une dérive', async () => {
  const game = await read('src/core/Game.js');
  assert.ok(game.includes('const lateralDrift=clamp(s.yawRate*.052'));
  assert.ok(game.includes('const cinematicRoll=clamp'));
  assert.ok(game.includes('Math.min(Math.abs(s.yawRate)*.38,1.6)'));
});


test('la peinture des voitures renforce le vernis et les reflets HDR', async () => {
  const car = await read('src/vehicle/CarModel.js');
  assert.ok(car.includes('material.clearcoat = Math.max(material.clearcoat ?? 0, .96)'));
  assert.ok(car.includes('material.clearcoatRoughness = Math.min(material.clearcoatRoughness ?? .14, .075)'));
  assert.ok(car.includes('material.envMapIntensity = Math.max(material.envMapIntensity ?? 1, 1.55)'));
  assert.ok(car.includes("role === 'paint' ? ' · HD clearcoat' : ' · HD glass'"));
});


test('les secteurs urbains génèrent 8 à 12 immeubles indépendants avec huit silhouettes architecturales', async () => {
  const source = await read('src/world/WorldStreamer.js');
  assert.ok(source.includes("const lotsPerBlock = this.city === 'tokyo' ? 3 : 2"));
  assert.ok(source.includes("const profileNames = ['slab', 'setback', 'twin-tower', 'terraced', 'podium-tower', 'offset-stack', 'courtyard', 'stepped']"));
  for (const profile of ['podium-tower', 'offset-stack', 'courtyard', 'stepped']) assert.ok(source.includes(`profileName === '${profile}'`), profile);
  assert.ok(source.includes("type: 'building'"));
  assert.ok(source.includes("roofParapets.name = 'procedural-roof-parapets'"));
  assert.ok(source.includes('roofParapets.count = roofParapetIndex'));
  assert.ok(source.includes('roofMass'));
  assert.ok(source.includes('h: h * 0.53'), 'tour secondaire plus basse dans le profil cour intérieure');
});


test('le monde réel utilise un ciel atmosphérique dynamique et un brouillard qui préserve les façades', async () => {
  const renderer = await read('src/core/Renderer.js');
  assert.ok(renderer.includes("from 'three/addons/objects/Sky.js'"));
  assert.ok(renderer.includes('this.sky = new Sky()'));
  assert.ok(renderer.includes('skyUniforms.sunPosition.value.copy(this.skySunPosition)'));
  assert.ok(renderer.includes('skyUniforms.turbidity.value'));
  assert.ok(renderer.includes('this.sky.position.copy(this.camera.position)'));
  assert.ok(renderer.includes('0.000006 + night * 0.000028 + wet * 0.000014'));
  assert.ok(renderer.includes('this.sky.geometry.dispose()'));
});

test('la qualité Auto se base sur les ressources mesurées et la capture QA vérifie le profil élevé', async () => {
  const renderer = await read('src/core/Renderer.js');
  const browser = await read('scripts/browser-smoke.mjs');
  const html = await read('index.html');
  assert.ok(renderer.includes('const lowDevice = memory <= 4 || cores <= 4'));
  assert.equal(renderer.includes('const chromeOS ='), false);
  assert.ok(browser.includes('width: 960, height: 540'));
  assert.ok(browser.includes("selectOption('high')"));
  assert.ok(browser.includes('streetAssetsReady = await page.waitForFunction'));
  assert.ok(html.includes('Auto selon le matériel'));
});


test('le showroom du garage affiche le GLB réel sous éclairage de studio et mesure le rendu', async () => {
  const preview = await read('src/ui/GarageCarPreview.js');
  assert.ok(preview.includes('new RoomEnvironment()'));
  assert.ok(preview.includes('new THREE.PMREMGenerator(this.renderer)'));
  assert.ok(preview.includes('this.renderedFrames++'));
  assert.ok(preview.includes('this.triangleCount=metrics.triangles'));
  assert.ok(preview.includes('this.vehicleImported=Boolean(vehicle.imported)'));
  assert.ok(preview.includes('this.controls.autoRotate=true'));
});
test('les nouveaux modèles du garage ont des sources CC0 et sont disponibles localement après le build', async () => {
  const cars = await read('src/vehicle/CarModel.js');
  const downloader = await read('scripts/download-assets.mjs');
  for (const id of ['driftClassic', 'redCoupe', 'retroWedge','blueSports','navySedan']) assert.ok(cars.includes(id), id);
  for (const file of ['mid-engine-supercar.glb','rally-hatchback.glb','executive-sedan.glb',
    'electric-grand-tourer.glb','sport-wagon.glb','mid-size-suv.glb','heritage-gt-coupe.glb',
    'v8-muscle-coupe.glb','red-sports-coupe.glb','retro-wedge.glb','city-blue-sports.glb','city-navy-sedan.glb']) assert.ok(downloader.includes(file), file);
  const html=await read('index.html');
  for (const id of ['blueSports','navySedan']) assert.ok(html.includes('option value="'+id+'"'));
  assert.ok(html.includes('id="car-collection-grid"'));
  assert.ok(html.includes('id="car-collection-count"'));
});

test('le showroom conserve les reflets HDRI en mode économique sans surexposer la carrosserie', async () => {
  const preview=await read('src/ui/GarageCarPreview.js');
  assert.ok(preview.includes('this.scene.environmentIntensity=this.performanceMode ? 0.72 : 0.94'));
  assert.ok(preview.includes('this.renderer.toneMappingExposure=this.performanceMode ? 0.84 : 0.79'));
  assert.ok(preview.includes('new RoomEnvironment()'));
  assert.ok(preview.includes('garage-soft-car-contact-shadow'));
  assert.ok(preview.includes('garage-service-bay-floor-markings'));
});

test('les onglets de garage sont reliés directement aux quatre panneaux de personnalisation', async () => {
  const game=await readFile(new URL('../src/core/Game.js',import.meta.url),'utf8');
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  assert.ok(game.includes("document.querySelectorAll('#garage [data-garage-tab]')"));
  assert.ok(game.includes("button.addEventListener('click',action)"));
  assert.ok(game.includes("panel.dataset.garagePanel===active"));
  for(const tab of ['performance','stance','wheels','body','aero']){
    assert.ok(html.includes('data-garage-tab="'+tab+'"'),tab);
    assert.ok(html.includes('data-garage-panel="'+tab+'"'),tab);
  }
});

test('la ville réelle ajoute une végétation et un mobilier locaux si les couches PLATEAU complémentaires sont vides', async () => {
  const shinjuku=await read('src/world/ShinjukuWorld.js');
  assert.ok(shinjuku.includes('shinjuku-procedural-street-vegetation'));
  assert.ok(shinjuku.includes('shinjuku-procedural-street-furniture'));
  assert.ok(shinjuku.includes('shinjuku-local-vending-machine'));
  assert.ok(shinjuku.includes('shinjuku-sidewalk-bench'));
  assert.ok(shinjuku.includes('shinjuku-local-parked-car'));
  assert.ok(shinjuku.includes("createPBRTextures('asphalt', [8, 8], 256)"));
  assert.ok(shinjuku.includes('this.roadPBRDirty = true'));
  assert.ok(shinjuku.includes("if (layer.id === 'roads' && this.roadPBRDirty)"));
  assert.ok(shinjuku.includes('layer.tiles.update();'));
  assert.ok(shinjuku.includes('this.applyRoadSurfacePBR(layer.tiles.group)'));
  assert.ok(shinjuku.includes('this.orthoGroundY = (Number.isFinite(realSpawn.y) ? realSpawn.y : 0) - 0.32'));
  assert.ok(shinjuku.includes('mesh.position.set(localX, this.orthoGroundY, localZ)'));
});

test('les vitrines restent devant le socle et les fenêtres dégagent le soubassement', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('const storefrontFaceZ = slot.bz + slot.d * 0.5 + 0.15'));
  assert.ok(world.includes('storefrontFaceZ + 0.045'));
  assert.ok(world.includes('storefrontFaceZ + 0.065'));
  assert.ok(world.includes('const windowHalfHeight = 0.66'));
  assert.ok(world.includes('const plinthTop = 2.3'));
  assert.ok(world.includes('const windowStartY = mass.y === 0'));
  assert.ok(world.includes('Math.max(0, Math.floor('));
});

test('la pluie renforce les reflets de l’asphalte sans transformer sa matière diélectrique en métal', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes("const wetRoadFactor=weather==='rain'?1:0"));
  assert.ok(world.includes('if(this.lastWeatherApplied!==weather'));
  assert.ok(world.includes('material.roughness=THREE.MathUtils.lerp(dryRoughness,wetRoughness,wetRoadFactor)'));
  assert.ok(world.includes('material.clearcoat=THREE.MathUtils.lerp(dryClearcoat,0.98,wetRoadFactor)'));
  assert.ok(world.includes("metalness: 0.025"));
  assert.ok(world.includes("metalness: 0.03"));
});


test('les circuits urbains possèdent des lampadaires LED, les cols des balises réfléchissantes et les GP des stands', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('addCircuitNightDetails(points,halfWidth)'));
  assert.ok(world.includes('trackside-led-lamp-heads'));
  assert.ok(world.includes('mountain-road-red-white-reflectors'));
  assert.ok(world.includes('night-race-pit-garage-building'));
  assert.ok(world.includes('PIT LANE  /  TECHNICAL SERVICE'));
  assert.ok(world.includes('district-night-bus-shelter'));
});

test('la correction colorimétrique nocturne possède une identité lumineuse pour chaque ville libre', async () => {
  const renderer = await read('src/core/Renderer.js');
  for(const city of ['tokyo','paris','la','port','london','seoul','dubai','neo']) assert.ok(renderer.includes(city+': new THREE.Vector3('),city);
});


test('les chaussées urbaines reçoivent des plots rétroréfléchissants visibles de nuit', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes("roadStud: box(0.22, 0.045, 0.13)"));
  assert.ok(world.includes("studs.name = 'raised-road-reflectors'"));
  assert.ok(world.includes('this.materials.roadReflector.emissiveIntensity=0.10+nightFactor*0.48'));
  assert.ok(world.includes("roadReflector: new THREE.MeshStandardMaterial"));
});

test('les circuits urbains possèdent des arbres, jardinières, arbustes, bancs et liserés lumineux instanciés', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('this.addCircuitUrbanDressing(points,halfWidth)'));
  assert.ok(world.includes('addCircuitUrbanDressing(points,halfWidth)'));
  for (const name of [
    'urban-circuit-sidewalk-planters',
    'urban-circuit-street-tree-trunks',
    'urban-circuit-street-tree-canopies',
    'urban-circuit-planter-shrubs',
    'urban-circuit-neon-planter-accents',
    'urban-circuit-street-benches',
    'urban-circuit-bench-supports',
  ]) assert.ok(world.includes(name),name);
  assert.ok(world.includes("const stride=economy?3:2"));
  assert.ok(world.includes("new THREE.InstancedMesh(this.geos.treeCrown,this.materials.foliage,trees.length)"));
  assert.ok(world.includes("type:'urban-trackside-tree'"));
  assert.ok(world.includes("type:'urban-trackside-bench'"));
});

test('le streaming des quartiers en conduite est cadencé pour éviter de construire un chunk à chaque frame', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const updateStart = world.indexOf('  update(dt, state, time, weather) {');
  const updateEnd = world.indexOf('  rebuildColliders()', updateStart);
  const update = world.slice(updateStart, updateEnd);
  assert.ok(update.includes('this.chunkProcessClock += dt'));
  assert.ok(update.includes("this.profile.name === 'ÉCONOMIE' ? 0.105"));
  assert.ok(update.includes("this.profile.name === 'ULTRA' ? 0.045"));
  assert.ok(update.includes('this.processChunkQueue(1)'));
  assert.ok(update.indexOf('this.chunkProcessClock += dt') < update.indexOf('this.processChunkQueue(1)'));
  const initialLoad = world.slice(world.indexOf('  async prepareInitialArea('), world.indexOf('  async ', world.indexOf('  async prepareInitialArea(')+10));
  assert.ok(initialLoad.includes('this.processChunkQueue(1)'));
  assert.ok(initialLoad.includes('requestAnimationFrame'));
});

test('les circuits réservent les secteurs de piste avant la génération urbaine et nettoient les points répétés', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const game = await read('src/core/Game.js');
  assert.ok(world.includes('this.addCircuitLayout(null)'));
  assert.ok(world.includes('buildCircuitCorridorMask(curve, halfWidth)'));
  assert.ok(world.includes('this.trackCorridorChunks.has(this.chunkKey(gx, gz))'));
  assert.ok(world.includes("this.mode === 'circuit' && !this.urbanEnvironment"));
  assert.ok(world.includes('this.addCircuitEnvironmentChunk(props, rnd)'));
  assert.ok(world.includes('track.closed && route.length > 4'));
  assert.ok(world.includes('route[0].distanceToSquared(route[route.length - 1]) <= .04'));
  assert.ok(game.includes('const trackScale = getTrackWorldScale(trackSpec)'));
  assert.ok(game.includes('trackSpec.start[0] * trackScale'));
  assert.ok(game.includes('trackSpec.start[1] * trackScale'));
});

test('Ebisu East est un tracé forestier d’environ 2 km avec balises réfléchissantes et paddock', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes("city: 'forest', closed: true, start: [-96,-64], startYaw: 1.36, layoutScale: 2, halfWidth: 5.8"));
  assert.ok(world.includes("'ebisu-east'"));
  assert.ok(world.includes("'mountain-road-red-white-reflectors'"));
  assert.ok(world.includes("'ebisu-east'"));
  assert.ok(world.includes("'night-race-pit-garage-building'"));
});

test('les ressources de décoration absentes du déploiement ne sont plus cherchées sur le CDN distant', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(!world.includes('url: asset.url'));
  assert.ok(!world.includes('https://cdn.3dassets.dev/assets/35706/v1/model.glb'));
});

test('les coordonnées négatives sélectionnent le secteur centré le plus proche', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const prepare = world.slice(world.indexOf('  async prepareInitialArea('), world.indexOf('  createChunk('));
  const update = world.slice(world.indexOf('  updateAround('), world.indexOf('  async prepareInitialArea('));
  assert.ok(prepare.includes('Math.round(x / CHUNK), cz = Math.round(z / CHUNK)'));
  assert.ok(update.includes('Math.round(x / CHUNK), cz = Math.round(z / CHUNK)'));
  assert.ok(!prepare.includes('Math.floor(x / CHUNK)'));
  assert.ok(!update.includes('Math.floor(x / CHUNK)'));
});

test('Le Mans assemble une piste PBR, un environnement rural et des infrastructures de course détaillées', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('makeCircuitGrassTexture'));
  assert.ok(world.includes('circuitGrass: new THREE.MeshStandardMaterial'));
  assert.ok(world.includes('circuit-land-tree-trunks'));
  assert.ok(world.includes('circuit-land-deciduous-canopies'));
  assert.ok(world.includes('circuit-land-pine-canopies'));
  assert.ok(world.includes('le-mans-pit-complex'));
  assert.ok(world.includes('le-mans-grandstand'));
  assert.ok(world.includes('le-mans-dunlop-footbridge'));
  assert.ok(world.includes('le-mans-safety-fence-posts'));
  assert.ok(world.includes('le-mans-stacked-tyre-barriers'));
});

test('la voiture de base est prioritaire et son modèle vedette reçoit le traitement PBR haute définition', async () => {
  const car = await read('src/vehicle/CarModel.js');
  const profile = await read('src/career/CareerProfile.js');
  const manifest = await read('scripts/download-assets.mjs');
  const showroom = await read('src/ui/GarageCarPreview.js');
  assert.ok(profile.includes("selectedCar:'sports'"));
  assert.ok(car.includes("sports: { label: 'Coupé sportif · Apex Mid-engine'"));
  assert.ok(car.includes("url: 'https://tevy.dev/models/supercar/v2/lod0.glb'"));
  assert.ok(car.includes("Modèle vedette haute définition"));
  assert.ok(car.includes("role === 'paint' ? ' · HD clearcoat' : ' · HD glass'"));
  assert.ok(car.includes("material.clearcoat = Math.max(material.clearcoat ?? 0, .96)"));
  assert.ok(car.includes("material.envMapIntensity = Math.max(material.envMapIntensity ?? 1, 1.55)"));
  assert.ok(manifest.indexOf("id: 'sports-car'") < manifest.indexOf("id: 'engine-loop-0'"));
  assert.ok(showroom.includes('PerspectiveCamera(36,1,.1,160)'));
  assert.ok(showroom.includes('this.framingOffset=radius*.66'));
  assert.ok(showroom.includes('degToRad(this.camera.fov/2))*1.18'));
});

test('le redimensionnement adaptatif synchronise le renderer et les cibles EffectComposer', async () => {
  const renderer=await read('src/core/Renderer.js');
  assert.ok(renderer.includes('setRenderPixelRatio(value)'));
  assert.ok(renderer.includes('this.composer?.setPixelRatio?.(ratio)'));
  assert.ok(renderer.includes('this.setRenderPixelRatio(nextRatio)'));
  assert.ok(renderer.includes('this.setRenderPixelRatio(Math.min(window.devicePixelRatio || 1, this.profile.pixelRatio))'));
});

test('la flotte joueur utilise des voitures CC0 LOD0 à pivots nommés et les quartiers gardent leurs assets détaillés', async () => {
  const downloader = await read('scripts/download-assets.mjs');
  const catalog = JSON.parse(await read('assets.json'));
  const carSource = await read('src/vehicle/CarModel.js');
  for (const token of [
    'tevy.dev/models/supercar/v2/lod0.glb',
    'tevy.dev/models/rally-car/v1/lod0.glb',
    'tevy.dev/models/family-sedan/v1/lod0.glb',
    'tevy.dev/models/electric-gt/v1/lod0.glb',
    'tevy.dev/models/estate-car/v1/lod0.glb',
    'tevy.dev/models/suv/v1/lod0.glb',
    'tevy.dev/models/classic-coupe/v1/lod0.glb',
    'tevy.dev/models/muscle-car/v1/lod0.glb'
  ]) assert.ok(downloader.includes(token), token);
  for (const token of ['tevy.dev/models/cherry-blossom-tree/v1/lod1.glb','tevy.dev/models/izakaya-front/v1/lod0.glb','tevy.dev/models/apartment-block/v2/lod1.glb']) assert.ok(downloader.includes(token), token);
  assert.ok(carSource.includes("wheel_fl:'wheel-front-left'"));
  assert.ok(catalog.metadata.vehicle_quality.includes('159 952'));
  assert.ok(catalog.metadata.vehicle_quality.includes('125 676'));
  assert.ok(catalog.metadata.city_detail.includes('façade izakaya'));
  assert.ok(downloader.includes('https://tevy.dev/models/supercar/v2/lod0.glb'));
  assert.ok(downloader.includes('tevy.dev/models/muscle-car/v1/lod0.glb'));
});


test('le menu desktop est un showroom 3D plein écran avec navigation en bas', async () => {
  const css = await read('src/ui/night-for-drift.css');
  const html = await read('index.html');
  assert.ok(css.includes('#main-menu .menu-car-preview{\n    position:absolute;inset:0;'));
  assert.ok(css.includes('#main-menu .menu-nav{\n    position:absolute;left:50%;right:auto;top:auto;bottom:18px;'));
  assert.ok(css.includes('#main-menu .menu-card.menu-panel{\n    position:absolute;top:50%;right:28px;'));
  assert.ok(html.includes('id="menu-car-preview-canvas"'));
  assert.ok(html.includes('id="menu-session-panel"'));
});

test('la version mobile conserve le sélecteur de voiture, les catégories et le panneau de session', async () => {
  const css = await read('src/ui/night-for-drift.css');
  for (const token of ['@media(max-width:820px)', '#main-menu .menu-car-card{position:relative;inset:auto;', '#main-menu .menu-nav{position:relative;left:auto;', '#main-menu .menu-card.menu-panel{position:relative;']) {
    assert.ok(css.includes(token), token);
  }
});


test('un GLB chargé mais invalide ne doit pas faire rejeter la promesse de la voiture', async () => {
  const car = await read('src/vehicle/CarModel.js');
  assert.ok(car.includes('const installed=this.installImportedModel(gltf.scene,gltf.animations)'));
  assert.ok(car.includes('error?.stack||error?.message||String(error)'));
  assert.ok(car.includes('// Keep the car\'s already installed fallback and try another source.'));
  assert.ok(car.includes('if(this.disposed)return this;'));
});


test('la QA mesure la planche de référence, ses deux images et ses zones interactives', async () => {
  const browser = await read('scripts/browser-smoke.mjs');
  assert.ok(browser.includes('homeReference.board.width<700'));
  assert.ok(browser.includes('homeReference.board.height<380'));
  assert.ok(browser.includes('homeReference.loadedImages!==2'));
  assert.ok(browser.includes('homeReference.hotspotCount<18'));
  assert.ok(browser.includes("screenshot('menu-home',44)"));
});


test('la QA Pause attend la fin du démarrage et vérifie le clic réel sur Recommencer', async () => {
  const smoke = await read('scripts/browser-smoke.mjs');
  assert.ok(smoke.includes('game?.started&&!game.loadingStart&&!game.paused&&game.world?.ready'));
  assert.ok(smoke.includes("document.querySelector('#pause #restart-session')"));
  assert.ok(smoke.includes('window.__slideDistrictRestartClickCaptured=false'));
  assert.ok(smoke.includes("button?.addEventListener('click'"));
  assert.ok(smoke.includes('report.pauseRestartButtonState=safeJSON(restartButtonState)'));
  assert.ok(smoke.includes('button.click();'));
  assert.ok(smoke.includes('const restartState=await page.evaluate(()=>({'));
  assert.ok(smoke.includes('clickCaptured:Boolean(window.__slideDistrictRestartClickCaptured)'));
  assert.ok(smoke.includes('invocation:window.__slideDistrictRestartTrace??null'));
  assert.ok(!smoke.includes('waitForFunction(()=>window.__slideDistrictRestartClickCaptured===true'));
  assert.ok(smoke.includes('loadingStart:this.loadingStart'));
});

test('la navigation mobile garde cinq onglets lisibles lorsque les flèches sont masquées', async () => {
  const css = await read('src/ui/night-for-drift.css');
  const start = css.indexOf('/* Five equal, compact navigation slots on mobile.');
  const end = css.indexOf('/* Visual route library:', start);
  assert.ok(start >= 0 && end > start);
  const mobileRules = css.slice(start, end);
  const baseCss = await read('src/ui/style.css');
  assert.ok(baseCss.includes('#main-menu .menu-nav-arrow{display:none!important}'));
  assert.ok(mobileRules.includes('grid-template-columns:minmax(0,1fr);'));
  assert.ok(mobileRules.includes('grid-template-columns:repeat(5,minmax(0,1fr));'));
  assert.ok(mobileRules.includes('grid-column:1;'));
});

test('le smoke démarre une session avec le clic DOM et attend loadingStart avant le chargement WebGL', async () => {
  const smoke = await read('scripts/browser-smoke.mjs');
  assert.ok(smoke.includes("const button=document.querySelector('#start-game')"));
  assert.ok(smoke.includes('button.click();'));
  assert.ok(smoke.includes('game.loadingStart||game.started'));
  assert.ok(!smoke.includes("await page.locator('#start-game').click({timeout:15000});"));
  assert.ok(smoke.includes("await page.locator('#city-select').selectOption('tokyo');"));
});

test('la QA Pause instrumente le handler de redémarrage et sépare le reset physique du chrono', async () => {
  const smoke = await read('scripts/browser-smoke.mjs');
  assert.ok(smoke.includes('window.__slideDistrictRestartTrace=null'));
  assert.ok(smoke.includes('const original=game.restartSession'));
  assert.ok(smoke.includes('original.apply(this,args)'));
  assert.ok(smoke.includes('pauseHidden:Boolean(dialog?.classList.contains(\'hidden\'))'));
  assert.ok(smoke.includes('restarted.sessionStartedAt<=previousSessionStartedAt'));
  assert.ok(!smoke.includes('dialogVisible&&game.started&&!game.paused'));
});

test('le test quitte l’accueil par son hotspot Jouer car la navigation latérale y est volontairement masquée', async () => {
  const smoke = await read('scripts/browser-smoke.mjs');
  const css = await read('src/ui/night-for-drift.css');
  assert.ok(css.includes('#main-menu.is-home .menu-nav,'));
  assert.ok(smoke.includes("await page.locator('#main-menu #nfd-home-hotspot-play').click();"));
  assert.ok(smoke.includes("document.querySelector('#menu-session-panel')?.classList.contains('hidden')"));
  assert.ok(!smoke.includes("await page.locator('#main-menu .menu-nav-btn[data-menu-tab=\"race\"]').click();\\n  await page.waitForSelector('#start-game'"));
});

test('les catégories de menu gardent une position stable lorsque le panneau actif change', async () => {
  const game = await read('src/core/Game.js');
  const browser = await read('scripts/browser-smoke.mjs');
  assert.ok(game.includes('button.style.order = String(index)'));
  assert.ok(game.includes("button.setAttribute('aria-current', index === centerIndex ? 'page' : 'false')"));
  assert.ok(browser.includes('active?.dataset.menuTab===name'));
  assert.equal(browser.includes('activeOrder!==2'), false);
});


test('Le Mans ne place plus de blocs de kerb espacés sur la trajectoire : les zones détaillées font foi', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes("const enduranceTrack = track.circuitType === 'endurance'"));
  assert.ok(world.includes('for(let i=4;!enduranceTrack&&i<segments;i+=kerbStride)'));
  assert.ok(world.includes('le-mans-white-kerb-slabs'));
  assert.ok(world.includes('le-mans-red-kerb-slabs'));
});

test('la façade visible des stands du Mans ouvre ses garages vers la piste et la tribune est en face', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('le-mans-open-front-garage-shutters'));
  assert.ok(world.includes('le-mans-pit-upper-glazing'));
  assert.ok(world.includes('pitDepth/2-.72'));
  assert.ok(world.includes('pitDepth/2-.45'));
  assert.ok(world.includes('pitDepth/2-.30'));
  assert.ok(world.includes('positionAtProfile(.022,1,39)'));
  assert.ok(world.includes('standSign.position.set(0,12.8,-18.22)'));
  assert.ok(world.includes('window.position.set(0,1.82,1.24)'));
  assert.ok(world.includes('new THREE.InstancedMesh(tireGeo,this.materials.circuitTire,120)'));
});


test('Le Mans possède un circuit rural, des accotements continus, une forêt lisible et un garage ouvert côté piste', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const game = await read('src/core/Game.js');
  assert.ok(world.includes("recommendedTime: 'day'"));
  assert.ok(world.includes("'le-mans-grass-verge-'+side"));
  assert.ok(world.includes('le-mans-sarthe-pine-tree-trunks'));
  assert.ok(world.includes('le-mans-sarthe-pine-tree-canopies'));
  assert.ok(world.includes('t+=.0055'));
  assert.ok(world.includes('row<3'));
  assert.ok(world.includes('treeCrowns.castShadow=false'));
  assert.ok(world.includes('new THREE.BoxGeometry(pitLength+8,.72,pitDepth+4)'));
  assert.ok(world.includes('standCenter=positionAtProfile(.022,1,39)'));
  assert.ok(game.includes("['lemans','alps','forest','desert'].includes(spec?.city)?'day':'night'"));
});


test('les voitures importées sont automatiquement réorientées lorsque leur axe longitudinal est X', async () => {
  const car = await read('src/vehicle/CarModel.js');
  assert.ok(car.includes('const authoredBounds = new THREE.Box3().setFromObject(model)'));
  assert.ok(car.includes("authoredSize.x > authoredSize.z * 1.15"));
  assert.ok(car.includes("const modelForwardAxis = catalogSpec.forwardAxis === '+X'"));
  assert.ok(car.includes("if(modelForwardAxis === '+X') model.rotation.y = -Math.PI / 2"));
  assert.ok(car.includes('detectedWheelNodes=modelForwardAxis ==='));
  assert.ok(car.includes("this.wheelSpinAxis=modelForwardAxis === '+X'?'z':'x'"));
});


test('les dimensions GLB sont validées après normalisation en mètres et les axes X sont détectés', async () => {
  const car = await read('src/vehicle/CarModel.js');
  assert.ok(car.includes('const authoredBounds = new THREE.Box3().setFromObject(model)'));
  assert.ok(car.includes('authoredSize.x > authoredSize.z * 1.15'));
  assert.ok(car.includes('const normalizationScale = Number.isFinite(size.z)'));
  assert.ok(car.includes('const normalizedSize = size.clone().multiplyScalar(normalizationScale)'));
  assert.ok(car.includes('const scale=normalizationScale;'));
  assert.ok(car.includes('Dimensions GLB rejetées'));
  assert.ok(car.includes('ratios largeur/longueur'));
  assert.ok(car.includes('normalizedSize.z > 3.2 && normalizedSize.z < 7.5'));
});

test('la voiture du menu est cadrée à gauche du panneau de session sans décaler le garage', async () => {
  const preview = await read('src/ui/GarageCarPreview.js');
  assert.ok(preview.includes('const cameraRight=new THREE.Vector3(direction.z,0,-direction.x).normalize()'));
  assert.ok(preview.includes('this.framingOffset=radius*.66'));
  assert.ok(preview.includes('target.addScaledVector(cameraRight,this.framingOffset)'));
  assert.ok(preview.includes('degToRad(this.camera.fov/2))*1.18'));
  assert.ok(preview.includes('this.controls.target.copy(target)'));
});

test('la navigation mobile distribue les cinq catégories en colonnes égales sans déborder', async () => {
  const css = await read('src/ui/night-for-drift.css');
  assert.ok(css.includes('grid-template-columns:minmax(0,1fr)'));
  assert.ok(css.includes('grid-column:1;'));
  assert.ok(css.includes('grid-template-columns:repeat(5,minmax(0,1fr))'));
  assert.ok(css.includes('font-size:clamp(6px,1.8vw,8px)'));
});


test('la sélection des circuits affiche une carte de tracé, des filtres et des fiches visuelles synchronisées', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const css = await read('src/ui/night-for-drift.css');
  for(const token of ['id="track-browser"','id="track-preview-canvas"','id="track-card-grid"','data-track-filter="mountain"','data-track-filter="endurance"']) assert.ok(html.includes(token),token);
  for(const token of ['renderTrackBrowser(mode,selector?.value??track)','drawTrackMap(canvas,id)','trackDistanceKm(spec)',"selector.value=choice.dataset.trackPick"]) assert.ok(game.includes(token),token);
  for(const token of ['.track-choice-grid','.track-feature-art','#track-preview-canvas','.track-filter.is-active','.track-choice.is-selected']) assert.ok(css.includes(token),token);
});


test('Free Roam possède une sélection visuelle des douze villes avec aperçus de skyline', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const css = await read('src/ui/night-for-drift.css');
  for(const token of ['id="city-browser"','id="city-preview-canvas"','id="city-card-grid"']) assert.ok(html.includes(token),token);
  for(const token of ["drawCityMap(canvas,city='tokyo')",'renderCityBrowser(mode,selectedCity)','selector.dispatchEvent(new Event(\'change\',{bubbles:true}))','for(const id of FREE_CITIES)']) assert.ok(game.includes(token),token);
  for(const token of ['.city-feature-art','#city-preview-canvas','.city-choice-grid','.city-choice.is-selected']) assert.ok(css.includes(token),token);
});


test('l’import des voitures accepte les proportions de coupés bas et les unités d’export GLB non métriques', async () => {
  const car = await read('src/vehicle/CarModel.js');
  assert.ok(car.includes('const widthRatio=size.x/Math.max(size.z,1e-8)'));
  assert.ok(car.includes('const heightRatio=size.y/Math.max(size.z,1e-8)'));
  assert.ok(car.includes('widthRatio > 0.12 && widthRatio < 0.82'));
  assert.ok(car.includes('heightRatio > 0.055 && heightRatio < 0.68'));
  assert.ok(car.includes('normalizationScale > 0.000001 && normalizationScale < 1000'));
  assert.ok(car.includes('ratios largeur/longueur'));
  assert.equal(car.includes('normalizedSize.y > 0.45'), false);
});


test('l’onglet Cars affiche les douze modèles, leurs puissances, transmissions et prix', async () => {
  const html=await read('index.html');
  const game=await read('src/core/Game.js');
  const css=await read('src/ui/night-for-drift.css');
  assert.ok(html.includes('id="car-collection-grid"'));
  for(const token of ['renderCarBrowser()','drawCarCollectionArt(art,id)','CAR_CATALOG','data-car-pick'])assert.ok(game.includes(token),token);
  for(const token of ['.car-collection-grid','.car-collection-art','.car-collection-card.is-selected','.car-collection-price'])assert.ok(css.includes(token),token);
});


test('le rapport de voiture conserve les dimensions et ratios exacts d’un GLB rejeté', async () => {
  const car = await read('src/vehicle/CarModel.js');
  assert.ok(car.includes('this.lastImportFailure = \'Dimensions GLB rejetées'));
  assert.ok(car.includes('ratios largeur/longueur'));
  assert.ok(car.includes('normalisées'));
  assert.ok(car.includes('this.lastImportFailure||'));
});


test('Tuning affiche les vraies statistiques du châssis et l’état du kit de performance', async () => {
  const html=await read('index.html');
  const game=await read('src/core/Game.js');
  const css=await read('src/ui/night-for-drift.css');
  for(const token of ['id="tuning-car-name"','id="tuning-car-power"','id="tuning-car-torque"','id="tuning-car-mass"','id="tuning-car-tier-state"'])assert.ok(html.includes(token),token);
  for(const token of ['renderTuningSummary()','PERFORMANCE_TIERS[this.performanceTier]','tuning-power-fill','tuning-aero-label'])assert.ok(game.includes(token),token);
  for(const token of ['.tuning-vehicle-card','.tuning-power-stat','.tuning-setup-grid'])assert.ok(css.includes(token),token);
});

test('Paint affiche la couleur réellement appliquée et Career liste les véhicules possédés', async () => {
  const html=await read('index.html');
  const game=await read('src/core/Game.js');
  const css=await read('src/ui/night-for-drift.css');
  for(const token of ['id="paint-live-chip"','id="paint-live-name"','id="paint-live-hex"','id="career-owned-cars"','id="career-owned-count"'])assert.ok(html.includes(token),token);
  for(const token of ['renderPaintSummary()','renderOwnedCarSummary()','paint.toUpperCase()'])assert.ok(game.includes(token),token);
  for(const token of ['.paint-live-preview','.career-owned-cars','.career-owned-car.is-current'])assert.ok(css.includes(token),token);
});


test('le menu Pause donne un résumé de session et des actions reprise, relance, garage et carte', async () => {
  const html=await read('index.html');
  const game=await read('src/core/Game.js');
  const css=await read('src/ui/night-for-drift.css');
  for(const token of ['id="pause-car-name"','id="pause-track-name"','id="pause-score-value"','id="restart-session"','id="pause-garage"','id="pause-map"'])assert.ok(html.includes(token),token);
  for(const token of ['renderPauseSummary()','restartSession()','this.resetCar({resetSessionStats:true})',"on('pause-garage'","on('pause-map'","pauseDialog.addEventListener('click',restartAction)"])assert.ok(game.includes(token),token);
  assert.match(html,/id="restart-session"[^>]*type="button"/);
  for(const token of ['.pause-session-summary','.pause-primary-actions','.pause-utility-actions'])assert.ok(css.includes(token),token);
});


test('Options regroupe conduite, environnement, graphismes et audio sans casser les identifiants fonctionnels', async () => {
  const html=await read('index.html');
  const css=await read('src/ui/night-for-drift.css');
  for(const token of ['class="options-groups"','class="options-group"','id="gearbox-select"','id="time-select"','id="quality-select"','id="audio-volume"'])assert.ok(html.includes(token),token);
  for(const token of ['.options-groups','.options-group-head','.options-group-fields'])assert.ok(css.includes(token),token);
});

test('Fast Race affiche un aperçu de tracé et ses statistiques avant le lancement', async () => {
  const html=await read('index.html');
  const game=await read('src/core/Game.js');
  const css=await read('src/ui/night-for-drift.css');
  for(const token of ['id="quick-track-map"','id="quick-track-name"','id="quick-track-length"','id="quick-track-category"','id="quick-track-time"'])assert.ok(html.includes(token),token);
  assert.ok(game.includes('renderQuickRacePreview()'));
  assert.ok(game.includes('this.drawTrackMap(canvas,id)'));
  assert.ok(game.includes("on('quick-track','change',()=>this.renderQuickRacePreview())"));
  assert.ok(css.includes('.quick-track-preview'));
});


test('la vitrine cadre la voiture à gauche du panneau et conserve une marge autour de la carrosserie', async () => {
  const preview = await read('src/ui/GarageCarPreview.js');
  assert.ok(preview.includes('this.framingOffset=radius*.66'));
  assert.ok(preview.includes('const distance=radius/Math.sin(THREE.MathUtils.degToRad(this.camera.fov/2))*1.18;'));
});

test('la lumière du jour préserve le contraste des chaussées et des carrosseries', async () => {
  const renderer = await read('src/core/Renderer.js');
  assert.ok(renderer.includes('this.sun.intensity = 0.03 + day * 0.42 + dusk * 0.14;'));
  assert.ok(renderer.includes('this.hemi.intensity = 0.18 + day * 0.25;'));
  assert.ok(renderer.includes('this.renderer.toneMappingExposure = 0.53 + day * 0.045 + dusk * 0.025 - wet * 0.02;'));
  assert.ok(renderer.includes('this.scene.fog.density = 0.000006 + night * 0.000028 + wet * 0.000014;'));
  assert.ok(renderer.includes('skyUniforms.turbidity.value = 0.34 + wet * 0.95 + dusk * 0.42;'));
  assert.ok(renderer.includes('skyUniforms.mieDirectionalG.value = 0.62;'));
});

test('le smoke redémarre via le vrai événement DOM après la fin du chargement de session', async () => {
  const smoke = await read('scripts/browser-smoke.mjs');
  assert.ok(smoke.includes("document.querySelector('#pause #restart-session')"));
  assert.ok(smoke.includes("button?.addEventListener('click'"));
  assert.ok(smoke.includes('window.__slideDistrictRestartClickCaptured=true'));
  assert.ok(smoke.includes('button.click();'));
  assert.ok(smoke.includes('clickCaptured:Boolean(window.__slideDistrictRestartClickCaptured)'));
  assert.ok(smoke.includes('game?.started&&!game.loadingStart&&!game.paused&&game.world?.ready'));
  assert.ok(smoke.includes('loadingStart:this.loadingStart'));
});


test('Le Mans utilise une ligne centrale mesurée et fermée issue de données géographiques ouvertes', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const source = await read('src/world/data/LeMans24hCenterline.js');
  const { LE_MANS_24H_POINTS, LE_MANS_24H_SOURCE_POINT_COUNT, LE_MANS_24H_WIDTHS } = await import('../src/world/data/LeMans24hCenterline.js');
  assert.ok(world.includes("import { LE_MANS_24H_POINTS, LE_MANS_24H_WIDTHS } from './data/LeMans24hCenterline.js'"));
  assert.ok(world.includes('points: LE_MANS_24H_POINTS'));
  assert.ok(source.includes('track-atlas'));
  assert.ok(source.includes('OpenStreetMap'));
  assert.equal(LE_MANS_24H_SOURCE_POINT_COUNT, 2443);
  assert.equal(LE_MANS_24H_WIDTHS.length,128);
  assert.ok(LE_MANS_24H_WIDTHS.some(([left,right])=>Math.abs(left-right)>1));
  assert.ok(world.includes('widthProfile: LE_MANS_24H_WIDTHS'));
  assert.ok(LE_MANS_24H_POINTS.length > 250);
  const xs = LE_MANS_24H_POINTS.map(point => point[0]);
  const zs = LE_MANS_24H_POINTS.map(point => point[1]);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 2500);
  assert.ok(Math.max(...zs) - Math.min(...zs) > 5000);
  assert.deepEqual(LE_MANS_24H_POINTS[0], [0, 0]);
});


test('la caméra de poursuite cadre la voiture à une distance plus immersive', async () => {
  const game = await read('src/core/Game.js');
  assert.ok(game.includes('const followDistance=this.cameraMode===1?4.8:6.35+speedFactor*2.0;'));
  assert.ok(game.includes('this.cameraMode===1?1.65:1.78-speedFactor*.12'));
  assert.ok(game.includes('const lookAhead=this.cameraMode===2?42:4.2+speedFactor*6.2;'));
  assert.ok(game.includes('const targetFov=59+speedFactor*8+Math.min(Math.abs(s.yawRate)*.38,1.6);'));
});

test('le ciel et l’éclairage de jour gardent du contraste sans halo blanc excessif', async () => {
  const renderer = await read('src/core/Renderer.js');
  assert.ok(renderer.includes('skyUniforms.rayleigh.value = 0.24 + day * 0.06;'));
  assert.ok(renderer.includes('skyUniforms.mieCoefficient.value = 0.00004 + wet * 0.00048 + dusk * 0.00022;'));
  assert.ok(renderer.includes('this.renderer.toneMappingExposure = 0.53 + day * 0.045 + dusk * 0.025 - wet * 0.02;'));
  assert.ok(renderer.includes('this.scene.fog.density = 0.000006 + night * 0.000028 + wet * 0.000014;'));
  assert.ok(renderer.includes('skyUniforms.turbidity.value = 0.34 + wet * 0.95 + dusk * 0.42;'));
  assert.ok(renderer.includes('skyUniforms.mieDirectionalG.value = 0.62;'));
  assert.ok(renderer.includes('this.sun.intensity = 0.03 + day * 0.42 + dusk * 0.14;'));
});

test('le retour au menu vérifie et déclenche Pause depuis le DOM sans attendre la stabilité du locator', async () => {
  const smoke = await read('scripts/browser-smoke.mjs');
  const start = smoke.indexOf('async function returnToRaceMenu()');
  assert.notEqual(start, -1, 'helper de retour au menu absent');
  const end = smoke.indexOf('\nasync function ', start + 1);
  const helper = smoke.slice(start, end === -1 ? undefined : end);
  assert.ok(helper.includes("document.querySelector('#pause-open')"));
  assert.ok(helper.includes('button.click();'));
  assert.ok(helper.includes('pauseClicked'));
  assert.equal(helper.includes("page.locator('#pause-open').evaluate"), false);
});

test('l’accueil NIGHT FOR DRIFT reprend la composition éditoriale de la référence et garde de vrais raccourcis', async () => {
  const html = await read('index.html');
  const css = await read('src/ui/night-for-drift.css');
  const game = await read('src/core/Game.js');
  const browser = await read('scripts/browser-smoke.mjs');
  for (const token of [
    'id="menu-home-panel"', 'class="nfd-home-hero"', 'id="home-car-slot"',
    'id="menu-car-preview-canvas"', 'id="car-select"', 'class="menu-car-card"',
    'class="nfd-home-about"', 'nfd-home-feature-row-three',
    'nfd-home-feature-row-four', 'nfd-home-bottom-row',
    'class="nfd-home-mobile-shortcuts"', 'data-menu-action="garage"',
    'data-menu-action="openworld"', 'data-menu-tab="career"',
    'id="home-progress-value"', 'id="home-progress-score"', 'id="home-progress-credits"',
  ]) assert.ok(html.includes(token), token);
  for (const token of [
    '#main-menu.is-home .menu-shell', '.nfd-home-hero',
    '.nfd-home-feature-row-three', '.nfd-home-feature-row-four',
    '.nfd-home-progress-widget', '.nfd-home-mobile-shortcuts',
    '@media(max-width:820px)', '@media(max-width:520px)',
  ]) assert.ok(css.includes(token), token);
  assert.ok(game.includes("this.setMenuTab('home')"));
  assert.ok(game.includes("active==='home'"));
  assert.ok(game.includes("active==='home'?'home-car-slot':'menu-showcase-car-slot'"));
  assert.ok(game.includes("if($('home-progress-score'))"));
  assert.ok(browser.includes("screenshot('menu-home',44)"));
  assert.ok(browser.includes("name:'Accueil mobile · raccourcis lisibles et empilés'"));
});


test('le showroom de l’accueil réinitialise les positions absolues du panneau Race', async () => {
  const css = await read('src/ui/night-for-drift.css');
  assert.ok(css.includes('#main-menu .nfd-home-car-slot .menu-car-card{'));
  assert.ok(css.includes('display:flex;flex-direction:column;justify-content:stretch;'));
  for (const selector of [
    '.nfd-home-car-slot .menu-car-card-head',
    '.nfd-home-car-slot .menu-car-name',
    '.nfd-home-car-slot .menu-car-specs',
    '.nfd-home-car-slot .menu-car-power-track',
    '.nfd-home-car-slot .menu-car-selector',
  ]) {
    const start = css.indexOf('#main-menu ' + selector + '{');
    assert.notEqual(start, -1, selector + ' doit avoir un reset propre à l’accueil');
    const end = css.indexOf('}', start);
    const rule = css.slice(start, end);
    assert.ok(rule.includes('position:static') || (selector.endsWith('.menu-car-card-head') && rule.includes('position:static')),
      selector + ' ne doit pas conserver son positionnement absolu du showroom Race');
  }
  assert.ok(css.includes('#main-menu .nfd-home-car-slot .menu-car-preview canvas{position:absolute;inset:0;width:100%;height:100%;display:block}'));
  assert.ok(css.includes('#main-menu .nfd-home-car-slot .menu-car-preview{'));
  assert.ok(css.includes('flex:1 1 58px;display:block;'));
});


test('les choix de mode du smoke test ciblent le panneau Race et ignorent les raccourcis de l’accueil', async () => {
  const smoke = await read('scripts/browser-smoke.mjs');
  assert.ok(smoke.includes("#menu-session-panel .game-mode-grid [data-mode-pick=\"openworld\"]"));
  assert.ok(smoke.includes("#menu-session-panel .game-mode-grid [data-mode-pick=\"freestyle\"]"));
  assert.equal(smoke.includes("page.locator('[data-mode-pick=\"openworld\"]')"), false);
  assert.equal(smoke.includes("page.locator('[data-mode-pick=\"freestyle\"]')"), false);
});


test('le smoke test retourne explicitement à l’accueil avant le raccourci Garage', async () => {
  const smoke = await read('scripts/browser-smoke.mjs');
  assert.ok(smoke.includes("#main-menu .menu-top-action[data-menu-tab=\"home\"]"));
  assert.ok(smoke.includes("await page.waitForFunction(()=>!document.querySelector('#menu-home-panel')?.classList.contains('hidden')"));
  assert.ok(smoke.includes("#menu-home-panel [data-menu-action=\"garage\"]"));
});


test('les bandes graphiques d’accueil sont de vrais fichiers AVIF générés à partir des fragments source', async () => {
  const script = await read('scripts/prepare-home-artwork.mjs');
  const fragments = await Promise.all([
    'top-0.b64','top-1.b64','top-2.b64','top-3.b64',
    'bottom-0.b64','bottom-1.b64','bottom-2.b64','bottom-3.b64',
  ].map(name => read('scripts/home-artwork-source/'+name)));
  assert.ok(fragments.every(part => /^[A-Za-z0-9+/]+={0,2}$/.test(part.trim())));
  assert.ok(fragments[0].startsWith('AAAAIGZ0eXBhdmlm'));
  const html = await read('index.html');
  for (const token of [
    "Buffer.from(encoded, 'base64')",
    "buffer.toString('ascii', 4, 8) !== 'ftyp'",
    "buffer.toString('ascii', 8, 12) !== 'avif'",
    "nfd-home-${name}.avif",
    "const outputDir = resolve(root, 'public/assets/ui')",
  ]) assert.ok(script.includes(token), token);
  assert.ok(html.includes('nfd-home-top.avif'));
  assert.ok(html.includes('nfd-home-bottom.avif'));
});

test('l’accueil desktop affiche la planche graphique fournie avec des hotspots reliés aux vrais panneaux', async () => {
  const html = await read('index.html');
  const css = await read('src/ui/night-for-drift.css');
  const smoke = await read('scripts/browser-smoke.mjs');
  for (const token of [
    'id="nfd-home-artboard"',
    'src="%BASE_URL%assets/ui/nfd-home-top.avif"',
    'src="%BASE_URL%assets/ui/nfd-home-bottom.avif"',
    'id="nfd-home-hotspot-play"',
    'id="nfd-home-hotspot-garage"',
    'id="nfd-home-hotspot-cars"',
    'id="nfd-home-hotspot-tracks"',
    'id="nfd-home-hotspot-cities"',
    'id="nfd-home-hotspot-weather"',
    'id="nfd-home-hotspot-progression"',
    'id="nfd-home-hotspot-ambiance"',
    'id="nfd-home-hotspot-cta"',
    'id="nfd-home-mode-freestyle"',
    'id="nfd-home-mode-challenges"',
  ]) assert.ok(html.includes(token), token);
  for (const token of [
    '#main-menu .nfd-home-artboard','.nfd-home-artboard-image',
    '#main-menu .nfd-home-artboard-hotspot:hover','#nfd-home-hotspot-play',
    '#nfd-home-hotspot-garage','#nfd-home-mode-freestyle',
    '@media(max-width:820px)',
  ]) assert.ok(css.includes(token), token);
  assert.ok(smoke.includes('homeReference.loadedImages!==2'));
  assert.ok(smoke.includes("image.contentType.includes('image/avif')"));
  assert.ok(smoke.includes('homeImageResponses=imageResponses'));
  assert.ok(smoke.includes('homeReference.hotspotCount<18'));
  assert.ok(smoke.includes("name:'Accueil desktop · planche de référence exacte et zones interactives'"));
  assert.ok(smoke.includes('mobileHome.referenceHidden'));
});
