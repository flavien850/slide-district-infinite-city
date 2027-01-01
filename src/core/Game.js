import * as THREE from 'three';
import { GameRenderer } from './Renderer.js';
import { disposeGLTFModelTranscoders } from './GLTFModelLoader.js';
import { loadDiagnostics } from './LoadDiagnostics.js';
import { ShinjukuWorld } from '../world/ShinjukuWorld.js';
import { WorldStreamer, TRACKS, getTrackWorldScale } from '../world/WorldStreamer.js';
import { TrafficSystem } from '../world/TrafficSystem.js';
import { loadCareerProfile, saveCareerProfile, calculateSessionRewardBreakdown } from '../career/CareerProfile.js';
import { CarModel, CAR_CATALOG } from '../vehicle/CarModel.js';
import { createVehicleState, stepVehiclePhysics, integrateVehiclePosition, surfaceGrip, mapSteeringInput, resolveBrakeAndReverse, setVehicleWheelLayout } from '../vehicle/VehiclePhysics.js';
import { applyImpactDamage, createDamageState, getVehicleCondition, repairVehicleDamage } from '../vehicle/VehicleDamage.js';
import { DriftEffects } from '../effects/DriftEffects.js';
import { GarageCarPreview } from '../ui/GarageCarPreview.js';
import { clamp, damp } from '../utils/math.js';
import { GameAudio } from '../audio/GameAudio.js';

const $ = (id) => document.getElementById(id);
const KEY = { throttle:['KeyW','KeyZ','ArrowUp'], brake:['KeyS','ArrowDown','Space'], reverse:['KeyS','ArrowDown'], left:['KeyA','KeyQ','ArrowLeft'], right:['KeyD','ArrowRight'], handbrake:['ShiftLeft','ShiftRight'] };
const FREE_CITIES = new Set(['tokyo','paris','la','port','london','seoul','dubai','neo','newyork','barcelona','rome','sydney']);
const FREE_CITY_LABELS = { tokyo:'TOKYO · SHINJUKU DISTRICT', paris:'PARIS · RIVE DROITE', la:'LOS ANGELES · DOWNTOWN', port:'YOKOHAMA · HARBOR', london:'LONDON · WEST END', seoul:'SEOUL · GANGNAM', dubai:'DUBAI · MARINA', neo:'NEO TOKYO · FUTURE DISTRICT', newyork:'NEW YORK · MIDTOWN', barcelona:'BARCELONA · EIXAMPLE', rome:'ROME · CENTRO STORICO', sydney:'SYDNEY · HARBOUR' };
const FREE_CITY_PREVIEWS = {
  tokyo:{source:'PROJECT PLATEAU · DONNÉES URBAINES 2025',code:'JPN / TYO',kicker:'NISHI-SHINJUKU → KABUKICHO',name:'TOKYO · SHINJUKU',detail:'Bâtiments et voirie du quartier réel issus des données urbaines Project PLATEAU.',extent:'ZONE URBAINE RÉELLE / SHINJUKU'},
  paris:{source:'DISTRICT 3D STYLISÉ · FRANCE',code:'FRA / PAR',kicker:'RIVE DROITE → QUAIS DE SEINE',name:'PARIS · RIVE DROITE',detail:'Façades en pierre, terrasses de café, rues serrées et éclairage urbain chaud.',extent:'QUARTIER 3D INSPIRÉ / PARIS'},
  la:{source:'DISTRICT 3D STYLISÉ · CALIFORNIE',code:'USA / LAX',kicker:'DOWNTOWN → SUNSET STRIP',name:'LOS ANGELES',detail:'Boulevards larges, palmiers, stations-service et enseignes de bord de route.',extent:'QUARTIER 3D INSPIRÉ / LOS ANGELES'},
  port:{source:'DISTRICT 3D STYLISÉ · JAPON',code:'JPN / YOK',kicker:'HARBOR → CONTAINER TERMINAL',name:'YOKOHAMA · HARBOR',detail:'Terminaux portuaires, grues, conteneurs et projecteurs industriels.',extent:'QUARTIER 3D INSPIRÉ / YOKOHAMA'},
  london:{source:'DISTRICT 3D STYLISÉ · ROYAUME-UNI',code:'GBR / LON',kicker:'WEST END → WESTMINSTER',name:'LONDON · WEST END',detail:'Briques sombres, pierre claire, mobilier historique et repères de rue.',extent:'QUARTIER 3D INSPIRÉ / LONDRES'},
  seoul:{source:'DISTRICT 3D STYLISÉ · CORÉE',code:'KOR / SEL',kicker:'GANGNAM → TEHERAN-RO',name:'SEOUL · GANGNAM',detail:'Tours de verre, éclairage bleu, station de métro aérienne et rues commerçantes.',extent:'QUARTIER 3D INSPIRÉ / SÉOUL'},
  dubai:{source:'DISTRICT 3D STYLISÉ · ÉMIRATS',code:'ARE / DXB',kicker:'MARINA → SKYLINE',name:'DUBAI · MARINA',detail:'Tours vitrées, façades sable, palmiers et éclairage de marina.',extent:'QUARTIER 3D INSPIRÉ / DUBAÏ'},
  neo:{source:'MONDE IMAGINAIRE · NIGHT FOR DRIFT',code:'SD / NEO',kicker:'SECTOR 09 → NEON GATE',name:'NEO TOKYO',detail:'Tours futuristes, panneaux lumineux et portiques néon dans une métropole fictive.',extent:'DISTRICT FUTURISTE / FICTION'},
  newyork:{source:'DISTRICT 3D STYLISÉ · ÉTATS-UNIS',code:'USA / NYC',kicker:'MIDTOWN → PARK AVENUE',name:'NEW YORK · MIDTOWN',detail:'Tours de verre bleuté, avenues en grille, taxis et façades de bureaux sous la lumière du jour.',extent:'QUARTIER 3D ORIGINAL / MANHATTAN'},
  barcelona:{source:'DISTRICT 3D STYLISÉ · ESPAGNE',code:'ESP / BCN',kicker:'EIXAMPLE → SEAFRONT',name:'BARCELONA · SEAFRONT',detail:'Façades méditerranéennes, pierre chaude, balcons, palmiers et avenues ouvertes.',extent:'QUARTIER 3D ORIGINAL / BARCELONE'},
  rome:{source:'DISTRICT 3D STYLISÉ · ITALIE',code:'ITA / ROM',kicker:'CENTRO STORICO → FORUM',name:'ROME · CENTRO STORICO',detail:'Pierre travertin, rues resserrées, places ensoleillées et architecture historique stylisée.',extent:'QUARTIER 3D ORIGINAL / ROME'},
  sydney:{source:'DISTRICT 3D STYLISÉ · AUSTRALIE',code:'AUS / SYD',kicker:'HARBOUR → QUAYSIDE',name:'SYDNEY · HARBOUR',detail:'Tours vitrées, reflets bleus, promenades du port et grands axes ensoleillés.',extent:'QUARTIER 3D ORIGINAL / SYDNEY'},
};

const PERFORMANCE_TIERS = {
  stock:{label:'Stock',price:0,power:1,grip:1,brakes:1,weight:0,suspension:1},
  street:{label:'Street',price:4000,power:1.05,grip:1.025,brakes:1.04,weight:.006,suspension:1.02},
  sport:{label:'Sport',price:8500,power:1.11,grip:1.065,brakes:1.09,weight:.018,suspension:1.05},
  racing:{label:'Racing',price:16000,power:1.2,grip:1.13,brakes:1.18,weight:.04,suspension:1.1},
  ultra:{label:'Ultra',price:28000,power:1.31,grip:1.21,brakes:1.31,weight:.07,suspension:1.16},
};


export class Game {
  constructor(diagnostics = loadDiagnostics) {
    this.diagnostics = diagnostics;
    this.canvas=$('game');this.renderer=null;this.world=null;this.car=null;this.effects=null;this.garagePreview=null;this.audio=new GameAudio();
    this.state=null;this.input={throttle:0,brake:0,steer:0,handbrake:0};this.keys=new Set();this.invertSteering=false;
    this.profile=loadCareerProfile();
    this.performanceTier=this.profile.performanceTier??'stock';
    this.stance={...(this.profile.stance??{rideHeight:0,camber:0,offset:0})};
    this.wheelStyle=this.profile.wheelStyle??'multi-spoke';
    this.rimColor=this.profile.rimColor??'#aeb8c2';
    this.spoilerStyle=this.profile.spoilerStyle??'factory';
    this.exhaustStyle=this.profile.exhaustStyle??'factory';
    this.city='tokyo';this.selectedCity=this.profile.selectedCity??'tokyo';this.mode='freestyle';this.track=this.profile.selectedTrack||'shinjuku-real';this.weatherMode='auto';this.weather='dry';this.timeMode='night';this.time=22.3;this.headlights=false;
    this.gearboxMode=this.profile.gearbox||'auto';this.cameraMode=0;this.traffic=null;this.sessionStartedAt=0;this.sessionPaid=false;
    this.campaignCheckpointIndex=0;this.campaignCheckpointsHit=0;this.campaignLaps=0;this.campaignComplete=false;this.bestCombo=1;
    this.quality='auto';this.paint=this.profile.paint||'#16b9c9';this.paused=true;this.started=false;this.running=true;
    this.loopFrameId=null;this.loopWatchdogId=null;this.loopFallbackId=null;this.loopFrameCount=0;this.loopRecoveryCount=0;
    this.accumulator=0;this.fixedStep=1/120;this.lastFrame=0;this.mapClock=0;this.weatherClock=0;this.menuPreviewClock=0;this.garagePreviewClock=0;this.lightingClock=0;this.hudClock=0;this.driftHudClock=0;this.clockHudClock=0;this.lastClockLabel='';this.lastWeatherApplied=null;this.autoHeadlights=false;this.score=0;this.combo=1;this.comboTime=0;this.bestCombo=1;this.driftSeconds=0;this.wasDrifting=false;this.lastDriftSide=0;this.driftScoreRate=0;this.currentTechnique='EN GRIP';
    this.config={power:1,grip:1,diff:.65,susp:.5,brakes:1,weight:0};this.toastTimer=0;this.lastCollision=0;
    this.damageState=createDamageState();this.lastDamageSequence=0;
    this.cameraTarget=new THREE.Vector3();this.cameraLook=new THREE.Vector3();this.cameraVelocity=new THREE.Vector3();
    this.menuTabIndex=0;this.trackBrowserFilter='all';this.trackBrowserBound=false;this.eventHandlers=[];this.touchControls=new Set();this.loadingStart=false;
  }

  async boot() {
    this.diagnostics.start('application','Application','Chargement du code du jeu et des modules locaux.');
    try {
      this.quality=$('quality-select').value;
      this.diagnostics.start('renderer','Moteur graphique','Création du contexte WebGL 2…');
      this.renderer=new GameRenderer(this.canvas,this.quality,this.diagnostics);
      $('gpu-label').textContent=`WEBGL 2 · ${this.renderer.profile.name}`;
      this.applySceneQualityLabel();
      this.diagnostics.done('renderer','Moteur graphique',`WebGL 2 prêt · ${this.renderer.profile.name}.`);

      this.diagnostics.start('city-model','Ville réelle · Shinjuku 2025','Connexion aux bâtiments et aux routes 3D officiels du quartier.');
      this.world=new ShinjukuWorld(this.renderer.scene,{
        camera:this.renderer.camera,
        renderer:this.renderer.renderer,
        quality:this.renderer.profile,
        diagnostics:this.diagnostics,
        onRealWorldReady:(spawn,previousSpawn)=>this.handleLateShinjukuSpawn(spawn,previousSpawn),
      });

      this.diagnostics.start('vehicle-physics','Physique automobile','Initialisation de la simulation à quatre roues.');
      const initialCarId=CAR_CATALOG[this.profile.selectedCar]&&this.profile.ownedCars.includes(this.profile.selectedCar)?this.profile.selectedCar:'sports';
      const initialSpec=CAR_CATALOG[initialCarId];
      const initialTier=PERFORMANCE_TIERS[this.performanceTier]??PERFORMANCE_TIERS.stock;
      this.state=createVehicleState({mass:initialSpec.mass*(1-initialTier.weight),maxPower:initialSpec.power*initialTier.power,maxTorque:initialSpec.torque*initialTier.power,drive:initialSpec.drive,wheelbase:initialSpec.wheelbase,track:initialSpec.track,tyreGrip:1.08*initialTier.grip,brakeTorque:3600*initialTier.brakes,suspensionRate:34000*initialTier.suspension,gearboxMode:this.gearboxMode});this.state.x=0;this.state.z=-8;this.state.yaw=0;
      this.diagnostics.done('vehicle-physics','Physique automobile','Moteur physique et état des quatre roues initialisés.');

      this.diagnostics.start('player-vehicle','Voiture du joueur','Création immédiate de la voiture de secours. Le GLB détaillé se charge en parallèle.');
      this.car=new CarModel(this.renderer.scene,{renderer:this.renderer.renderer,id:initialCarId,color:this.paint,aero:{spoiler:this.spoilerStyle,exhaust:this.exhaustStyle},onModelChanged:(vehicle)=>{if(this.car===vehicle){this.syncCarGeometryToPhysics(vehicle);this.updateGaragePanelControls();this.garagePreview?.setVehicle(vehicle);this.menuCarPreview?.setVehicle(vehicle);}}});
      const firstCar=this.car;
      this.syncCarGeometryToPhysics(firstCar);
      firstCar.loadPromise.then(()=>this.diagnostics.done('player-vehicle','Voiture du joueur',firstCar.imported?'Modèle GLB détaillé prêt.':'Voiture de secours pilotable.')).catch((error)=>this.diagnostics.fallback('player-vehicle','Voiture du joueur',error?.message||String(error)));
      firstCar.group.position.set(this.state.x,0,this.state.z);

      this.diagnostics.start('drift-effects','Effets de drift','Fumée, poussière, traces de pneus et particules.');
      this.effects=new DriftEffects(this.renderer.scene,this.renderer.profile);
      this.diagnostics.done('drift-effects','Effets de drift','Systèmes de particules initialisés.');

      this.bindUI();this.bindKeyboard();this.bindTouchControls();this.ensureMenuCarPreview();
      this.renderer.updateLighting({time:this.time,wetness:0,city:this.city});
      // Generate a small playable city area behind the main menu instead of
      // leaving the car floating against an empty sky while the player selects.
      this.menuPreviewWorld=this.world;
      this.menuPreviewPromise=this.world.prepareInitialArea(this.state.x,this.state.z,(done,total,elapsed=0,phase='loading',detail='')=>{
        const progress=phase==='ready'?100:phase==='fallback'?98:Math.min(92,Math.max(done/Math.max(1,total)*50,elapsed/6.5*42));
        this.diagnostics.progress('city-model','Ville réelle · Shinjuku 2025',detail||done+'/'+total+' couches 3D · '+elapsed.toFixed(1)+' s',progress);
      }).then(()=>{
        const spawn=this.world.spawnPoint??{x:0,z:0,yaw:0};
        this.state.x=spawn.x;this.state.z=spawn.z;this.state.yaw=spawn.yaw??0;
        this.car.group.position.set(this.state.x,0,this.state.z);
        const menuForward=new THREE.Vector3(Math.sin(this.state.yaw),0,Math.cos(this.state.yaw));
        this.cameraTarget.set(this.state.x,3.6,this.state.z).addScaledVector(menuForward,-8.6);
        this.cameraLook.set(this.state.x,1.43,this.state.z).addScaledVector(menuForward,5.5);
        this.renderer.camera.position.copy(this.cameraTarget);
        this.renderer.camera.lookAt(this.cameraLook);
        this.renderer.camera.fov=67;
        this.renderer.camera.updateProjectionMatrix();
        if(this.world.usingFallback){
          this.diagnostics.fallback('city-model','Ville réelle · Shinjuku 2025','La partie est prête sur une rue locale temporaire. Les couches officielles PLATEAU continuent de charger.');
        }else{
          this.diagnostics.done('city-model','Ville réelle · Shinjuku 2025','Bâtiments et voirie du modèle officiel chargés.');
        }
        return true;
      }).catch((error)=>{
        if(!this.world?.disposed)this.diagnostics.error('city-model','Ville réelle · Shinjuku 2025',error?.stack||error?.message||String(error));
        this.diagnostics.showPanel(true);
        return false;
      });
      this.diagnostics.done('application','Application','Menu prêt. Les tuiles officielles de Shinjuku se chargent en arrière-plan.');
      $('loading').classList.add('hidden');
      this.paused=true;this.loop(performance.now());this.startLoopWatchdog();
      return this;
    } catch (error) {
      console.error(error);
      this.diagnostics.error('boot-fatal','Démarrage du jeu',error?.stack||error?.message||String(error));
      this.diagnostics.setLoadingVisible(true,'Erreur au démarrage');
      $('loading-msg').textContent=`Démarrage impossible : ${error.message}`;
      $('error-panel').classList.remove('hidden');
      $('error-panel').textContent=`${error.message} — Ouvre le diagnostic pour voir l'étape exacte.`;
      this.diagnostics.showPanel(true);
      throw error;
    }
  }

  bindUI() {
    const on=(id,event,fn)=>{const el=$(id);if(!el)return;el.addEventListener(event,fn);this.eventHandlers.push(()=>el.removeEventListener(event,fn));};
    this.updateCityPreview(this.profile.selectedCity??this.selectedCity??'tokyo');
    if($('car-select'))$('car-select').value=this.car?.id??'sports';
    if($('garage-car'))$('garage-car').value=this.car?.id??'sports';
    if($('paint-select'))$('paint-select').value=this.paint;
    if($('garage-paint'))$('garage-paint').value=this.paint;
    if($('gearbox-select'))$('gearbox-select').value=this.gearboxMode;
    if($('time-select'))$('time-select').value=this.timeMode;
    if($('performance-tier'))$('performance-tier').value=this.performanceTier;
    if($('ride-height'))$('ride-height').value=String(this.stance.rideHeight);
    if($('camber-tune'))$('camber-tune').value=String(this.stance.camber);
    if($('offset-tune'))$('offset-tune').value=String(this.stance.offset);
    if($('wheel-style'))$('wheel-style').value=this.wheelStyle;
    if($('rim-paint'))$('rim-paint').value=this.rimColor;
    if($('spoiler-style'))$('spoiler-style').value=this.spoilerStyle;
    if($('exhaust-style'))$('exhaust-style').value=this.exhaustStyle;
    if($('garage-paint'))$('garage-paint').value=this.paint;
    this.updateGarageOutputs();this.updatePerformanceTierUI();this.setGarageTab('performance');
    if($('mode-select'))$('mode-select').value=this.profile.selectedMode??'freestyle';
    if($('track-select'))$('track-select').value=this.profile.selectedTrack??'shinjuku-real';
    if($('city-select'))$('city-select').value=FREE_CITIES.has(this.profile.selectedCity)?this.profile.selectedCity:'tokyo';
    const initialTrackTime=TRACKS[$('track-select')?.value]?.recommendedTime;
    if(initialTrackTime&&$('time-select'))$('time-select').value=initialTrackTime;
    this.updateMenuCarSummary();this.updateCareerUI();this.updateModeSummary();this.bindCarBrowser();this.bindTrackBrowser();this.bindCityBrowser();this.renderQuickRacePreview();this.setMenuTab('home');
    document.querySelectorAll('[data-menu-tab]').forEach((button)=>{
      const action=()=>this.setMenuTab(button.dataset.menuTab);button.addEventListener('click',action);
      this.eventHandlers.push(()=>button.removeEventListener('click',action));
    });
    document.querySelectorAll('[data-menu-action]').forEach((button)=>{
      const action=()=>{
        if(button.dataset.menuAction==='garage')this.showDialog('garage');
        else if(button.dataset.menuAction==='diagnostics')this.diagnostics.showPanel(true);
        else if(button.dataset.menuAction==='session')this.setMenuTab('race');
        else if(button.dataset.menuAction==='openworld'){
          if($('mode-select'))$('mode-select').value='openworld';
          this.updateModeSummary();
          this.setMenuTab('race');
        }
      };
      button.addEventListener('click',action);this.eventHandlers.push(()=>button.removeEventListener('click',action));
    });
    document.querySelectorAll('[data-mode-pick]').forEach((button)=>{
      const action=()=>{
        const selector=$('mode-select');
        if(!selector || !Array.from(selector.options).some((option)=>option.value===button.dataset.modePick))return;
        if($('main-menu')?.classList.contains('is-home'))this.setMenuTab('race');
        selector.value=button.dataset.modePick;
        this.updateModeSummary();
      };
      button.addEventListener('click',action);
      this.eventHandlers.push(()=>button.removeEventListener('click',action));
    });
    on('mode-select','change',()=>this.updateModeSummary());
    on('track-select','change',()=>{const selected=$('track-select').value;const recommendedTime=TRACKS[selected]?.recommendedTime;if(recommendedTime&&$('time-select'))$('time-select').value=recommendedTime;this.profile.selectedTrack=selected;saveCareerProfile(this.profile);this.updateModeSummary();});
    on('quick-track','change',()=>this.renderQuickRacePreview());
    on('city-select','change',()=>{this.selectedCity=FREE_CITIES.has($('city-select').value)?$('city-select').value:'tokyo';this.profile.selectedCity=this.selectedCity;saveCareerProfile(this.profile);this.updateModeSummary();});
    on('car-select','change',(e)=>this.selectCar(e.target.value));
    on('paint-select','input',(e)=>{this.paint=e.target.value;this.car?.setColor(this.paint);$('garage-paint').value=this.paint;this.profile.paint=this.paint;saveCareerProfile(this.profile);this.updateMenuCarSummary();this.renderPaintSummary();});
    on('start-game','click',()=>this.startFromMenu().catch((error)=>{this.diagnostics.error('start-game','Démarrage de partie',error?.stack||error?.message||String(error));this.diagnostics.setLoadingVisible(false);this.diagnostics.showPanel(true);}));
    on('menu-nav-prev','click',()=>this.cycleMenuTab(-1));
    on('menu-nav-next','click',()=>this.cycleMenuTab(1));
    on('fast-race-start','click',()=>{
      const quickTrack=$('quick-track')?.value??'tokyo-expressway';
      if($('mode-select'))$('mode-select').value='race';
      if($('track-select'))$('track-select').value=quickTrack;
      const spec=TRACKS[quickTrack];
      const recommendedTime=spec?.recommendedTime??(['lemans','alps','forest','desert'].includes(spec?.city)?'day':'night');
      if($('time-select'))$('time-select').value=recommendedTime;
      $('start-game')?.click();
    });
    on('audio-volume','input',(event)=>{this.audio.setVolume(Number(event.target.value)/100);const output=$('audio-volume-value');if(output)output.textContent=event.target.value+'%';});
    on('audio-toggle-menu','click',()=>this.toggleAudio());
    on('audio-toggle','click',()=>this.toggleAudio());
    document.querySelectorAll('[data-paint-pick]').forEach((button)=>{const action=()=>{const input=$('paint-select');if(input){input.value=button.dataset.paintPick;input.dispatchEvent(new Event('input',{bubbles:true}));}};button.addEventListener('click',action);this.eventHandlers.push(()=>button.removeEventListener('click',action));});
    on('garage-open','click',()=>this.showDialog('garage'));
    on('map-open','click',()=>{this.showDialog('map-dialog');this.drawMaps();});
    on('pause-open','click',()=>this.pause());on('resume-game','click',()=>this.resume());
    // Delegate the restart action from the persistent pause dialog. The pause
    // panel can be refreshed while a session is running, so its child button is
    // not a reliable lifetime boundary for a direct event listener.
    const pauseDialog=$('pause');
    if(pauseDialog){
      const restartAction=(event)=>{
        const target=event.target instanceof Element?event.target.closest('#restart-session'):null;
        if(!target)return;
        event.preventDefault();
        this.restartSession();
      };
      pauseDialog.addEventListener('click',restartAction);
      this.eventHandlers.push(()=>pauseDialog.removeEventListener('click',restartAction));
    }
    on('pause-garage','click',()=>{this.hideDialog('pause');this.showDialog('garage');});
    on('pause-map','click',()=>{this.hideDialog('pause');this.showDialog('map-dialog');this.drawMaps();});
    on('back-menu','click',()=>{this.finishSession();this.hideDialog('pause');this.traffic?.dispose();this.traffic=null;this.keys.clear();this.touchControls.clear();this.input={throttle:0,brake:0,reverse:0,steer:0,handbrake:0};this.accumulator=0;$('campaign-progress')?.classList.add('hidden');$('hud').classList.add('hidden');$('main-menu').classList.remove('hidden');this.paused=true;this.started=false;this.setMenuTab('home');});
    on('lights-toggle','click',()=>this.toggleLights());on('camera-toggle','click',()=>this.cycleCamera());
    on('garage-save','click',()=>this.saveGarage());on('garage-repair','click',()=>this.repairCar());
    on('garage-performance-buy','click',()=>this.buyPerformanceTier($('performance-tier')?.value??this.performanceTier));
    on('performance-tier','change',(e)=>this.updatePerformanceTierUI(e.target.value));
    // The local $ helper only accepts element IDs. Bind customization tabs
    // with an explicit scoped query so the live garage always switches panels.
    document.querySelectorAll('#garage [data-garage-tab]').forEach((button)=>{
      const action=(event)=>{
        event.preventDefault();
        this.setGarageTab(button.dataset.garageTab);
      };
      button.addEventListener('click',action);
      this.eventHandlers.push(()=>button.removeEventListener('click',action));
    });
    for(const [id,key,output,unit] of [
      ['ride-height','rideHeight','ride-height-out','MM'],
      ['camber-tune','camber','camber-out','°'],
      ['offset-tune','offset','offset-out','MM'],
    ])on(id,'input',(event)=>{
      this.stance[key]=Number(event.target.value)||0;
      const label=$(output);if(label)label.textContent=this.stance[key]+unit;
      this.applyCarStance();this.syncCarGeometryToPhysics();
      this.profile.stance={...this.stance};saveCareerProfile(this.profile);
    });
    on('wheel-style','change',(event)=>{
      this.wheelStyle=event.target.value;this.car?.setWheelStyle(this.wheelStyle);
      this.profile.wheelStyle=this.wheelStyle;saveCareerProfile(this.profile);
    });
    on('rim-paint','input',(event)=>{
      this.rimColor=event.target.value;this.car?.setWheelColor(this.rimColor);
      this.profile.rimColor=this.rimColor;saveCareerProfile(this.profile);
    });
    on('spoiler-style','change',(event)=>{
      this.spoilerStyle=event.target.value;
      this.car?.setAeroOptions({spoiler:this.spoilerStyle});
      this.profile.spoilerStyle=this.spoilerStyle;saveCareerProfile(this.profile);
    });
    on('exhaust-style','change',(event)=>{
      this.exhaustStyle=event.target.value;
      this.car?.setAeroOptions({exhaust:this.exhaustStyle});
      this.profile.exhaustStyle=this.exhaustStyle;saveCareerProfile(this.profile);
    });
    on('garage-doors-toggle','click',()=>this.toggleGaragePanel('doors'));on('garage-bonnet-toggle','click',()=>this.toggleGaragePanel('bonnet'));on('garage-boot-toggle','click',()=>this.toggleGaragePanel('boot'));
    on('diagnostics-open-menu','click',()=>this.diagnostics.showPanel(true));on('diagnostics-open-hud','click',()=>this.diagnostics.showPanel(true));
    on('diagnostics-close','click',()=>this.diagnostics.showPanel(false));on('diagnostics-export','click',()=>this.diagnostics.export());on('diagnostics-retry','click',()=>window.location.reload());
    on('garage-car','change',(e)=>this.selectCar(e.target.value));
    on('garage-paint','input',(e)=>{this.paint=e.target.value;this.car?.setColor(this.paint);$('paint-select').value=this.paint;this.profile.paint=this.paint;saveCareerProfile(this.profile);this.updateMenuCarSummary();this.renderPaintSummary();});
    for(const [id,key] of [['power-tune','power'],['grip-tune','grip'],['diff-tune','diff'],['susp-tune','susp']])on(id,'input',(e)=>{
      this.config[key]=Number(e.target.value)/100;
      const out=$(key==='power'?'power-out':key==='grip'?'grip-out':key==='diff'?'diff-out':'susp-out');if(out)out.textContent=e.target.value+'%';
    });
    on('brake-tune','input',(e)=>{this.config.brakes=Number(e.target.value)/100;$('brake-out').textContent=e.target.value+'%';});
    on('weight-tune','input',(e)=>{this.config.weight=Number(e.target.value)/100;$('weight-out').textContent=e.target.value+'%';});
    on('gearbox-select','change',(e)=>{this.gearboxMode=e.target.value;this.profile.gearbox=this.gearboxMode;saveCareerProfile(this.profile);if(this.state)this.state.gearboxMode=this.gearboxMode;});
    document.querySelectorAll('[data-close]').forEach((el)=>{const fn=()=>this.hideDialog(el.dataset.close);el.addEventListener('click',fn);this.eventHandlers.push(()=>el.removeEventListener('click',fn));});
  }

  setMenuTab(name) {
    const categories=['race','cars','tuning','paint','fast-race'];
    const valid=[...categories,'options','career','home'];
    const active=valid.includes(name)?name:'cars';
    const categoryIndex=categories.indexOf(active);
    const centerIndex=categoryIndex>=0?categoryIndex:this.menuTabIndex;
    if(categoryIndex>=0)this.menuTabIndex=categoryIndex;
    const visiblePanel=active;
    $('main-menu')?.classList.toggle('is-home',active==='home');
    const carCard=document.querySelector('#home-car-slot .menu-car-card, #menu-showcase-car-slot .menu-car-card');
    const cardTarget=$(active==='home'?'home-car-slot':'menu-showcase-car-slot');
    if(carCard&&cardTarget&&carCard.parentElement!==cardTarget)cardTarget.appendChild(carCard);
    document.querySelectorAll('[data-menu-panel]').forEach((panel)=>panel.classList.toggle('hidden',panel.dataset.menuPanel!==visiblePanel));
    document.querySelectorAll('[data-menu-tab]').forEach((button)=>button.classList.toggle('is-active',button.dataset.menuTab===active));

    // Keep navigation positions stable like a conventional racing-game menu.
    // Only the active state changes; tabs must never jump across the screen.
    document.querySelectorAll('.menu-nav-btn[data-menu-tab]').forEach((button)=>{
      const index = categories.indexOf(button.dataset.menuTab);
      button.style.order = String(index);
      button.classList.remove('is-out-of-range');
      button.setAttribute('aria-current', index === centerIndex ? 'page' : 'false');
    });
    const previous=$('menu-nav-prev'),next=$('menu-nav-next');
    if(previous)previous.disabled=false;
    if(next)next.disabled=false;
  }

  cycleMenuTab(direction) {
    const categories=['race','cars','tuning','paint','fast-race'];
    const step = direction < 0 ? -1 : 1;
    const index = (this.menuTabIndex + step + categories.length) % categories.length;
    this.setMenuTab(categories[index]);
    return index;
  }

  toggleAudio() {
    const enabled=this.audio.toggle();
    for(const id of ['audio-toggle-menu','audio-toggle']){const button=$(id);if(button)button.textContent=enabled?'SON ON':'SON OFF';}
    return enabled;
  }

  updateCityPreview(city='tokyo') {
    const preview=FREE_CITY_PREVIEWS[FREE_CITIES.has(city)?city:'tokyo']??FREE_CITY_PREVIEWS.tokyo;
    const set=(id,value)=>{const el=$(id);if(el)el.textContent=value;};
    set('world-preview-source',preview.source);
    set('world-preview-code',preview.code);
    set('world-preview-kicker',preview.kicker);
    set('world-preview-name',preview.name);
    set('world-preview-detail',preview.detail);
    set('world-preview-extent',preview.extent);
    $('world-preview')?.setAttribute('data-city-preview',FREE_CITIES.has(city)?city:'tokyo');
  }

  updateModeSummary() {
    const mode=$('mode-select')?.value??'freestyle';
    const track=$('track-select')?.value??'shinjuku-real';
    const selector=$('track-select');
    const citySelector=$('city-select');
    const selectedCity=FREE_CITIES.has(citySelector?.value)?citySelector.value:'tokyo';
    const circuitMode=mode==='campaign'||mode==='race'||mode==='drift';
    if(selector){
      selector.disabled=mode==='openworld'||mode==='highway';
      const real=selector.querySelector('option[value="shinjuku-real"]');if(real)real.disabled=circuitMode;
      if(circuitMode&&track==='shinjuku-real')selector.value=mode==='drift'?'ebisu-east':'tokyo-expressway';
    }
    if(citySelector)citySelector.disabled=mode!=='openworld';
    selector?.closest('label')?.classList.toggle('hidden',mode==='openworld'||mode==='highway');
    citySelector?.closest('label')?.classList.toggle('hidden',mode!=='openworld');
    this.selectedCity=selectedCity;
    this.updateCityPreview(selectedCity);
    const cityLabel=FREE_CITY_LABELS[selectedCity]??FREE_CITY_LABELS.tokyo;
    const desc={
      freestyle:'PRACTICE TRACK · Travaille les transferts de masse, l’angle et la précision de tes trajectoires.',
      campaign:'COMBO TRIAL · Enchaîne les secteurs, garde le multiplicateur actif et vise le meilleur score.',
      drift:'DRIFT ARENA · Parcs techniques, grandes épingles, transitions et score de glisse.',
      race:'TIME CHALLENGE · Trois tours chronométrés, six secteurs et un record à battre.',
      openworld:'FREE ROAM · Explore '+cityLabel+', ses rues éclairées, ses repères et son trafic.',
      highway:'NIGHT HIGHWAY · Rejoins l’autoroute nocturne, dépasse le trafic et maîtrise les grandes courbes.',
    };
    if($('mode-description'))$('mode-description').textContent=desc[mode]??desc.freestyle;
    document.querySelectorAll('[data-mode-pick]').forEach((button)=>{
      const active=button.dataset.modePick===mode;
      button.classList.toggle('is-active',active);
      button.setAttribute('aria-pressed',String(active));
    });
    if($('track-description')){
      $('track-description').textContent=mode==='openworld'?cityLabel+' · FREE ZONE':mode==='highway'?'TOKYO · EXPRESSWAY':mode==='drift'?'DRIFT PARK · '+(TRACKS[selector?.value??track]?.label??'EBISU EAST'):track==='shinjuku-real'?'SHINJUKU · TOKYO — DONNÉES URBAINES RÉELLES':(TRACKS[selector?.value??track]?.label??'Circuit de drift');
    }
    if($('track-subdescription')){
      $('track-subdescription').textContent=mode==='openworld'?'Quartier urbain stylisé, circulation, mobilier et monuments dédiés.':mode==='highway'?'Autoroute nocturne, trafic roulant et dépassements à haute vitesse.':mode==='drift'?'Parcours techniques, transitions, vibreurs et score de drift.':'Trajectoires, vibreurs et secteurs de drift.';
    }
    if($('start-game'))$('start-game').innerHTML=(mode==='openworld'?'ENTER '+cityLabel.split(' · ')[0]+' FREE ROAM':mode==='highway'?'ENTER NIGHT HIGHWAY':mode==='drift'?'ENTER DRIFT ARENA':mode==='campaign'?'START COMBO TRIAL':mode==='race'?'START TIME CHALLENGE':'START PRACTICE TRACK')+' <span>→</span>';
    this.profile.selectedMode=mode;
    this.profile.selectedTrack=selector?.value??track;
    this.profile.selectedCity=selectedCity;
    saveCareerProfile(this.profile);
    this.renderTrackBrowser(mode,selector?.value??track);
    this.renderCityBrowser(mode,selectedCity);
  }

  trackCategory(id,spec=TRACKS[id]) {
    if(!spec)return 'urban';
    if(spec.circuitType==='endurance'||/endurance|lemans/.test(id))return 'endurance';
    if(/ebisu|drift|tsukuba|dock|port/.test(id))return 'drift';
    if(['alps','forest','desert','sarthe'].includes(spec.city)||/touge|mountain|pass|ridge|canyon|alpine|fuji/.test(id))return 'mountain';
    if(/speedway|monaco|spa|grand-prix/.test(id))return 'grand-prix';
    return 'urban';
  }

  trackDistanceKm(spec) {
    if(Number.isFinite(spec?.targetLength)&&spec.targetLength>0)return spec.targetLength/1000;
    const points=Array.isArray(spec?.points)?spec.points:[];
    if(points.length<2)return null;
    let length=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if(!Array.isArray(a)||!Array.isArray(b))continue;
      length+=Math.hypot((b[0]??0)-(a[0]??0),(b[1]??0)-(a[1]??0));
    }
    if(spec.closed&&points.length>2)length+=Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1]);
    return length*getTrackWorldScale(spec)/1000;
  }

  drawTrackMap(canvas,id) {
    const spec=TRACKS[id],ctx=canvas?.getContext?.('2d');
    if(!spec||!ctx)return false;
    const width=canvas.width,height=canvas.height,category=this.trackCategory(id,spec);
    const accents={urban:'#62e8ff',mountain:'#a9a0ff',drift:'#ffb768',endurance:'#d8e6e9','grand-prix':'#ff8290'};
    const accent=accents[category]??accents.urban;
    ctx.clearRect(0,0,width,height);
    const bg=ctx.createLinearGradient(0,0,width,height);bg.addColorStop(0,'#0b1725');bg.addColorStop(1,'#080d19');
    ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
    ctx.strokeStyle='rgba(142,170,211,.10)';ctx.lineWidth=1;
    const step=Math.max(24,Math.round(width/10));
    for(let x=step;x<width;x+=step){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,height);ctx.stroke();}
    for(let y=step;y<height;y+=step){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();}
    const points=(spec.points??[]).filter(point=>Array.isArray(point)&&Number.isFinite(point[0])&&Number.isFinite(point[1]));
    if(points.length<2){ctx.fillStyle='#8094ae';ctx.font='700 11px Inter,Arial,sans-serif';ctx.textAlign='center';ctx.fillText('APERÇU INDISPONIBLE',width/2,height/2);return false;}
    const xs=points.map(point=>point[0]),ys=points.map(point=>point[1]);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const rangeX=Math.max(.01,maxX-minX),rangeY=Math.max(.01,maxY-minY),pad=Math.max(14,Math.min(width,height)*.13);
    const scale=Math.min((width-pad*2)/rangeX,(height-pad*2)/rangeY);
    const offsetX=(width-rangeX*scale)/2,offsetY=(height-rangeY*scale)/2;
    const project=point=>({x:offsetX+(point[0]-minX)*scale,y:height-(offsetY+(point[1]-minY)*scale)});
    const projected=points.map(project);
    const drawRoute=()=>{ctx.beginPath();ctx.moveTo(projected[0].x,projected[0].y);for(let i=1;i<projected.length;i++)ctx.lineTo(projected[i].x,projected[i].y);if(spec.closed)ctx.closePath();};
    drawRoute();ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle=accent;ctx.globalAlpha=.18;ctx.lineWidth=Math.max(12,height*.11);ctx.shadowColor=accent;ctx.shadowBlur=18;ctx.stroke();
    ctx.globalAlpha=1;ctx.shadowBlur=0;drawRoute();ctx.strokeStyle=accent;ctx.lineWidth=Math.max(4,height*.042);ctx.stroke();
    drawRoute();ctx.strokeStyle='rgba(239,246,255,.82)';ctx.lineWidth=Math.max(1.3,height*.012);ctx.setLineDash([5,6]);ctx.stroke();ctx.setLineDash([]);
    const start=project(Array.isArray(spec.start)?spec.start:points[0]);
    ctx.beginPath();ctx.arc(start.x,start.y,Math.max(4,height*.045),0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
    ctx.beginPath();ctx.arc(start.x,start.y,Math.max(7,height*.075),0,Math.PI*2);ctx.strokeStyle=accent;ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='rgba(241,246,255,.72)';ctx.font='800 9px Inter,Arial,sans-serif';ctx.textAlign='left';ctx.fillText('START',Math.min(width-38,start.x+8),Math.max(12,start.y-7));
    ctx.fillStyle='rgba(189,205,225,.52)';ctx.font='700 8px Inter,Arial,sans-serif';ctx.textAlign='right';ctx.fillText((spec.code??id).toUpperCase(),width-9,height-8);
    return true;
  }

  bindTrackBrowser() {
    const root=$('track-browser');
    if(!root||this.trackBrowserBound)return false;
    const action=(event)=>{
      const filter=event.target.closest('[data-track-filter]');
      if(filter){this.trackBrowserFilter=filter.dataset.trackFilter??'all';this.renderTrackBrowser();return;}
      const choice=event.target.closest('[data-track-pick]');
      if(choice&&!choice.disabled){const selector=$('track-select');if(selector){selector.value=choice.dataset.trackPick;selector.dispatchEvent(new Event('change',{bubbles:true}));}}
    };
    root.addEventListener('click',action);
    this.eventHandlers.push(()=>root.removeEventListener('click',action));
    this.trackBrowserBound=true;
    this.renderTrackBrowser();
    return true;
  }

  renderTrackBrowser(mode=$('mode-select')?.value??'freestyle',selectedId=$('track-select')?.value??'shinjuku-real') {
    const root=$('track-browser'),grid=$('track-card-grid');
    if(!root||!grid)return;
    const cityMode=mode==='openworld'||mode==='highway';
    root.classList.toggle('is-city-mode',cityMode);
    const spec=TRACKS[selectedId]??TRACKS['tokyo-expressway'];
    const name=$('track-preview-name'),code=$('track-preview-code'),length=$('track-preview-length'),type=$('track-preview-type'),canvas=$('track-preview-canvas');
    if(name)name.textContent=cityMode?(mode==='openworld'?'FREE ROAM · '+(FREE_CITY_LABELS[$('city-select')?.value]??'TOKYO'):'TOKYO EXPRESSWAY'):spec.label;
    if(code)code.textContent=cityMode?'OPEN WORLD':(spec.code??selectedId.toUpperCase());
    if(length){const distance=this.trackDistanceKm(spec);length.textContent=distance?distance.toFixed(2)+' KM':'TRACÉ ORIGINAL';}
    if(type)type.textContent=cityMode?(mode==='openworld'?'VILLE OUVERTE':'AUTOROUTE'):({urban:'CIRCUIT URBAIN',mountain:'ROUTE DE MONTAGNE',drift:'DRIFT PARK',endurance:'ENDURANCE','grand-prix':'GRAND PRIX'})[this.trackCategory(selectedId,spec)]??'CIRCUIT';
    if(canvas&&!cityMode)this.drawTrackMap(canvas,selectedId);
    root.querySelectorAll('[data-track-filter]').forEach(button=>{
      const active=button.dataset.trackFilter===(this.trackBrowserFilter??'all');
      button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));
    });
    grid.replaceChildren();
    const modeTrackBlocked=mode==='campaign'||mode==='race'||mode==='drift';
    const entries=Object.entries(TRACKS).filter(([id,item])=>{
      if(this.trackBrowserFilter!=='all'&&this.trackCategory(id,item)!==this.trackBrowserFilter)return false;
      if(modeTrackBlocked&&id==='shinjuku-real')return false;
      return true;
    });
    for(const [id,item] of entries){
      const distance=this.trackDistanceKm(item),button=document.createElement('button');
      button.type='button';button.className='track-choice'+(id===selectedId?' is-selected':'');button.dataset.trackPick=id;button.setAttribute('aria-pressed',String(id===selectedId));
      const art=document.createElement('canvas');art.className='track-choice-map';art.width=300;art.height=112;art.setAttribute('aria-hidden','true');
      const info=document.createElement('span');info.className='track-choice-info';
      const title=document.createElement('strong');title.textContent=item.label;
      const meta=document.createElement('small');meta.textContent=(item.code??id.toUpperCase())+'  ·  '+(distance?distance.toFixed(2)+' KM':'TRACÉ ORIGINAL');
      info.append(title,meta);button.append(art,info);grid.append(button);this.drawTrackMap(art,id);
    }
    const count=$('track-browser-count');if(count)count.textContent=entries.length+' CIRCUITS';
    const empty=$('track-browser-empty');if(empty)empty.classList.toggle('hidden',entries.length>0);
  }

  drawCityMap(canvas,city='tokyo') {
    const ctx=canvas?.getContext?.('2d');if(!ctx)return false;
    const w=canvas.width,h=canvas.height;
    const palettes={
      tokyo:{sky:['#11192f','#243d55'],building:['#172536','#283c50','#1d3145'],lights:['#54e6f4','#ffb46e','#e95c82']},
      paris:{sky:['#18212c','#435363'],building:['#29333b','#4a514f','#363f49'],lights:['#f5c27b','#f4e3ba','#8bd2d6']},
      la:{sky:['#3b1f26','#d17b49'],building:['#4b353a','#74604d','#2b3945'],lights:['#ffbd78','#f17b58','#e8d2a4']},
      port:{sky:['#0d1d2b','#42606a'],building:['#1b2c37','#3a4b50','#253d49'],lights:['#65d8e6','#ffc477','#d96f58']},
      london:{sky:['#111d2a','#45515a'],building:['#303b42','#51565a','#26343d'],lights:['#ffc77f','#dce4e5','#8ed8de']},
      seoul:{sky:['#101d37','#2a4272'],building:['#182c49','#304b69','#293d63'],lights:['#60e4ff','#c48bff','#ffbf7a']},
      dubai:{sky:['#251e39','#b57b63'],building:['#273d50','#526d82','#33475d'],lights:['#ffd18c','#72dff0','#ff9e7b']},
      neo:{sky:['#090c24','#321c58'],building:['#121d3b','#243253','#321c46'],lights:['#55edff','#fd59c9','#ad8aff']},
      newyork:{sky:['#152338','#52718a'],building:['#203249','#334e63','#18283b'],lights:['#d4ecff','#ffc77c','#78d8e6']},
      barcelona:{sky:['#2b2f48','#d68b6b'],building:['#64534b','#7a6659','#3f5157'],lights:['#ffd19a','#75d8df','#f3a47b']},
      rome:{sky:['#453045','#d89a6d'],building:['#816a59','#675247','#a1876c'],lights:['#ffdc9b','#e6b278','#9bd7d1']},
      sydney:{sky:['#153247','#79a9bf'],building:['#243f55','#4d7180','#2c5366'],lights:['#9beaff','#f8d49b','#8fe0c8']}
    };
    const p=palettes[city]??palettes.tokyo,g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,p.sky[0]);g.addColorStop(1,p.sky[1]);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    let seed=0;for(let i=0;i<city.length;i++)seed=(Math.imul(seed,31)+city.charCodeAt(i))>>>0;
    const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const horizon=h*.73;ctx.fillStyle='rgba(4,8,17,.24)';ctx.fillRect(0,horizon,w,h-horizon);
    for(let i=0;i<31;i++){
      const bw=w*(.022+rnd()*.048),bh=h*(.18+rnd()*.48),x=(i/30)*w-bw*.5+(rnd()-.5)*w*.025,y=horizon-bh;
      ctx.fillStyle=p.building[Math.floor(rnd()*p.building.length)];ctx.fillRect(x,y,bw,bh);
      if(['paris','rome','barcelona'].includes(city)){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+bw*.5,y-h*.045);ctx.lineTo(x+bw,y);ctx.closePath();ctx.fill();}
      else if(city==='dubai'&&i%5===0){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+bw*.5,y-h*.11);ctx.lineTo(x+bw,y);ctx.closePath();ctx.fill();}
      const cols=Math.max(1,Math.floor(bw/9)),rows=Math.max(1,Math.floor(bh/11));
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
        if(rnd()>.56)continue;ctx.globalAlpha=.35+rnd()*.55;ctx.fillStyle=p.lights[Math.floor(rnd()*p.lights.length)];
        ctx.fillRect(x+4+col*(bw-6)/cols,y+5+row*(bh-8)/rows,Math.max(1,bw/(cols*4.8)),Math.max(1,bh/(rows*5.2)));
      }ctx.globalAlpha=1;
    }
    if(city==='port'||city==='sydney'){ctx.fillStyle='rgba(30,126,155,.34)';ctx.fillRect(0,horizon-2,w,5);ctx.strokeStyle='rgba(99,207,230,.38)';ctx.lineWidth=1;for(let i=0;i<14;i++){const y=horizon+5+i*3;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}}
    ctx.fillStyle='rgba(6,9,17,.92)';ctx.beginPath();ctx.moveTo(w*.36,horizon);ctx.lineTo(w*.64,horizon);ctx.lineTo(w*.95,h);ctx.lineTo(w*.05,h);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(241,213,147,.82)';ctx.lineWidth=Math.max(1.3,w*.006);ctx.setLineDash([w*.035,w*.03]);ctx.beginPath();ctx.moveTo(w*.5,horizon+6);ctx.lineTo(w*.5,h);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='rgba(255,255,255,.65)';ctx.font='800 '+Math.max(8,h*.055)+'px Inter,Arial,sans-serif';ctx.textAlign='left';
    ctx.fillText((FREE_CITY_PREVIEWS[city]?.code??city).toUpperCase(),12,h-10);return true;
  }

  bindCityBrowser() {
    const root=$('city-browser');if(!root||this.cityBrowserBound)return false;
    const action=(event)=>{const choice=event.target.closest('[data-city-pick]');if(choice){const selector=$('city-select');if(selector){selector.value=choice.dataset.cityPick;selector.dispatchEvent(new Event('change',{bubbles:true}));}}};
    root.addEventListener('click',action);this.eventHandlers.push(()=>root.removeEventListener('click',action));
    this.cityBrowserBound=true;this.renderCityBrowser($('mode-select')?.value??'freestyle',$('city-select')?.value??'tokyo');return true;
  }

  renderCityBrowser(mode='freestyle',selectedCity='tokyo') {
    const root=$('city-browser'),grid=$('city-card-grid');if(!root||!grid)return;
    const active=mode==='openworld';root.classList.toggle('hidden',!active);
    const city=FREE_CITIES.has(selectedCity)?selectedCity:'tokyo',preview=FREE_CITY_PREVIEWS[city]??FREE_CITY_PREVIEWS.tokyo;
    const set=(id,value)=>{const el=$(id);if(el)el.textContent=value;};
    set('city-preview-name',preview.name);set('city-preview-code',preview.code);set('city-preview-source',preview.source);set('city-preview-detail',preview.detail);set('city-preview-extent',preview.extent);
    if($('city-preview-canvas'))this.drawCityMap($('city-preview-canvas'),city);
    grid.replaceChildren();
    for(const id of FREE_CITIES){
      const data=FREE_CITY_PREVIEWS[id]??FREE_CITY_PREVIEWS.tokyo,button=document.createElement('button');
      button.type='button';button.className='city-choice'+(id===city?' is-selected':'');button.dataset.cityPick=id;button.setAttribute('aria-pressed',String(id===city));
      const art=document.createElement('canvas');art.className='city-choice-art';art.width=240;art.height=92;art.setAttribute('aria-hidden','true');
      const info=document.createElement('span');info.className='city-choice-info';const title=document.createElement('strong');title.textContent=data.name;
      const meta=document.createElement('small');meta.textContent=data.code+' · '+data.extent;info.append(title,meta);button.append(art,info);grid.append(button);this.drawCityMap(art,id);
    }
    set('city-browser-count',FREE_CITIES.size+' DESTINATIONS');
  }

  drawCarCollectionArt(canvas,id) {
    const ctx=canvas?.getContext?.('2d');if(!ctx)return false;
    const w=canvas.width,h=canvas.height;
    const keys=Object.keys(CAR_CATALOG),index=Math.max(0,keys.indexOf(id));
    const palettes=['#52dce9','#86a9ff','#a5b4c7','#e16f72','#c5a36d','#a0aa9f','#e3b2a1','#c28be5','#ef7059','#9ba7b6','#4abbd7','#6c8cba'];
    const accent=palettes[index%palettes.length];
    const sky=ctx.createLinearGradient(0,0,w,h);sky.addColorStop(0,'#142238');sky.addColorStop(1,'#080e1a');
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='rgba(180,202,240,.10)';ctx.lineWidth=1;
    for(let x=14;x<w;x+=28){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
    ctx.fillStyle='rgba(3,6,13,.85)';ctx.fillRect(0,h*.78,w,h*.22);
    ctx.strokeStyle='rgba(255,255,255,.32)';ctx.setLineDash([8,7]);ctx.beginPath();ctx.moveTo(0,h*.91);ctx.lineTo(w,h*.91);ctx.stroke();ctx.setLineDash([]);
    const suv=id==='suv',sedan=['sedan','sportSedan','navySedan'].includes(id),hatch=id==='hatch',convertible=id==='convertible',wedge=id==='retroWedge';
    const baseY=h*.70,front=w*.84,rear=w*.16,roofTop=suv?h*.25:sedan?h*.34:h*.39;
    const roofRear=convertible?h*.55:roofTop,roofFront=suv?h*.31:h*.47;
    ctx.save();ctx.shadowColor=accent;ctx.shadowBlur=15;
    ctx.beginPath();ctx.moveTo(rear,baseY-h*.10);ctx.lineTo(w*.22,baseY-h*.27);
    ctx.lineTo(w*.34,roofRear);ctx.lineTo(w*.62,roofFront);
    ctx.lineTo(w*.76,baseY-h*.23);ctx.lineTo(front,baseY-h*.11);
    ctx.lineTo(front-h*.015,baseY+h*.015);ctx.lineTo(rear+h*.02,baseY+h*.015);ctx.closePath();
    const body=ctx.createLinearGradient(0,roofTop,0,baseY);
    body.addColorStop(0,accent);body.addColorStop(.55,'#263f59');body.addColorStop(1,'#0e1828');
    ctx.fillStyle=body;ctx.fill();ctx.restore();
    ctx.strokeStyle='rgba(235,247,255,.62)';ctx.lineWidth=1.5;ctx.stroke();
    ctx.beginPath();ctx.moveTo(w*.36,roofRear+2);ctx.lineTo(w*.61,roofFront+2);ctx.lineTo(w*.69,baseY-h*.19);ctx.lineTo(w*.31,baseY-h*.19);ctx.closePath();
    ctx.fillStyle='rgba(17,34,52,.94)';ctx.fill();ctx.strokeStyle='rgba(197,222,245,.55)';ctx.stroke();
    ctx.fillStyle='rgba(230,242,255,.62)';ctx.fillRect(front-4,baseY-h*.105,4,3);
    ctx.fillStyle='#ff6969';ctx.fillRect(rear+1,baseY-h*.11,5,4);
    for(const x of [w*.31,w*.69]){
      ctx.beginPath();ctx.arc(x,baseY+h*.005,h*.13,0,Math.PI*2);ctx.fillStyle='#070a10';ctx.fill();
      ctx.beginPath();ctx.arc(x,baseY+h*.005,h*.087,0,Math.PI*2);ctx.fillStyle='#8c9eac';ctx.fill();
      ctx.beginPath();ctx.arc(x,baseY+h*.005,h*.055,0,Math.PI*2);ctx.fillStyle='#1b2b3c';ctx.fill();
      ctx.strokeStyle=accent;ctx.lineWidth=2;ctx.stroke();
    }
    ctx.restore();return true;
  }

  renderQuickRacePreview() {
    const id=$('quick-track')?.value??'le-mans-24h';
    const spec=TRACKS[id]??TRACKS['le-mans-24h'];
    const set=(key,value)=>{const el=$(key);if(el)el.textContent=String(value);};
    set('quick-track-name',spec.label);
    set('quick-track-code',spec.code??id.toUpperCase());
    const distance=this.trackDistanceKm(spec);
    set('quick-track-length',distance?distance.toFixed(2)+' KM':'TRACÉ ORIGINAL');
    set('quick-track-category',({
      urban:'CIRCUIT URBAIN',mountain:'ROUTE DE MONTAGNE',drift:'DRIFT PARK',
      endurance:'ENDURANCE', 'grand-prix':'GRAND PRIX'
    })[this.trackCategory(id,spec)]??'CIRCUIT');
    const recommended=spec.recommendedTime??(['alps','forest','desert','sarthe'].includes(spec.city)?'day':'night');
    set('quick-track-time',recommended==='day'?'JOUR':'NUIT');
    const canvas=$('quick-track-map');
    if(canvas)this.drawTrackMap(canvas,id);
  }

  bindCarBrowser() {
    const root=$('car-collection-grid');
    if(!root||this.carBrowserBound)return false;
    const action=(event)=>{
      const choice=event.target.closest('[data-car-pick]');
      if(!choice)return;
      const id=choice.dataset.carPick;
      if(!CAR_CATALOG[id])return;
      const selector=$('car-select');
      if(selector){selector.value=id;selector.dispatchEvent(new Event('change',{bubbles:true}));}
    };
    root.addEventListener('click',action);
    this.eventHandlers.push(()=>root.removeEventListener('click',action));
    this.carBrowserBound=true;
    this.renderCarBrowser();
    return true;
  }

  renderCarBrowser() {
    const grid=$('car-collection-grid');
    if(!grid)return;
    const entries=Object.entries(CAR_CATALOG);
    const owned=this.profile?.ownedCars??[];
    const selected=this.car?.id??this.profile?.selectedCar??'sports';
    grid.replaceChildren();
    for(const [id,spec] of entries){
      const isOwned=owned.includes(id),isSelected=id===selected;
      const card=document.createElement('button');
      card.type='button';card.className='car-collection-card'+(isSelected?' is-selected':'')+(isOwned?' is-owned':'');
      card.dataset.carPick=id;card.setAttribute('aria-pressed',String(isSelected));
      const art=document.createElement('canvas');art.className='car-collection-art';art.width=360;art.height=150;art.setAttribute('aria-hidden','true');
      this.drawCarCollectionArt(art,id);
      const info=document.createElement('span');info.className='car-collection-info';
      const category=document.createElement('small');category.textContent=id==='sports'?'FLAGSHIP / GT':id==='gt'?'JDM / COUPÉ':id==='suv'?'SPORT UTILITY':id==='convertible'?'GRAND TOURING':id==='driftClassic'?'DRIFT CLASSIC':id==='navySedan'?'AWD / EXECUTIVE':'SPORT';
      const name=document.createElement('strong');name.textContent=spec.label;
      const stats=document.createElement('span');stats.className='car-collection-stats';
      stats.textContent=Math.round(spec.power/735.5)+' CH  ·  '+spec.drive+'  ·  '+Math.round(spec.torque)+' NM';
      const price=document.createElement('span');price.className='car-collection-price';
      price.textContent=isOwned?'VÉHICULE POSSÉDÉ':'PRIX · '+(spec.price??0).toLocaleString('fr-FR')+' CR';
      const action=document.createElement('span');action.className='car-collection-action';
      action.textContent=isSelected?'SÉLECTIONNÉ':isOwned?'CHOISIR':'ACHETER / CHOISIR';
      info.append(category,name,stats,price,action);card.append(art,info);grid.append(card);
    }
    const count=$('car-collection-count');
    if(count)count.textContent=owned.length+' / '+entries.length+' POSSÉDÉES';
    const wallet=$('car-collection-wallet');
    if(wallet)wallet.textContent=(this.profile?.credits??0).toLocaleString('fr-FR')+' CR';
  }

  renderTuningSummary() {
    const id=this.car?.id??this.profile?.selectedCar??'sports';
    const spec=CAR_CATALOG[id]??CAR_CATALOG.sports;
    const powerCv=Math.round(spec.power/735.5);
    const tier=PERFORMANCE_TIERS[this.performanceTier]??PERFORMANCE_TIERS.stock;
    const set=(key,value)=>{const el=$(key);if(el)el.textContent=String(value);};
    set('tuning-car-name',spec.label);
    set('tuning-car-drive',spec.drive);
    set('tuning-car-power',powerCv+' CH');
    set('tuning-car-torque',Math.round(spec.torque)+' NM');
    set('tuning-car-mass',Math.round(spec.mass)+' KG');
    set('tuning-car-mass-copy',Math.round(spec.mass)+' KG');
    set('tuning-car-tier',tier.label.toUpperCase());
    const owned=this.profile?.ownedUpgrades?.includes(this.performanceTier)??(this.performanceTier==='stock');
    set('tuning-car-tier-state',owned?'KIT ACQUIS':'KIT À INSTALLER');
    const bars=[
      ['tuning-power-fill',powerCv/600],
      ['tuning-torque-fill',spec.torque/800],
      ['tuning-mass-fill',1-(spec.mass-1100)/1800],
    ];
    bars.forEach(([key,value])=>{const el=$(key);if(el)el.style.width=(Math.max(8,Math.min(100,value*100)))+'%';});
    set('tuning-wheel-style-label',String(this.wheelStyle).replace(/-/g,' ').toUpperCase());
    set('tuning-stance-label',(this.stance.rideHeight??0)+' MM  ·  '+(this.stance.camber??0)+'°');
    set('tuning-aero-label',this.spoilerStyle+' / '+this.exhaustStyle);
  }

  renderPaintSummary() {
    const paint=this.paint??this.profile?.paint??'#16b9c9';
    const set=(id,value)=>{const el=$(id);if(el)el.textContent=String(value);};
    const chip=$('paint-live-chip');
    if(chip)chip.style.backgroundColor=paint;
    set('paint-live-hex',paint.toUpperCase());
    const palette=[['#141820','NOIR GRAPHITE'],['#e7e9ed','BLANC NACRÉ'],['#9f1d2b','ROUGE COMPÉTITION'],['#146b9c','BLEU NUIT'],['#16b9c9','CYAN NÉON'],['#b5a16b','OR SATINÉ']];
    const name=palette.find(([hex])=>hex.toLowerCase()===paint.toLowerCase())?.[1]??'COULEUR PERSONNALISÉE';
    set('paint-live-name',name);
    document.querySelectorAll('[data-paint-pick]').forEach(button=>{
      const active=button.dataset.paintPick?.toLowerCase()===paint.toLowerCase();
      button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));
    });
  }

  renderOwnedCarSummary() {
    const grid=$('career-owned-cars');
    if(!grid)return;
    const owned=this.profile?.ownedCars??[];
    grid.replaceChildren();
    for(const id of owned){
      const spec=CAR_CATALOG[id];if(!spec)continue;
      const item=document.createElement('span');item.className='career-owned-car'+(id===this.car?.id?' is-current':'');
      const name=document.createElement('strong');name.textContent=spec.label;
      const meta=document.createElement('small');meta.textContent=spec.drive+' · '+Math.round(spec.power/735.5)+' CH';
      item.append(name,meta);grid.append(item);
    }
    const count=$('career-owned-count');
    if(count)count.textContent=owned.length+' / '+Object.keys(CAR_CATALOG).length+' VOITURES';
  }

  updateCareerUI() {
    const credits=this.profile?.credits??25000;
    for(const id of ['menu-wallet','career-credits']){const el=$(id);if(el)el.textContent=credits.toLocaleString('fr-FR')+' CR';}
    if($('career-sessions'))$('career-sessions').textContent=String(this.profile.sessions??0);
    if($('career-best'))$('career-best').textContent=Math.floor(this.profile.bestScore??0).toLocaleString('fr-FR');
    if($('career-reward'))$('career-reward').textContent='+'+Math.floor(this.profile.lastReward??0).toLocaleString('fr-FR')+' CR';
    if($('career-last-score'))$('career-last-score').textContent=Math.floor(this.profile.lastScore??0).toLocaleString('fr-FR');
    if($('career-last-combo'))$('career-last-combo').textContent='×'+Number(this.profile.lastCombo??1).toFixed(1);
    if($('career-last-drift'))$('career-last-drift').textContent=Math.floor(this.profile.lastDriftSeconds??0)+' S';
    const breakdown=this.profile.lastRewardBreakdown??{};
    if($('career-reward-detail'))$('career-reward-detail').textContent='DRIFT '+Math.floor(breakdown.score??0).toLocaleString('fr-FR')+' · COMBO '+Math.floor(breakdown.combo??0).toLocaleString('fr-FR')+' · SECTEURS '+Math.floor(breakdown.sectors??0).toLocaleString('fr-FR')+' CR';
    if($('career-distance'))$('career-distance').textContent=(Number(this.profile.totalDistance??0)/1000).toFixed(1)+' KM';
    const homeSessions=Math.max(0,Math.floor(this.profile.sessions??0));
    const homeBestScore=Math.max(0,Math.floor(this.profile.bestScore??0));
    const homeCredits=Math.max(0,Math.floor(this.profile.credits??25000));
    if($('home-progress-value'))$('home-progress-value').textContent=String(homeSessions).padStart(2,'0');
    if($('home-progress-score'))$('home-progress-score').textContent=homeBestScore.toLocaleString('fr-FR');
    if($('home-progress-credits'))$('home-progress-credits').textContent=homeCredits.toLocaleString('fr-FR');
    if($('home-progress-fill'))$('home-progress-fill').style.width=Math.min(100,homeSessions/20*100)+'%';
    this.updateCarOptions();this.renderCarBrowser();this.renderTuningSummary();this.renderPaintSummary();this.renderOwnedCarSummary();this.updatePerformanceTierUI();
  }

  updateCarOptions() {
    document.querySelectorAll('#car-select option,#garage-car option').forEach((option)=>{
      const spec=CAR_CATALOG[option.value];if(!spec)return;
      const owned=this.profile.ownedCars.includes(option.value);
      option.textContent=spec.label+' · '+(owned?'POSSÉDÉ':spec.price.toLocaleString('fr-FR')+' CR');
    });
  }

  selectCar(id) {
    const spec=CAR_CATALOG[id]??CAR_CATALOG.sports;
    if(!this.profile.ownedCars.includes(id)){
      const price=spec.price??0;
      if(this.profile.credits<price){
        this.toast('Crédits insuffisants · '+price.toLocaleString('fr-FR')+' CR requis');
        if($('car-select'))$('car-select').value=this.car?.id??'sports';
        if($('garage-car'))$('garage-car').value=this.car?.id??'sports';
        return null;
      }
      this.profile.credits-=price;this.profile.ownedCars.push(id);this.toast('Véhicule acquis · '+spec.label);
    }
    const next=this.car?.id===id?this.car:this.changeCar(id);
    this.profile.selectedCar=id;saveCareerProfile(this.profile);
    if($('car-select'))$('car-select').value=id;if($('garage-car'))$('garage-car').value=id;
    this.updateCareerUI();return next;
  }

  bindKeyboard() {
    const down=(e)=>{
      if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
      if(e.repeat)return;this.keys.add(e.code);
      if(e.code==='Escape'){if(!$('pause').classList.contains('hidden'))this.resume();else if(this.started)this.pause();}
      if(e.code==='KeyF')this.toggleLights();
      if(e.code==='KeyR'&&this.started)this.resetCar();
      if(e.code==='KeyB'&&this.started)this.showDialog('garage');
      if(e.code==='AltLeft'&&this.started)this.shiftGear(1);
      if(e.code==='ControlLeft'&&this.started)this.shiftGear(-1);
      if(e.code==='KeyC'&&this.started)this.cycleCamera();
    };
    const up=(e)=>this.keys.delete(e.code);
    const blur=()=>this.keys.clear();
    window.addEventListener('keydown',down,{capture:true,passive:false});window.addEventListener('keyup',up,{capture:true});window.addEventListener('blur',blur);
    this.eventHandlers.push(()=>window.removeEventListener('keydown',down,true),()=>window.removeEventListener('keyup',up,true),()=>window.removeEventListener('blur',blur));
  }

  bindTouchControls() {
    const controls=document.querySelectorAll('[data-control]');
    controls.forEach((button)=>{
      const key=button.dataset.control;
      const down=(event)=>{event.preventDefault();this.touchControls.add(key);button.classList.add('active');button.setPointerCapture?.(event.pointerId);};
      const up=(event)=>{event.preventDefault();this.touchControls.delete(key);button.classList.remove('active');};
      button.addEventListener('pointerdown',down,{passive:false});
      button.addEventListener('pointerup',up,{passive:false});
      button.addEventListener('pointercancel',up,{passive:false});
      button.addEventListener('lostpointercapture',up,{passive:false});
      this.eventHandlers.push(()=>button.removeEventListener('pointerdown',down),()=>button.removeEventListener('pointerup',up),()=>button.removeEventListener('pointercancel',up),()=>button.removeEventListener('lostpointercapture',up));
    });
  }

  async startFromMenu() {
    if(this.loadingStart)return;
    this.audio.unlock();
    this.loadingStart=true;
    this.sessionWorldReady=false;
    this.diagnostics.start('session-start','Préparation de la session','Chargement du monde, du circuit et des véhicules.');
    this.diagnostics.setLoadingVisible(true,'Préparation de la session');
    const progressTimer=setInterval(()=>{
      const ready=Boolean(this.sessionWorldReady);
      this.diagnostics.progress('session-start','Préparation de la session',ready?'Environnement jouable prêt.':'Construction de l’environnement…',ready?100:35);
    },350);
    try {
      const mode=$('mode-select').value;
      let selectedTrack=$('track-select')?.value??'shinjuku-real';
      const selectedCity=FREE_CITIES.has($('city-select')?.value)?$('city-select').value:'tokyo';
      if(selectedTrack==='shinjuku-real'&&(mode==='campaign'||mode==='race'||mode==='drift'))selectedTrack=mode==='drift'?'ebisu-east':'tokyo-expressway';
      const carId=$('car-select').value;
      const quality=$('quality-select').value;
      const weather=$('weather-select').value;
      const timeMode=$('time-select').value;
      const paint=$('paint-select').value;
      const invertSteering=$('steering-invert').value==='yes';
      const qualityChanged=quality!==this.quality;
      if(!this.profile.ownedCars.includes(carId)||carId!==this.car.id)this.selectCar(carId);
      if(qualityChanged){
        this.quality=quality;this.renderer.setQuality(quality);this.applySceneQualityLabel();
        this.world?.setQuality?.(this.renderer.profile);
        this.effects.dispose();this.effects=new DriftEffects(this.renderer.scene,this.renderer.profile);
      }
      this.mode=mode;this.invertSteering=invertSteering;this.gearboxMode=$('gearbox-select')?.value??'auto';
      this.profile.gearbox=this.gearboxMode;this.profile.selectedMode=mode;this.profile.selectedTrack=selectedTrack;this.profile.selectedCity=selectedCity;saveCareerProfile(this.profile);
      this.weather=weather==='rain'?'rain':'dry';this.weatherMode=weather;this.timeMode=timeMode;this.paint=paint;this.car.setColor(paint);this.state.gearboxMode=this.gearboxMode;
      this.weatherClock=0;
      if(timeMode==='day')this.time=13.2;else if(timeMode==='sunset')this.time=19.0;else if(timeMode==='night')this.time=22.3;
      await this.prepareSessionWorld(mode,selectedTrack,selectedCity);
      this.sessionWorldReady=true;
      this.diagnostics.progress('session-start','Préparation de la session','Circuit et zone de départ prêts.',100);
      this.resetCar({resetSessionStats:true});
      this.state.gearboxMode=this.gearboxMode;this.sessionDistanceStart=this.state.totalDistance??0;this.sessionStartedAt=performance.now();this.sessionPaid=false;
      this.campaignCheckpointIndex=0;this.campaignCheckpointsHit=0;this.campaignLaps=0;this.campaignComplete=false;this.campaignGateSample=null;
      this.renderer.updateLighting({time:this.time,wetness:this.weather==='rain'?.72:0,city:this.city});
      this.world?.setWeather?.(this.weather==='rain'?.72:0);
      this.autoHeadlights=this.time>19||this.time<6;this.car.setHeadlights(this.autoHeadlights);this.headlights=this.autoHeadlights;
      this.started=true;this.paused=false;
      $('main-menu').classList.add('hidden');$('loading').classList.add('hidden');$('hud').classList.remove('hidden');
      this.canvas?.focus?.({ preventScroll: true });
      const location=mode==='openworld'?(FREE_CITY_LABELS[this.city]??'CITY')+' · FREE ZONE':mode==='highway'?'TOKYO · EXPRESSWAY':this.world instanceof ShinjukuWorld?'TOKYO · SHINJUKU 2025':(TRACKS[this.track]?.label??this.track).replace(' · ',' / ');
      $('location-label').textContent=location;
      const hasRaceProgress=mode==='campaign'||mode==='race';
      const campaign=$('campaign-progress');
      if(campaign){
        campaign.classList.toggle('hidden',!hasRaceProgress);
        campaign.textContent=mode==='race'?'TOUR 1/3 · SECTEUR 1/6 · 00:00.00':'SECTEUR 1/6 · TOUR 1/2';
      }
      this.toast(this.world instanceof ShinjukuWorld&&this.world.usingFallback?'Rue de démarrage temporaire · Shinjuku continue de charger':'SESSION PRÊTE · '+mode.toUpperCase());
      this.updateCareerUI();
    } catch(error) {
      const message=error?.message||String(error);
      this.diagnostics.error('start-sequence','Démarrage de la partie',message);this.diagnostics.showPanel(true);
      $('main-menu').classList.remove('hidden');this.toast('Chargement interrompu · '+message.slice(0,90));
    } finally {clearInterval(progressTimer);this.loadingStart=false;this.sessionWorldReady=false;this.diagnostics.setLoadingVisible(false);}
  }

  async prepareSessionWorld(mode, selectedTrack, selectedCity = 'tokyo') {
    this.traffic?.dispose();
    this.traffic = null;

    const useRealShinjuku = mode === 'freestyle' && selectedTrack === 'shinjuku-real';
    if (useRealShinjuku) {
      if (this.world instanceof ShinjukuWorld && !this.world.disposed) {
        const ready = this.menuPreviewPromise
          ? await this.menuPreviewPromise
          : await this.world.prepareInitialArea(0, 0, (done, total, elapsed = 0, phase = 'loading', detail = '') => {
            const percent = phase === 'ready' ? 100 : Math.min(95, done / Math.max(1, total) * 90);
            this.diagnostics.progress('session-start', 'Shinjuku · Project PLATEAU', detail || String(done) + '/' + String(total) + ' couches · ' + elapsed.toFixed(1) + ' s', percent);
          });
        if (!ready && !this.world.ready) throw new Error('Shinjuku n’a pas pu ouvrir sa zone de départ.');
      } else {
        const nextWorld = new ShinjukuWorld(this.renderer.scene, {
          camera: this.renderer.camera,
          renderer: this.renderer.renderer,
          quality: this.renderer.profile,
          diagnostics: this.diagnostics,
          onRealWorldReady: (spawn, previousSpawn) => this.handleLateShinjukuSpawn(spawn, previousSpawn),
        });
        try {
          await nextWorld.prepareInitialArea(0, 0, (done, total, elapsed = 0, phase = 'loading', detail = '') => {
            const percent = phase === 'ready' ? 100 : phase === 'fallback' ? 98 : Math.min(95, done / Math.max(1, total) * 90);
            this.diagnostics.progress('session-start', 'Shinjuku · Project PLATEAU', detail || String(done) + '/' + String(total) + ' couches · ' + elapsed.toFixed(1) + ' s', percent);
          });
        } catch (error) {
          nextWorld.dispose();
          throw error;
        }
        const previousWorld = this.world;
        this.world = nextWorld;
        this.menuPreviewWorld = nextWorld;
        this.menuPreviewPromise = Promise.resolve(true);
        previousWorld?.dispose();
      }
      this.city = 'tokyo';
      this.track = 'shinjuku-real';
      this.world.startStreetLife?.();
      this.traffic = new TrafficSystem(this.renderer.scene, {
        ...this.renderer.profile,
        traffic: Math.min(this.renderer.profile.traffic ?? 7, 7),
      }, this.diagnostics, { corridor: this.world.spawnPoint, renderer: this.renderer.renderer });
      return this.world;
    }

    const trackId = mode === 'openworld' || mode === 'highway'
      ? 'tokyo-expressway'
      : (TRACKS[selectedTrack] ? selectedTrack : 'tokyo-expressway');
    const trackSpec = TRACKS[trackId];
    const city = mode === 'openworld' ? (FREE_CITIES.has(selectedCity) ? selectedCity : 'tokyo') : mode === 'highway' ? 'tokyo' : (trackSpec.city || 'tokyo');
    const trackScale = getTrackWorldScale(trackSpec);
    const spawn = mode === 'openworld'
      ? { x: 0, z: 0, yaw: 0 }
      : { x: trackSpec.start[0] * trackScale, z: trackSpec.start[1] * trackScale, yaw: trackSpec.startYaw || 0 };
    const worldMode = mode === 'openworld' ? 'free' : 'circuit';
    const nextWorld = new WorldStreamer(this.renderer.scene, {
      city: city,
      mode: worldMode,
      track: trackId,
      quality: this.renderer.profile,
      weather: this.weather,
      diagnostics: this.diagnostics,
      urbanEnvironment: mode === 'highway',
      renderer: this.renderer.renderer,
    });
    nextWorld.spawnPoint = spawn;

    try {
      await nextWorld.prepareInitialArea(spawn.x, spawn.z, (done, total) => {
        const percent = 20 + Math.min(75, done / Math.max(1, total) * 75);
        this.diagnostics.progress('session-start', 'Construction du terrain', String(done) + '/' + String(total) + ' secteurs 3D préparés', percent);
      });
      if ((mode === 'campaign' || mode === 'race') && nextWorld.trackCheckpoints.length === 0) {
        throw new Error('Les portiques de campagne n’ont pas été générés sur ce circuit.');
      }
    } catch (error) {
      nextWorld.dispose();
      throw error;
    }

    const previousWorld = this.world;
    this.world = nextWorld;
    this.menuPreviewWorld = null;
    this.menuPreviewPromise = null;
    this.city = city;
    this.track = trackId;
    previousWorld?.dispose();

    if (mode === 'openworld' || mode === 'highway') {
      this.traffic = new TrafficSystem(this.renderer.scene, this.renderer.profile, this.diagnostics, { renderer: this.renderer.renderer });
    }
    return this.world;
  }

  syncCarGeometryToPhysics(vehicle = this.car) {
    if (!this.state || !vehicle?.getWheelLayout) return false;
    const layout = vehicle.getWheelLayout();
    if (!Array.isArray(layout) || layout.length !== 4) return false;
    return setVehicleWheelLayout(this.state, layout);
  }

  updateGaragePanelControls() {
    const controls = [
      { panel: 'doors', id: 'garage-doors-toggle', clips: ['door-open', 'door-close'], open: 'OUVRIR PORTES', close: 'FERMER PORTES' },
      { panel: 'bonnet', id: 'garage-bonnet-toggle', clips: ['bonnet-open', 'bonnet-close'], open: 'OUVRIR CAPOT', close: 'FERMER CAPOT' },
      { panel: 'boot', id: 'garage-boot-toggle', clips: ['boot-open', 'boot-close'], open: 'OUVRIR COFFRE', close: 'FERMER COFFRE' },
    ];
    for (const item of controls) {
      const button = $(item.id);
      if (!button) continue;
      button.disabled = !item.clips.every((clip) => this.car?.animationClips?.has(clip));
      button.textContent = this.car?.panelState?.[item.panel] ? item.close : item.open;
    }
  }

  shiftGear(direction) {
    if (!this.started || this.gearboxMode !== 'manual' || !this.state) return false;
    const step = Math.sign(Number(direction) || 0);
    if (!step || this.state.reverseActive) return false;
    const maximum = Array.isArray(this.state.gears) ? this.state.gears.length : 6;
    const nextGear = clamp(this.state.gear + step, 1, maximum);
    if (nextGear === this.state.gear) return false;
    this.state.gear = nextGear;
    this.state.clutchSlip = 0.22;
    this.toast('BOÎTE MANUELLE · ' + nextGear + 'e');
    this.updateHUD();
    return true;
  }

  cycleCamera() {
    this.cameraMode = (this.cameraMode + 1) % 3;
    const names = ['CHASE', 'CLOSE', 'BUMPER'];
    const label = 'CAMÉRA · ' + names[this.cameraMode];
    if ($('camera-label')) $('camera-label').textContent = names[this.cameraMode];
    if ($('camera-toggle')) $('camera-toggle').textContent = label;
    this.updateCamera(1 / 60);
    return this.cameraMode;
  }

  updateCampaignProgress() {
    const checkpoints = this.world?.trackCheckpoints;
    const raceMode = this.mode === 'race';
    if ((!raceMode && this.mode !== 'campaign') || !Array.isArray(checkpoints) || checkpoints.length === 0 || this.campaignComplete) return;
    const targetLaps = raceMode ? 3 : 2;
    const formatRaceTime = (milliseconds) => {
      const centisecondsTotal = Math.floor(Math.max(0, milliseconds) / 10);
      const minutes = Math.floor(centisecondsTotal / 6000);
      const seconds = Math.floor(centisecondsTotal / 100) % 60;
      const centiseconds = centisecondsTotal % 100;
      return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0') + '.' + String(centiseconds).padStart(2, '0');
    };
    const checkpoint = checkpoints[this.campaignCheckpointIndex];
    if (!checkpoint) return;

    const dx = this.state.x - checkpoint.x;
    const dz = this.state.z - checkpoint.z;
    const along = dx * checkpoint.tangentX + dz * checkpoint.tangentZ;
    const across = -dx * checkpoint.tangentZ + dz * checkpoint.tangentX;
    const previous = this.campaignGateSample;
    const crossed = previous?.index === this.campaignCheckpointIndex
      && previous.along < 0 && along >= 0
      && Math.abs(across) < 7.4 && Math.abs(previous.across) < 7.4;

    if (crossed) {
      this.campaignCheckpointsHit += 1;
      this.campaignCheckpointIndex += 1;
      this.campaignGateSample = null;
      if (this.campaignCheckpointIndex >= checkpoints.length) {
        this.campaignCheckpointIndex = 0;
        this.campaignLaps += 1;
        if (this.campaignLaps >= targetLaps) {
          this.campaignComplete = true;
          if (raceMode) {
            const finalTime = formatRaceTime(performance.now() - this.sessionStartedAt);
            if ($('campaign-progress')) $('campaign-progress').textContent = 'COURSE TERMINÉE · ' + finalTime;
            this.toast('COURSE TERMINÉE · ' + finalTime);
          } else {
            if ($('campaign-progress')) $('campaign-progress').textContent = 'CAMPAGNE TERMINÉE';
            this.toast('CAMPAGNE TERMINÉE · tous les secteurs validés');
          }
          return;
        }
        this.toast('TOUR ' + this.campaignLaps + '/' + targetLaps + ' VALIDÉ');
      } else {
        this.toast('SECTEUR ' + this.campaignCheckpointIndex + '/' + checkpoints.length + ' VALIDÉ');
      }
    } else {
      this.campaignGateSample = { index: this.campaignCheckpointIndex, along: along, across: across };
    }

    const progress = $('campaign-progress');
    if (progress) {
      if (raceMode) {
        const elapsed = formatRaceTime(performance.now() - this.sessionStartedAt);
        const lap = Math.min(this.campaignLaps + 1, targetLaps);
        const sector = Math.min(this.campaignCheckpointIndex + 1, checkpoints.length);
        progress.textContent = 'TOUR ' + lap + '/' + targetLaps + ' · SECTEUR ' + sector + '/' + checkpoints.length + ' · ' + elapsed;
      } else {
        progress.textContent = 'SECTEUR ' + (this.campaignCheckpointIndex + 1) + '/' + checkpoints.length + ' · TOUR ' + (this.campaignLaps + 1) + '/' + targetLaps;
      }
    }
  }

  finishSession() {
    if (!this.started || this.sessionPaid) return 0;
    const elapsedSeconds = this.sessionStartedAt > 0 ? Math.max(0, (performance.now() - this.sessionStartedAt) / 1000) : 0;
    const rewardBreakdown = calculateSessionRewardBreakdown({
      score: this.score, combo: this.bestCombo, checkpoints: this.campaignCheckpointsHit,
      mode: this.mode, elapsedSeconds, driftSeconds: this.driftSeconds, completed: this.campaignComplete,
    });
    const reward = rewardBreakdown.total;
    this.profile.sessions = (this.profile.sessions || 0) + 1;
    this.profile.totalScore = (this.profile.totalScore || 0) + Math.max(0, Math.floor(this.score));
    this.profile.bestScore = Math.max(this.profile.bestScore || 0, Math.floor(this.score));
    this.profile.bestCombo = Math.max(this.profile.bestCombo || 1, this.bestCombo || 1);
    this.profile.totalDistance = (this.profile.totalDistance || 0) + Math.max(0, (this.state?.totalDistance || 0) - (this.sessionDistanceStart || 0));
    this.profile.lastReward = reward;
    this.profile.lastScore = Math.floor(this.score);
    this.profile.lastCombo = this.bestCombo;
    this.profile.lastDriftSeconds = this.driftSeconds;
    this.profile.lastRewardBreakdown = rewardBreakdown;
    this.profile.credits = Math.min(999999999, Math.max(0, (this.profile.credits || 0) + reward));
    this.sessionPaid = true;
    saveCareerProfile(this.profile);
    this.updateCareerUI();
    this.toast('SESSION TERMINÉE · +' + reward.toLocaleString('fr-FR') + ' CR');
    return reward;
  }

  toggleGaragePanel(panel) {
    const open=!Boolean(this.car?.panelState?.[panel]);
    if(!this.car?.setPanelOpen(panel,open)){
      this.toast('Les animations du véhicule seront disponibles après le chargement du modèle 3D.');
      return false;
    }
    this.updateGaragePanelControls();
    this.garagePreview?.syncPanels(this.car);
    return true;
  }

  updateMenuCarSummary(id=this.car?.id??$('car-select')?.value??'sports') {
    const spec=CAR_CATALOG[id]??CAR_CATALOG.sports;
    const label=$('menu-car-name');
    if(label)label.textContent=spec.label.toLocaleUpperCase('fr-FR');
    const power=$('menu-car-power');
    const powerCv=Math.round(spec.power/735.5);
    if(power)power.textContent=String(powerCv);
    const drive=$('menu-car-drive');
    if(drive)drive.textContent=`${spec.drive} · ${Math.round(spec.torque)} NM`;
    const fill=$('menu-car-power-fill');
    if(fill)fill.style.width=`${clamp(powerCv/500*100,12,100)}%`;
    const dot=$('menu-paint-dot');
    if(dot)dot.style.backgroundColor=this.paint;
    const price=$('menu-car-price');
    if(price)price.textContent=this.profile?.ownedCars?.includes(id)?'VÉHICULE POSSÉDÉ':'PRIX · '+(spec.price??0).toLocaleString('fr-FR')+' CR';
  }

  changeCar(id) {
    const spec=CAR_CATALOG[id]??CAR_CATALOG.sports;
    const old=this.car;
    const next=new CarModel(this.renderer.scene,{renderer:this.renderer.renderer,id,color:this.paint,aero:{spoiler:this.spoilerStyle,exhaust:this.exhaustStyle},onModelChanged:(vehicle)=>{if(this.car===vehicle){this.syncCarGeometryToPhysics(vehicle);this.updateGaragePanelControls();this.garagePreview?.setVehicle(vehicle);this.menuCarPreview?.setVehicle(vehicle);}}});
    next.group.position.set(this.state?.x??0,0,this.state?.z??-8);
    this.car=next;
    if(old)old.dispose();
    this.garagePreview?.setVehicle(next);
    this.menuCarPreview?.setVehicle(next);
    this.damageState=createDamageState();this.lastDamageSequence=0;
    const oldState=this.state;
    const tier=PERFORMANCE_TIERS[this.performanceTier]??PERFORMANCE_TIERS.stock;
    this.state=createVehicleState({mass:spec.mass*(1-Math.min(.20,this.config.weight+tier.weight)),maxPower:spec.power*tier.power*this.config.power,maxTorque:spec.torque*tier.power*this.config.power,drive:spec.drive,wheelbase:spec.wheelbase,track:spec.track,tyreGrip:1.08*tier.grip*this.config.grip,brakeTorque:3600*tier.brakes*this.config.brakes,suspensionRate:34000*(.75+this.config.susp*.55)*tier.suspension,differentialLock:this.config.diff,gearboxMode:this.gearboxMode});
    if(oldState){this.state.x=oldState.x;this.state.z=oldState.z;this.state.yaw=oldState.yaw;this.state.vx=oldState.vx;this.state.vz=oldState.vz;}
    this.syncDamageToPhysics();
    this.syncCarGeometryToPhysics(next);
    this.applyCarStance(next);next.setWheelStyle(this.wheelStyle);next.setWheelColor(this.rimColor);
    this.syncCarGeometryToPhysics(next);
    this.state.gearboxMode=this.gearboxMode;
    this.updateGaragePanelControls();
    this.updateMenuCarSummary(id);
    this.profile.selectedCar=id;saveCareerProfile(this.profile);
    if($('garage-car'))$('garage-car').value=id;
    if($('car-select'))$('car-select').value=id;
    next.loadPromise.catch((error)=>this.diagnostics.fallback(`car-model-${id}`,`Voiture 3D · ${spec.label}`,error?.message||String(error)));
    return next;
  }

  applyCarStance(vehicle=this.car) {
    return vehicle?.setStance?.({
      rideHeight:(this.stance.rideHeight??0)/1000,
      camber:this.stance.camber??0,
      offset:(this.stance.offset??0)/1000,
    })??false;
  }

  setGarageTab(name) {
    const valid=['performance','stance','wheels','body','aero'];
    const active=valid.includes(name)?name:'performance';
    const garage=$('garage');
    garage?.querySelectorAll('[data-garage-panel]').forEach(panel=>{
      const selected=panel.dataset.garagePanel===active;
      panel.classList.toggle('hidden',!selected);
      panel.setAttribute('aria-hidden',selected?'false':'true');
    });
    garage?.querySelectorAll('[data-garage-tab]').forEach(button=>{
      const selected=button.dataset.garageTab===active;
      button.classList.toggle('is-active',selected);
      button.setAttribute('aria-selected',selected?'true':'false');
    });
    this.activeGarageTab=active;
    return active;
  }

  updateGarageOutputs() {
    const values=[
      ['ride-height-out',this.stance.rideHeight,'MM'],
      ['camber-out',this.stance.camber,'°'],
      ['offset-out',this.stance.offset,'MM'],
      ['power-out',Math.round(this.config.power*100),'%'],
      ['grip-out',Math.round(this.config.grip*100),'%'],
      ['diff-out',Math.round(this.config.diff*100),'%'],
      ['susp-out',Math.round(this.config.susp*100),'%'],
      ['brake-out',Math.round(this.config.brakes*100),'%'],
      ['weight-out',Math.round(this.config.weight*100),'%'],
    ];
    values.forEach(([id,value,unit])=>{const el=$(id);if(el)el.textContent=String(value)+unit;});
  }

  updatePerformanceTierUI(nextTier=this.performanceTier) {
    const tier=PERFORMANCE_TIERS[nextTier]??PERFORMANCE_TIERS.stock;
    const owned=this.profile.ownedUpgrades?.includes(nextTier)??(nextTier==='stock');
    const button=$('garage-performance-buy');
    if(button){
      button.disabled=!owned&&(this.profile.credits??0)<tier.price;
      button.textContent=owned?(this.performanceTier===nextTier?'PIÈCES INSTALLÉES':'ÉQUIPER LE KIT'):'ACHETER · '+tier.price.toLocaleString('fr-FR')+' CR';
    }
    const label=$('performance-tier-price');
    if(label)label.textContent=owned?'KIT ACQUIS':tier.price.toLocaleString('fr-FR')+' CR';
    const balance=$('garage-credit-balance');
    if(balance)balance.textContent=(this.profile.credits??0).toLocaleString('fr-FR')+' CR';
  }

  buyPerformanceTier(id) {
    const tier=PERFORMANCE_TIERS[id];
    if(!tier)return false;
    const owned=this.profile.ownedUpgrades?.includes(id)??(id==='stock');
    if(!owned){
      if((this.profile.credits??0)<tier.price){this.toast('Crédits insuffisants · '+tier.price.toLocaleString('fr-FR')+' CR requis');return false;}
      this.profile.credits-=tier.price;
      this.profile.ownedUpgrades=[...(this.profile.ownedUpgrades??['stock']),id];
      this.toast('KIT '+tier.label.toUpperCase()+' ACHETÉ');
    }else if(this.performanceTier!==id){
      this.toast('KIT '+tier.label.toUpperCase()+' ÉQUIPÉ');
    }
    this.performanceTier=id;
    this.profile.performanceTier=id;
    this.updateCareerUI();
    this.updatePerformanceTierUI(id);
    saveCareerProfile(this.profile);
    this.saveGarage({close:false,quiet:true});
    return true;
  }

  saveGarage({close=true,quiet=false}={}) {
    if(!this.state)return;
    const spec=CAR_CATALOG[this.car.id];
    const tier=PERFORMANCE_TIERS[this.performanceTier]??PERFORMANCE_TIERS.stock;
    this.state.maxPower=spec.power*tier.power*this.config.power;
    this.state.maxTorque=spec.torque*tier.power*this.config.power;
    this.state.tyreGrip=1.08*tier.grip*this.config.grip;this.state.differentialLock=this.config.diff;
    this.state.brakeTorque=3600*tier.brakes*this.config.brakes;
    this.state.mass=spec.mass*(1-Math.min(.20,this.config.weight+tier.weight));
    this.state.suspensionRate=34000*(.75+this.config.susp*.55)*tier.suspension;
    this.car.setColor(this.paint);
    this.applyCarStance();this.car.setWheelStyle(this.wheelStyle);this.car.setWheelColor(this.rimColor);
    this.syncCarGeometryToPhysics();
    this.profile.performanceTier=this.performanceTier;this.profile.stance={...this.stance};
    this.profile.wheelStyle=this.wheelStyle;this.profile.rimColor=this.rimColor;this.profile.paint=this.paint;
    this.profile.spoilerStyle=this.spoilerStyle;this.profile.exhaustStyle=this.exhaustStyle;
    saveCareerProfile(this.profile);this.updateCareerUI();
    if(close)this.hideDialog('garage');
    if(!quiet)this.toast('CONFIGURATION APPLIQUÉE · '+tier.label.toUpperCase());
  }

  syncDamageToPhysics(){
    if(!this.state||!this.damageState)return;
    this.state.engineHealth=this.damageState.engineHealth;
    this.state.brakeHealth=this.damageState.brakeHealth;
    this.state.suspensionHealth=[...this.damageState.suspensionHealth];
    this.state.alignmentOffset=this.damageState.alignmentOffset;
  }

  repairCar(){
    repairVehicleDamage(this.damageState);
    this.car?.repairDamage();
    this.syncDamageToPhysics();
    this.updateDamageHUD();
    this.toast('Carrosserie, moteur, freins et trains roulants réparés.');
  }

  updateDamageHUD(){
    const condition=Math.round(getVehicleCondition(this.damageState));
    const label=$('damage-label');
    if(label)label.textContent=`${condition}%`;
    const fill=$('damage-fill');
    if(fill)fill.style.width=`${condition}%`;
    const garageLabel=$('garage-condition-label');
    if(garageLabel)garageLabel.textContent=`${condition}%`;
    const repair=$('garage-repair');
    if(repair)repair.disabled=condition>99;
  }

  ensureMenuCarPreview(){
    const canvas=$('menu-car-preview-canvas');
    if(!canvas)return null;
    if(!this.menuCarPreview){
      try{this.menuCarPreview=new GarageCarPreview(canvas,{performanceMode:true});}
      catch(error){this.diagnostics.fallback('menu-car-preview','Aperçu de la voiture sélectionnée',error?.message||String(error));return null;}
    }
    this.menuCarPreview.setVehicle(this.car);
    requestAnimationFrame(()=>this.menuCarPreview?.resize());
    return this.menuCarPreview;
  }

  ensureGaragePreview(){
    const canvas=$('garage-preview-canvas');
    if(!canvas)return null;
    if(!this.garagePreview){
      try{this.garagePreview=new GarageCarPreview(canvas);}
      catch(error){this.diagnostics.fallback('garage-preview','Aperçu 3D du garage',error?.message||String(error));return null;}
    }
    this.garagePreview.setVehicle(this.car);
    this.updateGaragePanelControls();
    requestAnimationFrame(()=>this.garagePreview?.resize());
    return this.garagePreview;
  }

  showDialog(id){
    $(id)?.classList.remove('hidden');this.paused=true;
    if(id==='garage')this.ensureGaragePreview();
  }
  hideDialog(id){$(id)?.classList.add('hidden');if(id==='garage'||id==='map-dialog')this.paused=false;}
  pause(){
    if(!this.started)return;
    this.paused=true;
    $('pause').classList.remove('hidden');
    this.renderPauseSummary();
  }
  renderPauseSummary(){
    const track=this.world instanceof ShinjukuWorld?'TOKYO · SHINJUKU':(TRACKS[this.track]?.label??this.track??'SESSION');
    const set=(id,value)=>{const el=$(id);if(el)el.textContent=String(value);};
    set('pause-car-name',this.car?.label??CAR_CATALOG[this.car?.id]?.label??'VOITURE');
    set('pause-track-name',track);
    set('pause-mode-name',(this.mode??'freestyle').toUpperCase());
    set('pause-score-value',Math.round(this.score??0).toLocaleString('fr-FR')+' PTS');
    set('pause-combo-value','×'+(this.combo??1).toFixed(1));
  }
  restartSession(){
    if(!this.started||!this.world||this.loadingStart)return false;
    this.paused=false;
    this.hideDialog('pause');
    this.hideDialog('garage');
    this.hideDialog('map-dialog');
    this.resetCar({resetSessionStats:true});
    this.sessionDistanceStart=this.state?.totalDistance??0;
    this.sessionStartedAt=performance.now();
    this.sessionPaid=false;
    this.campaignCheckpointIndex=0;
    this.campaignCheckpointsHit=0;
    this.campaignLaps=0;
    this.campaignComplete=false;
    this.campaignGateSample=null;
    this.updateCareerUI();
    this.canvas?.focus?.({preventScroll:true});
    this.toast('SESSION REDÉMARRÉE · '+(TRACKS[this.track]?.label??this.track));
    return true;
  }
  resume(){this.paused=false;$('pause').classList.add('hidden');$('garage').classList.add('hidden');$('map-dialog').classList.add('hidden');}
  toggleLights(){this.headlights=!this.headlights;this.autoHeadlights=false;this.car?.setHeadlights(this.headlights);$('lights-toggle').textContent=this.headlights?'PHARES ON':'PHARES OFF';}

  resetCar({resetSessionStats=false}={}){
    this.campaignGateSample=null;
    const spawn=this.world?.spawnPoint??{x:0,z:0,yaw:0};
    const spawnX=spawn.x,spawnZ=spawn.z,spawnY=Number.isFinite(spawn.y)?spawn.y:0,spawnYaw=spawn.yaw??0;
    this.carWorldY=spawnY;
    this.car.worldHeight=spawnY;
    this.keys.clear();this.touchControls.clear();this.input={throttle:0,brake:0,reverse:0,steer:0,handbrake:0};this.accumulator=0;
    this.state.x=spawnX;this.state.z=spawnZ;this.state.vx=0;this.state.vz=0;this.state.speed=0;this.state.forwardSpeed=0;this.state.lateralSpeed=0;this.state.yaw=spawnYaw;this.state.yawRate=0;this.state.slipAngle=0;this.state.gear=1;this.state.reverseActive=false;this.state.rpm=950;this.state.wheelOmega=[0,0,0,0];this.state.wheelSlipRatio=[0,0,0,0];this.state.collisionSequence=0;this.state.lastCollision=null;this.lastDamageSequence=0;this.car.group.position.set(spawnX,spawnY,spawnZ);this.car.group.rotation.y=spawnYaw;this.combo=1;this.comboTime=0;this.wasDrifting=false;this.lastDriftSide=0;this.driftScoreRate=0;this.currentTechnique='EN GRIP';if(resetSessionStats){this.score=0;this.bestCombo=1;this.driftSeconds=0;}this.cameraMode=0;const forward=new THREE.Vector3(Math.sin(spawnYaw),0,Math.cos(spawnYaw));this.cameraTarget.set(spawnX,spawnY+3.6,spawnZ).addScaledVector(forward,-8.6);this.cameraLook.set(spawnX,spawnY+1.05,spawnZ).addScaledVector(forward,5.5);this.renderer.camera.position.copy(this.cameraTarget);this.renderer.camera.lookAt(this.cameraLook);this.renderer.camera.fov=67;this.renderer.camera.updateProjectionMatrix();
    if(this.started&&!this.paused)this.canvas?.focus?.({preventScroll:true});
  }

  readInput(){
    const has=(list)=>list.some(k=>this.keys.has(k));
    let throttle=has(KEY.throttle)||this.touchControls.has('throttle')?1:0;
    // Space is the normal service brake, matching the published PC controls.
    // S / ArrowDown brake while moving forward and select reverse once stopped.
    let brake=has(KEY.brake)||this.touchControls.has('brake')?1:0;
    const reverseRequested=has(KEY.reverse);
    const left=has(KEY.left)||this.touchControls.has('left');
    const right=has(KEY.right)||this.touchControls.has('right');
    let steer=mapSteeringInput({left,right,inverted:this.invertSteering});
    let handbrake=has(KEY.handbrake)||this.touchControls.has('handbrake')?1:0;
    const pads=navigator.getGamepads?.()||[];const pad=[...pads].find(Boolean);
    if(pad){
      const axis=pad.axes?.[0]??0;
      if(Math.abs(axis)>.13)steer=mapSteeringInput({left,right,axis,inverted:this.invertSteering});
      throttle=Math.max(throttle,pad.buttons?.[7]?.value||0);
      brake=Math.max(brake,pad.buttons?.[6]?.value||0);
      if(pad.buttons?.[0]?.pressed)handbrake=1;
    }

    let reverse=0;
    if(reverseRequested){
      const reverseMode=resolveBrakeAndReverse({
        brake:1,
        speed:this.state?.speed??0,
        reverseActive: this.state?.reverseActive ?? false,
      });
      if(reverseMode.reverse>0){
        reverse=reverseMode.reverse;
        // Do not let the normal service-brake key cancel the requested reverse.
        brake=0;
      }else{
        brake=Math.max(brake,reverseMode.brake);
      }
    }
    if(reverse>0)throttle=0;
    return {throttle,brake,reverse,steer,handbrake};
  }

  updateWeather(dt){
    if(this.weatherMode==='auto'){
      this.weatherClock+=dt;
      const phase=Math.sin(this.weatherClock/165);
      this.weather=phase>.42?'rain':'dry';
    }
    const wet=this.weather==='rain'?.72:0;
    if(this.lastWeatherApplied!==this.weather){
      const label=$('weather-label');if(label)label.textContent=this.weather==='rain'?'PLUIE':'SEC';
      this.world?.setWeather?.(wet);
      // WorldStreamer owns the PBR transition and updates it only when weather changes.
      this.lastWeatherApplied=this.weather;
    }
    return wet;
  }

  updateTime(dt){
    if(this.timeMode==='cycle')this.time=(this.time+dt*.035)%24;
    this.clockHudClock+=dt;
    if(this.clockHudClock>=.25){this.clockHudClock=0;const hour=Math.floor(this.time),minute=Math.floor((this.time-hour)*60);const label=`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`;if(label!==this.lastClockLabel){const clock=$('clock-label');if(clock)clock.textContent=label;this.lastClockLabel=label;}}
    const night=this.time>19.5||this.time<5.7;
    if(night!==this.autoHeadlights){this.autoHeadlights=night;this.headlights=night;this.car?.setHeadlights(night);}
  }

  applyCollisionEvent(collision, label = 'OBSTACLE') {
    if (!collision) return false;
    const result = applyImpactDamage(this.damageState, { ...collision, yaw: this.state.yaw }, this.state.mass);
    if (!result.applied) return false;
    this.car?.update(this.state, 0);
    this.car?.applyDamage({ ...collision, yaw: this.state.yaw, zone: result.zone });
    this.syncDamageToPhysics();
    this.effects?.spawnImpact?.(collision.x, .68, collision.z, collision.nx, collision.nz, collision.impactSpeed);
    this.lastCollision = performance.now();
    if(collision.impactSpeed>4){this.combo=1;this.comboTime=0;this.wasDrifting=false;this.lastDriftSide=0;this.driftScoreRate=0;this.currentTechnique='COMBO CASSÉ';}
    this.toast(`CHOC ${Math.round(collision.impactSpeed * 3.6)} km/h · ${label} · ${result.zone.toUpperCase()}`);
    this.updateDamageHUD();
    return true;
  }

  fixedUpdate(dt){
    this.input=this.readInput();
    const wetness=this.weather==='rain'?.72:0;
    const grip=surfaceGrip(wetness>0?'rain':'dry',this.config.grip>1.17?'semi-slick':this.config.grip<.94?'street':'sport');
    const surface={wetness,mu:grip,tyreGrip:this.state.tyreGrip,ambientTemp:this.time>19?10:21};
    stepVehiclePhysics(this.state,this.input,dt,surface);
    integrateVehiclePosition(this.state,dt);

    const hit=this.world?.resolveCollision?.(this.state,1.18)??false;
    const trafficHit=this.traffic?.resolvePlayerCollision(this.state);
    if(trafficHit)this.applyCollisionEvent(trafficHit,'TRAFIC');
    const staticCollision=this.state.lastCollision;
    if(hit&&staticCollision&&staticCollision.sequence>this.lastDamageSequence){
      this.lastDamageSequence=staticCollision.sequence;
      this.applyCollisionEvent(staticCollision, 'DÉCOR');
    }

    this.updateScore(dt);
    this.updateCampaignProgress();
  }

  updateScore(dt){
    const s=this.state;
    const angle=Math.abs(s.slipAngle||0);
    const angleDeg=angle*180/Math.PI;
    const speedKmh=Math.hypot(s.vx,s.vz)*3.6;
    const drifting=s.speed>7.5&&speedKmh>24&&angleDeg>=8&&angleDeg<=68;
    this.driftScoreRate=0;

    if(drifting){
      const speedFactor=clamp(speedKmh/78,.42,1.85);
      const angleQuality=clamp(1.18-Math.abs(angleDeg-34)/58,.30,1.16);
      const yawQuality=clamp(Math.abs(s.yawRate||0)/.9,.48,1.28);
      const baseRate=190*speedFactor*angleQuality*(.78+yawQuality*.22);
      const side=Math.sign(s.slipAngle)||this.lastDriftSide||1;

      if(!this.wasDrifting){
        this.score+=220;
        this.currentTechnique='INITIATION';
      }else if(this.lastDriftSide&&side!==this.lastDriftSide&&this.comboTime>.35){
        this.score+=420;
        this.combo=Math.min(8,this.combo+.28);
        this.currentTechnique='TRANSITION';
      }else if(angleDeg>=46){
        this.currentTechnique='GRAND ANGLE';
      }else if(speedKmh>=115){
        this.currentTechnique='HIGH SPEED';
      }else{
        this.currentTechnique='DRIFT MAINTENU';
      }

      this.comboTime=2.2;
      this.combo=Math.min(8,this.combo+dt*(.24+speedFactor*.07));
      this.driftScoreRate=baseRate*this.combo;
      this.score+=this.driftScoreRate*dt;
      this.driftSeconds+=dt;
      this.wasDrifting=true;
      this.lastDriftSide=side;
    }else{
      this.comboTime=Math.max(0,this.comboTime-dt);
      if(this.comboTime<=0){
        this.combo=Math.max(1,this.combo-dt*1.05);
        this.wasDrifting=false;
        this.lastDriftSide=0;
        this.currentTechnique='EN GRIP';
      }else{
        this.currentTechnique='COMBO EN COURS';
      }
    }

    this.bestCombo=Math.max(this.bestCombo,this.combo);
    this.driftHudClock+=dt;if(this.driftHudClock<.08)return;this.driftHudClock=0;
    const scoreLabel=$('score-label');
    if(scoreLabel)scoreLabel.textContent=Math.floor(this.score).toLocaleString('fr-FR').padStart(6,'0');
    const comboLabel=$('combo-label');
    if(comboLabel)comboLabel.textContent='COMBO ×'+this.combo.toFixed(1);
    const angleLabel=$('angle-label');
    if(angleLabel)angleLabel.textContent=Math.round(angleDeg)+'°';
    const technique=$('drift-technique');
    if(technique)technique.textContent=this.currentTechnique;
    const rate=$('score-rate-label');
    if(rate)rate.textContent=Math.floor(this.driftScoreRate).toLocaleString('fr-FR')+' PTS/S';
    const temps=s.tyreTemperature.reduce((a,b)=>a+b,0)/4;
    const tyre=$('tyre-label');
    if(tyre)tyre.textContent=temps<50?'FROIDS':temps<105?'EN TEMP.':'CHAUDS';
  }

  handleLateShinjukuSpawn(realSpawn, fallbackSpawn = { x: 0, z: 0, yaw: 0 }) {
    if (!(this.world instanceof ShinjukuWorld) || this.world.disposed
      || this.mode !== 'freestyle' || this.track !== 'shinjuku-real'
      || !this.state || !this.car) return false;

    const currentSpawn = this.world.spawnPoint;
    if (!currentSpawn || Math.hypot(currentSpawn.x-realSpawn.x,currentSpawn.z-realSpawn.z) > .25) return false;

    const distanceFromFallback = Math.hypot(
      this.state.x - fallbackSpawn.x,
      this.state.z - fallbackSpawn.z,
    );
    const speed = Math.hypot(this.state.vx ?? 0, this.state.vz ?? 0);
    // If the player has already left the temporary street, preserve the session and
    // expose the new real spawn for the manual R recovery. Never surprise-teleport a driver.
    if (distanceFromFallback > 22 || speed > 1.8) {
      this.toast('Voirie PLATEAU chargée · position conservée, touche R pour rejoindre la chaussée.');
      return false;
    }

    const spawnX = realSpawn.x, spawnZ = realSpawn.z;
    const spawnY = Number.isFinite(realSpawn.y) ? realSpawn.y : 0;
    const spawnYaw = realSpawn.yaw ?? 0;
    const yawDelta = spawnYaw - (this.state.yaw ?? 0);
    const cos = Math.cos(yawDelta), sin = Math.sin(yawDelta);
    const velocityX = this.state.vx ?? 0, velocityZ = this.state.vz ?? 0;

    // Rotate low-speed world velocity with the new road heading, but do not clear
    // this.keys, touchControls, input, throttle, brakes, score or session statistics.
    this.state.vx = velocityX * cos + velocityZ * sin;
    this.state.vz = -velocityX * sin + velocityZ * cos;
    this.state.x = spawnX;
    this.state.z = spawnZ;
    this.state.yaw = spawnYaw;
    this.carWorldY = spawnY;
    this.car.worldHeight = spawnY;
    this.car.group.position.set(spawnX, spawnY, spawnZ);
    this.car.group.rotation.y = spawnYaw;

    const forward = new THREE.Vector3(Math.sin(spawnYaw), 0, Math.cos(spawnYaw));
    this.cameraTarget.set(spawnX, spawnY + 3.6, spawnZ).addScaledVector(forward, -8.6);
    this.cameraLook.set(spawnX, spawnY + 1.05, spawnZ).addScaledVector(forward, 5.5);
    this.renderer.camera.position.copy(this.cameraTarget);
    this.renderer.camera.lookAt(this.cameraLook);
    this.renderer.camera.fov = 67;
    this.renderer.camera.updateProjectionMatrix();
    if (this.started && !this.paused) this.canvas?.focus?.({ preventScroll: true });

    this.toast(this.started
      ? 'Shinjuku réel · chaussée chargée, commandes et session conservées.'
      : 'Shinjuku réel · départ réaligné sur la chaussée.');
    return true;
  }

  updateCamera(dt){
    const s=this.state;
    const forward=new THREE.Vector3(Math.sin(s.yaw),0,Math.cos(s.yaw));
    const speedFactor=clamp(s.speed/72,0,1);
    const driftYaw=clamp(s.yawRate*.18,-.34,.34);
    const lateralDrift=clamp(s.yawRate*.052,-.16,.16)*speedFactor;
    const followDistance=this.cameraMode===1?4.8:6.35+speedFactor*2.0;
    const behind=forward.clone().multiplyScalar(this.cameraMode===2?-.22:-followDistance);
    const worldY=this.carWorldY??0;
    const target=new THREE.Vector3(s.x,worldY+(this.cameraMode===2?1.42:1.05),s.z).add(behind);
    target.x-=Math.cos(s.yaw)*lateralDrift;
    target.z+=Math.sin(s.yaw)*lateralDrift;
    target.y+=this.cameraMode===2?.10:(this.cameraMode===1?1.65:1.78-speedFactor*.12);
    this.cameraTarget.copy(target);
    const lookAhead=this.cameraMode===2?42:4.2+speedFactor*6.2;
    const look=new THREE.Vector3(s.x,worldY+1.05,s.z).add(forward.clone().multiplyScalar(lookAhead));
    look.x-=Math.sin(driftYaw)*2.35;
    look.y+=.28+speedFactor*.12;
    const smooth=1-Math.exp(-(3.8+speedFactor*.7)*dt);
    this.renderer.camera.position.lerp(this.cameraTarget,smooth);
    this.cameraLook.lerp(look,1-Math.exp(-6.2*dt));
    this.renderer.camera.lookAt(this.cameraLook);
    const cinematicRoll=clamp(-driftYaw*.13+(s.roll??0)*.11,-.052,.052);
    this.renderer.camera.rotateZ(cinematicRoll);
    const targetFov=59+speedFactor*8+Math.min(Math.abs(s.yawRate)*.38,1.6);
    this.renderer.camera.fov=damp(this.renderer.camera.fov,targetFov,2.5,dt);
    this.renderer.camera.updateProjectionMatrix();
  }

  updateHUD(){
    const kmh=Math.round(this.state.speed*3.6);
    $('speed-label').textContent=String(kmh).padStart(3,'0');
    $('rpm-label').textContent=`${Math.round(this.state.rpm)} RPM`;
    $('gear-label').textContent=this.state.reverseActive?'R':(this.gearboxMode==='manual'?'M':'A')+this.state.gear;
    $('rpm-fill').style.width=`${clamp(this.state.rpm/7600*100,0,100)}%`;
    $('quality-label').textContent=`${this.renderer.profile.name} · ${Math.round(this.renderer.fps)} FPS`;
    const speedLines=$('speed-lines');
    if(speedLines){
      const intensity=clamp((kmh-75)/210,0,.34);
      speedLines.style.opacity=String(intensity);
      speedLines.classList.toggle('high-speed',kmh>165);
    }
    this.updateDamageHUD();
  }

  drawMaps(){
    const small=$('map-canvas')?.getContext('2d');const large=$('map-large-canvas')?.getContext('2d');
    if(small)this.world?.drawMap?.(small,this.state,false);if(large)this.world?.drawMap?.(large,this.state,true);
  }

  toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>el.classList.remove('show'),2100);}
  applySceneQualityLabel(){$('gpu-label').textContent=`WEBGL 2 · ${this.renderer.profile.name}`;}

  update(dt){
    const menuVisible=!$('main-menu')?.classList.contains('hidden');
    const garageVisible=!$('garage')?.classList.contains('hidden');
    const live=this.started&&!this.paused;
    this.updateTime(dt);const wet=this.updateWeather(dt);
    this.lightingClock+=dt;
    if(this.lightingClock>=.12){this.lightingClock%=.12;this.renderer.updateLighting({time:this.time,wetness:wet,city:this.city});}
    if(live){
      this.accumulator+=Math.min(dt,.05);let steps=0;
      while(this.accumulator>=this.fixedStep&&steps<6){this.fixedUpdate(this.fixedStep);this.accumulator-=this.fixedStep;steps++;}
      if(steps===6)this.accumulator=0;
      this.effects.update(dt,this.state,this.input);
    }
    if(this.started){
      this.car.update(this.state,dt,live?this.input:{brake:0});
      if(live){
        this.updateCamera(dt);
        if(this.world?.update)this.world.update(dt,this.state,this.time,this.weather);else this.world?.updateTiles?.();
        this.traffic?.update(dt,this.state.x,this.state.z,this.state);
      }
    }
    const angle=Math.abs(this.state?.slipAngle||0);
    const driftIntensity=live&&this.state.speed>7.5?clamp(angle/.62,0,1.4):0;
    this.audio.update(dt,this.state,live?this.input:{throttle:0,handbrake:0},driftIntensity,live);
    this.hudClock+=dt;if(this.started&&this.hudClock>=.05){this.hudClock%=.05;this.updateHUD();}
    this.renderer.update(dt);
    if(menuVisible){
      this.menuPreviewClock+=dt;
      if(this.menuPreviewClock>=1/30){this.menuCarPreview?.render(this.menuPreviewClock);this.menuPreviewClock=0;}
      this.garagePreviewClock=0;
    }else{
      this.menuPreviewClock=0;
      if(garageVisible){
        this.garagePreviewClock+=dt;
        if(this.garagePreviewClock>=1/30){this.garagePreview?.render(this.garagePreviewClock);this.garagePreviewClock=0;}
      }else this.garagePreviewClock=0;
    }
    if(this.started){this.mapClock+=dt;if(this.mapClock>.25){this.mapClock=0;this.drawMaps();}}
    if(!menuVisible&&!garageVisible)this.renderer.render();
  }

  startLoopWatchdog() {
    if(this.loopWatchdogId!==null)return;
    // If Chromium stops delivering RAF callbacks while the page remains visible,
    // switch to a timer-driven simulation. This is a true update/render fallback,
    // not another RAF request that the browser may continue to suspend.
    this.loopWatchdogId=window.setInterval(()=>{
      if(!this.running||!this.started||this.paused||document.visibilityState==='hidden')return;
      if(this.loopFallbackId!==null)return;
      const now=performance.now();
      if(now-this.lastFrame<350)return;
      if(this.loopFrameId!==null)cancelAnimationFrame(this.loopFrameId);
      this.loopFrameId=null;
      this.loopRecoveryCount++;
      this.loopFallbackId=window.setInterval(()=>{
        if(!this.running){clearInterval(this.loopFallbackId);this.loopFallbackId=null;return;}
        if(document.visibilityState==='hidden')return;
        const frameNow=performance.now();
        const dt=Math.min(.05,Math.max(0,(frameNow-this.lastFrame)/1000||0));
        this.lastFrame=frameNow;
        this.loopFrameCount++;
        this.update(dt);
      },16);
    },100);
  }

  loop=(now)=>{
    if(!this.running){this.loopFrameId=null;return;}
    if(this.loopFallbackId!==null)return;
    this.loopFrameId=null;
    const dt=Math.min(.05,Math.max(0,(now-this.lastFrame)/1000||0));
    this.lastFrame=now;
    this.loopFrameCount++;
    // Queue the next frame before rendering/updating so a transient world or GPU
    // stall cannot permanently terminate the game loop.
    this.loopFrameId=requestAnimationFrame(this.loop);
    this.update(dt);
  };

  dispose(){
    this.running=false;
    if(this.loopWatchdogId!==null){clearInterval(this.loopWatchdogId);this.loopWatchdogId=null;}
    if(this.loopFallbackId!==null){clearInterval(this.loopFallbackId);this.loopFallbackId=null;}
    if(this.loopFrameId!==null){cancelAnimationFrame(this.loopFrameId);this.loopFrameId=null;}this.eventHandlers.forEach(fn=>fn());this.audio?.dispose();this.menuCarPreview?.dispose();this.garagePreview?.dispose();this.traffic?.dispose();this.car?.dispose();this.effects?.dispose();this.world?.dispose();disposeGLTFModelTranscoders(this.renderer?.renderer);this.renderer?.dispose();}
}
