import * as THREE from 'three';
import { GameRenderer } from './Renderer.js';
import { loadDiagnostics } from './LoadDiagnostics.js';
import { WorldStreamer, TRACKS } from '../world/WorldStreamer.js';
import { TrafficSystem } from '../world/TrafficSystem.js';
import { CarModel, CAR_CATALOG } from '../vehicle/CarModel.js';
import { createVehicleState, stepVehiclePhysics, integrateVehiclePosition, surfaceGrip, mapSteeringInput } from '../vehicle/VehiclePhysics.js';
import { applyImpactDamage, createDamageState, getVehicleCondition, repairVehicleDamage } from '../vehicle/VehicleDamage.js';
import { DriftEffects } from '../effects/DriftEffects.js';
import { clamp, damp } from '../utils/math.js';

const $ = (id) => document.getElementById(id);
const KEY = { throttle:['KeyW','KeyZ','ArrowUp'], brake:['KeyS','ArrowDown'], left:['KeyA','KeyQ','ArrowLeft'], right:['KeyD','ArrowRight'], handbrake:['Space'] };

export class Game {
  constructor(diagnostics = loadDiagnostics) {
    this.diagnostics = diagnostics;
    this.canvas=$('game');this.renderer=null;this.world=null;this.car=null;this.traffic=null;this.effects=null;
    this.state=null;this.input={throttle:0,brake:0,steer:0,handbrake:0};this.keys=new Set();this.invertSteering=true;
    this.city='tokyo';this.mode='free';this.track='tokyo-expressway';this.weatherMode='auto';this.weather='dry';this.timeMode='cycle';this.time=15.4;this.headlights=false;
    this.quality='auto';this.paint='#16b9c9';this.paused=true;this.started=false;this.running=true;
    this.accumulator=0;this.fixedStep=1/120;this.lastFrame=0;this.mapClock=0;this.weatherClock=0;this.autoHeadlights=false;this.score=0;this.combo=1;this.comboTime=0;this.bestCombo=1;
    this.config={power:1,grip:1,diff:.65,susp:.5};this.toastTimer=0;this.lastCollision=0;
    this.damageState=createDamageState();this.lastDamageSequence=0;
    this.cameraTarget=new THREE.Vector3();this.cameraLook=new THREE.Vector3();this.cameraVelocity=new THREE.Vector3();
    this.eventHandlers=[];this.touchControls=new Set();this.loadingStart=false;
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

      this.diagnostics.start('city-materials','Matériaux PBR','Génération asynchrone des matériaux de route, béton, brique et métal.');
      this.world=new WorldStreamer(this.renderer.scene,{city:this.city,mode:this.mode,track:this.track,quality:this.renderer.profile,weather:this.weather,diagnostics:this.diagnostics});
      this.diagnostics.done('city-materials','Matériaux PBR','Matériaux procéduraux créés en local.');

      this.diagnostics.start('vehicle-physics','Physique automobile','Initialisation de la simulation à quatre roues.');
      this.state=createVehicleState({mass:CAR_CATALOG.sports.mass,maxPower:CAR_CATALOG.sports.power,maxTorque:CAR_CATALOG.sports.torque,drive:CAR_CATALOG.sports.drive,wheelbase:CAR_CATALOG.sports.wheelbase,track:CAR_CATALOG.sports.track});this.state.x=0;this.state.z=-8;this.state.yaw=0;
      this.diagnostics.done('vehicle-physics','Physique automobile','Moteur physique et état des quatre roues initialisés.');

      this.diagnostics.start('player-vehicle','Voiture du joueur','Création immédiate de la voiture de secours. Le GLB détaillé se charge en parallèle.');
      this.car=new CarModel(this.renderer.scene,{id:'sports',color:this.paint});
      const firstCar=this.car;
      firstCar.loadPromise.then(()=>this.diagnostics.done('player-vehicle','Voiture du joueur',firstCar.imported?'Modèle GLB détaillé prêt.':'Voiture de secours pilotable.')).catch((error)=>this.diagnostics.fallback('player-vehicle','Voiture du joueur',error?.message||String(error)));
      firstCar.group.position.set(this.state.x,0,this.state.z);

      this.diagnostics.start('drift-effects','Effets de drift','Fumée, poussière, traces de pneus et particules.');
      this.effects=new DriftEffects(this.renderer.scene,this.renderer.profile);
      this.diagnostics.done('drift-effects','Effets de drift','Systèmes de particules initialisés.');

      this.diagnostics.start('traffic-system','Circulation','Création des véhicules de circulation de secours.');
      this.traffic=new TrafficSystem(this.renderer.scene,this.renderer.profile,this.diagnostics);
      this.diagnostics.done('traffic-system','Circulation','Trafic de secours actif ; modèles détaillés en téléchargement facultatif.');

      this.bindUI();this.bindKeyboard();this.bindTouchControls();
      this.renderer.updateLighting({time:this.time,wetness:0,city:this.city});
      // Generate a small playable city area behind the main menu instead of
      // leaving the car floating against an empty sky while the player selects.
      this.menuPreviewWorld=this.world;
      this.menuPreviewPromise=this.world.prepareInitialArea(this.state.x,this.state.z).catch((error)=>{
        if(!this.world?.disposed)this.diagnostics.fallback('menu-city-preview','Aperçu de la ville','La ville sera générée au lancement : '+(error?.message||String(error)));
        return false;
      });
      this.diagnostics.done('application','Application','Menu prêt. La ville 3D se construit derrière le véhicule.');
      $('loading').classList.add('hidden');
      this.paused=true;this.loop(performance.now());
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
    const districtShowcase = {
      tokyo: { code:'JPN / 01', kicker:'NEON NIGHT DISTRICT', name:'TOKYO · SHINJUKU', detail:'Ruelles serrées, câbles aériens, distributeurs lumineux et façades commerciales.' },
      paris: { code:'FRA / 02', kicker:'HAUSSMANN BOULEVARD', name:'PARIS · RIVE DROITE', detail:'Boulevards de pierre, balcons en fer forgé, corniches et vitrines parisiennes.' },
      la: { code:'USA / 03', kicker:'PACIFIC CITY BOULEVARD', name:'LOS ANGELES · DOWNTOWN', detail:'Boulevards larges, palmiers, stationnements et panneaux urbains.' },
      alps: { code:'ALP / 04', kicker:'MOUNTAIN TOUGE', name:'ALPINE PASS · VALLÉE', detail:'Route sinueuse, glissières courbes, conifères, rochers et chalets en bois.' },
    };
    const updateDistrictPreview = () => {
      const district = districtShowcase[$('city-select')?.value] ?? districtShowcase.tokyo;
      $('world-preview-code').textContent = district.code;
      $('world-preview-kicker').textContent = district.kicker;
      $('world-preview-name').textContent = district.name;
      $('world-preview-detail').textContent = district.detail;
    };
    const cityTrack = {tokyo:'tokyo-expressway',paris:'paris-ring',la:'la-grand-prix',alps:'alpine-touge'};
    const trackCity = {'tokyo-expressway':'tokyo','paris-ring':'paris','la-grand-prix':'la','alpine-touge':'alps'};
    on('city-select','change',()=>{
      $('track-select').value=cityTrack[$('city-select').value]||'tokyo-expressway';
      updateDistrictPreview();
    });
    on('track-select','change',()=>{
      $('city-select').value=trackCity[$('track-select').value]||'tokyo';
      updateDistrictPreview();
    });
    updateDistrictPreview();
    on('start-game','click',()=>this.startFromMenu().catch((error)=>{this.diagnostics.error('start-game','Démarrage de partie',error?.stack||error?.message||String(error));this.diagnostics.setLoadingVisible(false);this.diagnostics.showPanel(true);}));
    on('garage-open','click',()=>this.showDialog('garage'));
    on('map-open','click',()=>{this.showDialog('map-dialog');this.drawMaps();});
    on('pause-open','click',()=>this.pause());
    on('resume-game','click',()=>this.resume());
    on('back-menu','click',()=>{this.hideDialog('pause');$('hud').classList.add('hidden');$('main-menu').classList.remove('hidden');this.paused=true;this.started=false;});
    on('lights-toggle','click',()=>this.toggleLights());
    on('garage-save','click',()=>this.saveGarage());
    on('garage-repair','click',()=>this.repairCar());
    on('diagnostics-open-menu','click',()=>this.diagnostics.showPanel(true));
    on('diagnostics-open-hud','click',()=>this.diagnostics.showPanel(true));
    on('diagnostics-close','click',()=>this.diagnostics.showPanel(false));
    on('diagnostics-export','click',()=>this.diagnostics.export());
    on('diagnostics-retry','click',()=>window.location.reload());
    on('garage-car','change',async(e)=>{await this.changeCar(e.target.value);});
    on('garage-paint','input',(e)=>{this.paint=e.target.value;this.car?.setColor(this.paint);$('paint-select').value=this.paint;});
    for(const [id,key] of [['power-tune','power'],['grip-tune','grip'],['diff-tune','diff'],['susp-tune','susp']]) on(id,'input',(e)=>{this.config[key]=Number(e.target.value)/(key==='power'||key==='grip'?100:100);const out=$(key==='power'?'power-out':key==='grip'?'grip-out':key==='diff'?'diff-out':'susp-out');out.textContent=`${e.target.value}%`;});
    document.querySelectorAll('[data-close]').forEach((el)=>{const fn=()=>this.hideDialog(el.dataset.close);el.addEventListener('click',fn);this.eventHandlers.push(()=>el.removeEventListener('click',fn));});
  }

  bindKeyboard() {
    const down=(e)=>{
      if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
      if(e.repeat)return;this.keys.add(e.code);
      if(e.code==='Escape'){if(!$('pause').classList.contains('hidden'))this.resume();else if(this.started)this.pause();}
      if(e.code==='KeyF')this.toggleLights();
      if(e.code==='KeyR'&&this.started)this.resetCar();
      if(e.code==='KeyB'&&this.started)this.showDialog('garage');
    };
    const up=(e)=>this.keys.delete(e.code);
    window.addEventListener('keydown',down,{passive:false});window.addEventListener('keyup',up);
    window.addEventListener('blur',()=>this.keys.clear());
    this.eventHandlers.push(()=>window.removeEventListener('keydown',down),()=>window.removeEventListener('keyup',up));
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
    this.loadingStart=true;
    this.diagnostics.start('initial-city','Quartier de départ','Préparation des premiers secteurs autour de la voiture.');
    this.diagnostics.setLoadingVisible(true,'Chargement de la ville');
    try {
      const city = $('city-select').value;
      const mode = $('mode-select').value;
      const track = $('track-select')?.value || 'tokyo-expressway';
      const carId = $('car-select').value;
      const quality = $('quality-select').value;
      const weather = $('weather-select').value;
      const timeMode = $('time-select').value;
      const paint = $('paint-select').value;
      const invertSteering = $('steering-invert').value === 'yes';
      const nextWeather = weather === 'rain' ? 'rain' : 'dry';
      const cityChanged = city !== this.city;
      const qualityChanged = quality !== this.quality;
      const weatherChanged = nextWeather !== this.weather;
      const modeChanged = mode !== this.mode;
      const trackChanged = track !== this.track;
      const carChanged = carId !== this.car.id;

      // Apply configuration before recreating the world so each sector receives
      // the selected city, driving mode, quality and weather.
      this.city = city;
      this.mode = mode;
      this.track = track;
      this.invertSteering = invertSteering;
      this.quality = quality;
      this.weather = nextWeather;
      if (qualityChanged) {
        this.renderer.setQuality(quality);
        this.applySceneQualityLabel();
      }
      if (cityChanged || qualityChanged || weatherChanged || modeChanged || trackChanged) {
        this.world.dispose();
        this.world = new WorldStreamer(this.renderer.scene, {
          city: this.city,
          mode: this.mode,
          track: this.track,
          quality: this.renderer.profile,
          weather: this.weather,
          diagnostics: this.diagnostics,
        });
      }
      if (carChanged) this.changeCar(carId, { refreshTraffic: !qualityChanged });
      if (qualityChanged) {
        this.effects.dispose();
        this.effects = new DriftEffects(this.renderer.scene, this.renderer.profile);
        // changeCar skips the traffic refresh when the quality profile is also
        // changing, so rebuild it here in every quality-change path.
        this.traffic.dispose();
        this.traffic = new TrafficSystem(this.renderer.scene, this.renderer.profile, this.diagnostics);
      }
      this.weatherMode = weather;
      this.timeMode = timeMode;
      this.paint = paint;
      this.car.setColor(paint);
      this.weatherClock = 0;
      if (timeMode === 'day') this.time = 13.2;
      else if (timeMode === 'sunset') this.time = 19.0;
      else if (timeMode === 'night') this.time = 22.3;
      this.resetCar();
      if(this.menuPreviewWorld===this.world && this.menuPreviewPromise)await this.menuPreviewPromise;
      this.menuPreviewPromise=null;
      this.menuPreviewWorld=null;
      await this.world.prepareInitialArea(this.state.x,this.state.z,(done,total)=>{
        this.diagnostics.progress('initial-city','Quartier de départ',`${done}/${total} secteurs générés.`,total?done/total*100:100);
      });
      this.diagnostics.done('initial-city','Quartier de départ',`${this.world.chunks.size} secteurs disponibles autour de la voiture.`);
      this.renderer.updateLighting({time:this.time,wetness:this.weather==='rain'?.72:0,city:this.city});
      this.autoHeadlights=this.time>19||this.time<6;this.car.setHeadlights(this.autoHeadlights);this.headlights=this.autoHeadlights;
      this.started=true;this.paused=false;
      $('main-menu').classList.add('hidden');$('loading').classList.add('hidden');$('hud').classList.remove('hidden');
      $('location-label').textContent=({tokyo:'TOKYO · SHINJUKU',paris:'PARIS · RIVE DROITE',la:'LOS ANGELES · DOWNTOWN',alps:'ALPINE PASS · VALLÉE'}[this.city]||'CITY');
      this.toast('Bienvenue dans '+$('location-label').textContent);
    } catch (error) {
      const message=error?.message||String(error);
      this.diagnostics.error('start-sequence','Démarrage de la partie',message);
      this.diagnostics.showPanel(true);
      $('main-menu').classList.remove('hidden');
      this.toast(`Démarrage interrompu · ${message.slice(0,90)}`);
    } finally {
      this.loadingStart=false;
      this.diagnostics.setLoadingVisible(false);
    }
  }

  changeCar(id, { refreshTraffic = true } = {}) {
    const spec=CAR_CATALOG[id]??CAR_CATALOG.sports;
    const old=this.car;
    const next=new CarModel(this.renderer.scene,{id,color:this.paint});
    next.group.position.set(this.state?.x??0,0,this.state?.z??-8);
    this.car=next;
    if(old)old.dispose();
    this.damageState=createDamageState();this.lastDamageSequence=0;
    const oldState=this.state;
    this.state=createVehicleState({mass:spec.mass,maxPower:spec.power*this.config.power,maxTorque:spec.torque*this.config.power,drive:spec.drive,wheelbase:spec.wheelbase,track:spec.track,tyreGrip:1.08*this.config.grip,differentialLock:this.config.diff});
    if(oldState){this.state.x=oldState.x;this.state.z=oldState.z;this.state.yaw=oldState.yaw;this.state.vx=oldState.vx;this.state.vz=oldState.vz;}
    this.syncDamageToPhysics();
    if(this.traffic && refreshTraffic){this.traffic.dispose();this.traffic=new TrafficSystem(this.renderer.scene,this.renderer.profile,this.diagnostics);}
    if($('garage-car'))$('garage-car').value=id;
    if($('car-select'))$('car-select').value=id;
    next.loadPromise.catch((error)=>this.diagnostics.fallback(`car-model-${id}`,`Voiture 3D · ${spec.label}`,error?.message||String(error)));
    return next;
  }

  saveGarage() {
    if(!this.state)return;
    const spec=CAR_CATALOG[this.car.id];
    this.state.maxPower=spec.power*this.config.power;this.state.maxTorque=spec.torque*this.config.power;
    this.state.tyreGrip=1.08*this.config.grip;this.state.differentialLock=this.config.diff;
    this.state.suspensionRate=34000*(.75+this.config.susp*.55);
    this.car.setColor(this.paint);this.hideDialog('garage');this.toast('Réglages appliqués · pneus et moteur recalibrés');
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

  showDialog(id){$(id)?.classList.remove('hidden');this.paused=true;}
  hideDialog(id){$(id)?.classList.add('hidden');if(id==='garage'||id==='map-dialog')this.paused=false;}
  pause(){if(!this.started)return;this.paused=true;$('pause').classList.remove('hidden');}
  resume(){this.paused=false;$('pause').classList.add('hidden');$('garage').classList.add('hidden');$('map-dialog').classList.add('hidden');}
  toggleLights(){this.headlights=!this.headlights;this.autoHeadlights=false;this.car?.setHeadlights(this.headlights);$('lights-toggle').textContent=this.headlights?'PHARES ON':'PHARES OFF';}

  resetCar(){
    const track=TRACKS[this.track]||TRACKS['tokyo-expressway'];
    const spawnX=this.mode==='circuit'?track.start[0]:0;
    const spawnZ=this.mode==='circuit'?track.start[1]:-8;
    const spawnYaw=this.mode==='circuit'?track.startYaw:0;
    this.state.x=spawnX;this.state.z=spawnZ;this.state.vx=0;this.state.vz=0;this.state.speed=0;this.state.forwardSpeed=0;this.state.lateralSpeed=0;this.state.yaw=spawnYaw;this.state.yawRate=0;this.state.slipAngle=0;this.state.gear=1;this.state.reverseActive=false;this.state.rpm=950;this.state.wheelOmega=[0,0,0,0];this.state.wheelSlipRatio=[0,0,0,0];this.state.collisionSequence=0;this.state.lastCollision=null;this.lastDamageSequence=0;this.car.group.position.set(spawnX,0,spawnZ);this.car.group.rotation.y=spawnYaw;this.score=0;this.combo=1;this.renderer.camera.position.set(spawnX,4,spawnZ-10);
  }

  readInput(){
    const has=(list)=>list.some(k=>this.keys.has(k));
    let throttle=has(KEY.throttle)||this.touchControls.has('throttle')?1:0;
    let brake=has(KEY.brake)||this.touchControls.has('brake')?1:0;
    // Correct the reversed steering in the original build for keyboard and touch.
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

    // S / Arrow Down (or the brake trigger) brakes while rolling forward,
    // then selects reverse once the car is almost stopped.
    let reverse = 0;
    const forwardSpeed = this.state?.forwardSpeed ?? 0;
    const speed = this.state?.speed ?? 0;
    if (brake > 0 && (forwardSpeed < 0 || speed < 0.95)) {
      reverse = brake;
      brake = 0;
    }
    if (reverse > 0) throttle = 0;
    return {throttle,brake,reverse,steer,handbrake};
  }

  updateWeather(dt){
    if(this.weatherMode==='auto'){
      this.weatherClock+=1/60;
      const phase=Math.sin(this.weatherClock/165);
      this.weather=phase>.42?'rain':'dry';
    }
    $('weather-label').textContent=this.weather==='rain'?'PLUIE':'SEC';
    const wet=this.weather==='rain'?.72:0;
    const roadMaterials=[this.world.materials.asphalt,this.world.materials.asphaltAlt];
    roadMaterials.forEach((material)=>{
      material.roughness=this.weather==='rain'?.24:.88;
      material.metalness=this.weather==='rain'?.19:.02;
      material.clearcoat=this.weather==='rain'?.92:.12;
      material.clearcoatRoughness=this.weather==='rain'?.075:.55;
      material.envMapIntensity=this.weather==='rain'?1.65:1.0;
    });
    this.world.materials.roadPatch.roughness=this.weather==='rain'?.62:.96;
    this.world.materials.puddle.opacity=this.weather==='rain'?.72:0;
    return wet;
  }

  updateTime(dt){
    if(this.timeMode==='cycle')this.time=(this.time+dt*.035)%24;
    const hour=Math.floor(this.time),minute=Math.floor((this.time-hour)*60);
    $('clock-label').textContent=`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`;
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
    this.toast(\`CHOC \${Math.round(collision.impactSpeed * 3.6)} km/h · \${label} · \${result.zone.toUpperCase()}\`);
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

    const hit=this.world.resolveCollision(this.state,1.18);
    const staticCollision=this.state.lastCollision;
    if(hit&&staticCollision&&staticCollision.sequence>this.lastDamageSequence){
      this.lastDamageSequence=staticCollision.sequence;
      this.applyCollisionEvent(staticCollision, 'DÉCOR');
    }

    // Traffic cars, taxis, vans and buses exchange momentum with the player's car.
    const trafficCollision=this.traffic?.resolvePlayerCollision(this.state);
    if(trafficCollision){
      trafficCollision.sequence=this.lastDamageSequence+1;
      this.lastDamageSequence=trafficCollision.sequence;
      const label=trafficCollision.otherKind==='bus'?'BUS':trafficCollision.otherKind==='van'?'FOURGON':'TRAFIC';
      this.applyCollisionEvent(trafficCollision,label);
    }
    this.updateScore(dt);
  }

  updateScore(dt){
    const s=this.state;const angle=Math.abs(s.slipAngle);const good=s.speed>5&&angle>.20&&angle<1.18;
    if(good){const pts=s.speed*angle*22*dt*this.combo;this.score+=pts;this.comboTime=1.5;this.combo=Math.min(5,this.combo+.015);}
    else{this.comboTime-=dt;if(this.comboTime<=0)this.combo=Math.max(1,this.combo-dt*.8);}
    $('score-label').textContent=Math.floor(this.score).toString().padStart(6,'0');$('combo-label').textContent=`COMBO ×${this.combo.toFixed(1)}`;
    $('angle-label').textContent=`${Math.round(angle*180/Math.PI)}°`;
    const temps=s.tyreTemperature.reduce((a,b)=>a+b,0)/4;$('tyre-label').textContent=temps<50?'FROIDS':temps<105?'EN TEMP.':'CHAUDS';
  }

  updateCamera(dt){
    const s=this.state;
    const forward=new THREE.Vector3(Math.sin(s.yaw),0,Math.cos(s.yaw));
    const speedFactor=clamp(s.speed/72,0,1);
    const driftYaw=clamp(s.yawRate*.18,-.34,.34);
    const lateralDrift=clamp(s.yawRate*.052,-.16,.16)*speedFactor;
    const followDistance=8.6+speedFactor*3.4;
    const behind=forward.clone().multiplyScalar(-followDistance);
    const target=new THREE.Vector3(s.x,1.05,s.z).add(behind);
    target.x-=Math.cos(s.yaw)*lateralDrift;
    target.z+=Math.sin(s.yaw)*lateralDrift;
    target.y+=2.55-speedFactor*.18;
    this.cameraTarget.copy(target);
    const lookAhead=5.5+speedFactor*8.0;
    const look=new THREE.Vector3(s.x,1.05,s.z).add(forward.clone().multiplyScalar(lookAhead));
    look.x-=Math.sin(driftYaw)*2.35;
    look.y+=.38+speedFactor*.16;
    const smooth=1-Math.exp(-(3.8+speedFactor*.7)*dt);
    this.renderer.camera.position.lerp(this.cameraTarget,smooth);
    this.cameraLook.lerp(look,1-Math.exp(-6.2*dt));
    this.renderer.camera.lookAt(this.cameraLook);
    const cinematicRoll=clamp(-driftYaw*.13+(s.roll??0)*.11,-.052,.052);
    this.renderer.camera.rotateZ(cinematicRoll);
    const targetFov=67+speedFactor*15+Math.min(Math.abs(s.yawRate)*.55,2.4);
    this.renderer.camera.fov=damp(this.renderer.camera.fov,targetFov,2.5,dt);
    this.renderer.camera.updateProjectionMatrix();
  }

  updateHUD(){
    const kmh=Math.round(this.state.speed*3.6);
    $('speed-label').textContent=String(kmh).padStart(3,'0');
    $('rpm-label').textContent=`${Math.round(this.state.rpm)} RPM`;
    $('gear-label').textContent=this.state.reverseActive?'R':this.state.gear;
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
    if(small)this.world.drawMap(small,this.state,false);if(large)this.world.drawMap(large,this.state,true);
  }

  toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>el.classList.remove('show'),2100);}
  applySceneQualityLabel(){$('gpu-label').textContent=`WEBGL 2 · ${this.renderer.profile.name}`;}

  update(dt){
    this.updateTime(dt);const wet=this.updateWeather(dt);
    this.renderer.updateLighting({time:this.time,wetness:wet,city:this.city});
    if(!this.paused&&this.started){
      this.accumulator+=Math.min(dt,.05);let steps=0;
      while(this.accumulator>=this.fixedStep&&steps<6){this.fixedUpdate(this.fixedStep);this.accumulator-=this.fixedStep;steps++;}
      if(steps===6)this.accumulator=0;
      this.world.update(dt,this.state,this.time,this.weather);
      this.traffic.update(dt,this.state.x,this.state.z);
      this.effects.update(dt,this.state,this.input);
    }
    this.car.update(this.state,dt,this.started&&!this.paused?this.input:{brake:0});this.updateCamera(dt);this.updateHUD();
    this.renderer.update(dt);
    this.mapClock+=dt;if(this.mapClock>.25){this.mapClock=0;this.drawMaps();}
  }

  loop=(now)=>{
    if(!this.running)return;
    const dt=Math.min(.05,Math.max(0,(now-this.lastFrame)/1000||0));this.lastFrame=now;
    this.update(dt);this.renderer.render();requestAnimationFrame(this.loop);
  };

  dispose(){this.running=false;this.eventHandlers.forEach(fn=>fn());this.car?.dispose();this.traffic?.dispose();this.effects?.dispose();this.world?.dispose();this.renderer?.dispose();}
}
