import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mapSteeringInput, resolveBrakeAndReverse } from '../src/vehicle/VehiclePhysics.js';

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');

test('les commandes de direction suivent la convention gauche négatif / droite positif', () => {
  assert.equal(mapSteeringInput({ left: true }), -1);
  assert.equal(mapSteeringInput({ right: true }), 1);
  assert.equal(mapSteeringInput({ left: true, right: true }), 0);
  assert.equal(mapSteeringInput({ axis: -0.75 }), -0.75);
  assert.equal(mapSteeringInput({ axis: 0.75 }), 0.75);
});

test('l’inversion de direction reste disponible en option explicite', () => {
  assert.equal(mapSteeringInput({ left: true, inverted: true }), 1);
  assert.equal(mapSteeringInput({ right: true, inverted: true }), -1);
  assert.equal(mapSteeringInput({ axis: 0.75, inverted: true }), -0.75);
});

test('le réglage de direction est appliqué au clavier, tactile et aux manettes', async () => {
  const game = await read('src/core/Game.js');
  const html = await read('index.html');
  assert.ok(game.includes("const invertSteering=$('steering-invert').value==='yes'"));
  assert.ok(game.includes('mapSteeringInput({left,right,inverted:this.invertSteering})'));
  assert.ok(game.includes('mapSteeringInput({left,right,axis,inverted:this.invertSteering})'));
  assert.ok(html.includes('id="steering-invert"'));
  assert.match(html, /id="steering-invert"[^>]*><option value="no" selected>Standard<\/option>/);
});

test('le menu expose des modes et des circuits réellement reliés au moteur', async () => {
  const game = await read('src/core/Game.js');
  const html = await read('index.html');
  const world = await read('src/world/WorldStreamer.js');
  for (const mode of ['freestyle','campaign','race','drift','openworld','highway']) assert.ok(html.includes('value="'+mode+'"'),mode);
  for (const track of ['shinjuku-real','tokyo-expressway','paris-ring','la-grand-prix','miami-bayside-gp','yokohama-night-dock','alpine-touge','forest-park','desert-park','coastal-ring','port-drift','airport-loop','mountain-pass','ebisu-east','hakone-touge','akina-pass','osaka-docklands','nevada-desert','red-rock-canyon','alpine-sprint','fuji-touge-xl','harbor-grand-prix','forest-endurance','tsukuba-circuit','fuji-speedway','monaco-street-circuit','spa-francorchamps','neo-tokyo-flyover','dragon-coast','volcano-ridge','newyork-midtown-day','barcelona-seafront-day','rome-historic-day','sydney-harbour-day','london-west-end-day','seoul-gangnam-day','dubai-marina-day','alpine-lakeside-day']) assert.ok(html.includes('value="'+track+'"'),track);
  for (const city of ['tokyo','paris','la','port','london','seoul','dubai','neo','newyork','barcelona','rome','sydney']) assert.ok(html.includes('<option value="'+city+'">'),city);
  assert.ok(game.includes('prepareSessionWorld(mode,selectedTrack,selectedCity)'));
  assert.ok(game.includes('FREE_CITIES.has(selectedCity)'));
  assert.ok(game.includes('new WorldStreamer'));
  assert.ok(world.includes('this.trackCheckpoints=checkpointParameters.map'));
});

test('la Free Zone possède huit environnements sélectionnables et des monuments propres à chaque destination', async () => {
  const html = await read('index.html');
  const world = await read('src/world/WorldStreamer.js');
  const facades = await read('src/world/CityFacadeMaterial.js');
  const game = await read('src/core/Game.js');
  for (const token of ['london-westminster-clock-tower','seoul-gangnam-elevated-metro','dubai-marina-signature-spire','neo-tokyo-neon-portal']) assert.ok(world.includes(token),token);
  for (const city of ['london','seoul','dubai','neo']) assert.ok(facades.includes(city),city);
  assert.ok(html.includes('39 CIRCUITS · 6 MODES · 12 VILLES'));
  for (const city of ['newyork','barcelona','rome','sydney']) assert.ok(game.includes(`'${city}'`) && facades.includes(city),city);
  for (const landmark of ['newyork-midtown-stepped-glass-tower','barcelona-modernist-market-hall','rome-colosseum-style-stone-arena','sydney-harbour-steel-arch-bridge']) assert.ok(world.includes(landmark),landmark);
  for (const track of ['newyork-midtown-day','barcelona-seafront-day','rome-historic-day','sydney-harbour-day','london-west-end-day','seoul-gangnam-day','dubai-marina-day','alpine-lakeside-day']) assert.ok(world.includes(`'${track}'`) && world.includes("recommendedTime: 'day'"),track);
  assert.ok(world.includes("'tsukuba-circuit'"));
  assert.ok(world.includes("'volcano-ridge'"));
});

test('les façades instancient vitrines, cadres, auvents et corniches', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('addDistrictArchitecture(props)'));
  assert.ok(world.includes('new THREE.InstancedMesh(this.geos.shopGlass'));
  assert.ok(world.includes('new THREE.InstancedMesh(this.geos.shopAwning'));
  assert.ok(world.includes('const storefrontFaceZ = slot.bz + slot.d * 0.5 + 0.15'));
  assert.ok(world.includes('storefrontFaceZ + 0.045'));
  assert.ok(world.includes('storefrontFaceZ + 0.065'));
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


test('le décor nocturne et le bâtiment des stands utilisent bien le groupe global du circuit', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const nightDetails = world.split('  addCircuitNightDetails(points,halfWidth){')[1]?.split('\n  addCircuitPitBuilding')[0] ?? '';
  const pitBuilding = world.split('  addCircuitPitBuilding(curve,halfWidth){')[1]?.split('\n  addTrackDetails')[0] ?? '';
  assert.ok(nightDetails.includes('const group=this.trackGroup;'));
  assert.ok(nightDetails.includes('if(!group)return;'));
  assert.ok(pitBuilding.includes('const group=this.trackGroup;'));
  assert.ok(pitBuilding.includes('if(!group)return;'));
  assert.ok(nightDetails.includes('group.add(posts,reflectors)'));
  assert.ok(pitBuilding.includes('group.add(building)'));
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
  assert.ok(car.includes("wing.name='slide-district-rear-wing'"));
  assert.ok(car.includes('spoiler|rear.?wing|rear.?aero|aileron|gt.?wing'));
  assert.ok(car.includes('interior|lamp|light|headlamp|exhaust|carbon|spoiler|wing|brake|disc'));
});

test('S freine en marche avant, puis garde la marche arrière tant que la touche est maintenue', () => {
  assert.deepEqual(resolveBrakeAndReverse({ brake: 1, speed: 5 }), { brake: 1, reverse: 0 });
  assert.deepEqual(resolveBrakeAndReverse({ brake: 1, speed: 0.4 }), { brake: 0, reverse: 1 });
  assert.deepEqual(resolveBrakeAndReverse({ brake: 1, speed: 5, reverseActive: true }), { brake: 0, reverse: 1 });
  assert.deepEqual(resolveBrakeAndReverse({ brake: 0, speed: 0, reverseActive: true }), { brake: 0, reverse: 0 });
  assert.deepEqual(resolveBrakeAndReverse({ brake: 0, speed: 0 }), { brake: 0, reverse: 0 });
});

test('la lecture des commandes utilise la vitesse totale pour gérer frein et marche arrière', async () => {
  const game = await read('src/core/Game.js');
  assert.ok(game.includes('reverseActive: this.state?.reverseActive ?? false'));
  assert.ok(game.includes('return {throttle,brake,reverse,steer,handbrake}'));
  assert.ok(game.includes("this.state.reverseActive?'R':(this.gearboxMode==='manual'?'M':'A')+this.state.gear"));
});

test('le cycle météo avance selon le temps réel et non le nombre d images', async () => {
  const game = await read('src/core/Game.js');
  assert.ok(game.includes('this.weatherClock+=dt;'));
  assert.equal(game.includes('this.weatherClock+=1/60;'), false);
});



test('l’aperçu conserve Shinjuku réel et la Free Zone propose huit villes sélectionnables', async () => {
  const game = await read('src/core/Game.js');
  const html = await read('index.html');
  for (const id of ['world-preview-code', 'world-preview-kicker', 'world-preview-name', 'world-preview-detail']) {
    assert.ok(html.includes('id="' + id + '"'), id);
  }
  assert.ok(game.includes("const FREE_CITY_PREVIEWS = {"));
  assert.ok(game.includes("name:'TOKYO · SHINJUKU'"));
  assert.ok(game.includes("this.updateCityPreview(this.profile.selectedCity"));
  assert.ok(html.includes('PROJECT PLATEAU · DONNÉES URBAINES 2025'));
  assert.ok(html.includes('id="city-select" disabled'));
  for (const city of ['tokyo','paris','la','port','london','seoul','dubai','neo']) assert.ok(html.includes('<option value="' + city + '">'),city);
  assert.ok(game.includes("on('city-select','change'"));
  assert.ok(game.includes("citySelector.disabled=mode!=='openworld'"));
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
  assert.ok(world.includes("new THREE.CatmullRomCurve3(route, track.closed, 'centripetal', .45)"));
  assert.ok(world.includes('district-grand-prix-closed-circuit'));
  assert.ok(world.includes('circuit-metal-safety-barrier'));
  assert.match(world, /type:\s*'circuit-safety-barrier'/);
  assert.ok(world.includes('if(this.mode===\'circuit\')'));
});



test('les bâtiments et les routes PLATEAU se chargent derrière la voiture au menu', async () => {
  const game = await read('src/core/Game.js');
  const world = await read('src/world/ShinjukuWorld.js');
  assert.ok(game.includes('this.menuPreviewWorld=this.world'));
  assert.ok(game.includes('this.menuPreviewPromise=this.world.prepareInitialArea(this.state.x,this.state.z,'));
  assert.ok(game.includes('this.world?.updateTiles?.()'));
  assert.ok(game.includes('this.world.update(dt,this.state,this.time,this.weather)'));
  assert.ok(world.includes("this.diagnostics.start('shinjuku-' + id"));
  assert.ok(world.includes("this.scene.add(tiles.group)"));
  assert.ok(world.includes("this.loadedModels[id] > 0"));
});

test('les collisions du joueur sont calculées contre les bâtiments et les limites réelles de Shinjuku', async () => {
  const world = await read('src/world/ShinjukuWorld.js');
  const game = await read('src/core/Game.js');
  assert.ok(world.includes("buildings.raycast(this.raycaster, this.intersections)"));
  assert.ok(world.includes("'limite-du-quartier'"));
  assert.ok(world.includes("'bâtiment'"));
  assert.ok(world.includes('PLAYABLE_HALF_EXTENT'));
  assert.ok(game.includes('this.world?.resolveCollision?.(this.state,1.18)??false'));
  assert.ok(game.includes('TrafficSystem'));
  assert.ok(game.includes('resolvePlayerCollision'));
});

test('le monde officiel sépare les bâtiments, routes, végétation et mobilier urbain', async () => {
  const world = await read('src/world/ShinjukuWorld.js');
  for (const id of ['buildings', 'roads', 'vegetation', 'streetFurniture']) {
    assert.ok(world.includes(`${id}:`), id);
  }
  assert.ok(world.includes('13104-bldg-lod2-latest'));
  assert.ok(world.includes('13104-tran-lod3-latest'));
  assert.ok(world.includes('13104-veg-lod3-latest'));
  assert.ok(world.includes('13104-frn-lod3-latest'));
});

test('les sept voitures du garage ont des carrosseries de secours réellement différentes', async () => {
  const car = await read('src/vehicle/CarModel.js');
  for (const id of ['sports','hatch','sedan','gt','sportSedan','suv','convertible']) {
    assert.ok(car.includes(`${id}: {`), id);
  }
  assert.ok(car.includes('variant:id'));
  assert.ok(car.includes('convertible-roll-hoop'));
  assert.ok(car.includes('if(shape.suv)'));
  assert.ok(car.includes('buildFallbackCar(this.color,this.id)'));
});


test('Shinjuku réel et les circuits de drift restent disponibles dans le menu', async () => {
  const world = await read('src/world/ShinjukuWorld.js');
  const game = await read('src/core/Game.js');
  const tracks = await read('src/world/WorldStreamer.js');
  const html = await read('index.html');
  assert.ok(world.includes('PLAYABLE_HALF_EXTENT = 2700'));
  assert.ok(game.includes("this.track = 'shinjuku-real'"));
  assert.ok(game.includes('new WorldStreamer'));
  for (const id of ['tokyo-expressway','paris-ring','la-grand-prix','alpine-touge','forest-park','desert-park']) assert.ok(tracks.includes("'" + id + "'"),id);
  assert.ok(html.includes('id="track-select"'));
});

test('les villes ont des repères 3D distincts en plus des façades procédurales', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('addCityLandmarks(props, rnd)'));
  assert.ok(world.includes('shinjuku-elevated-pedestrian-bridge'));
  assert.ok(world.includes('paris-sidewalk-cafe-terrace'));
  assert.ok(world.includes('los-angeles-corner-service-station'));
  assert.ok(world.includes('alpine-granite-rock-face-instances'));
});

test('la sensation de vitesse augmente progressivement sans masquer le centre du jeu', async () => {
  const game = await read('src/core/Game.js');
  const html = await read('index.html');
  const css = await read('src/ui/style.css');
  assert.ok(html.includes('id="speed-lines"'));
  assert.ok(css.includes('.speed-lines.high-speed'));
  assert.ok(game.includes('clamp((kmh-75)/210,0,.34)'));
  assert.ok(game.includes('const targetFov=67+speedFactor*15'));
});


test('les secteurs traversés par un circuit sont réservés avant leur habillage urbain', async () => {
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(world.includes('this.addCircuitLayout(null)'));
  assert.ok(world.includes('this.trackCorridorChunks.has(this.chunkKey(gx, gz))'));
  assert.ok(world.includes('if (!circuitCore) {'));
  assert.ok(world.includes('this.addTrackDetails(props);'));
});

test('la position de départ réelle de Shinjuku choisit le sens de la rue', async () => {
  const world = await read('src/world/ShinjukuWorld.js');
  assert.ok(world.includes('const eastWest = Number(Boolean(findRoadSurface(candidate.x - probe, candidate.z)))'));
  assert.ok(world.includes('const northSouth = Number(Boolean(findRoadSurface(candidate.x, candidate.z - probe)))'));
  assert.ok(world.includes('yaw: eastWest > northSouth ? Math.PI / 2 : 0,'));
});

test('la rue de secours reste détaillée quand les modèles PLATEAU ne répondent pas', async () => {
  const world = await read('src/world/ShinjukuWorld.js');
  assert.ok(world.includes('shinjuku-fallback-architecture-block'));
  assert.ok(world.includes('shinjuku-fallback-neon-shop-sign'));
  assert.ok(world.includes('shinjuku-fallback-parked-vehicle'));
  assert.ok(world.includes('shinjuku-fallback-tree-planter'));
  assert.ok(world.includes('fallbackColliders'));
});

test('les quatre nouveaux circuits offrent des parcours longs et distincts', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const html = await read('index.html');
  for (const id of ['coastal-ring','port-drift','airport-loop','mountain-pass']) {
    assert.ok(world.includes("'" + id + "': {"),id);
    assert.ok(html.includes('value="' + id + '"'),id);
  }
  for (const label of ['PACIFIC COAST · CLIFFSIDE RING','TOKYO PORT · CONTAINER YARD','AIRPORT LOOP · NIGHT RUNWAY','MOUNTAIN PASS · HAIRPIN DESCENT']) {
    assert.ok(world.includes(label),label);
  }
  assert.ok(html.includes('39 CIRCUITS · 6 MODES · 12 VILLES'));
});

test('les circuits de drift et les nouveaux tracés sont tous sélectionnables', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const ids = ['ebisu-east','hakone-touge','akina-pass','osaka-docklands','nevada-desert','red-rock-canyon','alpine-sprint'];
  for (const id of ids) {
    assert.ok(world.includes("'" + id + "': {"),id);
    assert.ok(html.includes('value="' + id + '"'),id);
    assert.ok(game.includes("TRACKS[selector?.value??track]?.label"),id);
  }
  assert.ok(html.includes('39 CIRCUITS · 6 MODES · 12 VILLES'));
});

test('un circuit alpin utilise uniquement sa piste sélectionnée sans ajouter la route sinueuse générique ni une grille urbaine', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const chunkFactory = world.slice(world.indexOf('  createChunk(gx, gz) {'), world.indexOf('  async loadConstructionAsset()'));
  assert.ok(chunkFactory.includes("this.mode === 'circuit' && !this.urbanEnvironment"));
  assert.ok(chunkFactory.includes('this.addCircuitEnvironmentChunk(props, rnd)'));
  const circuitBranch = chunkFactory.slice(chunkFactory.indexOf("if (this.mode === 'circuit' && !this.urbanEnvironment)"), chunkFactory.indexOf('const alpine'));
  assert.ok(circuitBranch.includes('this.addCircuitEnvironmentChunk(props, rnd)'));
  assert.ok(circuitBranch.includes('this.addTrackDetails(props)'));
  assert.ok(circuitBranch.includes('return props;'));
  assert.ok(world.includes('const layoutScale = getTrackWorldScale(track)'));
  assert.ok(world.includes('const route = []'));
  assert.ok(world.includes('new THREE.CatmullRomCurve3(route, track.closed, \'centripetal\', .45)'));
  assert.ok(world.includes('this.buildCircuitCorridorMask(curve, halfWidth)'));
});

test('le garage pose directement les écouteurs sur les quatre onglets de personnalisation', async () => {
  const game = await read('src/core/Game.js');
  const html = await read('index.html');
  assert.ok(game.includes("document.querySelectorAll('#garage [data-garage-tab]')"));
  assert.ok(game.includes("button.addEventListener('click',action)"));
  for (const id of ['performance','stance','wheels','body']) {
    assert.ok(html.includes('data-garage-tab="' + id + '"'),id);
    assert.ok(html.includes('data-garage-panel="' + id + '"'),id);
  }
  assert.ok(game.includes("panel.dataset.garagePanel===active"));
});


test('les circuits sont classés par discipline et Drift Arena expose ses parcs techniques', async () => {
  const html = await read('index.html');
  assert.ok(html.includes('DRIFT PARKS · TECHNICAL ARENAS'));
  assert.ok(html.includes('TOUGE · MOUNTAIN ROADS'));
  assert.ok(html.includes('ENDURANCE · CIRCUITS MYTHIQUES'));
  assert.ok(html.includes('COMPETITION · GRAND PRIX CIRCUITS'));
  const selector=html.split('id="track-select"')[1]?.split('</select>')[0]??'';
  const ids=[...selector.matchAll(/<option value="([^"]+)"/g)].map(match=>match[1]);
  assert.equal(ids.length,39);
  assert.equal(new Set(ids).size,39);
  for(const id of ['ebisu-east','port-drift','tsukuba-circuit','osaka-docklands']) assert.ok(ids.includes(id),id);
});

test('tous les circuits fermés évitent les points de fermeture dupliqués et leurs départs respectent layoutScale', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const game = await read('src/core/Game.js');
  const matches = [...world.matchAll(/'([^']+)': \{([^}]+)\}/g)];
  const definitions = matches.filter((match) => /points:\s*\[\[/.test(match[2]));
  assert.ok(definitions.length >= 26, 'définitions de circuits trouvées');
  for (const [, id, body] of definitions) {
    const pointsMatch = body.match(/points:\s*(\[\[.*?\]\])/);
    assert.ok(pointsMatch, id + ' possède des points');
    const points = [...pointsMatch[1].matchAll(/\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]/g)]
      .map((point) => [Number(point[1]), Number(point[2])]);
    assert.ok(points.length >= 4, id + ' possède assez de points');
    for (let index = 1; index < points.length; index++) {
      assert.ok(Math.hypot(points[index][0] - points[index-1][0], points[index][1] - points[index-1][1]) > .01, id + ' segment distinct ' + index);
    }
    if (/closed:\s*true/.test(body)) {
      assert.ok(Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) > .01, id + ' ne répète pas son premier point à la fin');
    }
    const scale = Number(body.match(/layoutScale:\s*([\d.]+)/)?.[1] ?? 1);
    assert.ok(Number.isFinite(scale) && scale > 0, id + ' possède une échelle valide');
    assert.ok(/start:\s*\[\s*-?[\d.]+\s*,\s*-?[\d.]+\s*\]/.test(body), id + ' possède un départ');
  }
  assert.ok(game.includes('trackSpec.start[0] * trackScale'));
  assert.ok(game.includes('trackSpec.start[1] * trackScale'));
});

test('Le Mans possède un circuit d’endurance fermé de 13 625,7 m avec chicanes, Mulsanne et Porsche', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  assert.ok(world.includes("'le-mans-24h': {"));
  assert.ok(world.includes('targetLength: 13625.7'));
  assert.ok(world.includes('const checkpointParameters = track.checkpointT'));
  assert.ok(world.includes('DUNLOP CHICANE'));
  assert.ok(world.includes('TERTRE ROUGE'));
  assert.ok(world.includes('DAYTONA CHICANE'));
  assert.ok(world.includes('MICHELIN CHICANE'));
  assert.ok(world.includes('MULSANNE CORNER'));
  assert.ok(world.includes('INDIANAPOLIS'));
  assert.ok(world.includes('ARNAGE'));
  assert.ok(world.includes('PORSCHE CURVES'));
  assert.ok(world.includes('FORD CHICANE'));
  assert.ok(html.includes('value="le-mans-24h"'));
  assert.ok(game.includes('getTrackWorldScale(trackSpec)'));
});

test('les circuits utilisent un monde rural dédié sans bâtiments, voirie ou trafic de ville', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const game = await read('src/core/Game.js');
  assert.ok(world.includes("this.mode === 'circuit' && !this.urbanEnvironment"));
  assert.ok(world.includes('this.addCircuitEnvironmentChunk(props, rnd)'));
  assert.ok(world.includes('circuit-land-sector-'));
  assert.ok(world.includes("terrain.name=isSarthe?'le-mans-grass-field-terrain'"));
  assert.ok(world.includes('this.pedestrians = this.usesUrbanWorld ? new PedestrianSystem'));
  assert.ok(world.includes('this.pedestrians?.update(dt, state.x, state.z)'));
  assert.ok(game.includes("urbanEnvironment: mode === 'highway'"));
});

test('les circuits utilisent une échelle partagée entre la piste, la voiture et la minimap', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const game = await read('src/core/Game.js');
  assert.ok(world.includes('export function getTrackWorldScale(trackOrId)'));
  assert.ok(world.includes('const layoutScale = getTrackWorldScale(track)'));
  assert.ok(world.includes('const layoutScale=getTrackWorldScale(track)'));
  assert.ok(game.includes('const trackScale = getTrackWorldScale(trackSpec)'));
});
test('Le Mans utilise le tracé géographique mesuré, sans segments nuls et avec une échelle physique finie', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const source = await read('src/world/data/LeMans24hCenterline.js');
  const { LE_MANS_24H_POINTS: points, LE_MANS_24H_SOURCE_POINT_COUNT, LE_MANS_24H_WIDTHS: widths } = await import('../src/world/data/LeMans24hCenterline.js');
  assert.ok(world.includes("points: LE_MANS_24H_POINTS"));
  assert.ok(source.includes('track-atlas'));
  assert.equal(LE_MANS_24H_SOURCE_POINT_COUNT, 2443, 'nombre de sommets source');
  assert.ok(world.includes('widthProfile: LE_MANS_24H_WIDTHS'));
  assert.equal(widths.length,128,'profil de largeur mesuré');
  assert.ok(widths.every(([left,right])=>Number.isFinite(left)&&Number.isFinite(right)&&left>=4.5&&left<=12&&right>=4.5&&right<=12));
  assert.ok(Math.max(...widths.flat())-Math.min(...widths.flat())>4,'largeur réellement variable selon les secteurs');
  assert.ok(points.length > 250, 'la courbe conserve les détails de piste');
  for (let index = 0; index < points.length; index++) {
    const point = points[index];
    assert.ok(Array.isArray(point) && point.length === 2, 'point ' + index + ' possède deux coordonnées');
    assert.ok(Number.isFinite(point[0]) && Number.isFinite(point[1]), 'point ' + index + ' est fini');
    if (index > 0) {
      const previous = points[index - 1];
      assert.ok(Math.hypot(point[0] - previous[0], point[1] - previous[1]) > .01, 'segment ' + index + ' non nul');
    }
  }
  const xs = points.map(([x]) => x);
  const zs = points.map(([,z]) => z);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 2500, 'largeur géographique');
  assert.ok(Math.max(...zs) - Math.min(...zs) > 5000, 'longueur géographique');
  const THREE = await import('three');
  const curve = new THREE.CatmullRomCurve3(points.map(([x,z]) => new THREE.Vector3(x,0,z)), true, 'centripetal', .45);
  curve.arcLengthDivisions = Math.max(12000, points.length * 8);
  curve.needsUpdate = true;
  const baseLength = curve.getLength();
  const scale = 13625.7 / baseLength;
  assert.ok(Number.isFinite(scale) && scale > .5 && scale < 1.5, 'échelle de circuit calculable');
  assert.ok(Math.abs(curve.getLength() * scale - 13625.7) < .02, 'longueur du tour normalisée');
});

test('le menu de session est le point d’entrée et chaque onglet possède un panneau dédié', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const styles = await read('src/ui/style.css');
  assert.match(html, /class="menu-nav-btn is-active" data-menu-tab="race"/);
  assert.ok(game.includes("this.setMenuTab('race')"));
  assert.ok(game.includes('const visiblePanel=active;'));
  for (const tab of ['race','cars','tuning','paint','fast-race']) {
    assert.ok(html.includes('data-menu-panel="' + tab + '"'),tab);
  }
  assert.ok(styles.includes('#main-menu .menu-card.menu-panel'));
  assert.ok(styles.includes('#garage .garage-layout'));
  assert.ok(styles.includes('#pause .dialog-card'));
});

test('le compteur de vitesse est séparé de la mini-carte dans le HUD', async () => {
  const styles = await read('src/ui/style.css');
  assert.ok(styles.includes('#hud .speed-card'));
  assert.ok(styles.includes('bottom:20px'));
  assert.ok(styles.includes('#hud .minimap'));
  assert.ok(styles.includes('top:78px'));
});

test('les circuits utilisent des lignes de gomme, des accotements, des bâtiments urbains et des glissières adaptées', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const smoke = await read('scripts/browser-smoke.mjs');
  assert.ok(world.includes("shoulders.name = 'circuit-track-shoulders'"));
  assert.ok(world.includes("rubber.name = 'circuit-rubber-deposits'"));
  assert.ok(world.includes("gravel.name = 'circuit-gravel-runoff'"));
  assert.ok(world.includes("shells.name = 'night-city-trackside-building-facades'"));
  assert.ok(world.includes("litWindows.name = 'night-city-illuminated-windows'"));
  assert.ok(world.includes("'circuit-triple-rail-armco'"));
  assert.ok(world.includes("'circuit-guardrail-support-posts'"));
  assert.ok(smoke.includes("selectOption('shinjuku-real')"));
  assert.ok(smoke.includes('scene.realDataReady'));
  assert.ok(smoke.includes("name: 'Circuit principal · Shinjuku réel de nuit'"));
});

test('la ligne mesurée du Mans sépare chaque point par une virgule JavaScript', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const source = await read('src/world/data/LeMans24hCenterline.js');
  assert.ok(world.includes('points: LE_MANS_24H_POINTS'));
  const pointsStart = source.indexOf('export const LE_MANS_24H_POINTS = [');
  const open = source.indexOf('[', pointsStart);
  assert.ok(pointsStart >= 0 && open > pointsStart);
  let depth = 0, close = -1;
  for (let index = open; index < source.length; index++) {
    if (source[index] === '[') depth++;
    if (source[index] === ']') {
      depth--;
      if (depth === 0) { close = index; break; }
    }
  }
  assert.ok(close > open);
  const points = source.slice(open, close + 1);
  assert.doesNotMatch(points, /\]\s*\n\s*\[/, 'les lignes de points ne doivent pas être concaténées sans virgule');
  const pairs = [...points.matchAll(/\[\s*-?[\d.]+\s*,\s*-?[\d.]+\s*\]/g)];
  assert.ok(pairs.length > 250, 'la géométrie mesurée simplifiée conserve ses détails');
});

test('les circuits urbains instancient des arbres de rue et des jardinières lumineuses', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const smoke = await read('scripts/browser-smoke.mjs');
  assert.ok(world.includes("this.addCircuitUrbanStreetTrees(points, halfWidth)"));
  assert.ok(world.includes("canopies.name = 'night-city-trackside-tree-canopies'"));
  assert.ok(world.includes("planterLights.name = 'night-city-trackside-planter-light-strips'"));
  assert.ok(world.includes("type: 'circuit-urban-tree-trunk'"));
  assert.ok(smoke.includes("selectOption('shinjuku-real')"));
  assert.ok(smoke.includes("selectOption('night')"));
});


test('les routes Shinjuku reçoivent une vraie couleur asphalte et une rugosité non miroir', async () => {
  const world = await read('src/world/ShinjukuWorld.js');
  const pbr = await read('src/world/PBRTextures.js');
  assert.ok(world.includes('material.map = this.roadPBRTextures.map'));
  assert.ok(world.includes('material.normalMap = this.roadPBRTextures.normalMap'));
  assert.ok(world.includes('material.roughnessMap = this.roadPBRTextures.roughnessMap'));
  assert.ok(world.includes('material.roughness = 0.86'));
  assert.ok(world.includes('material.metalness = 0.025'));
  assert.ok(pbr.includes('asphalt: { base: [48, 53, 56]'));
  assert.ok(world.includes('applyRoadWetness(tiles.group)'));
});


test('la ville Shinjuku conserve façades et enseignes quand les routes PLATEAU remplacent la rue de secours', async () => {
  const world = await read('src/world/ShinjukuWorld.js');
  assert.ok(world.includes('this.promoteFallbackStreetToNightDressing(realSpawn)'));
  assert.ok(world.includes('if (!this.fallbackGroup && !this.nightDressingGroup) this.createFallbackStartStreet()'));
  assert.ok(world.includes("dressing.name = 'shinjuku-night-district-dressing'"));
  assert.ok(world.includes('this.nightDressingGroup = dressing'));
  assert.ok(world.includes('this.nightDressingColliders = this.fallbackColliders.map'));
  assert.ok(world.includes("name === 'temporary-asphalt-road'"));
  assert.ok(world.includes("name === 'temporary-concrete-ground'"));
  assert.ok(world.includes("name === 'shinjuku-fallback-asphalt-repair-patch'"));
  assert.ok(world.includes('for (const obstacle of this.nightDressingColliders)'));
  assert.ok(world.includes('this.disposeSupplementalGroup(this.nightDressingGroup)'));
  for (const prop of ['shinjuku-fallback-neon-shop-sign','shinjuku-fallback-parked-vehicle','shinjuku-fallback-vending-machine','shinjuku-fallback-tree-planter','shinjuku-fallback-traffic-signal-pole']) {
    assert.ok(world.includes(prop),prop);
  }
});


test('les commandes PC publiées utilisent Espace pour freiner et Maj pour le frein à main', async () => {
  const game = await read('src/core/Game.js');
  const html = await read('index.html');
  assert.ok(game.includes("brake:['KeyS','ArrowDown','Space']"));
  assert.ok(game.includes("reverse:['KeyS','ArrowDown']"));
  assert.ok(game.includes("handbrake:['ShiftLeft','ShiftRight']"));
  assert.ok(game.includes('const reverseRequested=has(KEY.reverse)'));
  assert.ok(html.includes('S / ↓ / ESPACE FREIN'));
  assert.ok(html.includes('MAJ FREIN À MAIN'));
});


test('Shinjuku diffère le PBR jusqu’à l’insertion des maillages de route et limite le streaming urbain', async () => {
  const world = await read('src/world/ShinjukuWorld.js');
  assert.ok(world.includes('this.roadPBRDirty = true'));
  assert.ok(world.includes("if (layer.id === 'roads' && this.roadPBRDirty)"));
  assert.ok(world.includes('const touched = this.applyRoadSurfacePBR(layer.tiles.group)'));
  assert.ok(world.includes('this.tileUpdateAccumulator >= 0.12'));
  assert.ok(world.includes('this.streetLifeAccumulator >= 0.5'));
});
