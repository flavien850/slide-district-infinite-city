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
const imageResponses = [];
const report = {
  test: 'NIGHT FOR DRIFT · Chromium gameplay smoke test',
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
  // Starting a scene can synchronously hide/disable this control while WebGL and
  // streamed city layers begin loading. Dispatch the real DOM click directly so
  // Playwright does not wait for a post-click stability poll on a transitioning panel.
  const dispatched=await page.evaluate(()=>{
    const button=document.querySelector('#start-game');
    const game=window.slideDistrict;
    if(!button||button.disabled||!game||game.loadingStart||game.started)return false;
    button.click();
    return true;
  });
  if(!dispatched)throw new Error('Le bouton DÉMARRER n’était plus disponible au moment du clic.');
  await page.waitForFunction(()=>{
    const game=window.slideDistrict;
    return Boolean(game?.loadingStart||game?.started);
  },null,{timeout:10000});
}

async function assertPauseDialogVisible(context) {
  const state = await page.evaluate(() => {
    const dialog = document.querySelector('#pause');
    if (!dialog) return { exists: false, hidden: true, visibility: 'missing' };
    const style = getComputedStyle(dialog);
    return {
      exists: true,
      hidden: dialog.classList.contains('hidden'),
      visibility: style.visibility,
      display: style.display
    };
  });
  if (!state.exists || state.hidden || state.visibility === 'hidden' || state.display === 'none') {
    throw new Error('Le dialogue Pause ne s’est pas affiché (' + context + ') : ' + JSON.stringify(state));
  }
  return state;
}

async function returnToRaceMenu() {
  await page.waitForTimeout(700);
  const pauseTarget = await page.evaluate(() => {
    const button=document.querySelector('#pause-open');
    if(!button)return {exists:false,topmost:false,visible:false};
    const rect=button.getBoundingClientRect(),style=getComputedStyle(button);
    const target=rect.width>0&&rect.height>0
      ? document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2) : null;
    return {
      exists:true,
      visible:rect.width>0&&rect.height>0&&style.display!=='none'&&style.visibility!=='hidden',
      topmost:target===button||button.contains(target),
      display:style.display,visibility:style.visibility,opacity:style.opacity
    };
  });
  if (!pauseTarget.exists || !pauseTarget.visible || !pauseTarget.topmost) {
    throw new Error('Le bouton Pause est absent, masqué ou recouvert : ' + JSON.stringify(pauseTarget));
  }
  const pauseClicked=await page.evaluate(() => {
    const button=document.querySelector('#pause-open');
    if(!button)return false;
    button.click();
    return true;
  });
  if(!pauseClicked)throw new Error('Le bouton Pause a disparu avant son clic DOM.');
  await assertPauseDialogVisible('retour au menu de course');
  const backMenu = page.locator('#back-menu');
  await page.waitForFunction(() => {
    const button=document.querySelector('#back-menu');
    const rect=button?.getBoundingClientRect();
    return button&&!button.disabled&&rect?.width>0&&rect?.height>0&&getComputedStyle(button).visibility!=='hidden';
  },null,{timeout:8000});
  await page.waitForTimeout(420);
  await backMenu.click({timeout:15000,force:true});
  await page.waitForFunction(() => !document.querySelector('#main-menu')?.classList.contains('hidden')
    && document.querySelector('#main-menu')?.classList.contains('is-home')
    && !document.querySelector('#menu-home-panel')?.classList.contains('hidden'), null, { timeout: 5000 });
  await page.locator('#main-menu #nfd-home-hotspot-play').click();
  await page.waitForFunction(()=>!document.querySelector('#menu-session-panel')?.classList.contains('hidden'),null,{timeout:5000});
  await page.waitForSelector('#menu-car-preview-canvas',{state:'visible',timeout:15000});
  await page.waitForFunction(()=>{
    const preview=window.slideDistrict?.menuCarPreview;
    const rect=document.querySelector('#menu-car-preview-canvas')?.getBoundingClientRect();
    return preview&&preview.renderedFrames>=2&&preview.lastWidth>=100&&preview.lastHeight>=60
      &&rect?.width>=100&&rect?.height>=60;
  },null,{timeout:20000});
  report.journeys.push({name:'Showroom 3D · canvas visible dans le panneau Course',status:'passed',
    observed:'Le showroom 3D retrouve son canvas visible après le clic Jouer.'});
  await page.waitForSelector('#start-game', { state: 'visible', timeout: 5000 });
  report.journeys.push({ name: 'Retour au menu et panneau Race', status: 'passed', observed: 'La session est arrêtée, le HUD est masqué ; l’accueil puis le panneau Race redeviennent accessibles.' });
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
  // Give the isolated QA profile enough credits to test both locked GLB cars.
  // This storage seed exists only in Chromium's fresh context; player economy is untouched.
  await page.addInitScript(() => {
    localStorage.setItem('slide-district-career-v1', JSON.stringify({ version: 4, credits: 60000, ownedCars: ['sports'] }));
  });
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(20000);
  page.on('response',(response)=>{
    const url=response.url();
    if(/nfd-home-(?:top|bottom)\.avif/.test(url))imageResponses.push({url,status:response.status(),contentType:response.headers()['content-type']??''});
  });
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
  await page.waitForFunction(() => {
    const menu=document.querySelector('#main-menu');
    const home=document.querySelector('#menu-home-panel');
    const board=document.querySelector('#nfd-home-artboard');
    const images=[...(board?.querySelectorAll('img')??[])];
    return menu?.classList.contains('is-home')
      && home && !home.classList.contains('hidden')
      && board && getComputedStyle(board).display!=='none'
      && images.length===2 && images.every(image=>image.complete&&image.naturalWidth>=800&&image.naturalHeight>=220);
  },null,{timeout:15000});
  await page.waitForTimeout(450);
  const homeReference=await page.evaluate(()=>{
    const board=document.querySelector('#nfd-home-artboard');
    const box=board?.getBoundingClientRect();
    const images=[...(board?.querySelectorAll('img')??[])].map(image=>({
      source:image.getAttribute('src')??'',complete:image.complete,width:image.naturalWidth,height:image.naturalHeight
    }));
    const hotspots=[...(board?.querySelectorAll('button.nfd-home-artboard-hotspot')??[])];
    return {
      homeActive:document.querySelector('#main-menu')?.classList.contains('is-home')??false,
      boardVisible:!!board&&getComputedStyle(board).display!=='none',
      board:box?{width:box.width,height:box.height,ratio:box.width/Math.max(1,box.height)}:null,
      images,loadedImages:images.filter(image=>image.complete&&image.width>=800&&image.height>=220).length,
      hotspotCount:hotspots.length,labelledHotspots:hotspots.every(button=>(button.getAttribute('aria-label')??'').trim().length>0),
      playVisible:(()=>{const rect=document.querySelector('#nfd-home-hotspot-play')?.getBoundingClientRect();return !!rect&&rect.width>0&&rect.height>0;})()
    };
  });
  report.homeReference=homeReference;
  report.homeImageResponses=imageResponses;
  if(!homeReference.homeActive||!homeReference.boardVisible||!homeReference.board
    ||homeReference.board.width<700||homeReference.board.height<380
    ||homeReference.board.ratio<1.65||homeReference.board.ratio>1.9
    ||homeReference.images.length!==2||homeReference.loadedImages!==2
    ||imageResponses.length!==2||imageResponses.some(image=>image.status!==200||!image.contentType.includes('image/avif'))
    ||homeReference.hotspotCount<18||!homeReference.labelledHotspots||!homeReference.playVisible){
    throw new Error('La planche de référence NIGHT FOR DRIFT ou ses zones interactives ne sont pas prêtes : '+JSON.stringify(homeReference));
  }
  await screenshot('menu-home',44);
  report.journeys.push({name:'Accueil desktop · planche de référence exacte et zones interactives',status:'passed',
    observed:'Planche '+Math.round(homeReference.board.width)+'×'+Math.round(homeReference.board.height)+' · 2 images chargées · '+homeReference.hotspotCount+' zones accessibles.'});
  await page.locator('#main-menu #nfd-home-hotspot-play').click();
  await page.waitForFunction(()=>!document.querySelector('#menu-session-panel')?.classList.contains('hidden'),null,{timeout:5000});
  const menuCategories=['race','cars','tuning','paint','fast-race'];
  for(const category of menuCategories){
    await page.locator('#main-menu .menu-nav-btn[data-menu-tab="'+category+'"]').click();
    // Wait for the selected category to be committed to the flex layout.
    // The browser may deliver the click and its next animation frame separately.
    await page.waitForFunction((name)=>{
      const buttons=[...document.querySelectorAll('#main-menu .menu-nav-btn[data-menu-tab]')];
      const visible=buttons.filter(button=>{
        const rect=button.getBoundingClientRect();
        return getComputedStyle(button).display!=='none'&&rect.width>0&&rect.height>0;
      });
      const active=visible.find(button=>button.classList.contains('is-active'));
      return visible.length===5&&active?.dataset.menuTab===name;
    },category,{timeout:4000});
    const carousel=await page.evaluate(()=>{
      const buttons=[...document.querySelectorAll('#main-menu .menu-nav-btn[data-menu-tab]')];
      const visible=buttons.filter(button=>{
        const rect=button.getBoundingClientRect();
        return getComputedStyle(button).display!=='none'&&rect.width>0&&rect.height>0;
      }).sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left);
      const active=visible.find(button=>button.classList.contains('is-active'));
      return {visible:visible.length,activeTab:active?.dataset.menuTab??null,
        ordered:[...visible].sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left).map(button=>button.dataset.menuTab)};
    });
    if(carousel.visible!==5||carousel.activeTab!==category){
      throw new Error('La catégorie active du menu ne correspond pas au panneau : '+category+' : '+JSON.stringify(carousel));
    }
  }
  report.journeys.push({name:'Navigation du menu · catégorie active stable',status:'passed',
    observed:'Les cinq catégories restent à la même place et le panneau actif suit la sélection.'});
  await page.setViewportSize({width:375,height:812});
  const mobileNavState=()=>page.evaluate(()=>{
    const buttons=[...document.querySelectorAll('#main-menu .menu-nav-btn[data-menu-tab]')];
    return buttons.map(button=>{
      const rect=button.getBoundingClientRect(),style=getComputedStyle(button);
      return {tab:button.dataset.menuTab,display:style.display,visibility:style.visibility,opacity:style.opacity,
        left:Math.round(rect.left),right:Math.round(rect.right),top:Math.round(rect.top),bottom:Math.round(rect.bottom),
        width:Math.round(rect.width),height:Math.round(rect.height),active:button.classList.contains('is-active')};
    });
  });
  const mobileNavReady=await page.waitForFunction(()=>{
    const buttons=[...document.querySelectorAll('#main-menu .menu-nav-btn[data-menu-tab]')];
    const visible=buttons.filter(button=>{
      const rect=button.getBoundingClientRect(),style=getComputedStyle(button);
      return style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)>0&&rect.width>0&&rect.height>0;
    });
    const active=visible.find(button=>button.classList.contains('is-active'));
    return visible.length===5&&Boolean(active)
      &&visible.every(button=>{
        const rect=button.getBoundingClientRect();
        return rect.left>=0&&rect.right<=innerWidth&&rect.top<innerHeight&&rect.bottom>0&&rect.width>=38;
      });
  },null,{timeout:8000}).catch(async error=>{
    const metrics=await mobileNavState();
    report.mobileNavFailure=metrics;
    throw new Error('Navigation mobile incomplète à 375 px : '+JSON.stringify(metrics)+' · '+error.message);
  });
  const mobileCarousel=await page.evaluate(()=>{
    const buttons=[...document.querySelectorAll('#main-menu .menu-nav-btn[data-menu-tab]')];
    const visible=buttons.filter(button=>{
      const rect=button.getBoundingClientRect();
      return getComputedStyle(button).display!=='none'&&rect.width>0&&rect.height>0;
    }).sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left);
    const active=visible.find(button=>button.classList.contains('is-active'));
    return {visible:visible.length,activeTab:active?.dataset.menuTab??null,
      inside:visible.every(button=>{const rect=button.getBoundingClientRect();return rect.left>=0&&rect.right<=innerWidth&&rect.width>=38;})};
  });
  if(mobileCarousel.visible!==5||!mobileCarousel.inside){
    throw new Error('La navigation mobile ne tient pas sur une ligne : '+JSON.stringify(mobileCarousel));
  }
  report.journeys.push({name:'Navigation mobile · cinq onglets visibles',status:'passed',observed:'5 onglets visibles sans débordement à 375 px.'});
  await page.locator('#main-menu .menu-top-action[data-menu-tab="home"]').click();
  const mobileHome=await page.evaluate(()=>{
    const board=document.querySelector('#nfd-home-artboard');
    const hero=document.querySelector('#menu-home-panel .nfd-home-hero');
    const shortcuts=document.querySelector('#menu-home-panel .nfd-home-mobile-shortcuts');
    const rect=shortcuts?.getBoundingClientRect();
    const buttons=[...(shortcuts?.querySelectorAll('button')??[])];
    return {active:document.querySelector('#main-menu')?.classList.contains('is-home')??false,
      referenceHidden:!board||getComputedStyle(board).display==='none',
      responsiveHeroVisible:!!hero&&hero.getBoundingClientRect().width>0,
      shortcutDisplay:shortcuts?getComputedStyle(shortcuts).display:'missing',
      shortcutCount:buttons.length,
      buttonsInside:buttons.every(button=>{const box=button.getBoundingClientRect();return box.width>0&&box.left>=0&&box.right<=innerWidth;}),
      homeHeight:document.querySelector('#menu-home-panel')?.getBoundingClientRect().height??0};
  });
  report.mobileHome=mobileHome;
  if(!mobileHome.active||!mobileHome.referenceHidden||!mobileHome.responsiveHeroVisible||mobileHome.shortcutDisplay==='none'||mobileHome.shortcutCount!==7
    ||!mobileHome.buttonsInside||mobileHome.homeHeight<500){
    throw new Error('L’accueil mobile ne présente pas ses raccourcis lisibles : '+JSON.stringify(mobileHome));
  }
  report.journeys.push({name:'Accueil mobile · raccourcis lisibles et empilés',status:'passed',
    observed:mobileHome.shortcutCount+' raccourcis visibles à 375 px, sans débordement horizontal.'});
  await page.locator('#main-menu .nfd-home-primary').click();
  await page.setViewportSize({width:960,height:540});
  await page.waitForTimeout(120);
  await page.locator('#main-menu .menu-nav-btn[data-menu-tab="cars"]').click();
  await page.waitForFunction(()=>document.querySelectorAll('#car-collection-grid [data-car-pick]').length===12,null,{timeout:5000});
  const collection=await page.evaluate(()=>({
    count:document.querySelectorAll('#car-collection-grid [data-car-pick]').length,
    active:document.querySelector('#car-collection-grid .is-selected')?.dataset.carPick??null,
    cards:[...document.querySelectorAll('#car-collection-grid [data-car-pick]')].every(card=>card.querySelector('.car-collection-art')&&card.querySelector('.car-collection-price')&&card.querySelector('.car-collection-stats'))
  }));
  report.carCollection=collection;
  if(collection.count!==12||collection.active!=='sports'||!collection.cards)throw new Error('La collection visuelle des voitures est incomplète : '+JSON.stringify(collection));
  report.journeys.push({name:'Collection voitures · douze fiches visuelles et prix',status:'passed',observed:'12 fiches voiture, silhouettes, puissances, transmission et statut de propriété.'});
  await page.locator('#main-menu .menu-nav-btn[data-menu-tab="race"]').click();
  await page.locator('[data-track-filter="endurance"]').click();
  await page.waitForFunction(()=>document.querySelectorAll('#track-card-grid [data-track-pick]').length>0,null,{timeout:5000});
  await page.locator('[data-track-pick="le-mans-24h"]').click();
  await page.waitForFunction(()=>document.querySelector('#track-select')?.value==='le-mans-24h',null,{timeout:5000});
  await page.locator('#track-preview-canvas').scrollIntoViewIfNeeded();
  const routePreview=await page.evaluate(()=>{
    const canvas=document.querySelector('#track-preview-canvas'),rect=canvas?.getBoundingClientRect();
    return {selected:document.querySelector('#track-select')?.value??null,
      name:document.querySelector('#track-preview-name')?.textContent??'',
      code:document.querySelector('#track-preview-code')?.textContent??'',
      length:document.querySelector('#track-preview-length')?.textContent??'',
      cards:document.querySelectorAll('#track-card-grid [data-track-pick]').length,
      canvasWidth:rect?.width??0,canvasHeight:rect?.height??0};
  });
  report.routeBrowser=routePreview;
  if(routePreview.selected!=='le-mans-24h'||!routePreview.name.includes('LE MANS')||routePreview.cards<1||routePreview.canvasWidth<100||routePreview.canvasHeight<50){
    throw new Error('La bibliothèque visuelle de circuits ne synchronise pas la sélection : '+JSON.stringify(routePreview));
  }
  report.journeys.push({name:'Bibliothèque de circuits · carte et sélection visuelle',status:'passed',
    observed:routePreview.name+' · '+routePreview.length+' · '+routePreview.cards+' circuit(s) dans le filtre endurance.'});

  await page.locator('#main-menu .menu-nav-btn[data-menu-tab="race"]').click();
  await page.locator('#menu-session-panel .game-mode-grid [data-mode-pick="openworld"]').click();
  await page.waitForFunction(()=>!document.querySelector('#city-browser')?.classList.contains('hidden'),null,{timeout:5000});
  await page.locator('[data-city-pick="seoul"]').click();
  await page.waitForFunction(()=>document.querySelector('#city-select')?.value==='seoul',null,{timeout:5000});
  const cityPreview=await page.evaluate(()=>{
    const canvas=document.querySelector('#city-preview-canvas'),rect=canvas?.getBoundingClientRect();
    return {selected:document.querySelector('#city-select')?.value??null,name:document.querySelector('#city-preview-name')?.textContent??'',
      code:document.querySelector('#city-preview-code')?.textContent??'',cards:document.querySelectorAll('#city-card-grid [data-city-pick]').length,width:rect?.width??0,height:rect?.height??0};
  });
  report.cityBrowser=cityPreview;
  if(cityPreview.selected!=='seoul'||!cityPreview.name.includes('SEOUL')||cityPreview.cards!==12||cityPreview.width<100||cityPreview.height<50)throw new Error('La sélection visuelle des villes ne fonctionne pas : '+JSON.stringify(cityPreview));
  report.journeys.push({name:'Free Roam · sélection des villes avec aperçu skyline',status:'passed',observed:cityPreview.name+' · '+cityPreview.cards+' destinations · aperçu '+Math.round(cityPreview.width)+'×'+Math.round(cityPreview.height)+'.'});
  await page.locator('#menu-session-panel .game-mode-grid [data-mode-pick="freestyle"]').click();
  await page.waitForFunction(()=>document.querySelector('#city-browser')?.classList.contains('hidden'),null,{timeout:5000});

  await page.locator('#main-menu .menu-nav-btn[data-menu-tab="tuning"]').click();
  const tuning=await page.evaluate(()=>({
    name:document.querySelector('#tuning-car-name')?.textContent??'',
    power:document.querySelector('#tuning-car-power')?.textContent??'',
    torque:document.querySelector('#tuning-car-torque')?.textContent??'',
    tier:document.querySelector('#tuning-car-tier')?.textContent??'',
    fill:document.querySelector('#tuning-power-fill')?.style.width??''
  }));
  report.tuningPanel=tuning;
  if(!tuning.name||!tuning.power.includes('CH')||!tuning.torque.includes('NM')||!tuning.tier||!tuning.fill){
    throw new Error('Le résumé tuning n’est pas synchronisé avec le châssis : '+JSON.stringify(tuning));
  }
  report.journeys.push({name:'Tuning · statistiques dynamiques du châssis',status:'passed',observed:tuning.name+' · '+tuning.power+' · '+tuning.torque+' · kit '+tuning.tier+'.'});
  await page.locator('#main-menu .menu-nav-btn[data-menu-tab="paint"]').click();
  await page.locator('#paint-select').fill('#ad33cc');
  await page.waitForFunction(()=>document.querySelector('#paint-live-hex')?.textContent==='#AD33CC',null,{timeout:5000});
  const paint=await page.evaluate(()=>({hex:document.querySelector('#paint-live-hex')?.textContent??'',name:document.querySelector('#paint-live-name')?.textContent??'',color:document.querySelector('#paint-live-chip')?.style.backgroundColor??''}));
  report.paintPanel=paint;
  if(paint.hex!=='#AD33CC'||!paint.name.includes('PERSONNALISÉE'))throw new Error('Le panneau peinture ne reflète pas la couleur appliquée : '+JSON.stringify(paint));
  report.journeys.push({name:'Paint · aperçu de couleur synchronisé',status:'passed',observed:paint.name+' · '+paint.hex+'.'});
  await page.locator('#paint-select').fill('#16b9c9');
  await page.locator('#main-menu .menu-top-action[data-menu-tab="career"]').click();
  const career=await page.evaluate(()=>({wallet:document.querySelector('#career-credits')?.textContent??'',count:document.querySelector('#career-owned-count')?.textContent??'',cars:document.querySelectorAll('#career-owned-cars .career-owned-car').length}));
  report.careerPanel=career;
  if(!career.wallet.includes('CR')||career.cars<1||!career.count.includes('VOITURES'))throw new Error('Le garage carrière ne liste pas les véhicules possédés : '+JSON.stringify(career));
  report.journeys.push({name:'Career · portefeuille et véhicules possédés',status:'passed',observed:career.wallet+' · '+career.count+'.'});
  await page.locator('#main-menu .menu-nav-btn[data-menu-tab="race"]').click();
  await page.locator('#main-menu .menu-top-action[data-menu-tab="options"]').scrollIntoViewIfNeeded();
  await page.locator('#main-menu .menu-top-action[data-menu-tab="options"]').click({timeout:15000});
  await page.locator('#quality-select').selectOption('high');
  await page.locator('#gearbox-select').selectOption('manual');
  await page.locator('#main-menu .menu-top-action[data-menu-tab="career"]').click();
  await page.waitForFunction(() => !document.querySelector('#menu-panel-career')?.classList.contains('hidden'), null, { timeout: 5000 });
  const careerWallet = (await page.locator('#career-credits').textContent()) || '';
  if (!careerWallet.includes('CR')) throw new Error('Le portefeuille de carrière ne s’affiche pas : ' + careerWallet);
  await page.locator('#main-menu .menu-nav-btn[data-menu-tab="cars"]').click();
  await page.locator('#car-select').selectOption('gt');
  await page.waitForFunction(() => window.slideDistrict?.car?.id === 'gt', null, { timeout: 10000 });
  const menuCarLabel = (await page.locator('#menu-car-name').textContent()) || '';
  if (!menuCarLabel.includes('COUPÉ GT') || !menuCarLabel.includes('MIDNIGHT TOURING')) throw new Error('La fiche voiture du menu ne suit pas la sélection : ' + menuCarLabel);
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

  await page.locator('#car-select').selectOption('blueSports');
  await page.waitForFunction(() => {
    const game=window.slideDistrict;
    return game?.car?.id==='blueSports'&&game.car.imported===true&&game.car.triangleCount>1000;
  },null,{timeout:25000});
  const newPlayerCar=await page.evaluate(()=>{
    const car=window.slideDistrict.car;
    return {id:car.id,imported:car.imported,triangles:car.triangleCount,wheelNodes:car.wheelNodes.length,
      wheelLayout:car.getWheelLayout?.().length??0,virtualWheels:car.wheelNodesAreVirtual};
  });
  report.newPlayerCar=safeJSON(newPlayerCar);
  report.journeys.push({name:'Nouveau véhicule · Night Runner CC0',status:'passed',
    observed:newPlayerCar.triangles.toLocaleString('fr-FR')+' triangles · '+newPlayerCar.wheelNodes+' pivots de roues · modèle GLB local.'});
  await page.locator('#car-select').selectOption('sports');
  await page.waitForFunction(()=>window.slideDistrict?.car?.id==='sports'&&window.slideDistrict.car.imported===true,null,{timeout:20000});

  await page.locator('#main-menu .menu-top-action[data-menu-tab="home"]').click();
  await page.waitForFunction(()=>!document.querySelector('#menu-home-panel')?.classList.contains('hidden'),null,{timeout:5000});
  await page.locator('#menu-home-panel [data-menu-action="garage"]').first().click();
  await page.waitForFunction(() => !document.querySelector('#garage')?.classList.contains('hidden'), null, { timeout: 5000 });
  await page.locator('#garage button[data-close="garage"]').click();
  await page.waitForFunction(() => document.querySelector('#garage')?.classList.contains('hidden'), null, { timeout: 5000 });
  await screenshot('menu', 36);
  // In home mode the navigation bar is intentionally hidden; use the play hotspot on the reference artboard.
  await page.locator('#main-menu #nfd-home-hotspot-play').click();
  await page.waitForFunction(() => !document.querySelector('#menu-session-panel')?.classList.contains('hidden'), null, { timeout: 5000 });
  await page.waitForSelector('#start-game', { state: 'visible', timeout: 5000 });
  await screenshot('race-menu', 36);
  report.journeys.push({ name: 'Menu garage, sélection voiture, carrière et panneau Race', status: 'passed', observed: 'Navigation CARS/RACE/TUNING/PAINT/FAST RACE, sélecteur voiture, garage et solde du pilote contrôlés.' });

  // Validate the circuit shown in the user's current gameplay recording before Tokyo.
  await page.locator('#main-menu .menu-nav-btn[data-menu-tab="fast-race"]').click();
  await page.locator('#quick-track').selectOption('le-mans-24h');
  await page.locator('#fast-race-start').click();
  await page.waitForFunction(() => {
    const game=window.slideDistrict;
    return Boolean(game?.started)&&game.track==='le-mans-24h';
  },null,{timeout:35000});
  await page.waitForTimeout(1400);
  const leMans=await page.evaluate(()=>{
    const game=window.slideDistrict,root=game?.world?.trackGroup;
    const names=[],counts={};
    root?.traverse(object=>{
      if(!object.name)return;
      names.push(object.name);
      if(object.isInstancedMesh)counts[object.name]=object.count;
    });
    const scene=game?.renderer?.renderer?.info?.render;
    return {
      started:game?.started??false,mode:game?.mode??null,track:game?.track??null,
      timeMode:game?.timeMode??null,time:game?.time??null,quality:game?.renderer?.profile?.name??null,
      trackGroup:Boolean(root),names,
      pit: names.includes('le-mans-pit-complex'),
      garageBays:counts['le-mans-open-front-garage-shutters']??0,
      pitGlazing:counts['le-mans-pit-upper-glazing']??0,
      grandstand:names.includes('le-mans-grandstand'),
      trees:counts['le-mans-sarthe-pine-tree-trunks']??0,
      canopyTrees:counts['le-mans-sarthe-pine-tree-canopies']??0,
      grassVerge:names.filter(name=>name.startsWith('le-mans-grass-verge-')).length,
      whiteKerbs:counts['le-mans-white-kerb-slabs']??0,
      redKerbs:counts['le-mans-red-kerb-slabs']??0,
      sparseGenericKerbs:counts['real-circuit-inspired-apex-kerbs']??0,
      carImported:game?.car?.imported??false,
      carTriangles:game?.car?.triangleCount??0,
      fps:game?.renderer?.fps??0,drawCalls:scene?.calls??0,triangles:scene?.triangles??0,
      canvas:{width:document.querySelector('#game')?.clientWidth??0,height:document.querySelector('#game')?.clientHeight??0}
    };
  });
  report.leMans=safeJSON(leMans);
  const missingLeMans=[];
  if(!leMans.started||leMans.track!=='le-mans-24h'||leMans.mode!=='race')missingLeMans.push('session course Le Mans non démarrée');
  if(leMans.timeMode!=='day')missingLeMans.push('pré-réglage jour absent');
  if(!leMans.trackGroup||!leMans.pit||leMans.garageBays<20||leMans.pitGlazing<20)missingLeMans.push('façade de stands ouverte absente');
  if(!leMans.grandstand)missingLeMans.push('tribune absente');
  if(leMans.trees<700||leMans.canopyTrees<1400)missingLeMans.push('forêt à plusieurs rangées du paysage de la Sarthe absente');
  if(leMans.grassVerge!==2)missingLeMans.push('accotements continus absents');
  if(leMans.whiteKerbs<20||leMans.redKerbs<20)missingLeMans.push('vibreurs détaillés absents');
  if(leMans.sparseGenericKerbs!==0)missingLeMans.push('anciens blocs de vibreurs espacés encore présents');
  if(leMans.canvas.width===0||leMans.canvas.height===0)missingLeMans.push('canvas de course invisible');
  if(missingLeMans.length)throw new Error('Contrôle visuel Le Mans incomplet : '+missingLeMans.join(' · ')+' ; '+JSON.stringify(leMans));
  await screenshot('le-mans-day-refonte',36);
  report.journeys.push({name:'Le Mans · garages ouverts, tribune, paysage rural et vibreurs détaillés',status:'passed',
    observed:leMans.garageBays+' portes de garage · '+leMans.trees+' troncs · '+leMans.whiteKerbs+' blocs de kerb blancs · '+leMans.redKerbs+' rouges · lumière de jour.'});

  // Wait until startFromMenu has completed every startup step before testing Pause/Restart.
  await page.waitForFunction(()=>{
    const game=window.slideDistrict;
    return Boolean(game?.started&&!game.loadingStart&&!game.paused&&game.world?.ready);
  },null,{timeout:20000});
  const leMansPauseButton = await page.evaluate(() => {
    const button=document.querySelector('#pause-open');
    if(!button)return {exists:false,visible:false,topmost:false};
    const rect=button.getBoundingClientRect(),style=getComputedStyle(button);
    const target=rect.width>0&&rect.height>0
      ? document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2) : null;
    return {
      exists:true,
      visible:rect.width>0&&rect.height>0&&style.display!=='none'&&style.visibility!=='hidden',
      topmost:target===button||button.contains(target)
    };
  });
  if(!leMansPauseButton.exists||!leMansPauseButton.visible||!leMansPauseButton.topmost){
    throw new Error('Le bouton Pause du contrôle Le Mans est absent, masqué ou recouvert : '+JSON.stringify(leMansPauseButton));
  }
  const leMansPauseClicked=await page.evaluate(()=>{
    const button=document.querySelector('#pause-open');
    if(!button)return false;
    button.click();
    return true;
  });
  if(!leMansPauseClicked)throw new Error('Le bouton Pause du contrôle Le Mans a disparu avant son clic DOM.');
  await assertPauseDialogVisible('contrôle du Mans');
  const pauseSummary=await page.evaluate(()=>({
    car:document.querySelector('#pause-car-name')?.textContent??'',
    track:document.querySelector('#pause-track-name')?.textContent??'',
    mode:document.querySelector('#pause-mode-name')?.textContent??'',
    score:document.querySelector('#pause-score-value')?.textContent??'',
    actions:['resume-game','restart-session','pause-garage','pause-map'].every(id=>Boolean(document.getElementById(id)))
  }));
  report.pauseMenu=pauseSummary;
  if(!pauseSummary.car||!pauseSummary.track.includes('LE MANS')||!pauseSummary.mode||!pauseSummary.actions){
    throw new Error('Le menu Pause ne montre pas les informations de session : '+JSON.stringify(pauseSummary));
  }
  const previousSessionStartedAt=await page.evaluate(()=>window.slideDistrict?.sessionStartedAt??0);
  // Instrument the actual Game method so this check proves the button handler invoked it.
  await page.evaluate(()=>{
    const game=window.slideDistrict;
    const original=game.restartSession;
    const button=document.querySelector('#pause #restart-session');
    const dialog=document.querySelector('#pause');
    window.__slideDistrictRestartTrace=null;
    window.__slideDistrictRestartClickState={
      buttonExists:Boolean(button),
      buttonDisabled:Boolean(button?.disabled),
      dialogHidden:Boolean(dialog?.classList.contains('hidden')),
      started:game.started,paused:game.paused,loadingStart:game.loadingStart,
      worldReady:Boolean(game.world?.ready),
    };
    window.__slideDistrictRestartClickCaptured=false;
    button?.addEventListener('click',()=>{
      window.__slideDistrictRestartClickCaptured=true;
    },{capture:true,once:true});
    game.restartSession=function(...args){
      const before=Number(this.sessionStartedAt)||0;
      const trace={
        called:true,result:null,before,after:Number(this.sessionStartedAt)||0,
        started:this.started,paused:this.paused,speed:this.state?.speed??null,
        loadingStart:this.loadingStart,score:this.score,combo:this.combo,
        pauseHidden:Boolean(document.querySelector('#pause')?.classList.contains('hidden')),
        error:null,
      };
      window.__slideDistrictRestartTrace=trace;
      try{
        const result=original.apply(this,args);
        Object.assign(trace,{
          result,after:Number(this.sessionStartedAt)||0,
          started:this.started,paused:this.paused,speed:this.state?.speed??null,
          loadingStart:this.loadingStart,score:this.score,combo:this.combo,
          pauseHidden:Boolean(document.querySelector('#pause')?.classList.contains('hidden')),
        });
        return result;
      }catch(error){
        trace.error=String(error?.stack||error?.message||error);
        trace.result=false;
        throw error;
      }
    };
  });
  const restartButtonState=await page.evaluate(()=>{
    const button=document.querySelector('#pause #restart-session');
    const style=button?getComputedStyle(button):null;
    const rect=button?.getBoundingClientRect();
    window.__slideDistrictRestartClickCaptured=false;
    return {
      exists:Boolean(button),disabled:Boolean(button?.disabled),
      ariaDisabled:button?.getAttribute('aria-disabled')??null,
      hidden:!button||Boolean(button.closest('#pause')?.classList.contains('hidden')),
      display:style?.display??null,visibility:style?.visibility??null,
      width:rect?.width??0,height:rect?.height??0,
      text:button?.textContent?.trim()??null,
    };
  });
  report.pauseRestartButtonState=safeJSON(restartButtonState);
  const clickDispatch=await page.evaluate(()=>{
    const button=document.querySelector('#pause #restart-session');
    if(!button||button.disabled)return false;
    button.click();
    return true;
  });
  if(!clickDispatch)throw new Error('Le bouton RECOMMENCER est absent ou désactivé : '+JSON.stringify(restartButtonState));
  // button.click() and restartSession() are synchronous. Read their captured
  // state immediately rather than polling with requestAnimationFrame while the
  // pause overlay is being hidden (which can throttle Playwright's RAF poll).
  const restartState=await page.evaluate(()=>({
    clickCaptured:Boolean(window.__slideDistrictRestartClickCaptured),
    invocation:window.__slideDistrictRestartTrace??null,
  }));
  report.pauseRestartClickCaptured=restartState.clickCaptured;
  report.pauseRestartInvocation=safeJSON(restartState.invocation);
  const restartInvocation=restartState.invocation;
  if(!restartState.clickCaptured){
    throw new Error('Le clic DOM n’a pas atteint le bouton RECOMMENCER : '+JSON.stringify(restartState));
  }
  if(!restartInvocation?.result){
    throw new Error('Le bouton RECOMMENCER n’a pas terminé Game.restartSession() : '+JSON.stringify(restartInvocation));
  }
  await page.waitForFunction(()=>{
    const game=window.slideDistrict,dialog=document.querySelector('#pause');
    const trace=window.__slideDistrictRestartTrace;
    return Boolean(trace?.result)&&game?.started&&!game.paused
      &&Math.abs(game.state?.speed??99)<.05
      &&Boolean(dialog?.classList.contains('hidden'));
  },null,{timeout:5000});
  const restarted=await page.evaluate(()=>{
    const game=window.slideDistrict,dialog=document.querySelector('#pause');
    return {track:game.track,score:game.score,speed:game.state.speed,combo:game.combo,
      started:game.started,paused:game.paused,pauseHidden:Boolean(dialog?.classList.contains('hidden')),
      sessionStartedAt:Number(game.sessionStartedAt)||0,
      restartTrace:window.__slideDistrictRestartTrace};
  });
  if(restarted.sessionStartedAt<=previousSessionStartedAt){
    throw new Error('Le redémarrage a remis le véhicule à l’arrêt mais n’a pas réinitialisé le chrono : '+JSON.stringify({previousSessionStartedAt,restarted}));
  }
  report.pauseRestart=restarted;
  if(restarted.track!=='le-mans-24h'||restarted.score!==0||restarted.speed>.05||restarted.combo!==1||!restarted.started){
    throw new Error('Le redémarrage Pause ne remet pas la session à zéro : '+JSON.stringify(restarted));
  }
  report.journeys.push({name:'Pause · résumé de session et redémarrage sans rechargement du circuit',status:'passed',
    observed:'Le Mans conservé · vitesse nulle · score nul · combo ×1.0.'});
  await returnToRaceMenu();

  await page.locator('#main-menu .menu-top-action[data-menu-tab="options"]').click();
  await page.locator('#time-select').selectOption('night');
  await page.locator('#main-menu .menu-nav-btn[data-menu-tab="race"]').click();
  await page.locator('#mode-select').selectOption('freestyle');
  await page.locator('#track-select').selectOption('shinjuku-real');
  await clickStartGame();
  await page.waitForFunction(() => Boolean(window.slideDistrict?.started), null, { timeout: 25000 });
  const realWorldAvailable = await page.waitForFunction(() => Boolean(window.slideDistrict?.world?.realDataReady), null, { timeout: 36000 }).then(() => true).catch(() => false);
  report.realWorldAvailable = realWorldAvailable;
  // Wait for real local GLB street assets and rigged pedestrians before
  // capturing the scene. The old 30 s ceiling was shorter than the combined
  // PLATEAU + GLB transfer/parse time on a cold Chromium cache.
  const streetAssetsReady = await page.waitForFunction(() => {
    const world = window.slideDistrict?.world;
    const assets = world?.streetAssets;
    const people = world?.pedestrians;
    return Boolean(assets && assets.models?.size >= 10 && assets.hasVegetation
      && assets.hasStreetFurniture && people?.loaded && (people.models?.length ?? 0) >= 2);
  }, null, { timeout: 90000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(900);
  const scene = await page.evaluate(() => {
    const game = window.slideDistrict;
    const canvas = document.querySelector('#game');
    const gl = canvas?.getContext('webgl2');
    return {
      started: game.started,
      mode: game.mode,
      track: game.track,
      timeMode: game.timeMode,
      time: game.time,
      worldReady: game.world.ready,
      realDataReady: game.world.realDataReady,
      orthophotoTiles: game.world.orthoTiles?.size ?? 0,
      orthophotoGroundY: game.world.orthoGroundY ?? null,
      roadPBRMaterialCount: game.world.roadPBRMaterialCount ?? 0,
      roadMeshes: game.world.layers?.get('roads')?.tiles?.group?.children?.length ?? 0,
      nightDressing: (() => {
        const group=game.world.nightDressingGroup;
        let meshes=0;
        group?.traverse(object=>{if(object.isMesh)meshes++;});
        return {present:Boolean(group),name:group?.name??null,children:group?.children?.length??0,
          meshes,colliders:game.world.nightDressingColliders?.length??0};
      })(),
      streetLife: (() => {
        const assets=game.world.streetAssets,people=game.world.pedestrians,traffic=game.traffic;
        let batches=0,instances=0,meshCount=0,groups=[];
        assets?.root?.traverse(object=>{
          if(object.isInstancedMesh){batches++;instances+=object.count;}
          if(object.isMesh)meshCount++;
          if(object.name && object.children?.length)groups.push(object.name);
        });
        return {
          modelCount:assets?.models?.size??0,modelIds:[...(assets?.models?.keys?.()??[])],
          vegetation:Boolean(assets?.hasVegetation),streetFurniture:Boolean(assets?.hasStreetFurniture),
          instanceBatches:batches,instances,meshes:meshCount,rootChildren:assets?.root?.children?.length??0,
          practicalLights:assets?.lightCount??0,
          pedestrians:people?.people?.length??0,peopleModels:people?.models?.length??0,
          highDetailPeople:people?.highDetailModels?.length??0,peopleAnimated:Boolean(people?.loaded),
          trafficCars:traffic?.cars?.length??0,trafficModels:traffic?.templates?.length??0,
          groups:groups.slice(0,40),
        };
      })(),
      nightLighting: {
        exposure: game.renderer.renderer.toneMappingExposure,
        ambient: game.renderer.scene.children.find(object=>object.isHemisphereLight)?.intensity ?? null,
        fill: game.renderer.scene.children.find(object=>object.isDirectionalLight && object !== game.renderer.sun)?.intensity ?? null,
        pointLights: (() => { let count=0; game.renderer.scene.traverse(object=>{if(object.isPointLight)count++;}); return count; })(),
      },
      roadRenderSamples: (() => {
        const root=game.world.layers?.get('roads')?.tiles?.group, samples=[];
        root?.traverse(object=>{
          if(!object.isMesh||samples.length>=18)return;
          const materials=Array.isArray(object.material)?object.material:[object.material];
          for(const material of materials){
            if(!material||samples.length>=18)continue;
            samples.push({mesh:object.name||'(sans nom)',material:material.name||'(sans nom)',type:material.type,
              color:material.color?.getHexString?.()??null,roughness:material.roughness??null,metalness:material.metalness??null,
              map:Boolean(material.map),normalMap:Boolean(material.normalMap),roughnessMap:Boolean(material.roughnessMap),
              vertices:object.geometry?.attributes?.position?.count??0});
          }
        });
        return samples;
      })(),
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
  scene.streetAssetsReady = streetAssetsReady;
  report.world = safeJSON(scene);
  if (!scene.started || scene.mode !== 'freestyle' || scene.track !== 'shinjuku-real'
      || scene.timeMode !== 'night' || !scene.worldReady
      || scene.canvas.clientWidth === 0 || scene.canvas.clientHeight === 0 || !scene.webgl2) {
    throw new Error('La session principale Shinjuku de nuit ne s’est pas initialisée correctement : ' + JSON.stringify(scene));
  }
  if (scene.playerToSpawnDistance > 1.5) {
    throw new Error('Le joueur ne se trouve pas au point de départ réel : '+JSON.stringify({
      distance:scene.playerToSpawnDistance,spawn:scene.spawn,realDataReady:scene.realDataReady,usingFallback:scene.usingFallback
    }));
  }
  if (Math.abs(scene.carVisualY-scene.spawn.y) > 0.15 || Math.abs(scene.carModelWorldHeight-scene.spawn.y) > 0.15) {
    throw new Error('La voiture ne repose pas sur le niveau vertical de la chaussée : '+JSON.stringify({carVisualY:scene.carVisualY,carModelWorldHeight:scene.carModelWorldHeight,spawnY:scene.spawn.y}));
  }
  if (scene.realDataReady && scene.orthophotoGroundY !== null && Math.abs(scene.orthophotoGroundY-scene.spawn.y) > 0.6) {
    throw new Error('Les orthophotos ne suivent pas le niveau de la chaussée : '+JSON.stringify({orthophotoGroundY:scene.orthophotoGroundY,spawnY:scene.spawn.y}));
  }
  if (scene.composerPixelRatio !== null && Math.abs(scene.composerPixelRatio-scene.rendererPixelRatio) > 0.005) {
    throw new Error('La résolution du post-traitement ne suit pas le DPR du renderer : '+JSON.stringify({
      rendererPixelRatio:scene.rendererPixelRatio,composerPixelRatio:scene.composerPixelRatio
    }));
  }
  if (!scene.realDataReady && !scene.usingFallback) {
    throw new Error('Ni le monde PLATEAU réel ni la rue de secours ne sont disponibles : ' + JSON.stringify(scene.failedLayers));
  }
  if (scene.realDataReady && (!scene.nightDressing.present || scene.nightDressing.meshes < 60 || scene.nightDressing.colliders < 8)) {
    throw new Error('Le quartier nocturne Shinjuku n’a pas conservé ses façades, enseignes et collisions : ' + JSON.stringify(scene.nightDressing));
  }
  if (scene.worldReady && (!scene.streetAssetsReady || scene.streetLife.modelCount < 10
    || !scene.streetLife.vegetation || !scene.streetLife.streetFurniture
    || scene.streetLife.pedestrians < 16 || scene.streetLife.peopleModels < 2
    || scene.streetLife.practicalLights < 6 || scene.streetLife.instances < 34
    || scene.streetLife.trafficModels < 4)) {
    throw new Error('La vie 3D haute définition de Shinjuku est incomplète : ' + JSON.stringify({
      ready:scene.streetAssetsReady,streetLife:scene.streetLife,
    }));
  }
  if (scene.realDataReady) {
    report.journeys.push({
      name:'Vie 3D haute définition · arbres, mobilier, foule et éclairage réel',
      status:'passed',
      observed:scene.streetLife.modelCount+' modèles CC0 · '+scene.streetLife.instances+' instances 3D · '
        +scene.streetLife.pedestrians+' passants animés · '+scene.streetLife.practicalLights+' éclairages locaux.'
    });
    report.journeys.push({
      name:'Décor japonais de nuit · façades, enseignes, voitures et mobilier conservés',
      status:'passed',
      observed:scene.nightDressing.meshes+' maillages décoratifs · '+scene.nightDressing.colliders+' obstacles conservés autour des routes PLATEAU.'
    });
  }
  if (consoleErrors.some((message) => /No DRACOLoader instance provided/.test(message))) {
    throw new Error('Le chargeur Draco manque encore pour les tuiles PLATEAU.');
  }
  report.journeys.push({
    name: 'Circuit principal · Shinjuku réel de nuit',
    status: scene.realDataReady ? 'passed' : 'warning',
    observed: scene.realDataReady
      ? 'Les bâtiments et routes PLATEAU sont chargés ; orthophotos et matériaux PBR contrôlés.'
      : 'Le serveur PLATEAU est indisponible dans cet essai ; la rue locale PBR de secours reste jouable et les tests de conduite continuent.',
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
  await page.evaluate(() => { const canvas=window.slideDistrict?.canvas ?? document.querySelector('#game'); if(!canvas) throw new Error('Canvas de conduite introuvable.'); canvas.focus(); });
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
      frameHealth:{visibilityState:document.visibilityState,hasFocus:document.hasFocus(),
        lastFrame:game.lastFrame,loopFrameCount:game.loopFrameCount??null,
        loopRecoveryCount:game.loopRecoveryCount??null,ageMs:performance.now()-(game.lastFrame??0)},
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
      frameHealth:{visibilityState:document.visibilityState,hasFocus:document.hasFocus(),
        lastFrame:game.lastFrame,loopFrameCount:game.loopFrameCount??null,
        loopRecoveryCount:game.loopRecoveryCount??null,ageMs:performance.now()-(game.lastFrame??0)},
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

  await page.keyboard.down('Space');
  await page.waitForTimeout(100);
  const spaceBrakeInput=await page.evaluate(()=>window.slideDistrict.readInput());
  await page.keyboard.up('Space');
  if(spaceBrakeInput.brake<.95||spaceBrakeInput.handbrake>.05){
    throw new Error('Espace doit activer le frein normal, pas le frein à main : '+JSON.stringify(spaceBrakeInput));
  }
  report.journeys.push({name:'Frein PC · Espace',status:'passed',observed:'Frein normal actif ; frein à main inactif.'});

  await page.keyboard.down('Shift');
  await page.waitForTimeout(100);
  const shiftHandbrakeInput=await page.evaluate(()=>window.slideDistrict.readInput());
  await page.keyboard.up('Shift');
  if(shiftHandbrakeInput.handbrake<.95){
    throw new Error('Maj ne déclenche pas le frein à main : '+JSON.stringify(shiftHandbrakeInput));
  }
  report.journeys.push({name:'Frein à main PC · Maj',status:'passed',observed:'Frein à main activé indépendamment du frein normal.'});

  await page.keyboard.press('Alt');
  const upshift = await page.evaluate(() => window.slideDistrict.state.gear);
  await page.keyboard.press('Control');
  const downshift = await page.evaluate(() => window.slideDistrict.state.gear);
  report.controls = { ...(report.controls || {}), manualGearbox: { upshift, downshift } };
  if (upshift !== 2 || downshift !== 1) throw new Error('Les rapports manuels ne répondent pas : ' + JSON.stringify(report.controls.manualGearbox));
  report.journeys.push({ name: 'Boîte manuelle', status: 'passed', observed: 'Passage 1 → 2 → 1 avec Alt et Ctrl.' });

  await page.locator('#camera-toggle').evaluate((button) => button.click());
  const cameraMode = await page.evaluate(() => window.slideDistrict.cameraMode);
  if (cameraMode !== 1) throw new Error('Le bouton caméra ne change pas de vue : ' + cameraMode);
  report.journeys.push({ name: 'Changement de caméra', status: 'passed', observed: 'La vue Chase passe en vue Close.' });

  await page.evaluate(() => { const canvas=window.slideDistrict?.canvas ?? document.querySelector('#game'); if(!canvas) throw new Error('Canvas de conduite introuvable.'); canvas.focus(); });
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

  await page.evaluate(() => { const canvas=window.slideDistrict?.canvas ?? document.querySelector('#game'); if(!canvas) throw new Error('Canvas de conduite introuvable.'); canvas.focus(); });
  await page.keyboard.press('r');
  const afterReset = await page.evaluate(() => ({paused:window.slideDistrict.paused,speed:window.slideDistrict.state.speed,started:window.slideDistrict.started}));
  if (!afterReset.started || afterReset.paused || afterReset.speed > 0.05) throw new Error('Le reset a suspendu ou n’a pas repositionné la voiture : ' + JSON.stringify(afterReset));
  await page.evaluate(() => { const canvas=window.slideDistrict?.canvas ?? document.querySelector('#game'); if(!canvas) throw new Error('Canvas de conduite introuvable.'); canvas.focus(); });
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

  const garageButtonState=await page.evaluate(()=>{
    const button=document.getElementById('garage-open');
    if(!button)return null;
    const rect=button.getBoundingClientRect(),style=getComputedStyle(button);
    return {visible:style.display!=='none'&&style.visibility!=='hidden'&&rect.width>0&&rect.height>0,
      enabled:!button.disabled,rect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height}};
  });
  if(!garageButtonState?.visible||!garageButtonState.enabled){
    throw new Error('Le bouton GARAGE du HUD n’est pas disponible : '+JSON.stringify(garageButtonState));
  }
  // Use the real DOM click handler without Playwright's locator-stability
  // wait: the continuously streamed 3D city can briefly stall locator polling.
  await page.evaluate(()=>{
    const button=document.getElementById('garage-open');
    if(!button)throw new Error('Bouton GARAGE introuvable au clic.');
    button.click();
  });
  await page.waitForFunction(() => !document.querySelector('#garage')?.classList.contains('hidden'), null, { timeout: 15000 });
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
  const doorsButtonState = await doorsButton.evaluate(button => {
    const rect = button.getBoundingClientRect();
    const style = getComputedStyle(button);
    return {
      visible: style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0,
      enabled: !button.disabled,
      label: button.textContent?.trim() ?? '',
    };
  });
  if (doorsButtonState.visible && doorsButtonState.enabled) {
    const doorsBefore = await page.evaluate(() => Boolean(window.slideDistrict.car.panelState.doors));
    // The showroom intentionally auto-rotates every frame. Playwright's
    // "stable" geometry check can time out even when this visible button works.
    // Verify the panel state transition rather than relying on a static frame.
    await doorsButton.click({ force: true, timeout: 3000 });
    await page.waitForFunction(
      previous => Boolean(window.slideDistrict.car.panelState.doors) !== previous,
      doorsBefore,
      { timeout: 3500 },
    );
    const doorsOpen = await page.evaluate(() => Boolean(window.slideDistrict.car.panelState.doors));
    report.journeys.push({
      name: 'Animation native des portes',
      status: doorsOpen !== doorsBefore ? 'passed' : 'failed',
      observed: 'État portes : ' + doorsBefore + ' → ' + doorsOpen + ' · ' + doorsButtonState.label,
    });
    if (doorsOpen === doorsBefore) throw new Error('Le bouton du garage n’a pas changé l’état des portes.');
  } else {
    report.journeys.push({
      name: 'Animation native des portes',
      status: 'not_tested',
      observed: 'Bouton indisponible : ' + JSON.stringify(doorsButtonState),
    });
  }

  await screenshot('garage', 44);
  await page.locator('#garage button[data-close="garage"]').click();
  await page.waitForTimeout(650);
  await screenshot('shinjuku-night', 44);

  await returnToRaceMenu();
  await page.locator('#mode-select').selectOption('openworld');
  // The earlier Free Roam preview deliberately selected Seoul; this case asserts Tokyo.
  await page.locator('#city-select').selectOption('tokyo');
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

  const additionalCities=[];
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
          restartTrace: window.__slideDistrictRestartTrace ?? null,
          restartClickCaptured: Boolean(window.__slideDistrictRestartClickCaptured),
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
  report.homeImageResponses=imageResponses;
  await writeFile(artifactDir + '/browser-report.json', JSON.stringify(safeJSON(report), null, 2));
  console.error('BROWSER_QA_REPORT=' + JSON.stringify(safeJSON(report)));
  console.error(report.failure);
  process.exitCode = 1;
} finally {
  if (browserGuard) clearTimeout(browserGuard);
  await browser?.close().catch(() => {});
  if (server && !server.killed) server.kill('SIGTERM');
}
