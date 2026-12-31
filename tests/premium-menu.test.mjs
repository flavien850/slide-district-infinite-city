import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');

test('le menu premium conserve les commandes du jeu et expose une navigation active', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const css = await read('src/ui/style.css');

  for (const id of ['main-menu', 'menu-session-panel', 'world-preview', 'city-select', 'mode-select', 'track-select', 'time-select', 'weather-select', 'car-select', 'steering-invert', 'gearbox-select', 'quality-select', 'paint-select', 'start-game']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  for (const action of ['session', 'garage', 'diagnostics']) assert.ok(html.includes(`data-menu-action="${action}"`), action);
  for (const tab of ['cars','race','options','career']) assert.ok(html.includes(`data-menu-tab="${tab}"`),tab);
  assert.ok(html.includes('id="menu-wallet"'));
  assert.ok(game.includes('updateCareerUI'));
  for (const tab of ['cars','race','options','career']) assert.ok(html.includes(`data-menu-tab="${tab}"`),tab);
  assert.ok(html.includes('id="menu-wallet"'));
  assert.ok(game.includes('updateCareerUI'));
  for (const id of ['menu-car-name', 'menu-car-power', 'menu-car-drive', 'menu-car-power-fill', 'menu-paint-dot']) assert.ok(html.includes(`id="${id}"`), id);

  assert.ok(game.includes('updateMenuCarSummary'));
  assert.ok(game.includes("on('car-select','change'"));
  assert.ok(game.includes("on('paint-select','input'"));
  assert.ok(game.includes("button.dataset.menuAction==='garage'"));
  assert.ok(css.includes('.menu-showcase'));
  assert.ok(css.includes('.menu-nav-btn.is-active'));
  for (const tab of ['RACE','CARS','TUNING','PAINT','FAST RACE']) assert.ok(html.includes('>' + tab + '</button>'),tab);
  for (const tab of ['options','career']) assert.ok(html.includes('data-menu-tab=\"' + tab + '\"'),tab);
  for (const mode of ['freestyle','openworld','race','campaign','drift','highway']) assert.ok(html.includes('data-mode-pick="' + mode + '"'),mode);
  for (const label of ['PRACTICE TRACK','FREE ROAM','TIME CHALLENGE','COMBO TRIAL','DRIFT ARENA','NIGHT HIGHWAY']) assert.ok(html.includes('<strong>'+label+'</strong>'),label);
  assert.ok(html.includes('menu-terrain-strip'));
  assert.ok(game.includes('updateCityPreview(selectedCity)'));
  assert.ok(game.includes('FREE_CITY_PREVIEWS'));
  assert.ok(game.includes("mode==='drift'?'ebisu-east':'tokyo-expressway'"));
  assert.ok(game.includes('DRIFT ARENA · Parcs techniques'));
  assert.ok(game.includes("document.querySelectorAll('[data-mode-pick]')"));
  assert.ok(game.includes("button.dataset.modePick===mode"));
  assert.ok(css.includes('@media(max-width:820px)'));
});

test('Shinjuku réel reste disponible à côté des pistes et modes supplémentaires', async () => {
  const html = await read('index.html');
  assert.match(html, /id="city-select" disabled/);
  assert.match(html, /Shinjuku — Tokyo · données réelles/);
  assert.match(html, /value="shinjuku-real"/);
  assert.match(html, /value="tokyo-expressway"/);
});


test('la QA navigateur continue les contrôles de conduite quand le monde réel bascule en secours', async () => {
  const browser = await read('scripts/browser-smoke.mjs');
  assert.ok(browser.includes("if (!scene.realDataReady && !scene.usingFallback)"));
  assert.ok(browser.includes("status: scene.realDataReady ? 'passed' : 'warning'"));
  assert.ok(browser.includes('la rue locale PBR de secours reste jouable et les tests de conduite continuent'));
});

test('le garage affiche un vrai canvas 3D interactif et synchronise la voiture sélectionnée', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const preview = await read('src/ui/GarageCarPreview.js');
  assert.ok(html.includes('id="garage-preview-canvas"'));
  assert.ok(html.includes('aria-label="Voiture 3D interactive du garage"'));
  assert.ok(game.includes('new GarageCarPreview(canvas)'));
  assert.ok(game.includes('this.garagePreview?.setVehicle(vehicle)'));
  assert.ok(game.includes("if(id==='garage')this.ensureGaragePreview()"));
  assert.ok(preview.includes('OrbitControls'));
  assert.ok(preview.includes('new THREE.WebGLRenderer'));
  assert.ok(preview.includes('this.controls.autoRotate=true'));
  assert.ok(preview.includes('syncPanels(vehicle)'));
});

test('le garage expose les onglets performance, stance, roues et carrosserie fonctionnels', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const car = await read('src/vehicle/CarModel.js');
  const css = await read('src/ui/style.css');
  for (const tab of ['performance','stance','wheels','body','aero']) {
    assert.ok(html.includes('data-garage-tab="' + tab + '"'),tab);
    assert.ok(html.includes('data-garage-panel="' + tab + '"'),tab);
  }
  for (const id of ['performance-tier','garage-performance-buy','ride-height','camber-tune','offset-tune','wheel-style','rim-paint','garage-paint','spoiler-style','exhaust-style']) {
    assert.ok(html.includes('id="' + id + '"'),id);
    assert.ok(game.includes(id),id);
  }
  for (const tier of ['stock','street','sport','racing','ultra']) assert.ok(game.includes(tier),tier);
  assert.ok(game.includes('buyPerformanceTier(id)'));
  assert.ok(game.includes('profile.ownedUpgrades'));
  assert.ok(game.includes('this.state.maxPower=spec.power*tier.power*this.config.power'));
  assert.ok(game.includes('this.applyCarStance()'));
  assert.ok(car.includes('setStance(values={})'));
  assert.ok(car.includes('setWheelStyle(style='));
  assert.ok(car.includes('setWheelColor(color='));
  assert.ok(car.includes('setAeroOptions({spoiler='));
  assert.ok(car.includes('custom-time-attack-wing-blade'));
  assert.ok(game.includes("on('spoiler-style','change'"));
  assert.ok(game.includes("on('exhaust-style','change'"));
  assert.ok(css.includes('.garage-subnav'));
});

test('le showroom principal affiche la voiture 3D sélectionnée et suit les changements de châssis', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const css = await read('src/ui/style.css');
  assert.ok(html.includes('id="menu-car-preview-canvas"'));
  assert.ok(html.includes('aria-label="Modèle 3D de la voiture sélectionnée"'));
  assert.ok(game.includes('this.ensureMenuCarPreview()'));
  assert.ok(game.includes('new GarageCarPreview(canvas)'));
  assert.ok(game.includes('this.menuCarPreview?.setVehicle(vehicle)'));
  assert.ok(game.includes('this.menuCarPreview?.render(this.menuPreviewClock)'));
  assert.ok(game.includes('this.menuPreviewClock>=1/30'));
  assert.ok(game.includes('this.menuCarPreview?.dispose()'));
  assert.ok(css.includes('.menu-car-preview'));
});

test('le smoke Chromium valide que le modèle GLB réel est visible dans le menu avant le garage', async () => {
  const browser = await read('scripts/browser-smoke.mjs');
  assert.ok(browser.includes('window.slideDistrict?.menuCarPreview'));
  assert.ok(browser.includes('preview.vehicleId===\'gt\''));
  assert.ok(browser.includes('preview.vehicleImported===true'));
  assert.ok(browser.includes('preview.triangleCount>100'));
  assert.ok(browser.includes('Sélection voiture · aperçu GLB 3D du menu'));
});

test('le showroom du menu utilise un rendu basse consommation alors que le garage garde son renderer complet', async () => {
  const game = await read('src/core/Game.js');
  const preview = await read('src/ui/GarageCarPreview.js');
  assert.ok(game.includes('new GarageCarPreview(canvas,{performanceMode:true})'));
  assert.ok(game.includes('this.menuPreviewClock>=1/30'));
  assert.ok(preview.includes('antialias:!this.performanceMode'));
  assert.ok(preview.includes("powerPreference:this.performanceMode?'low-power':'high-performance'"));
  assert.ok(preview.includes('this.renderer.shadowMap.enabled=!this.performanceMode'));
  assert.ok(preview.includes('if(!this.performanceMode)'));
});

test('le menu propose les modes Free Zone, Time Attack et Drift Trial avec synchronisation active', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  for (const [id,label] of [['openworld','FREE ROAM'],['race','TIME CHALLENGE'],['campaign','COMBO TRIAL']]) {
    assert.ok(html.includes('data-mode-pick="' + id + '"'));
    assert.ok(html.includes('>' + label + '</strong>'));
  }
  assert.ok(game.includes("selector.value=button.dataset.modePick"));
  assert.ok(game.includes("button.setAttribute('aria-pressed',String(active))"));
});

test('la présentation et la scène de conduite démarrent de nuit avec une météo dynamique', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const renderer = await read('src/core/Renderer.js');
  assert.match(html,/option value="night" selected/);
  assert.ok(game.includes("this.timeMode='night';this.time=22.3"));
  assert.ok(game.includes("this.weatherMode='auto'"));
  assert.ok(renderer.includes('night * 0.18 + wet * 0.025'));
});


test('les sons moteur CC0 sont liés au régime, au drift et à la vitesse', async () => {
  const audio = await read('src/audio/GameAudio.js');
  const installer = await read('scripts/download-assets.mjs');
  const credits = await read('public/audio/credits.md');
  const game = await read('src/core/Game.js');
  for (let index = 0; index < 6; index++) {
    assert.ok(installer.includes("id: 'engine-loop-" + index + "'"));
    assert.ok(installer.includes("loop_" + index + ".wav"));
  }
  assert.ok(installer.includes("license: 'CC0-1.0'"));
  assert.ok(credits.includes('domasx2'));
  assert.ok(audio.includes('import.meta.env.BASE_URL'));
  assert.ok(audio.includes('state.rpm'));
  assert.ok(audio.includes('wheelSlipAngle'));
  assert.ok(audio.includes('windGain'));
  assert.ok(game.includes('this.audio.update('));
  assert.ok(game.includes('this.audio.unlock()'));
});

test('la boucle du jeu limite les mises à jour coûteuses et le rendu 3D derrière le garage', async () => {
  const game = await read('src/core/Game.js');
  const renderer = await read('src/core/Renderer.js');
  const world = await read('src/world/WorldStreamer.js');
  assert.ok(game.includes('this.lightingClock>=.12'));
  assert.ok(game.includes('this.hudClock>=.05'));
  assert.ok(game.includes('this.driftHudClock<.08'));
  assert.ok(game.includes('if(!menuVisible&&!garageVisible)this.renderer.render()'));
  assert.ok(renderer.includes('this.scaleTimer > 1.5'));
  assert.ok(renderer.includes('this.fps < 38'));
  assert.ok(world.includes('this.lastWeatherApplied!==weather'));
  assert.ok(world.includes('this.lastNightFactor)>.012'));
});

test('le menu propose cinq catégories façon garage avec aperçu 3D central', async () => {
  const html = await read('index.html');
  const game = await read('src/core/Game.js');
  const css = await read('src/ui/style.css');
  for (const page of ['race','cars','tuning','paint','fast-race']) assert.ok(html.includes('data-menu-tab="' + page + '"'),page);
  for (const page of ['tuning','paint','fast-race']) assert.ok(html.includes('data-menu-panel="' + page + '"'),page);
  assert.ok(html.includes('id="menu-nav-prev"'));
  assert.ok(html.includes('id="menu-nav-next"'));
  assert.ok(html.includes('id="car-select"'));
  assert.ok(html.includes('class="menu-car-garage" data-menu-action="garage"'));
  assert.ok(html.includes("class=\"menu-nav-tabs\""));
  assert.ok(html.includes('id="fast-race-start"'));
  assert.ok(game.includes('cycleMenuTab(direction)'));
  assert.ok(game.includes('button.style.order = String(centeredOrder)'));
  assert.ok(game.includes('button.classList.remove(\'is-out-of-range\')'));
  assert.ok(game.includes('this.menuTabIndex + step + categories.length) % categories.length'));
  assert.ok(game.includes('const visiblePanel=active;'));
  assert.ok(css.includes('#main-menu .menu-nav'));
  assert.ok(css.includes('#main-menu .menu-nav-tabs'));
  assert.ok(css.includes('width:min(100%,1080px)'));
  assert.ok(css.includes('flex-wrap:nowrap'));
  assert.ok(css.includes('#main-menu .menu-nav-btn.is-out-of-range{display:flex;}'));
  assert.ok(css.includes('#main-menu .menu-car-selector'));
  assert.ok(css.includes('#main-menu .menu-car-selector *{pointer-events:auto;}'));
  assert.ok(css.includes('#main-menu .menu-car-preview'));
});

test('le showroom principal reproduit un atelier mécanique avec pneus, établis, posters et trophées', async () => {
  const preview = await read('src/ui/GarageCarPreview.js');
  assert.ok(preview.includes('this.buildWorkshopDetails()'));
  assert.ok(preview.includes('garage-stacked-racing-tires'));
  assert.ok(preview.includes('garage-professional-tool-cabinet'));
  assert.ok(preview.includes('garage-original-workshop-poster'));
  assert.ok(preview.includes('garage-motorsport-trophies'));
  assert.ok(preview.includes('garage-wall-mounted-tools'));
  assert.ok(preview.includes('new THREE.InstancedMesh(tireGeo,rubber,tireCount)'));
});
