import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const baseURL = process.env.BROWSER_QA_URL || 'http://127.0.0.1:4173/';
const artifactDir = 'artifacts/browser-qa';
await mkdir(artifactDir, { recursive: true });

let server;
let browser;
let page;
let browserGuard;
const pageErrors = [];
const consoleErrors = [];
const failedRequests = [];
const report = {
  test: 'SLIDE DISTRICT · Chromium gameplay smoke test',
  testedAt: new Date().toISOString(),
  testedUrl: baseURL,
  browser: null,
  journeys: [],
  pageErrors,
  consoleErrors,
  failedRequests,
  world: null,
  vehicle: null,
  controls: null,
  screenshots: [],
  screenshotWarnings: [],
};

async function waitForServer(url, timeoutMs = 30000) {
  const started = Date.now();
  let lastError = null;
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
      lastError = new Error('HTTP ' + response.status);
    } catch (error) {
      lastError = error;
    }
    await delay(350);
  }
  throw new Error('Vite preview did not become ready: ' + (lastError?.message || 'timeout'));
}

async function screenshot(name, quality = 32) {
  const path = artifactDir + '/' + name + '.jpg';
  try {
    // GPU-heavy city frames can take longer to composite than menu screenshots.
    // A screenshot timeout is a reporting warning, never a gameplay-test failure.
    const buffer = await page.screenshot({
      path, type: 'jpeg', quality, animations: 'disabled', timeout: 25000,
    });
    report.screenshots.push(path);
    if (name === 'gameplay' || name === 'campaign-track' || name === 'drift-arena' || name === 'le-mans-24h' || name === 'failure') {
      console.log('BROWSER_QA_IMAGE_' + name.toUpperCase() + '=' + buffer.toString('base64'));
    }
    return path;
  } catch (error) {
    const warning = name + ': ' + (error?.message || String(error));
    report.screenshotWarnings.push(warning);
    console.warn('BROWSER_QA_SCREENSHOT_WARNING=' + warning);
    return null;
  }
}

async function clickStartGame() {
  await page.waitForFunction(() => {
    const button=document.querySelector('#start-game');
    const panel=document.querySelector('#menu-session-panel');
    const menu=document.querySelector('#main-menu');
    const rect=button?.getBoundingClientRect();
    const game=window.slideDistrict;
    return button && !button.disabled && rect?.width>0 && rect?.height>0
      && panel && !panel.classList.contains('hidden')
      && menu && !menu.classList.contains('hidden')
      && !game?.loadingStart && !game?.started;
  }, null, { timeout: 12000 });
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.locator('#start-game').click({timeout:15000});
}

async function returnToRaceMenu() {
  await page.waitForTimeout(700);
  const pauseTarget = await page.locator('#pause-open').evaluate((button) => {
    const rect = button.getBoundingClientRect();
    const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return { topmost: target === button || button.contains(target), visible: rect.width > 0 && rect.height > 0 };
  });
  if (!pauseTarget.topmost || !pauseTarget.visible) throw new Error('Le bouton Pause est masqué ou recouvert : ' + JSON.stringify(pauseTarget));
  await page.locator('#pause-open').click({ timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector('#pause')?.classList.contains('hidden'), null, { timeout: 5000 });
  const backMenu = page.locator('#back-menu');
  await page.waitForFunction(() => {
    const button=document.querySelector('#back-menu');
    const rect=button?.getBoundingClientRect();
    return button&&!button.disabled&&rect?.width>0&&rect?.height>0&&getComputedStyle(button).visibility!=='hidden';
  },null,{timeout:8000});
  await page.waitForTimeout(420);
  await backMenu.click({timeout:15000,force:true});
  await page.waitForFunction(() => !document.querySelector('#main-menu')?.classList.contains('hidden')
    && !document.querySelector('#menu-session-panel')?.classList.contains('hidden'), null, { timeout: 5000 });
  await page.waitForSelector('#start-game', { state: 'visible', timeout: 5000 });
  report.journeys.push({ name: 'Retour au menu et panneau Race', status: 'passed', observed: 'La session est arrêtée, le HUD est masqué et le panneau Race redevient accessible.' });
}

function safeJSON(value) {
  return JSON.parse(JSON.stringify(value, (key, entry) => {
    if (typeof entry === 'number' && !Number.isFinite(entry)) return null;
    return entry;
  }));
}

try {
  server = spawn(process.execPath, [
    'node_modules/vite/bin/vite.js',
    'preview',
    '--host', '127.0.0.1',
    '--port', '4173',
    '--strictPort',
  ], { stdio: 'ignore' });
  await waitForServer(baseURL);

  browserGuard = setTimeout(() => { console.error('BROWSER_QA_HARD_TIMEOUT=540000ms'); process.exit(1); }, 540000);
  browser = await chromium.launch({
    headless: true,
    args: [
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--disable-dev-shm-usage',
      '--no-sandbox',
    ],
  });
  report.browser = { version: browser.version(), engine: 'Chromium / Playwright' };
  page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(20000);
  page.on('pageerror', (error) => pageErrors.push(error.stack || error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 600));
  });
  page.on('requestfailed', (request) => {
    failedRequests.push({
      url: request.url(),
      error: request.failure()?.errorText || 'request failed',
    });
  });

  await page.goto(baseURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => Boolean(window.slideDistrict?.world && window.slideDistrict?.renderer), null, { timeout: 30000 });
  await page.waitForSelector('#menu-car-preview-canvas', { state: 'visible', timeout: 15000 });
  await page.waitForTimeout(900);

  const menuCategories=['race','cars','tuning','paint','fast-race'];
  for(const category of menuCategories){
    await page.locator('[data-menu-tab="'+category+'"]').click();
    const carousel=await page.evaluate(()=>{
      const buttons=[...document.querySelectorAll('#main-menu .menu-nav-btn[data-menu-tab]')];
      const visible=buttons.filter(button=>{
        const rect=button.getBoundingClientRect();
        return getComputedStyle(button).display!=='none'&&rect.width>0&&rect.height>0;
      }).sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left);
      return {visible:visible.length,activeIndex:visible.findIndex(button=>button.classList.contains('is-active')),
        ordered:visible.map(button=>button.dataset.menuTab)};
    });
    if(carousel.visible!==5||carousel.activeIndex!==2){
      throw new Error('Le carrousel de menu ne centre pas '+category+' : '+JSON.stringify(carousel));
    }
  }
  report.journeys.push({name:'Carrousel de menu · catégorie centrée avec deux voisines de chaque côté',status:'passed',
    observed:'Les cinq catégories sont visibles ; la catégorie sélectionnée est en troisième position.'});
  await page.setViewportSize({width:375,height:812});
  await page.waitForTimeout(120);
  const mobileCarousel=await page.evaluate(()=>{
    const buttons=[...document.querySelectorAll('#main-menu .menu-nav-btn[data-menu-tab]')];
    const visible=buttons.filter(button=>{
      const rect=button.getBoundingClientRect();
      return getComputedStyle(button).display!=='none'&&rect.width>0&&rect.height>0;
    }).sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left);
    return {visible:visible.length,activeIndex:visible.findIndex(button=>button.classList.contains('is-active')),
      inside:visible.every(button=>{const rect=button.getBoundingClientRect();return rect.left>=0&&rect.right<=innerWidth&&rect.width>=38;})};
  });
  if(mobileCarousel.visible!==5||mobileCarousel.activeIndex!==2||!mobileCarousel.inside){
    throw new Error('Le carrousel mobile ne tient pas sur une ligne : '+JSON.stringify(mobileCarousel));
  }
  report.journeys.push({name:'Carrousel mobile · cinq onglets centrés',status:'passed',observed:'5 onglets visibles, l’actif au centre, sans débordement à 375 px.'});
  await page.setViewportSize({width:960,height:540});
  await page.waitForTimeout(120);
  await page.locator('[data-menu-tab="options"]').scrollIntoViewIfNeeded();
  await page.locator('[data-menu-tab="options"]').click({timeout:15000});
  await page.locator('#quality-select').selectOption('high');
  await page.locator('#gearbox-select').selectOption('manual');
  await page.locator('[data-menu-tab="career"]').click();
  await page.waitForFunction(() => !document.querySelector('#menu-panel-career')?.classList.contains('hidden'), null, { timeout: 5000 });
  const careerWallet = (await page.locator('#career-credits').textContent()) || '';
  if (!careerWallet.includes('CR')) throw new Error('Le portefeuille de carrière ne s’affiche pas : ' + careerWallet);
  await page.locator('[data-menu-tab="cars"]').click();
  await page.locator('#car-select').selectOption('gt');
  await page.waitForFunction(() => window.slideDistrict?.car?.id === 'gt', null, { timeout: 10000 });
  const menuCarLabel = (await page.locator('#menu-car-name').textContent()) || '';
  if (!menuCarLabel.includes('JDM WIDEBODY')) throw new Error('La fiche voiture du menu ne suit pas la sélection : ' + menuCarLabel);
  await page.waitForFunction(() => {
    const preview=window.slideDistrict?.menuCarPreview;
    return preview&&preview.renderedFrames>=2&&preview.lastWidth>=100&&preview.lastHeight>=60
      && preview.vehicleId==='gt'&&preview.vehicleImported===true&&preview.triangleCount>100;
  },null,{timeout:20000});
  const mainPreview=await page.evaluate(()=>{
    const preview=window.slideDistrict.menuCarPreview;
    return {frames:preview.renderedFrames,triangles:preview.triangleCount,meshes:preview.meshCount,
      width:preview.lastWidth,height:preview.lastHeight,vehicleId:preview.vehicleId,imported:preview.vehicleImported};
  });
  report.menuCarPreview=mainPreview;
  report.journeys.push({name:'Sélection voiture · aperçu GLB 3D du menu',status:'passed',
    observed:mainPreview.vehicleId+' · '+mainPreview.triangles.toLocaleString('fr-FR')+' triangles · '+mainPreview.width+'×'+mainPreview.height+'.'});

  await page.locator('#car-select').selectOption('sports');
  await page.waitForFunction(() => {
    const game=window.slideDistrict,preview=game?.menuCarPreview;
    return game?.car?.id==='sports'&&preview?.vehicleId==='sports'&&preview?.vehicleImported===true&&preview?.triangleCount>=100000;
  },null,{timeout:60000});
  const baseCarPreview=await page.evaluate(()=>{
    const game=window.slideDistrict,preview=game.menuCarPreview;
    return {selectedCar:game.car.id,imported:game.car.imported,triangles:preview.triangleCount,
      meshes:preview.meshCount,frames:preview.renderedFrames,width:preview.lastWidth,height:preview.lastHeight};
  });
  report.baseCarPreview=safeJSON(baseCarPreview);
  if(baseCarPreview.selectedCar!=='sports'||!baseCarPreview.imported||baseCarPreview.triangles<100000||baseCarPreview.meshes<100){
    throw new Error('La voiture de base HD n’est pas le véhicule inspecté : '+JSON.stringify(baseCarPreview));
  }
  report.journeys.push({name:'Voiture de base · GLB haute définition dans le menu',status:'passed',
    observed:baseCarPreview.triangles.toLocaleString('fr-FR')+' triangles · '+baseCarPreview.meshes+' maillages · '+baseCarPreview.width+'×'+baseCarPreview.height+'.'});

  await page.locator('[data-menu-action="garage"]').first().click();
  await page.waitForFunction(() => !document.querySelector('#garage')?.classList.contains('hidden'), null, { timeout: 5000 });
  await page.locator('#garage button[data-close="garage"]').click();
  await page.waitForFunction(() => document.querySelector('#garage')?.classList.contains('hidden'), null, { timeout: 5000 });
  await screenshot('menu', 36);
  await page.locator('[data-menu-tab="race"]').click();
  await page.waitForSelector('#start-game', { state: 'visible', timeout: 5000 });
  await screenshot('race-menu', 36);
  report.journeys.push({ name: 'Menu garage, sélection voiture, carrière et panneau Race', status: 'passed', observed: 'Navigation CARS/RACE/TUNING/PAINT/FAST RACE, sélecteur voiture, garage et solde du pilote contrôlés.' });

  await clickStartGame();
  await page.waitForFunction(() => Boolean(window.slideDistrict?.started), null, { timeout: 25000 });
  await page.waitForFunction(() => Boolean(window.slideDistrict?.world?.realDataReady), null, { timeout: 16000 }).catch(() => {});
  // Let high-LOD tiles settle before inspecting the final image.
  await page.waitForTimeout(2600);
  const scene = await page.evaluate(() => {
    const game = window.slideDistrict;
    const canvas = document.querySelector('#game');
    const gl = canvas?.getContext('webgl2');
    return {
      started: game.started,
      worldReady: game.world.ready,
      realDataReady: game.world.realDataReady,
      usingFallback: game.world.usingFallback,
      loadedModels: game.world.loadedModels,
      failedLayers: [...game.world.failedLayers.entries()],
      canvas: {
        width: canvas?.width ?? 0,
        height: canvas?.height ?? 0,
        clientWidth: canvas?.clientWidth ?? 0,
        clientHeight: canvas?.clientHeight ?? 0,
      },
      webgl2: Boolean(gl),
      rendererCalls: game.renderer.renderer.info.render.calls,
      triangles: game.renderer.renderer.info.render.triangles,
      fps: game.renderer.fps,
      quality: game.renderer.profile.name,
      playerToSpawnDistance: Math.hypot(game.state.x-game.world.spawnPoint.x,game.state.z-game.world.spawnPoint.z),
      playerSpeed: Math.hypot(game.state.vx??0,game.state.vz??0),
      spawn: game.world.spawnPoint,
      carWorldY: game.carWorldY??0,
      carVisualY: game.car?.group?.position?.y??0,
      carModelWorldHeight: game.car?.worldHeight??0,
      spawnSurface: game.world.spawnPoint.surface??null,
      rendererPixelRatio: game.renderer.renderer.getPixelRatio(),
      composerPixelRatio: game.renderer.composer?.getPixelRatio?.()??null,
      car: {id:game.car?.id,imported:game.car?.imported,triangles:game.car?.triangleCount??0},
    };
  });
  report.world = safeJSON(scene);
  if (!scene.started || !scene.worldReady || scene.canvas.clientWidth === 0 || scene.canvas.clientHeight === 0 || !scene.webgl2) {
    throw new Error('La scène jouable ne s’est pas initialisée correctement : ' + JSON.stringify(scene));
  }
  if (scene.playerToSpawnDistance > 1.5) {
    throw new Error('Le joueur ne se trouve pas au point de départ réel : '+JSON.stringify({
      distance:scene.playerToSpawnDistance,spawn:scene.spawn,realDataReady:scene.realDataReady,usingFallback:scene.usingFallback
    }));
  }
  if (Math.abs(scene.carVisualY-scene.spawn.y) > 0.15 || Math.abs(scene.carModelWorldHeight-scene.spawn.y) > 0.15) {
    throw new Error('La voiture ne repose pas sur le niveau vertical de la chaussée : '+JSON.stringify({carVisualY:scene.carVisualY,carModelWorldHeight:scene.carModelWorldHeight,spawnY:scene.spawn.y}));
  }
  if (scene.composerPixelRatio !== null && Math.abs(scene.composerPixelRatio-scene.rendererPixelRatio) > 0.005) {
    throw new Error('La résolution du post-traitement ne suit pas le DPR du renderer : '+JSON.stringify({
      rendererPixelRatio:scene.rendererPixelRatio,composerPixelRatio:scene.composerPixelRatio
    }));
  }
  if (!scene.realDataReady && !scene.usingFallback) {
    throw new Error('Ni le monde PLATEAU réel ni la rue de secours ne sont disponibles : ' + JSON.stringify(scene.failedLayers));
  }
  if (consoleErrors.some((message) => /No DRACOLoader instance provided/.test(message))) {
    throw new Error('Le chargeur Draco manque encore pour les tuiles PLATEAU.');
  }
  report.journeys.push({
    name: 'Démarrage de partie',
    status: scene.realDataReady ? 'passed' : 'warning',
    observed: scene.realDataReady
      ? 'Les bâtiments et routes PLATEAU sont chargés.'
      : 'Le serveur PLATEAU est indisponible dans cet essai ; la rue locale de secours est active et les tests de conduite continuent.',
  });

  await page.bringToFront();
  await page.evaluate(() => {
    window.__slideDistrictQaKeyTrace = [];
    window.addEventListener('keydown', event => {
      window.__slideDistrictQaKeyTrace.push({
        code:event.code,target:event.target?.id ?? event.target?.tagName ?? null,
        active:document.activeElement?.id ?? document.activeElement?.tagName ?? null
      });
    }, true);
  });
  await page.locator('#game').evaluate((canvas) => canvas.focus());
  await page.evaluate(() => {
    const game=window.slideDistrict;
    window.__slideDistrictPhysicsTrace=[];
    window.__slideDistrictUpdateTrace=[];
    const fixedUpdate=game.fixedUpdate.bind(game);
    game.fixedUpdate=function(dt){
      const result=fixedUpdate(dt),s=this.state;
      const trace=window.__slideDistrictPhysicsTrace;
      trace.push({
        input:{...this.input},speed:s.speed,forwardSpeed:s.forwardSpeed,lastLongAccel:s.lastLongAccel,
        rpm:s.rpm,engineLoad:s.engineLoad,wheelOmega:[...s.wheelOmega],
        wheelDriveTorque:[...s.wheelDriveTorque],wheelFx:[...s.wheelFx],
        wheelSlipRatio:[...s.wheelSlipRatio],wheelLoad:[...s.wheelLoad],dt,
      });
      if(trace.length>180)trace.shift();
      return result;
    };
    const update=game.update.bind(game);
    game.update=function(dt){
      const result=update(dt),s=this.state,trace=window.__slideDistrictUpdateTrace;
      trace.push({dt,started:this.started,paused:this.paused,running:this.running,
        accumulator:this.accumulator,fixedStep:this.fixedStep,keys:[...this.keys],
        throttle:this.input?.throttle??null,speed:s?.speed??null,
        rendererFps:this.renderer?.fps??null,now:performance.now()});
      if(trace.length>90)trace.shift();
      return result;
    };
  });
  await page.keyboard.down('z');
  await page.waitForTimeout(100);
  const heldThrottleInput = await page.evaluate(() => {
    const game = window.slideDistrict;
    return {
      keys:[...game.keys],
      input:game.readInput(),
      active:document.activeElement?.id ?? document.activeElement?.tagName ?? null,
      trace:(window.__slideDistrictQaKeyTrace ?? []).slice(-8),
      paused:game.paused,
      started:game.started,
    };
  });
  report.controls = { ...(report.controls || {}), throttleHeld:safeJSON(heldThrottleInput) };
  if (!heldThrottleInput.keys.includes('KeyZ') || heldThrottleInput.input.throttle < 0.5) {
    throw new Error('La touche Z n’est pas reçue par le jeu : ' + JSON.stringify(heldThrottleInput));
  }
  await page.waitForTimeout(1000);
  report.physicsThrottleTrace=await page.evaluate(()=>{
    const trace=window.__slideDistrictPhysicsTrace??[];
    const updates=window.__slideDistrictUpdateTrace??[];
    return {steps:trace.length,throttleSteps:trace.filter(item=>item.input.throttle>.5).length,
      updateFrames:updates.length,lastUpdate:updates.at(-1)??null,updateSamples:updates.filter((item,index)=>index%15===0),
      last:trace.at(-1)??null,peakSpeed:Math.max(0,...trace.map(item=>item.speed??0)),
      peakEngineLoad:Math.max(0,...trace.map(item=>item.engineLoad??0)),
      peakDriveTorque:Math.max(0,...trace.flatMap(item=>item.wheelDriveTorque??[])),
      peakWheelOmega:Math.max(0,...trace.flatMap(item=>item.wheelOmega??[])),
      peakWheelForce:Math.max(0,...trace.flatMap(item=>item.wheelFx??[]))};
  });
  await page.keyboard.up('z');
  await page.waitForTimeout(250);
  const afterThrottle = await page.evaluate(() => {
    const game = window.slideDistrict;
    return {
      speed: game.state.speed,
      forwardSpeed: game.state.forwardSpeed,
      yaw: game.state.yaw,
      paused: game.paused,
      started: game.started,
      input: { ...game.input },
      keys: [...game.keys],
      position: { x: game.state.x, z: game.state.z },
      lastCollision: game.state.lastCollision?.type ?? null,
    };
  });
  report.controls = { ...(report.controls || {}), throttle: safeJSON(afterThrottle) };
  if (afterThrottle.speed <= 0.2) {
    throw new Error('L’accélérateur n’a pas déplacé la voiture : ' + JSON.stringify({afterThrottle,physicsTrace:report.physicsThrottleTrace}));
  }
  report.journeys.push({
    name: 'Accélérateur clavier',
    status: 'passed',
    observed: 'Vitesse atteinte : ' + (afterThrottle.speed * 3.6).toFixed(1) + ' km/h.',
  });

  await page.keyboard.press('Alt');
  const upshift = await page.evaluate(() => window.slideDistrict.state.gear);
  await page.keyboard.press('Control');
  const downshift = await page.evaluate(() => window.slideDistrict.state.gear);
  report.controls = { ...(report.controls || {}), manualGearbox: { upshift, downshift } };
  if (upshift !== 2 || downshift !== 1) throw new Error('Les rapports manuels ne répondent pas : ' + JSON.stringify(report.controls.manualGearbox));
  report.journeys.push({ name: 'Boîte manuelle', status: 'passed', observed: 'Passage 1 → 2 → 1 avec Alt et Ctrl.' });

  await page.locator('#camera-toggle').click();
  const cameraMode = await page.evaluate(() => window.slideDistrict.cameraMode);
  if (cameraMode !== 1) throw new Error('Le bouton caméra ne change pas de vue : ' + cameraMode);
  report.journeys.push({ name: 'Changement de caméra', status: 'passed', observed: 'La vue Chase passe en vue Close.' });

  await page.locator('#game').evaluate((canvas) => canvas.focus());
  await page.keyboard.down('q');
  await page.waitForTimeout(700);
  await page.keyboard.up('q');
  await page.waitForTimeout(250);
  const afterSteering = await page.evaluate(() => ({
    speed: window.slideDistrict.state.speed,
    yaw: window.slideDistrict.state.yaw,
    yawRate: window.slideDistrict.state.yawRate,
  }));
  report.controls = {
    ...(report.controls || {}),
    throttleSpeed: afterThrottle.speed,
    steeringYawBefore: afterThrottle.yaw,
    steeringYawAfter: afterSteering.yaw,
    steeringYawRate: afterSteering.yawRate,
  };
  report.journeys.push({
    name: 'Direction clavier',
    status: Math.abs(afterSteering.yaw - afterThrottle.yaw) > 0.001 ? 'passed' : 'warning',
    observed: 'Variation de cap : ' + (afterSteering.yaw - afterThrottle.yaw).toFixed(3) + ' rad.',
  });

  await page.locator('#game').evaluate((canvas) => canvas.focus());
  await page.keyboard.press('r');
  const afterReset = await page.evaluate(() => ({paused:window.slideDistrict.paused,speed:window.slideDistrict.state.speed,started:window.slideDistrict.started}));
  if (!afterReset.started || afterReset.paused || afterReset.speed > 0.05) throw new Error('Le reset a suspendu ou n’a pas repositionné la voiture : ' + JSON.stringify(afterReset));
  await page.locator('#game').evaluate((canvas) => canvas.focus());
  await page.keyboard.down('s');
  await page.waitForTimeout(100);
  const heldReverseInput = await page.evaluate(() => ({keys:[...window.slideDistrict.keys],input:window.slideDistrict.readInput(),paused:window.slideDistrict.paused}));
  await page.waitForTimeout(1100);
  const reverse = await page.evaluate(() => ({
    active: window.slideDistrict.state.reverseActive,
    forwardSpeed: window.slideDistrict.state.forwardSpeed,
    gear: window.slideDistrict.state.gear,
    heldKeys: [...window.slideDistrict.keys],
    input: {...window.slideDistrict.input},
  }));
  await page.keyboard.up('s');
  await page.waitForTimeout(200);
  report.controls.reverse = {...reverse, heldReverseInput:safeJSON(heldReverseInput),afterReset};
  report.journeys.push({
    name: 'Marche arrière',
    status: reverse.active && reverse.forwardSpeed < -0.15 ? 'passed' : 'failed',
    observed: 'Marche arrière active : ' + reverse.active + ' · vitesse longitudinale : ' + reverse.forwardSpeed.toFixed(2) + ' m/s.',
  });
  if (!reverse.active || reverse.forwardSpeed >= -0.15) {
    throw new Error('La marche arrière ne reste pas engagée : ' + JSON.stringify(reverse));
  }

  await page.locator('#garage-open').click();
  await page.waitForFunction(() => !document.querySelector('#garage')?.classList.contains('hidden'), null, { timeout: 5000 });
  await page.locator('#garage-car').selectOption('sports');
  await page.waitForFunction(() => window.slideDistrict?.car?.id === 'sports', null, { timeout: 5000 });
  await page.waitForTimeout(350);
  await page.waitForFunction(() => window.slideDistrict?.car?.imported === true, null, { timeout: 20000 });
  await page.waitForFunction(() => {
    const preview=window.slideDistrict?.garagePreview;
    return preview && preview.renderedFrames>=2 && preview.lastWidth>=160 && preview.lastHeight>=120
      && preview.triangleCount>100 && preview.vehicleId==='sports' && preview.vehicleImported===true;
  }, null, {timeout:15000});
  const previewMetrics=await page.evaluate(()=>{
    const preview=window.slideDistrict.garagePreview;
    preview.controls.autoRotate=false;
    return {
      renderedFrames:preview.renderedFrames,
      triangles:preview.triangleCount,
      meshes:preview.meshCount,
      width:preview.lastWidth,
      height:preview.lastHeight,
      vehicleId:preview.vehicleId,
      imported:preview.vehicleImported,
      wheelCount:preview.wheelCount,
      virtualWheelContacts:preview.wheelNodesAreVirtual,
      initialAzimuth:preview.controls.getAzimuthalAngle(),
    };
  });
  const canvasBox=await page.locator('#garage-preview-canvas').boundingBox();
  if(!canvasBox)throw new Error('Le canvas du showroom 3D n’a pas de dimensions visibles.');
  await page.mouse.move(canvasBox.x+canvasBox.width*.5,canvasBox.y+canvasBox.height*.52);
  await page.mouse.down();
  await page.mouse.move(canvasBox.x+canvasBox.width*.72,canvasBox.y+canvasBox.height*.52,{steps:8});
  await page.mouse.up();
  await page.waitForTimeout(300);
  const orbitAfter=await page.evaluate(()=>window.slideDistrict.garagePreview.controls.getAzimuthalAngle());
  const orbitDelta=Math.abs(Math.atan2(Math.sin(orbitAfter-previewMetrics.initialAzimuth),Math.cos(orbitAfter-previewMetrics.initialAzimuth)));
  report.garagePreview={...previewMetrics,orbitDelta};
  if(orbitDelta<.08)throw new Error('Le showroom 3D ne répond pas au glisser-déposer : '+JSON.stringify(report.garagePreview));
  report.journeys.push({name:'Showroom 3D · GLB réel et rotation interactive',status:'passed',
    observed:previewMetrics.triangles.toLocaleString('fr-FR')+' triangles affichés · '+previewMetrics.width+'×'+previewMetrics.height+' · rotation '+orbitDelta.toFixed(2)+' rad.'});

  const vehicle = await page.evaluate(() => ({
    id: window.slideDistrict.car.id,
    imported: window.slideDistrict.car.imported,
    wheelNodes: window.slideDistrict.car.wheelNodes.length,
    wheelLayout: window.slideDistrict.car.getWheelLayout?.().length ?? 0,
    animations: [...(window.slideDistrict.car.animationClips?.keys?.() ?? [])],
    wheelNodesAreVirtual: window.slideDistrict.car.wheelNodesAreVirtual,
  }));
  report.vehicle = safeJSON(vehicle);
  if (!vehicle.imported || vehicle.wheelNodes !== 4 || vehicle.wheelLayout !== 4) {
    throw new Error('Le garage ne fournit pas quatre roues : ' + JSON.stringify(vehicle));
  }
  report.journeys.push({
    name: 'Garage et changement de voiture',
    status: 'passed',
    observed: vehicle.id + ' · quatre contacts physiques · modèle GLB importé : ' + vehicle.imported + (vehicle.wheelNodesAreVirtual ? ' · roues fusionnées/non animées.' : ' · pivots de roues 3D séparés.'),
  });

  await page.locator('#garage [data-garage-tab="body"]').click();
  await page.waitForFunction(() => {
    const button=document.querySelector('#garage [data-garage-tab="body"]');
    const panel=document.querySelector('#garage [data-garage-panel="body"]');
    return button?.classList.contains('is-active') && panel && !panel.classList.contains('hidden') && getComputedStyle(panel).display!=='none';
  }, null, { timeout: 5000 });
  await page.locator('#garage .garage-controls').evaluate(element=>element.scrollTo({top:element.scrollHeight,behavior:'instant'}));
  const doorsButton = page.locator('#garage-doors-toggle');
  await doorsButton.scrollIntoViewIfNeeded();
  if (await doorsButton.isEnabled()) {
    await doorsButton.click();
    const doorsOpen = await page.evaluate(() => Boolean(window.slideDistrict.car.panelState.doors));
    report.journeys.push({
      name: 'Animation native des portes',
      status: doorsOpen ? 'passed' : 'failed',
      observed: 'État portes ouvertes : ' + doorsOpen,
    });
    if (!doorsOpen) throw new Error('Le bouton du garage n’a pas déclenché l’animation des portes.');
  } else {
    report.journeys.push({ name: 'Animation native des portes', status: 'not_tested', observed: 'Le modèle de secours ou une ressource sans animation est actif.' });
  }

  await screenshot('garage', 44);
  await page.locator('#garage button[data-close="garage"]').click();
  await page.waitForTimeout(650);
  await screenshot('gameplay', 44);

  await returnToRaceMenu();
  await page.locator('#mode-select').selectOption('campaign');
  await page.locator('#track-select').selectOption('paris-ring');
  await clickStartGame();
  await page.waitForFunction(() => window.slideDistrict?.started && window.slideDistrict?.mode === 'campaign' && window.slideDistrict?.track === 'paris-ring' && Boolean(window.slideDistrict?.world?.ready), null, { timeout: 15000 });
  await page.waitForFunction(() => (window.slideDistrict?.world?.trackCheckpoints?.length ?? 0) >= 5, null, { timeout: 10000 });
  const circuit = await page.evaluate(() => {
    const game = window.slideDistrict;
    const spawn = game.world.spawnPoint;
    const blockingBuildings = game.world.colliders.filter((collider) =>
      collider.type === 'building'
      && spawn.x >= collider.minX && spawn.x <= collider.maxX
      && spawn.z >= collider.minZ && spawn.z <= collider.maxZ
    ).length;
    const trackObjects=[];
    game.world.trackGroup?.traverse(object=>{if(object.name)trackObjects.push(object.name);});
    return {
      mode: game.mode, track: game.track, city: game.city,
      checkpoints: game.world.trackCheckpoints.length, worldReady: game.world.ready,
      spawn, blockingBuildings, cameraMode: game.cameraMode,
      cityBuildings:trackObjects.includes('night-city-trackside-building-facades'),
      illuminatedWindows:trackObjects.includes('night-city-illuminated-windows'),
      cityTrees:trackObjects.includes('night-city-trackside-tree-canopies'),
      trackRubber:trackObjects.includes('circuit-rubber-deposits'),
    };
  });
  report.track = safeJSON(circuit);
  if (circuit.mode !== 'campaign' || circuit.track !== 'paris-ring' || circuit.checkpoints < 5 || !circuit.worldReady || circuit.blockingBuildings > 0 || circuit.cameraMode !== 0 || !circuit.cityBuildings || !circuit.illuminatedWindows || !circuit.cityTrees || !circuit.trackRubber) {
    throw new Error('Le circuit sélectionné ne s’est pas initialisé : ' + JSON.stringify(circuit));
  }
  report.journeys.push({ name: 'Campagne · Paris Ring', status: 'passed', observed: 'Circuit procédural chargé avec '+circuit.checkpoints+' portiques de secteur.' });
  await screenshot('campaign-track', 42);

  await returnToRaceMenu();
  await page.locator('#mode-select').selectOption('drift');
  await page.locator('#track-select').selectOption('ebisu-east');
  await clickStartGame();
  await page.waitForFunction(() => {
    const game=window.slideDistrict;
    return game?.started && game.mode==='drift' && game.track==='ebisu-east'
      && game.world?.mode==='circuit' && game.world?.ready
      && (game.world?.trackCheckpoints?.length??0)>=5;
  },null,{timeout:30000});
  const driftArena=await page.evaluate(()=>{
    const game=window.slideDistrict,world=game.world,spawn=world.spawnPoint,curve=world.trackCurve;
    let nearest=Infinity;
    for(let i=0;i<=700;i++){
      const point=curve.getPointAt(i/700);
      nearest=Math.min(nearest,Math.hypot(point.x-spawn.x,point.z-spawn.z));
    }
    const chunkKey=Math.round(spawn.x/120)+','+Math.round(spawn.z/120);
    const names=world.trackGroup.children.map(object=>object.name);
    return {started:game.started,mode:game.mode,track:game.track,city:world.city,worldMode:world.mode,
      checkpoints:world.trackCheckpoints.length,trackLength:curve.getLength(),spawn,nearestTrackDistance:nearest,
      reservedStartChunk:world.trackCorridorChunks.has(chunkKey),tracksideReflectors:names.includes('mountain-road-red-white-reflectors'),
      pitBuilding:names.includes('night-race-pit-garage-building'),shoulders:names.includes('circuit-track-shoulders'),
      rubber:names.includes('circuit-rubber-deposits'),gravelRunoff:names.includes('circuit-gravel-runoff'),
      armcoPosts:names.includes('circuit-guardrail-support-posts')};
  });
  report.driftArena=safeJSON(driftArena);
  if(!driftArena.started||driftArena.mode!=='drift'||driftArena.track!=='ebisu-east'||driftArena.city!=='forest'||driftArena.worldMode!=='circuit'||driftArena.checkpoints<5||driftArena.trackLength<2020||driftArena.trackLength>2100||driftArena.nearestTrackDistance>3||!driftArena.reservedStartChunk||!driftArena.tracksideReflectors||!driftArena.pitBuilding||!driftArena.shoulders||!driftArena.rubber||!driftArena.gravelRunoff||!driftArena.armcoPosts){
    throw new Error('Drift Arena incomplet : '+JSON.stringify(driftArena));
  }
  report.journeys.push({name:'Drift Arena · Ebisu East',status:'passed',observed:'Épaules asphaltées, traces de gomme, pièges à graviers et glissières Armco à trois lisses.'});
  await screenshot('drift-arena',42);


  await returnToRaceMenu();
  await page.locator('#mode-select').selectOption('race');
  await page.locator('#track-select').selectOption('le-mans-24h');
  await clickStartGame();
  await page.waitForFunction(() => {
    const game=window.slideDistrict;
    return game?.started&&game.mode==='race'&&game.track==='le-mans-24h'&&game.world?.ready
      &&game.world?.trackCurve&&game.world?.trackGroup;
  },null,{timeout:45000});
  const leMans=await page.evaluate(()=>{
    const game=window.slideDistrict,world=game.world,curve=world.trackCurve,spawn=world.spawnPoint;
    let nearest=Infinity;
    for(let i=0;i<=1200;i++){const p=curve.getPointAt(i/1200);nearest=Math.min(nearest,Math.hypot(p.x-spawn.x,p.z-spawn.z));}
    const objects=[];world.trackGroup.traverse(object=>{if(object.name)objects.push(object.name);});
    const urbanChunkNames=[...world.chunks.values()].filter(chunk=>/city-sector-/.test(chunk.group.name)).length;
    const urbanBuildings=[...world.chunks.values()].reduce((sum,chunk)=>{
      let found=0;chunk.group.traverse(object=>{if(object.name.includes('city-building')||object.name.includes('city-facade'))found++;});
      return sum+found;
    },0);
    return {started:game.started,mode:game.mode,track:game.track,city:game.city,worldMode:world.mode,
      curveLength:curve.getLength(),spawn,nearestTrackDistance:nearest,checkpoints:world.trackCheckpoints.length,
      urbanChunkNames,urbanBuildings,terrainChunks:[...world.chunks.values()].filter(chunk=>chunk.group.name.startsWith('circuit-land-sector-')).length,
      pitBuilding:objects.includes('le-mans-pit-complex'),grandstand:objects.includes('le-mans-grandstand'),
      bridge:objects.includes('le-mans-dunlop-footbridge'),kerbs:objects.includes('le-mans-red-kerb-slabs'),
      fence:objects.includes('le-mans-high-safety-fence-mesh'),runoff:objects.includes('le-mans-gravel-runoff'),
      shoulders:objects.includes('circuit-track-shoulders'),rubber:objects.includes('circuit-rubber-deposits'),
      marshalPosts:objects.filter(name=>name==='le-mans-marshal-post').length};
  });
  report.leMans=safeJSON(leMans);
  if(!leMans.started||leMans.mode!=='race'||leMans.track!=='le-mans-24h'||leMans.city!=='lemans'
    ||leMans.worldMode!=='circuit'||leMans.curveLength<13620||leMans.curveLength>13632
    ||leMans.nearestTrackDistance>2||leMans.checkpoints!==9||leMans.urbanChunkNames!==0||leMans.urbanBuildings!==0
    ||leMans.terrainChunks===0||!leMans.pitBuilding||!leMans.grandstand||!leMans.bridge||!leMans.kerbs||!leMans.fence||!leMans.runoff||!leMans.shoulders||!leMans.rubber||leMans.marshalPosts<8){
    throw new Error('Circuit du Mans incomplet : '+JSON.stringify(leMans));
  }
  report.journeys.push({name:'Le Mans · Circuit des 24 Heures',status:'passed',
    observed:Math.round(leMans.curveLength)+' m · départ sur spline · 9 secteurs · terrain rural sans ville · paddock, tribunes, Dunlop, vibreurs, clôtures et dégagements.'});
  await screenshot('le-mans-24h',44);

  const dayTrackCases=[
    {id:'newyork-midtown-day',city:'newyork',label:'New York · Midtown'},
    {id:'barcelona-seafront-day',city:'barcelona',label:'Barcelone · Seafront'},
    {id:'rome-historic-day',city:'rome',label:'Rome · Centro Storico'},
    {id:'sydney-harbour-day',city:'sydney',label:'Sydney · Harbour'},
    {id:'london-west-end-day',city:'london',label:'Londres · West End'},
    {id:'seoul-gangnam-day',city:'seoul',label:'Séoul · Gangnam'},
    {id:'dubai-marina-day',city:'dubai',label:'Dubaï · Marina'},
    {id:'alpine-lakeside-day',city:'alps',label:'Alpine Lakeside'},
  ];
  report.dayCircuits=[];
  for(const item of dayTrackCases){
    await returnToRaceMenu();
    await page.locator('#mode-select').selectOption('freestyle');
    await page.locator('#track-select').selectOption(item.id);
    const selectedTime=await page.locator('#time-select').inputValue();
    if(selectedTime!=='day')throw new Error('Le circuit de jour ne sélectionne pas le mode Jour : '+item.id+' / '+selectedTime);
    await clickStartGame();
    await page.waitForFunction((id)=> {
      const game=window.slideDistrict,world=game?.world;
      return game?.started&&game.mode==='freestyle'&&game.track===id&&world?.ready
        &&world?.trackCurve&&world?.trackGroup&&(world.trackCheckpoints?.length??0)>=5;
    },item.id,{timeout:45000});
    const dayAudit=await page.evaluate(()=>{
      const game=window.slideDistrict,world=game.world,curve=world.trackCurve,spawn=world.spawnPoint;
      let nearest=Infinity;
      for(let i=0;i<=500;i++){
        const point=curve.getPointAt(i/500);
        nearest=Math.min(nearest,Math.hypot(point.x-spawn.x,point.z-spawn.z));
      }
      return {track:game.track,city:game.city,mode:game.mode,worldMode:world.mode,worldReady:world.ready,
        checkpoints:world.trackCheckpoints.length,trackLength:curve.getLength(),spawn,nearestTrackDistance:nearest,
        time:game.time,timeMode:document.querySelector('#time-select')?.value,
        chunks:world.chunks.size,buildings:[...world.chunks.values()].reduce((sum,chunk)=>{
          let count=0;chunk.group.traverse(object=>{if(object.isMesh&&/city-building|city-facade/.test(object.name))count++;});
          return sum+count;
        },0)};
    });
    const pass=dayAudit.track===item.id&&dayAudit.city===item.city&&dayAudit.mode==='freestyle'
      &&dayAudit.worldMode==='circuit'&&dayAudit.worldReady&&dayAudit.checkpoints>=5
      &&dayAudit.nearestTrackDistance<3&&dayAudit.timeMode==='day'&&dayAudit.time>=12&&dayAudit.time<=15
      &&dayAudit.chunks>0;
    report.dayCircuits.push({...item,...safeJSON(dayAudit),status:pass?'passed':'failed'});
    if(!pass)throw new Error('Circuit de jour incomplet : '+JSON.stringify({...item,...dayAudit}));
    report.journeys.push({name:'Circuit de jour · '+item.label,status:'passed',
      observed:dayAudit.checkpoints+' secteurs · '+Math.round(dayAudit.trackLength)+' m · départ sur le tracé · '+dayAudit.buildings+' maillages de façade · '+dayAudit.timeMode+'.'});
    if(item.id==='newyork-midtown-day'||item.id==='alpine-lakeside-day')await screenshot(item.id,40);
  }

  await returnToRaceMenu();
  await page.locator('#mode-select').selectOption('openworld');
  await clickStartGame();
  await page.waitForFunction(() => {
    const game = window.slideDistrict;
    return game?.started && game.mode === 'openworld' && game.city === 'tokyo'
      && game.world?.mode === 'free' && game.world?.ready
      && game.traffic && !game.traffic.disposed && game.traffic.cars?.length > 0;
  }, null, { timeout: 45000 });
  const openWorld = await page.evaluate(() => ({
    started: window.slideDistrict.started,
    mode: window.slideDistrict.mode,
    city: window.slideDistrict.city,
    track: window.slideDistrict.track,
    worldMode: window.slideDistrict.world.mode,
    worldReady: window.slideDistrict.world.ready,
    trafficCars: window.slideDistrict.traffic.cars.length,
  }));
  report.openWorld = safeJSON(openWorld);
  if (!openWorld.started || openWorld.mode !== 'openworld' || openWorld.city !== 'tokyo'
      || openWorld.worldMode !== 'free' || openWorld.trafficCars < 1) {
    throw new Error('Open World incomplet : ' + JSON.stringify(openWorld));
  }
  report.journeys.push({ name: 'Open World · trafic IA', status: 'passed', observed: openWorld.trafficCars + ' véhicules IA actifs dans Tokyo.' });

  const additionalCities=[
    {id:'newyork',label:'New York · Midtown'},
    {id:'barcelona',label:'Barcelone · Eixample'},
    {id:'rome',label:'Rome · Centre historique'},
    {id:'sydney',label:'Sydney · Harbour'},
  ];
  report.freeRoamCities=[];
  for(const item of additionalCities){
    await returnToRaceMenu();
    await page.locator('#mode-select').selectOption('openworld');
    await page.locator('#city-select').selectOption(item.id);
    await clickStartGame();
    await page.waitForFunction((id)=>{
      const game=window.slideDistrict;
      return game?.started&&game.mode==='openworld'&&game.city===id&&game.world?.mode==='free'
        &&game.world?.ready&&game.traffic&&!game.traffic.disposed&&(game.traffic.cars?.length??0)>0;
    },item.id,{timeout:45000});
    const cityAudit=await page.evaluate(()=>{
      const game=window.slideDistrict,world=game.world;
      let buildings=0,landmarks=[];
      for(const chunk of world.chunks.values())chunk.group.traverse(object=>{
        if(object.isMesh&&/city-building|city-facade/.test(object.name))buildings++;
        if(object.name&&/(newyork-midtown-stepped-glass-tower|barcelona-modernist-market-hall|rome-colosseum-style-stone-arena|sydney-harbour-steel-arch-bridge)/.test(object.name))landmarks.push(object.name);
      });
      return {city:game.city,mode:game.mode,worldMode:world.mode,worldReady:world.ready,
        trafficCars:game.traffic?.cars?.length??0,chunks:world.chunks.size,buildings,landmarks:[...new Set(landmarks)]};
    });
    const pass=cityAudit.city===item.id&&cityAudit.mode==='openworld'&&cityAudit.worldMode==='free'
      &&cityAudit.worldReady&&cityAudit.trafficCars>0&&cityAudit.chunks>0;
    report.freeRoamCities.push({...item,...safeJSON(cityAudit),status:pass?'passed':'failed'});
    if(!pass)throw new Error('Exploration libre incomplète : '+JSON.stringify({...item,...cityAudit}));
    report.journeys.push({name:'Exploration libre · '+item.label,status:'passed',
      observed:cityAudit.trafficCars+' véhicules IA · '+cityAudit.chunks+' secteurs urbains · '+cityAudit.buildings+' maillages de façade.'});
    if(item.id==='newyork'||item.id==='rome')await screenshot('free-roam-'+item.id,40);
  }

  await returnToRaceMenu();
  await page.locator('#mode-select').selectOption('highway');
  await clickStartGame();
  await page.waitForFunction(() => {
    const game = window.slideDistrict;
    return game?.started && game.mode === 'highway' && game.city === 'tokyo'
      && game.track === 'tokyo-expressway' && game.world?.mode === 'circuit' && game.world?.ready
      && game.traffic && !game.traffic.disposed && game.traffic.cars?.length > 0;
  }, null, { timeout: 45000 });
  const highway = await page.evaluate(() => ({
    started: window.slideDistrict.started,
    mode: window.slideDistrict.mode,
    track: window.slideDistrict.track,
    worldMode: window.slideDistrict.world.mode,
    trafficCars: window.slideDistrict.traffic.cars.length,
  }));
  report.highway = safeJSON(highway);
  if (!highway.started || highway.mode !== 'highway' || highway.track !== 'tokyo-expressway'
      || highway.worldMode !== 'circuit' || highway.trafficCars < 1) {
    throw new Error('Highway incomplet : ' + JSON.stringify(highway));
  }
  report.journeys.push({ name: 'Highway · trafic IA', status: 'passed', observed: highway.trafficCars + ' véhicules IA actifs sur Tokyo Expressway.' });


  if (pageErrors.length) throw new Error('Erreurs JavaScript non gérées : ' + pageErrors.join(' | '));
  await writeFile(artifactDir + '/browser-report.json', JSON.stringify(safeJSON(report), null, 2));
  console.log('BROWSER_QA_REPORT=' + JSON.stringify(safeJSON(report)));
  console.log('BROWSER_QA_STATUS=PASS');
} catch (error) {
  report.failure = error?.stack || error?.message || String(error);
  try {
    if (page) {
      await screenshot('failure', 25);
      report.failureState = await page.evaluate(() => {
        const game = window.slideDistrict;
        return game ? {
          started: game.started,
          mode: game.mode,
          city: game.city,
          track: game.track,
          paused: game.paused,
          running: game.running,
          loadingStart: game.loadingStart,
          trafficPresent: Boolean(game.traffic),
          trafficDisposed: game.traffic?.disposed ?? null,
          trafficCars: game.traffic?.cars?.length ?? null,
          trafficMax: game.traffic?.max ?? null,
          worldMode: game.world?.mode ?? null,
          input: game.input,
          keys: [...(game.keys ?? [])],
          state: game.state ? {
            x: game.state.x, z: game.state.z, speed: game.state.speed,
            forwardSpeed: game.state.forwardSpeed, gear: game.state.gear,
            reverseActive: game.state.reverseActive,
            lastCollision: game.state.lastCollision,
          } : null,
          worldType: game.world?.constructor?.name ?? null,
          worldReady: game.world?.ready ?? false,
          usingFallback: game.world?.usingFallback ?? false,
          loadedModels: game.world?.loadedModels ?? null,
          failedLayers: [...(game.world?.failedLayers?.entries?.() ?? [])],
          diagnostics: game.diagnostics?.summary ?? null,
          stages: [...(game.diagnostics?.entries?.values?.() ?? [])],
        } : null;
      }).catch(() => null);
    }
  } catch {}
  await writeFile(artifactDir + '/browser-report.json', JSON.stringify(safeJSON(report), null, 2));
  console.error('BROWSER_QA_REPORT=' + JSON.stringify(safeJSON(report)));
  console.error(report.failure);
  process.exitCode = 1;
} finally {
  if (browserGuard) clearTimeout(browserGuard);
  await browser?.close().catch(() => {});
  if (server && !server.killed) server.kill('SIGTERM');
}
