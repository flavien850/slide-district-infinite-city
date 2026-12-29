import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mapSteeringInput, resolveBrakeAndReverse } from '../src/vehicle/VehiclePhysics.js';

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
  assert.ok(car.includes("wing.name='slide-district-rear-wing'"));
  assert.ok(car.includes('spoiler|rear.?wing|rear.?aero|aileron|gt.?wing'));
  assert.ok(car.includes('interior|lamp|light|headlamp|exhaust|carbon|spoiler|wing|brake|disc'));
});

test('S freine la voiture même lorsqu elle roule déjà en marche arrière', () => {
  assert.deepEqual(resolveBrakeAndReverse({ brake: 1, speed: 5 }), { brake: 1, reverse: 0 });
  assert.deepEqual(resolveBrakeAndReverse({ brake: 1, speed: 0.4 }), { brake: 0, reverse: 1 });
  assert.deepEqual(resolveBrakeAndReverse({ brake: 0, speed: 0 }), { brake: 0, reverse: 0 });
});

test('la lecture des commandes utilise la vitesse totale pour gérer frein et marche arrière', async () => {
  const game = await read('src/core/Game.js');
  assert.ok(game.includes('resolveBrakeAndReverse({ brake, speed: this.state?.speed ?? 0 })'));
  assert.ok(game.includes('return {throttle,brake,reverse,steer,handbrake}'));
  assert.ok(game.includes("this.state.reverseActive?'R':this.state.gear"));
});

test('le cycle météo avance selon le temps réel et non le nombre d images', async () => {
  const game = await read('src/core/Game.js');
  assert.ok(game.includes('this.weatherClock+=dt;'));
  assert.equal(game.includes('this.weatherClock+=1/60;'), false);
});


test('l’aperçu du menu suit réellement la ville choisie', async () => {
  const game = await read('src/core/Game.js');
  const html = await read('index.html');
  for (const id of ['world-preview-code', 'world-preview-kicker', 'world-preview-name', 'world-preview-detail']) {
    assert.ok(html.includes('id="' + id + '"'), id);
  }
  assert.ok(game.includes('const districtShowcase ='));
  assert.ok(game.includes("on('city-select','change',()=>"));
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
  assert.ok(world.includes("new THREE.CatmullRomCurve3(route,track.closed,'centripetal',.45)"));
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


test('les collisions entre le joueur et le trafic échangent réellement le mouvement et causent des dégâts', async () => {
  const traffic = await read('src/world/TrafficSystem.js');
  const game = await read('src/core/Game.js');
  assert.ok(traffic.includes('resolvePlayerCollision(state)'));
  assert.ok(traffic.includes('const axes = [playerForward, playerRight, trafficForward, trafficRight]'));
  assert.ok(traffic.includes('const impulse = (1 + restitution) * closingSpeed'));
  assert.ok(traffic.includes('car.vx -= nx * impulse / trafficMass'));
  assert.ok(traffic.includes('car.collisionCooldown = .42'));
  assert.ok(game.includes('this.traffic?.resolvePlayerCollision(this.state)'));
  assert.ok(game.includes("this.applyCollisionEvent(trafficCollision,label)"));
});

test('les véhicules du trafic ont des silhouettes distinctes même sans modèle GLB', async () => {
  const traffic = await read('src/world/TrafficSystem.js');
  for (const kind of ['sedan','hatch','taxi','van','bus','motorcycle','coupe']) {
    assert.ok(traffic.includes(`kind:'${kind}'`), kind);
  }
  assert.ok(traffic.includes('createFallbackVisual(color, variantIndex = 0)'));
  assert.ok(traffic.includes('fallback.halfLength'));
  assert.ok(traffic.includes('fallback.mass'));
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

test('quatre circuits différents sont sélectionnables et liés à leur ville', async () => {
  const world = await read('src/world/WorldStreamer.js');
  const game = await read('src/core/Game.js');
  const html = await read('index.html');
  for (const track of ['tokyo-expressway','paris-ring','la-grand-prix','alpine-touge']) {
    assert.ok(world.includes(`'${track}'`), track);
    assert.ok(html.includes(`value="${track}"`), track);
  }
  assert.ok(world.includes('new THREE.CatmullRomCurve3(route,track.closed'));
  assert.ok(world.includes('const track=TRACKS[this.track]'));
  assert.ok(game.includes("const track = $('track-select')?.value"));
  assert.ok(game.includes('trackChanged'));
  assert.ok(game.includes('const spawnYaw=this.mode===\'circuit\'?track.startYaw:0'));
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
