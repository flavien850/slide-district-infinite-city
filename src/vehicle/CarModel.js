import * as THREE from 'three';
import { createGLTFModelLoader } from '../core/GLTFModelLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadGLTFWithStatus } from '../core/AssetLoading.js';
import { loadDiagnostics } from '../core/LoadDiagnostics.js';

export const CAR_CATALOG = {
  sports: { label: 'Coupé sportif · Apex Mid-engine', price: 0, localUrl: import.meta.env.BASE_URL + 'assets/models/mid-engine-supercar.glb', url: 'https://tevy.dev/models/supercar/v2/lod0.glb', length: 4.6, mass: 1450, power: 390000, torque: 620, drive: 'RWD', wheelbase: 2.66, track: 1.66, asset: 'Mid-Engine Supercar · 159.952 triangles · CC0 1.0' },
  hatch: { label: 'Compacte rallye · City Pulse', price: 12000, localUrl: import.meta.env.BASE_URL + 'assets/models/rally-hatchback.glb', url: 'https://tevy.dev/models/rally-car/v1/lod0.glb', length: 4.05, mass: 1260, power: 210000, torque: 350, drive: 'AWD', wheelbase: 2.54, track: 1.58, asset: 'Rally Car · 60.473 triangles · CC0 1.0' },
  sedan: { label: 'Berline exécutive · Midnight Executive', price: 18000, localUrl: import.meta.env.BASE_URL + 'assets/models/executive-sedan.glb', url: 'https://tevy.dev/models/family-sedan/v1/lod0.glb', length: 4.91, mass: 1720, power: 265000, torque: 430, drive: 'RWD', wheelbase: 2.86, track: 1.60, asset: 'Family Sedan · 149.996 triangles · CC0 1.0' },
  gt: { label: 'Coupé GT · Midnight Touring', price: 22000, localUrl: import.meta.env.BASE_URL + 'assets/models/electric-grand-tourer.glb', url: 'https://tevy.dev/models/electric-gt/v1/lod0.glb', length: 4.67, mass: 1680, power: 410000, torque: 650, drive: 'RWD', wheelbase: 2.82, track: 1.62, asset: 'Electric Grand Tourer · 125.676 triangles · CC0 1.0' },
  sportSedan: { label: 'Break sportif · Sport Touring', price: 28000, localUrl: import.meta.env.BASE_URL + 'assets/models/sport-wagon.glb', url: 'https://tevy.dev/models/estate-car/v1/lod0.glb', length: 4.7, mass: 1580, power: 285000, torque: 460, drive: 'AWD', wheelbase: 2.86, track: 1.60, asset: 'Family Estate Car · 44.776 triangles · CC0 1.0' },
  suv: { label: 'SUV sportif · Shadowline', price: 25000, localUrl: import.meta.env.BASE_URL + 'assets/models/mid-size-suv.glb', url: 'https://tevy.dev/models/suv/v1/lod0.glb', length: 4.65, mass: 1910, power: 280000, torque: 460, drive: 'AWD', wheelbase: 2.82, track: 1.64, asset: 'Mid-Size SUV · 44.605 triangles · CC0 1.0' },
  convertible: { label: 'Coupé classique · Heritage GT', price: 24000, localUrl: import.meta.env.BASE_URL + 'assets/models/heritage-gt-coupe.glb', url: 'https://tevy.dev/models/classic-coupe/v1/lod0.glb', length: 4.65, mass: 1520, power: 275000, torque: 410, drive: 'RWD', wheelbase: 2.72, track: 1.58, asset: 'Classic 1970s Coupe · 56.130 triangles · CC0 1.0' },
  driftClassic: { label: 'Muscle car V8 · Old School', price: 26000, localUrl: import.meta.env.BASE_URL + 'assets/models/v8-muscle-coupe.glb', url: 'https://tevy.dev/models/muscle-car/v1/lod0.glb', length: 4.9, mass: 1480, power: 330000, torque: 610, drive: 'RWD', wheelbase: 2.82, track: 1.62, asset: 'Muscle Car · 54.908 triangles · CC0 1.0' },
  redCoupe: { label: 'Coupé sport rouge', price: 23000, localUrl: import.meta.env.BASE_URL + 'assets/models/red-sports-coupe.glb', url: 'https://tevy.dev/models/rally-car/v1/lod0.glb', mass: 1360, power: 345000, torque: 490, drive: 'RWD', wheelbase: 2.7, track: 1.62, asset: 'Red Sports Car · 19.4k triangles · CC0 1.0' },
  retroWedge: { label: 'Sportive rétro · années 80', price: 21000, localUrl: import.meta.env.BASE_URL + 'assets/models/retro-wedge.glb', url: 'https://tevy.dev/models/classic-coupe/v1/lod0.glb', mass: 1300, power: 330000, torque: 450, drive: 'RWD', wheelbase: 2.48, track: 1.60, asset: '1980s Wedge Sports Car · 19.9k triangles · CC0 1.0' },
  blueSports: { label: 'Coupé urbain · Night Runner', price: 18000, localUrl: import.meta.env.BASE_URL + 'assets/models/city-blue-sports.glb', url: 'https://tevy.dev/models/electric-gt/v1/lod1.glb', mass: 1380, power: 310000, torque: 460, drive: 'RWD', wheelbase: 2.66, track: 1.64, asset: 'Blue Sports Car · CC0 1.0 · variante sportive urbaine' },
  navySedan: { label: 'Berline sport · Midnight Executive', price: 26000, localUrl: import.meta.env.BASE_URL + 'assets/models/city-navy-sedan.glb', url: 'https://tevy.dev/models/estate-car/v1/lod1.glb', mass: 1560, power: 285000, torque: 430, drive: 'AWD', wheelbase: 2.86, track: 1.66, asset: 'Navy Blue Sedan · CC0 1.0 · transmission intégrale' },
};

const rubber = new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.96 });
const rim = new THREE.MeshStandardMaterial({ color: 0x9ca7ae, metalness: 0.9, roughness: 0.24 });
const dark = new THREE.MeshStandardMaterial({ color: 0x111820, metalness: 0.62, roughness: 0.34 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0x142a37, metalness: 0.45, roughness: 0.11, transmission: 0.08, transparent: true, opacity: 0.9, clearcoat: 1 });
const red = new THREE.MeshStandardMaterial({ color: 0xff241e, emissive: 0xe10c08, emissiveIntensity: 2.4, roughness: 0.2 });
const white = new THREE.MeshStandardMaterial({ color: 0xf2f7ff, emissive: 0xb9dbff, emissiveIntensity: 2.4, roughness: 0.18 });
const clampDamage = (v, min, max) => Math.max(min, Math.min(max, v));

function disposeObject3D(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root?.traverse((object) => {
    if (!object.isMesh && !object.isLine && !object.isLineSegments) return;
    if (object.geometry) geometries.add(object.geometry);
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) {
      if (!material) continue;
      materials.add(material);
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) {
        if (material[key]) textures.add(material[key]);
      }
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
}

function addMesh(parent, geometry, material, position, rotation = [0,0,0]) {
  const mesh = new THREE.Mesh(geometry, material); mesh.position.set(...position); mesh.rotation.set(...rotation); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

function buildFallbackCar(color = '#16b9c9', id = 'sports') {
  const variants = {
    sports: { width:1.9, length:4.08, bodyH:.54, bodyY:.72, cabinW:1.48, cabinH:.68, cabinL:1.72, cabinY:1.22, cabinZ:-.08, roofW:1.29, roofL:1.08, roofY:1.59, wheelBase:2.58, track:1.68, wheelR:.39, hood:1.22, rearWing:true },
    hatch: { width:1.84, length:3.88, bodyH:.58, bodyY:.75, cabinW:1.5, cabinH:.78, cabinL:1.94, cabinY:1.3, cabinZ:-.18, roofW:1.38, roofL:1.28, roofY:1.72, wheelBase:2.48, track:1.6, wheelR:.38, hood:1.0, hatch:true },
    sedan: { width:1.88, length:4.38, bodyH:.55, bodyY:.73, cabinW:1.49, cabinH:.77, cabinL:2.08, cabinY:1.27, cabinZ:.02, roofW:1.34, roofL:1.52, roofY:1.68, wheelBase:2.9, track:1.65, wheelR:.39, hood:1.35, trunk:true },
    gt: { width:1.96, length:4.42, bodyH:.53, bodyY:.72, cabinW:1.43, cabinH:.65, cabinL:1.68, cabinY:1.2, cabinZ:-.02, roofW:1.28, roofL:1.08, roofY:1.55, wheelBase:2.75, track:1.7, wheelR:.4, hood:1.46, rearWing:true },
    sportSedan: { width:1.94, length:4.42, bodyH:.57, bodyY:.74, cabinW:1.5, cabinH:.75, cabinL:2.02, cabinY:1.29, cabinZ:.02, roofW:1.35, roofL:1.48, roofY:1.68, wheelBase:2.84, track:1.7, wheelR:.4, hood:1.31, trunk:true, rearWing:true },
    suv: { width:2.02, length:4.46, bodyH:.72, bodyY:.86, cabinW:1.62, cabinH:.88, cabinL:2.05, cabinY:1.52, cabinZ:-.05, roofW:1.52, roofL:1.62, roofY:2.0, wheelBase:2.92, track:1.76, wheelR:.45, hood:1.2, suv:true },
    convertible: { width:1.92, length:4.12, bodyH:.56, bodyY:.74, cabinW:1.48, cabinH:.42, cabinL:1.7, cabinY:1.12, cabinZ:-.08, roofW:1.25, roofL:1.05, roofY:1.54, wheelBase:2.62, track:1.68, wheelR:.4, hood:1.3, open:true },
  };
  const shape=variants[id]||variants.sports;
  const root=new THREE.Group();
  root.name=`fallback-${id}-vehicle`;
  const paint=new THREE.MeshPhysicalMaterial({color,metalness:.86,roughness:.18,clearcoat:1,clearcoatRoughness:.065,envMapIntensity:1.55,reflectivity:.82});
  const rubberMat=rubber.clone(),rimMat=rim.clone(),darkMat=dark.clone(),glassMat=glass.clone(),redMat=red.clone(),whiteMat=white.clone();
  const brakeDiscMat=new THREE.MeshStandardMaterial({color:0x858d92,metalness:.96,roughness:.32});
  const brakeCaliperMat=new THREE.MeshPhysicalMaterial({color:0xc8322b,metalness:.62,roughness:.28,clearcoat:.65});
  const bodyLength=shape.length;
  const frontZ=bodyLength*.5-.13;
  const rearZ=-bodyLength*.5+.13;
  const body=new THREE.Mesh(new RoundedBoxGeometry(shape.width,shape.bodyH,bodyLength,5,.15),paint);
  body.name='body-shell';body.position.y=shape.bodyY;body.castShadow=true;body.receiveShadow=true;root.add(body);

  const hoodLength=shape.hood;
  const hood=new THREE.Mesh(new RoundedBoxGeometry(shape.width-.12,.16,hoodLength,4,.065),paint);
  hood.name='hood-panel';hood.position.set(0,shape.bodyY+shape.bodyH*.48,bodyLength*.5-hoodLength*.52-.06);hood.castShadow=true;root.add(hood);
  const rearDeckLength=shape.hatch?.92:shape.trunk?1.12:.84;
  const rearDeck=new THREE.Mesh(new RoundedBoxGeometry(shape.width-.14,.17,rearDeckLength,4,.06),paint);
  rearDeck.name=shape.hatch?'rear-hatch-panel':'rear-deck-panel';
  rearDeck.position.set(0,shape.bodyY+shape.bodyH*.47,-bodyLength*.5+rearDeckLength*.54+.06);rearDeck.castShadow=true;root.add(rearDeck);

  const cabin=new THREE.Mesh(new RoundedBoxGeometry(shape.cabinW,shape.cabinH,shape.cabinL,5,.12),paint);
  cabin.name='cabin-shell';cabin.position.set(0,shape.cabinY,shape.cabinZ);cabin.castShadow=true;root.add(cabin);
  if(!shape.open){
    const roof=new THREE.Mesh(new RoundedBoxGeometry(shape.roofW,.10,shape.roofL,4,.04),darkMat);
    roof.name='roof-panel';roof.position.set(0,shape.roofY,shape.cabinZ-.03);roof.castShadow=true;root.add(roof);
  }else{
    // Open cockpit and paired roll hoops make the convertible visually distinct.
    for(const side of [-1,1]){
      const hoop=new THREE.Mesh(new THREE.TorusGeometry(.23,.045,7,18,Math.PI),darkMat);
      hoop.name='convertible-roll-hoop';hoop.rotation.z=Math.PI;hoop.position.set(side*.48,shape.cabinY+.35,shape.cabinZ-.48);root.add(hoop);
      const seat=new THREE.Mesh(new RoundedBoxGeometry(.48,.52,.45,3,.06),darkMat);
      seat.position.set(side*.38,shape.cabinY-.12,shape.cabinZ-.12);root.add(seat);
    }
  }

  const windshield=new THREE.Mesh(new RoundedBoxGeometry(shape.cabinW-.12,.055,.09,3,.02),glassMat);
  windshield.position.set(0,shape.cabinY+shape.cabinH*.28,shape.cabinZ+shape.cabinL*.49);
  windshield.rotation.x=-.48;root.add(windshield);
  const rearGlass=new THREE.Mesh(new RoundedBoxGeometry(shape.cabinW-.16,.05,.09,3,.02),glassMat);
  rearGlass.position.set(0,shape.cabinY+shape.cabinH*.26,shape.cabinZ-shape.cabinL*.49);
  rearGlass.rotation.x=.52;root.add(rearGlass);
  for(const side of [-1,1]){
    const sideGlass=new THREE.Mesh(new RoundedBoxGeometry(.055,shape.open?.22:shape.cabinH*.52,shape.cabinL*.68,3,.025),glassMat);
    sideGlass.position.set(side*(shape.cabinW*.5-.025),shape.cabinY+.02,shape.cabinZ);root.add(sideGlass);
    const mirror=new THREE.Mesh(new RoundedBoxGeometry(.17,.13,.28,3,.05),paint);
    mirror.position.set(side*(shape.width*.5+.025),shape.bodyY+.42,bodyLength*.18);root.add(mirror);
    const tail=new THREE.Mesh(new RoundedBoxGeometry(.13,.12,.08,3,.025),redMat);
    tail.position.set(side*(shape.width*.34),shape.bodyY+.12,rearZ-.015);root.add(tail);
    const head=new THREE.Mesh(new RoundedBoxGeometry(.24,.09,.08,3,.025),whiteMat);
    head.position.set(side*(shape.width*.34),shape.bodyY+.18,frontZ+.015);root.add(head);
  }

  const splitter=new THREE.Mesh(new RoundedBoxGeometry(shape.width+.08,.075,.24,4,.03),darkMat);
  splitter.position.set(0,shape.bodyY-.16,frontZ+.07);root.add(splitter);
  const diffuser=new THREE.Mesh(new RoundedBoxGeometry(shape.width*.78,.16,.28,4,.04),darkMat);
  diffuser.position.set(0,shape.bodyY-.17,rearZ-.08);root.add(diffuser);
  for(const side of [-1,1]){
    const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.075,.085,.20,16),rimMat);
    exhaust.name='factory-exhaust-tip';exhaust.rotation.x=Math.PI/2;exhaust.position.set(side*.48,shape.bodyY-.13,rearZ-.22);root.add(exhaust);
  }
  if(shape.rearWing||shape.hatch){
    const wing=new THREE.Mesh(new RoundedBoxGeometry(shape.width*.92,.065,.24,4,.025),darkMat);
    wing.name='rear-spoiler';wing.position.set(0,shape.roofY-(shape.hatch?.01: .02),rearZ+.08);root.add(wing);
    for(const side of [-1,1]){
      const support=new THREE.Mesh(new RoundedBoxGeometry(.07,.22,.07,3,.02),rimMat);
      support.name='factory-spoiler-support';support.position.set(side*shape.width*.27,wing.position.y-.13,wing.position.z);root.add(support);
    }
  }
  if(shape.suv){
    for(const side of [-1,1]){
      const rail=new THREE.Mesh(new RoundedBoxGeometry(.07,.06,shape.cabinL*.9,3,.02),rimMat);
      rail.position.set(side*shape.cabinW*.43,shape.roofY+.09,shape.cabinZ);root.add(rail);
      const arch=new THREE.Mesh(new THREE.TorusGeometry(.43,.055,7,24,Math.PI),darkMat);
      arch.position.set(side*shape.width*.47,shape.bodyY-.04,0);root.add(arch);
    }
  }

  const wheels=[];
  const wheelX=shape.track*.5;
  const wheelZ=shape.wheelBase*.5;
  for(const [x,z] of [[-wheelX,wheelZ],[wheelX,wheelZ],[-wheelX,-wheelZ],[wheelX,-wheelZ]]){
    const pivot=new THREE.Group();pivot.position.set(x,shape.bodyY-shape.wheelR*.69,z);root.add(pivot);
    const tyre=new THREE.Mesh(new THREE.CylinderGeometry(shape.wheelR,shape.wheelR,.29,32),rubberMat);
    tyre.rotation.z=Math.PI/2;tyre.name='fallback-tyre';pivot.add(tyre);
    const rimMesh=new THREE.Mesh(new THREE.CylinderGeometry(shape.wheelR*.62,shape.wheelR*.62,.31,28),rimMat);
    rimMesh.rotation.z=Math.PI/2;rimMesh.name='fallback-rim';pivot.add(rimMesh);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(shape.wheelR*.42,shape.wheelR*.42,.32,24),darkMat);
    hub.rotation.z=Math.PI/2;pivot.add(hub);
    const outerSign=Math.sign(x)||1;
    const brakeDisc=new THREE.Mesh(new THREE.CylinderGeometry(shape.wheelR*.48,shape.wheelR*.48,.045,36),brakeDiscMat);
    brakeDisc.name='fallback-brake-disc';
    brakeDisc.rotation.z=Math.PI/2;
    brakeDisc.position.x=outerSign*.105;
    pivot.add(brakeDisc);
    const caliper=new THREE.Mesh(new RoundedBoxGeometry(.13,.25,.18,3,.035),brakeCaliperMat);
    caliper.name='fallback-brake-caliper';
    caliper.position.set(outerSign*.128,shape.wheelR*.10,shape.wheelR*.24);
    pivot.add(caliper);
    const sidewallRing=new THREE.Mesh(new THREE.TorusGeometry(shape.wheelR*.83,.012,6,36),rubberMat);
    sidewallRing.name='fallback-tyre-sidewall-ring';
    sidewallRing.rotation.y=Math.PI/2;
    sidewallRing.position.x=outerSign*.148;
    pivot.add(sidewallRing);
    for(let i=0;i<10;i++){
      const angle=i/10*Math.PI*2;
      const spoke=new THREE.Mesh(new THREE.BoxGeometry(.045,shape.wheelR*.62,.055),rimMat);
      spoke.name='fallback-rim-spoke';spoke.userData.spokeIndex=i;
      spoke.position.set(0,Math.sin(angle)*shape.wheelR*.31,Math.cos(angle)*shape.wheelR*.31);
      spoke.rotation.x=-angle;pivot.add(spoke);
    }
    wheels.push(pivot);
  }
  return {root,wheels,paintMaterials:[paint],frontLights:[],rearLights:[],fallback:true,variant:id};
}

export class CarModel {
  constructor(scene, { id='sports', color='#16b9c9', renderer, onModelChanged = null, aero = {} } = {}) {
    this.scene=scene;this.id=id;this.color=color;this.group=new THREE.Group();this.scene.add(this.group);this.disposed=false;this.worldHeight=0;
    this.onModelChanged=onModelChanged;
    this.wheelLayout=[];this.wheelSpinAxis='x';this.wheelNodesAreVirtual=false;this.panelAnimationProfiles=new Map();
    this.stance={rideHeight:0,camber:0,offset:0};this.wheelStyle='multi-spoke';this.rimColor='#aeb8c2';
    this.spoilerStyle=['factory','ducktail','gt-wing','time-attack'].includes(aero.spoiler)?aero.spoiler:'factory';
    this.exhaustStyle=['factory','dual','quad','titanium'].includes(aero.exhaust)?aero.exhaust:'factory';
    this.aeroDefaults=new Map();this.customAeroGroup=null;this.aeroBounds=null;
    this.animationClips=new Map();this.animationActions=new Map();this.panelState={doors:false,bonnet:false,boot:false};
    this.loader=createGLTFModelLoader(renderer);this.model=null;this.wheelNodes=[];this.wheelBase=[];this.paintMaterials=[];this.mixer=null;this.rollAction=null;this.steerAction=null;this.imported=false;this.fallbackParts=null;this.damageOverlays=[];this.lastImportFailure=null;
    // The fallback car is installed synchronously. A slow or blocked model host
    // can never keep the start menu waiting for the vehicle to appear.
    this.installFallback();
    this.addHeadlightGlows();
    this.loadPromise=this.load();
  }

  installFallback() {
    if(this.disposed)return;
    if(this.model){this.group.remove(this.model);disposeObject3D(this.model);}
    this.fallbackParts=buildFallbackCar(this.color,this.id);
    this.model=this.fallbackParts.root;
    this.group.add(this.model);
    this.captureDamageMeshes();
    this.wheelNodes=this.fallbackParts.wheels;
    this.wheelNodesAreVirtual=false;
    this.wheelBase=this.wheelNodes.map((node)=>({position:node.position.clone(),rotation:node.rotation.clone()}));
    this.setStance(this.stance);this.setWheelStyle(this.wheelStyle);this.setWheelColor(this.rimColor);
    this.refreshWheelLayout();
    this.paintMaterials=this.fallbackParts.paintMaterials;
    this.aeroBounds=new THREE.Box3().setFromObject(this.model);
    this.customAeroGroup=null;this.captureAeroDefaults();this.setAeroOptions();
    this.imported=false;
    loadDiagnostics.done('player-car-fallback','Voiture de secours','Carrosserie 3D de base prête immédiatement.');
  }

  refreshWheelLayout() {
    this.group.updateMatrixWorld(true);
    this.wheelLayout=this.wheelNodes.map((node,index)=>{
      const position=node.getWorldPosition(new THREE.Vector3());
      this.group.worldToLocal(position);
      return {x:position.x,z:position.z,axle:index<2?0:1,side:index%2===0?-1:1};
    });
    return this.wheelLayout;
  }

  getWheelLayout() {
    return this.wheelLayout.map((point)=>({x:point.x,z:point.z}));
  }

  installImportedModel(model, animations = []) {
    if(this.disposed){disposeObject3D(model);return false;}
    const catalogSpec = CAR_CATALOG[this.id] ?? CAR_CATALOG.sports;
    // GLB authors do not all use the same horizontal forward axis. Use the
    // catalogue override when provided; otherwise the longest horizontal
    // dimension identifies a car exported along +X rather than the game's +Z.
    const authoredBounds = new THREE.Box3().setFromObject(model);
    const authoredSize = authoredBounds.getSize(new THREE.Vector3());
    const modelForwardAxis = catalogSpec.forwardAxis === '+X'
      || (!catalogSpec.forwardAxis && authoredSize.x > authoredSize.z * 1.15)
      ? '+X' : '+Z';
    if(modelForwardAxis === '+X') model.rotation.y = -Math.PI / 2;

    // Validate the downloaded model before replacing the immediately visible car.
    // A bad/empty GLB must never make the vehicle disappear.
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const meshCount = [];
    model.traverse((object)=>{if(object.isMesh)meshCount.push(object);});

    // GLB exports vary: some authoring tools store the same 4.5 m car in
    // centimetres or millimetres. Validate its proportions after normalizing
    // the longitudinal axis to the catalogue's metric vehicle length.
    const targetLength = Number.isFinite(catalogSpec.length) ? catalogSpec.length : 4.55;
    const normalizationScale = Number.isFinite(size.z) && size.z > 0.001
      ? targetLength / size.z : 0;
    const normalizedSize = size.clone().multiplyScalar(normalizationScale);
    const widthRatio=size.x/Math.max(size.z,1e-8);
    const heightRatio=size.y/Math.max(size.z,1e-8);
    const validBounds = [size.x,size.y,size.z,normalizationScale,widthRatio,heightRatio].every(Number.isFinite)
      && normalizationScale > 0.000001 && normalizationScale < 1000
      // Accept realistic coupe, sedan and low-slung supercar proportions in any source unit.
      && widthRatio > 0.12 && widthRatio < 0.82
      && heightRatio > 0.055 && heightRatio < 0.68
      && normalizedSize.x > 0.35 && normalizedSize.x < 3.8
      && normalizedSize.y > 0.24 && normalizedSize.y < 2.9
      && normalizedSize.z > 3.2 && normalizedSize.z < 7.5
      && meshCount.length >= 1;
    if(!validBounds){
      const measured = [size.x,size.y,size.z].map(value=>Number.isFinite(value)?value.toFixed(3):'invalid').join(' × ');
      this.lastImportFailure = 'Dimensions GLB rejetées · axe '+modelForwardAxis+' · brutes '+measured
        +' · ratios largeur/longueur '+widthRatio.toFixed(3)+' et hauteur/longueur '+heightRatio.toFixed(3)
        +' · facteur '+normalizationScale.toExponential(3)+' · normalisées '
        +[normalizedSize.x,normalizedSize.y,normalizedSize.z].map(value=>Number.isFinite(value)?value.toFixed(3):'invalid').join(' × ')
        +' · '+meshCount.length+' maillages.';
      disposeObject3D(model);
      loadDiagnostics.fallback('player-car-quality','Validation du modèle 3D',this.lastImportFailure);
      return false;
    }

    const candidatePaintMaterials = [];
    const physicalMaterialCache = new WeakMap();
    const upgradedSourceMaterials = new Set();
    const textureSlots = ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','clearcoatMap','clearcoatRoughnessMap'];
    let triangleCount = 0;

    const improveTextureSampling = (material) => {
      for (const slot of textureSlots) {
        const texture = material?.[slot];
        if (!texture?.isTexture) continue;
        texture.anisotropy = Math.max(texture.anisotropy ?? 1, 8);
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
      }
    };
    const physicalVariant = (source, role) => {
      if (!source?.isMeshStandardMaterial) return source;
      let variants = physicalMaterialCache.get(source);
      if (!variants) {
        variants = new Map();
        physicalMaterialCache.set(source, variants);
      }
      if (variants.has(role)) return variants.get(role);
      // Some otherwise valid GLB exports omit optional Vector2 material fields
      // (notably normalScale). Three.Material.copy() assumes those fields exist and
      // can throw while upgrading the imported car. Copy the supported PBR channels
      // explicitly and provide safe defaults instead of trusting exporter defaults.
      const material = new THREE.MeshPhysicalMaterial({
        color: source.color?.clone?.() ?? new THREE.Color(0xffffff),
        map: source.map ?? null,
        lightMap: source.lightMap ?? null,
        lightMapIntensity: source.lightMapIntensity ?? 1,
        aoMap: source.aoMap ?? null,
        aoMapIntensity: source.aoMapIntensity ?? 1,
        emissive: source.emissive?.clone?.() ?? new THREE.Color(0x000000),
        emissiveMap: source.emissiveMap ?? null,
        emissiveIntensity: source.emissiveIntensity ?? 1,
        bumpMap: source.bumpMap ?? null,
        bumpScale: source.bumpScale ?? 1,
        normalMap: source.normalMap ?? null,
        normalScale: new THREE.Vector2(source.normalScale?.x ?? 1, source.normalScale?.y ?? 1),
        displacementMap: source.displacementMap ?? null,
        displacementScale: source.displacementScale ?? 1,
        displacementBias: source.displacementBias ?? 0,
        roughnessMap: source.roughnessMap ?? null,
        roughness: source.roughness ?? .4,
        metalnessMap: source.metalnessMap ?? null,
        metalness: source.metalness ?? 0,
        alphaMap: source.alphaMap ?? null,
        envMap: source.envMap ?? null,
        envMapIntensity: source.envMapIntensity ?? 1,
        transparent: source.transparent ?? false,
        opacity: source.opacity ?? 1,
        side: source.side ?? THREE.FrontSide,
        depthWrite: source.depthWrite ?? true,
        vertexColors: source.vertexColors ?? false,
        flatShading: source.flatShading ?? false,
      });
      material.name = (source.name || 'vehicle-material') + (role === 'paint' ? ' · HD clearcoat' : ' · HD glass');
      if (role === 'paint') {
        material.metalness = Math.max(material.metalness ?? 0, .62);
        material.roughness = Math.min(material.roughness ?? .34, .235);
        material.clearcoat = Math.max(material.clearcoat ?? 0, .96);
        material.clearcoatRoughness = Math.min(material.clearcoatRoughness ?? .14, .075);
        material.envMapIntensity = Math.max(material.envMapIntensity ?? 1, 1.55);
        material.reflectivity = Math.max(material.reflectivity ?? 0, .82);
      } else {
        material.metalness = Math.min(material.metalness ?? .24, .32);
        material.roughness = Math.min(material.roughness ?? .18, .105);
        material.clearcoat = Math.max(material.clearcoat ?? 0, .96);
        material.clearcoatRoughness = Math.min(material.clearcoatRoughness ?? .12, .07);
        material.transmission = Math.max(material.transmission ?? 0, .06);
        material.thickness = Math.max(material.thickness ?? 0, .08);
        material.envMapIntensity = Math.max(material.envMapIntensity ?? 1, 1.5);
      }
      improveTextureSampling(material);
      variants.set(role, material);
      upgradedSourceMaterials.add(source);
      return material;
    };

    model.traverse((obj)=>{
      if(obj.isMesh){
        obj.castShadow=true;
        obj.receiveShadow=true;
        // Imported mirror housings, splitters, calipers and body trim can be very small.
        obj.frustumCulled=false;
        if(obj.geometry){
          if(!obj.geometry.getAttribute('normal'))obj.geometry.computeVertexNormals();
          if(!obj.geometry.boundingSphere)obj.geometry.computeBoundingSphere();
          const geometry=obj.geometry;
          triangleCount+=geometry.index?Math.floor(geometry.index.count/3):Math.floor((geometry.attributes.position?.count??0)/3);
        }
      }
      const name=(obj.name+' '+(obj.parent?.name??'')).toLowerCase();
      if(obj.isMesh){
        const sourceList=Array.isArray(obj.material)?obj.material:[obj.material];
        const enhancedList=sourceList.map((sourceMaterial)=>{
          if(!sourceMaterial)return sourceMaterial;
          const materialName=(sourceMaterial.name??'')+' '+name;
          const likelyPaint=/body|paint|car.?paint|shell|exterior/.test(materialName);
          const isGlass=/glass|window|windshield/.test(materialName);
          const nonPaint=/glass|window|windshield|tire|tyre|rubber|wheel|rim|interior|lamp|light|headlamp|exhaust|carbon|spoiler|wing|brake|disc/.test(materialName);

          if(likelyPaint&&!nonPaint&&sourceMaterial.color){
            const material=physicalVariant(sourceMaterial,'paint');
            material.color.set(this.color);
            improveTextureSampling(material);
            if(!candidatePaintMaterials.includes(material))candidatePaintMaterials.push(material);
            return material;
          }
          if(isGlass){
            const material=physicalVariant(sourceMaterial,'glass');
            material.roughness=Math.min(material.roughness??.15,.105);
            improveTextureSampling(material);
            return material;
          }

          if(/tire|tyre|rubber/.test(materialName)){
            if('roughness' in sourceMaterial)sourceMaterial.roughness=Math.max(sourceMaterial.roughness??.7,.82);
            if('metalness' in sourceMaterial)sourceMaterial.metalness=Math.min(sourceMaterial.metalness??0,.04);
          }else if(/rim|alloy|wheel|brake|disc|caliper/.test(materialName)){
            if('metalness' in sourceMaterial)sourceMaterial.metalness=Math.max(sourceMaterial.metalness??.5,.78);
            if('roughness' in sourceMaterial)sourceMaterial.roughness=Math.min(sourceMaterial.roughness??.35,.27);
            if('envMapIntensity' in sourceMaterial)sourceMaterial.envMapIntensity=Math.max(sourceMaterial.envMapIntensity??1,1.35);
          }
          improveTextureSampling(sourceMaterial);
          return sourceMaterial;
        });
        obj.material=Array.isArray(obj.material)?enhancedList:enhancedList[0];
      }
    });

    // The replaced source materials are no longer referenced by the imported scene.
    // dispose() releases their GPU programs but intentionally leaves shared textures alive.
    const stillReferenced=new Set();
    model.traverse((obj)=>{
      if(!obj.isMesh)return;
      for(const material of Array.isArray(obj.material)?obj.material:[obj.material])if(material)stillReferenced.add(material);
    });
    for(const material of upgradedSourceMaterials)if(!stillReferenced.has(material))material.dispose();

    if (candidatePaintMaterials.length === 0) {
      loadDiagnostics.fallback(
        'player-car-paint',
        'Peinture de la voiture',
        'Aucune matière de carrosserie nommée sans ambiguïté dans ce GLB ; les matériaux originaux sont préservés pour éviter de recolorer les vitres, roues ou l’habitacle.'
      );
    } else {
      loadDiagnostics.done('player-car-paint', 'Peinture de la voiture', `${candidatePaintMaterials.length} matière(s) de carrosserie identifiée(s).`);
    }

    // Catalog cars are authored in metres, +Y up, +Z forward, with the rear at -Z.
    // Keep the original (unscaled) bounds for child attachments: child coordinates
    // are multiplied by model.scale too. Using scaled bounds here double-scaled the
    // added wing and made it float away from the boot on some cars.
    const scale=normalizationScale;
    model.scale.setScalar(scale);
    const scaledBounds=new THREE.Box3().setFromObject(model);
    const center=scaledBounds.getCenter(new THREE.Vector3());
    model.position.set(-center.x,-scaledBounds.min.y,-center.z);

    let hasRearWing = false;
    model.traverse((object)=>{
      if(/spoiler|rear.?wing|rear.?aero|aileron|gt.?wing|active.?wing|wing.?blade/i.test(object.name || '')) hasRearWing = true;
    });
    if(!hasRearWing)this.addRearWing(bounds,model);

    const pivots=new Map();
    const spectralWheels=new Map();
    const wheelAliases={
      wheel_fl:'wheel-front-left',wheel_fr:'wheel-front-right',
      wheel_rl:'wheel-rear-left',wheel_rr:'wheel-rear-right',
      wheel_front_left:'wheel-front-left',wheel_front_right:'wheel-front-right',
      wheel_rear_left:'wheel-rear-left',wheel_rear_right:'wheel-rear-right'
    };
    model.traverse((object)=>{
      const normalizedObjectName=(object.name||'').toLowerCase().replace(/[\s-]+/g,'_').replace(/\.\d+$/,'');
      if(/^wheel-(front|rear)-(left|right)$/i.test(object.name))pivots.set(object.name.toLowerCase(),object);
      if(wheelAliases[normalizedObjectName])pivots.set(wheelAliases[normalizedObjectName],object);
      const tireName=normalizedObjectName;
      const tireMatch=tireName.match(/^(front|rear)_(left|right)_tire$/);
      if(object.isMesh&&tireMatch)spectralWheels.set(tireMatch[1]+'_'+tireMatch[2],object);
    });
    const wheelNames=['wheel-front-left','wheel-front-right','wheel-rear-left','wheel-rear-right'];
    const detectedWheelNodes=modelForwardAxis === '+X'
      ? ['front_left','front_right','rear_left','rear_right'].map(name=>spectralWheels.get(name)).filter(Boolean)
      : wheelNames.map(name=>pivots.get(name)).filter(Boolean);
    const wheelNodesAreVirtual=detectedWheelNodes.length!==4;
    let wheelNodes=detectedWheelNodes;
    if(wheelNodesAreVirtual){
      // Some CC0 street-car GLBs merge body, tyres and windows in one mesh.
      // Keep four tyre-contact points for physics without pretending the visible wheels can rotate.
      const halfTrack=Math.max(.28,Math.min(size.x*.37,.92));
      const wheelY=bounds.min.y+size.y*.205;
      const frontZ=bounds.max.z-size.z*.235;
      const rearZ=bounds.min.z+size.z*.235;
      const wheelPoints=[[-halfTrack,wheelY,frontZ],[halfTrack,wheelY,frontZ],[-halfTrack,wheelY,rearZ],[halfTrack,wheelY,rearZ]];
      wheelNodes=wheelPoints.map((point,index)=>{
        const pivot=new THREE.Object3D();
        pivot.name='slide-district-physics-wheel-'+wheelNames[index];
        pivot.userData.physicsOnlyPivot=true;
        pivot.position.set(...point);model.add(pivot);return pivot;
      });
    }
    const wheelBase=wheelNodes.map((node)=>({position:node.position.clone(),rotation:node.rotation.clone()}));

    // Install first, then dispose the previous model. The player always has a
    // complete visible car even if an imported model fails during final setup.
    const previous=this.model;
    const previousPaintMaterials=this.paintMaterials;
    const previousWheelNodes=this.wheelNodes;
    const previousWheelBase=this.wheelBase;
    const previousWheelLayout=this.wheelLayout;
    const previousDamageMeshes=this.damageMeshes;
    const previousWheelSpinAxis=this.wheelSpinAxis;
    const previousWheelNodesAreVirtual=this.wheelNodesAreVirtual;
    this.wheelSpinAxis=modelForwardAxis === '+X'?'z':'x';
    this.group.add(model);
    this.model=model;
    this.paintMaterials=candidatePaintMaterials;
    this.wheelNodes=wheelNodes;
    this.wheelBase=wheelBase;
    this.wheelNodesAreVirtual=wheelNodesAreVirtual;
    try{
      this.captureDamageMeshes();
      this.refreshWheelLayout();
    }catch(error){
      this.group.remove(model);
      disposeObject3D(model);
      this.model=previous;
      this.paintMaterials=previousPaintMaterials;
      this.wheelNodes=previousWheelNodes;
      this.wheelBase=previousWheelBase;
      this.wheelLayout=previousWheelLayout;
      this.damageMeshes=previousDamageMeshes;
      this.wheelSpinAxis=previousWheelSpinAxis;
      this.wheelNodesAreVirtual=previousWheelNodesAreVirtual;
      loadDiagnostics.fallback('player-car-quality','Modèle de voiture détaillé',`Préparation du modèle impossible : ${error?.message||error}. La voiture de secours est conservée.`);
      return false;
    }
    this.mixer?.stopAllAction();
    if(previous){
      this.group.remove(previous);
      disposeObject3D(previous);
    }
    this.fallbackParts=null;
    this.imported=true;
    this.setupModelAnimations(model, animations);
    this.aeroBounds=bounds.clone();this.customAeroGroup=null;this.captureAeroDefaults();
    this.setStance(this.stance);this.setWheelStyle(this.wheelStyle);this.setWheelColor(this.rimColor);this.setAeroOptions();
    this.panelState={doors:false,bonnet:false,boot:false};
    const wheelDetail=wheelNodesAreVirtual?'4 points de contact physiques · roues du GLB fusionnées':'4 pivots de roues 3D séparés';
    this.triangleCount=triangleCount;
    const detailLabel=this.id==='sports'&&triangleCount>=40000?'Modèle vedette haute définition':'Modèle 3D détaillé';
    const triangleLabel=triangleCount.toLocaleString('fr-FR')+' triangles · '+meshCount.length+' maillages';
    loadDiagnostics.done('player-car-quality',detailLabel,`${triangleLabel} · ${wheelDetail} · ${animations.length} animations · finitions PBR renforcées.`);
    this.onModelChanged?.(this);
    return true;
  }

  setupModelAnimations(model, animations = []) {
    this.animationActions.clear();
    this.panelAnimationProfiles=new Map();
    this.animationClips=new Map((animations??[]).map((clip)=>[clip.name,clip]));
    const sourceClips=animations??[];

    const combineClips=(sourceClips,openName,closeName)=>{
      if(!sourceClips.length)return;
      const duration=Math.max(...sourceClips.map(clip=>clip.duration));
      const tracks=sourceClips.flatMap(clip=>clip.tracks.map(track=>track.clone()));
      const combined=new THREE.AnimationClip('slide-district-'+openName,duration,tracks);
      this.animationClips.set(openName,combined);
      this.animationClips.set(closeName,combined);
      this.panelAnimationProfiles.set(openName,{start:0,freezeAt:duration*.5});
      this.panelAnimationProfiles.set(closeName,{start:duration*.5,freezeAt:null});
    };

    const doorClips=sourceClips.filter(clip=>clip.name==='Doors_PingPong'||clip.name.startsWith('Doors_PingPong.'));
    combineClips(doorClips,'door-open','door-close');
    const hoodClip=sourceClips.find(clip=>clip.name==='Hood_Service_PingPong');
    if(hoodClip)combineClips([hoodClip],'bonnet-open','bonnet-close');

    const steeringClip=this.animationClips.get('steer')
      ??sourceClips.find(clip=>clip.name==='Steering_Input_PingPong');
    if(steeringClip)this.animationClips.set('steer',steeringClip);

    this.mixer=this.animationClips.size?new THREE.AnimationMixer(model):null;
    this.steerAction=null;
    this.rollAction=null;
    if(this.mixer&&steeringClip){
      this.steerAction=this.mixer.clipAction(steeringClip);
      this.steerAction.setLoop(THREE.LoopRepeat,Infinity);
      this.steerAction.play();
      this.steerAction.paused=true;
    }
  }

  playModelAnimation(name) {
    const clip=this.animationClips.get(name);
    if(!this.mixer||!clip)return false;
    const family=name.replace(/-(open|close)$/,'');
    for(const [activeName,activeAction] of this.animationActions){
      if(activeName.startsWith(`${family}-`)){
        activeAction.stop();
        this.animationActions.delete(activeName);
      }
    }
    const action=this.mixer.clipAction(clip);
    action.reset();
    action.enabled=true;
    action.setLoop(THREE.LoopOnce,1);
    action.clampWhenFinished=true;
    action.setEffectiveTimeScale(1);
    action.setEffectiveWeight(1);
    const profile=this.panelAnimationProfiles.get(name);
    if(profile)action.time=profile.start;
    action.play();
    this.animationActions.set(name,action);
    return true;
  }

  setPanelOpen(panel,open) {
    const clips={
      doors:['door-open','door-close'],
      bonnet:['bonnet-open','bonnet-close'],
      boot:['boot-open','boot-close'],
    }[panel];
    if(!clips)return false;
    const played=this.playModelAnimation(clips[open?0:1]);
    if(played)this.panelState[panel]=Boolean(open);
    return played;
  }

  addRearWing(bounds, model = this.model) {
    const size=bounds.getSize(new THREE.Vector3());
    const span=size.x*.84;
    const bladeThickness=size.y*.035;
    const bladeChord=size.z*.075;
    const deckY=bounds.min.y+size.y*.66;
    const bladeY=deckY+size.y*.13;
    const rearZ=bounds.min.z+size.z*.085;
    const supportHeight=size.y*.15;
    const wing=new THREE.Group();
    wing.name='slide-district-rear-wing';
    wing.userData.noDamage=true;

    const carbon=new THREE.MeshStandardMaterial({color:0x11171c,metalness:.78,roughness:.28});
    const edge=new THREE.MeshStandardMaterial({color:0x87939b,metalness:.82,roughness:.24});
    const blade=new THREE.Mesh(new RoundedBoxGeometry(span,bladeThickness,bladeChord,4,bladeThickness*.32),carbon);
    blade.name='rear-wing-blade';
    blade.position.set(0,bladeY,rearZ);
    blade.castShadow=true;
    blade.receiveShadow=true;
    wing.add(blade);

    for(const side of [-1,1]){
      const support=new THREE.Mesh(new RoundedBoxGeometry(size.x*.04,supportHeight,size.z*.025,3,size.x*.008),edge);
      support.name='rear-wing-support';
      support.position.set(side*span*.22,deckY+supportHeight*.48,rearZ);
      support.castShadow=true;
      wing.add(support);

      const endPlate=new THREE.Mesh(new RoundedBoxGeometry(size.x*.025,supportHeight*.9,bladeChord*1.12,3,size.x*.005),carbon);
      endPlate.name='rear-wing-endplate';
      endPlate.position.set(side*span*.49,bladeY,rearZ);
      endPlate.castShadow=true;
      wing.add(endPlate);
    }
    model.add(wing);
    this.rearWing=wing;
  }

  async load() {
    const src=CAR_CATALOG[this.id] ?? CAR_CATALOG.sports;
    this.lastImportFailure=null;
    const candidates=[
      ...(src.localUrl?[{url:src.localUrl,id:`car-model-${this.id}-local`,label:`Voiture locale · ${src.label}`,late:false}]:[]),
      {url:src.url,id:`car-model-${this.id}-remote`,label:`Voiture en ligne · ${src.label}`,late:true},
    ];
    for(const candidate of candidates){
      const gltf=await loadGLTFWithStatus(this.loader,candidate.url,candidate.id,candidate.label,{
        timeoutMs:candidate.late?14000:6500,
        onLateSuccess:candidate.late?(late)=>this.installImportedModel(late.scene,late.animations):null,
      });
      if(gltf&&!this.disposed){
        try {
          const installed=this.installImportedModel(gltf.scene,gltf.animations);
          if(installed)return this;
          // The installer keeps the synchronous fallback car when a model is invalid.
          // Try the next source rather than treating a rejected GLB as a successful import.
          continue;
        } catch(error) {
          this.lastImportFailure = 'Exception pendant l’intégration GLB : '+(error?.stack||error?.message||String(error));
          loadDiagnostics.fallback('player-car-quality','Intégration du modèle 3D',this.lastImportFailure);
          // Keep the car's already installed fallback and try another source.
          continue;
        }
      }
      if(this.disposed)return this;
    }
    loadDiagnostics.fallback('player-car-quality','Modèle de voiture détaillé',this.lastImportFailure||`${src.asset} indisponible en local et en ligne ; la voiture 3D de secours reste pilotable.`);
    return this;
  }

  retryLoad() {
    if(this.disposed)return Promise.resolve(this);
    return this.load();
  }

  captureDamageMeshes(){
    this.clearDamageOverlays();
    this.damageMeshes=[];
    if(!this.model)return;
    this.model.updateMatrixWorld(true);
    this.model.traverse((mesh)=>{
      if(!mesh.isMesh||!mesh.geometry?.attributes?.position)return;
      const name=`${mesh.name} ${mesh.parent?.name ?? ''}`.toLowerCase();
      if(/wheel|tyre|tire|rim|glass|window|windshield|light|headlamp|brake|disc|caliper|interior|spoiler|wing|aileron|aero/.test(name))return;
      const geometry=mesh.geometry.clone();
      mesh.geometry.dispose();mesh.geometry=geometry;
      const position=geometry.attributes.position;
      if(position.count<45)return;
      const original=Float32Array.from(position.array);
      this.damageMeshes.push({mesh,geometry,original,offsets:new Float32Array(original.length)});
    });
    this.damageVisualLevel=0;
  }

  applyDamage(impact){
    if(this.disposed||!impact||impact.impactSpeed<4.5||!this.model)return false;
    this.group.updateMatrixWorld(true);
    this.model.updateMatrixWorld(true);
    const yaw=impact.yaw??this.group.rotation.y;
    const localNx=(impact.nx??0)*Math.cos(yaw)-(impact.nz??0)*Math.sin(yaw);
    const localNz=(impact.nx??0)*Math.sin(yaw)+(impact.nz??0)*Math.cos(yaw);
    const zone=impact.zone??(localNz<-.55?'front':localNz>.55?'rear':localNx>0?'left':'right');

    // Collision.js reports the actual contact point in world space. Prefer it
    // over a guessed bumper coordinate so side/rear/angled impacts dent where
    // the car really touched the obstacle.
    let worldPoint;
    if(Number.isFinite(impact.x)&&Number.isFinite(impact.z)){
      worldPoint=new THREE.Vector3(impact.x,Number.isFinite(impact.y)?impact.y:.67,impact.z);
    }else{
      const fallbackPoint=new THREE.Vector3(
        zone==='left'?.84:zone==='right'?-.84:clampDamage(localNx*.35,-.28,.28),
        .66,
        zone==='front'?1.92:zone==='rear'?-1.92:clampDamage(localNz*.55,-.72,.72)
      );
      worldPoint=this.group.localToWorld(fallbackPoint);
    }
    const worldNormal=new THREE.Vector3(impact.nx??0,0,impact.nz??0).normalize();
    if(worldNormal.lengthSq()<.5)worldNormal.set(localNx,0,localNz).normalize();
    const speed=impact.impactSpeed;
    const radius=zone==='front'||zone==='rear'?1.38:1.16;
    const depth=clampDamage(.032+(speed-4.5)*.011,0,.28);
    let changed=false;
    for(const entry of this.damageMeshes){
      const {mesh,geometry,original,offsets}=entry;
      mesh.updateMatrixWorld(true);
      const point=mesh.worldToLocal(worldPoint.clone());
      // Collision normal points from the obstacle back into the car. Moving
      // vertices along it compresses the panel inward (not outward).
      const direction=mesh.worldToLocal(worldPoint.clone().add(worldNormal)).sub(point).normalize();
      const position=geometry.attributes.position;
      const a=position.array;
      let meshChanged=false;
      for(let i=0;i<a.length;i+=3){
        const dx=original[i]-point.x,dy=original[i+1]-point.y,dz=original[i+2]-point.z;
        const distance=Math.hypot(dx,dy,dz);
        if(distance>=radius)continue;
        const t=1-distance/radius;
        const weight=t*t*(0.78+0.22*t);
        const amount=depth*weight;
        // A small radial crease around the centre produces a folded-metal
        // impression while the main displacement remains a true inward dent.
        const crease=(distance>1e-4?Math.sin((distance/radius)*Math.PI*4.5):0)*depth*.035*weight;
        const inv=distance>1e-4?1/distance:0;
        offsets[i]+=direction.x*amount+(dx*inv)*crease;
        offsets[i+1]+=direction.y*amount+(dy*inv)*crease;
        offsets[i+2]+=direction.z*amount+(dz*inv)*crease;
        a[i]=original[i]+offsets[i];a[i+1]=original[i+1]+offsets[i+1];a[i+2]=original[i+2]+offsets[i+2];
        meshChanged=true;
      }
      if(meshChanged){
        position.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();geometry.computeBoundingBox();
        changed=true;
      }
    }
    this.damageVisualLevel=clampDamage((this.damageVisualLevel??0)+depth*3.2,0,1);
    if(changed){
      for(const material of this.paintMaterials){material.roughness=clampDamage((material.roughness??.28)+.025,0,.78);material.clearcoat=clampDamage((material.clearcoat??.8)-.035,0,1);}
      this.addPaintScuffs(worldPoint,worldNormal,speed,impact.sequence??this.damageOverlays.length+1);
    }
    return changed;
  }

  addPaintScuffs(worldPoint, worldNormal, impactSpeed, sequence){
    if(!this.model)return;
    this.model.updateMatrixWorld(true);
    const point=this.model.worldToLocal(worldPoint.clone());
    const normal=this.model.worldToLocal(worldPoint.clone().add(worldNormal)).sub(point).normalize();
    let tangent=new THREE.Vector3().crossVectors(normal,new THREE.Vector3(0,1,0)).normalize();
    if(tangent.lengthSq()<.01)tangent.set(1,0,0);
    const bitangent=new THREE.Vector3().crossVectors(normal,tangent).normalize();
    const seed=(Number(sequence)||1)*97+Math.round(impactSpeed*13);
    const random=()=>{let x=Math.sin(seed+this.damageOverlays.length*131+random.index++*17.17)*43758.5453;return x-Math.floor(x);};
    random.index=0;
    const vertices=[];
    const count=Math.min(18,Math.max(6,Math.round(impactSpeed*.42)));
    for(let i=0;i<count;i++){
      const a=(random()-.5)*.95;
      const b=(random()-.5)*.7;
      const length=.10+random()*.32;
      const start=point.clone().addScaledVector(tangent,a).addScaledVector(bitangent,b).addScaledVector(normal,-.012);
      const end=start.clone().addScaledVector(tangent,(random()-.5)*length).addScaledVector(bitangent,(random()-.5)*.10);
      vertices.push(start.x,start.y,start.z,end.x,end.y,end.z);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    const material=new THREE.LineBasicMaterial({color:impactSpeed>18?0x11151a:0x30383d,transparent:true,opacity:.72,depthWrite:false});
    const marks=new THREE.LineSegments(geometry,material);
    marks.name=`paint-scuffs-${sequence}`;
    marks.renderOrder=3;
    this.model.add(marks);
    this.damageOverlays.push(marks);
  }

  clearDamageOverlays(){
    for(const overlay of this.damageOverlays??[]){
      overlay.parent?.remove(overlay);
      overlay.geometry?.dispose();
      const list=Array.isArray(overlay.material)?overlay.material:[overlay.material];
      list.forEach((material)=>material?.dispose());
    }
    this.damageOverlays=[];
  }

  repairDamage(){
    this.clearDamageOverlays();
    for(const entry of this.damageMeshes){
      const {geometry,original,offsets}=entry;
      geometry.attributes.position.array.set(original);
      offsets.fill(0);
      geometry.attributes.position.needsUpdate=true;
      geometry.computeVertexNormals();geometry.computeBoundingSphere();geometry.computeBoundingBox();
    }
    for(const material of this.paintMaterials){material.roughness=Math.min(material.roughness??.24,.32);if('clearcoat' in material)material.clearcoat=1;}
    this.damageVisualLevel=0;
  }

  addHeadlightGlows(){
    this.frontGlow=[];
    this.rearGlow=[];
    this.headlightBeams=[];
    this.headlightSpots=[];
    this.headlightMeshes=[];
    this.brakeLampMaterials=[];
    for(const s of [-1,1]){
      const f=new THREE.PointLight(0xc5ddff,0,12,2);
      f.position.set(s*.58,.78,2.1);
      this.group.add(f);
      this.frontGlow.push(f);

      // Directional spotlights illuminate the road ahead without adding shadow maps.
      const spot=new THREE.SpotLight(0xd8eaff,0,68,Math.PI/7.2,.46,1.35);
      spot.position.set(s*.58,.82,2.06);
      spot.castShadow=false;
      const target=new THREE.Object3D();
      target.position.set(s*.68,.12,38);
      this.group.add(target);
      spot.target=target;
      this.group.add(spot);
      this.headlightSpots.push(spot);

      const r=new THREE.PointLight(0xff2117,.45,5.5,2);
      r.position.set(s*.58,.78,-2.05);
      this.group.add(r);
      this.rearGlow.push(r);

      const beamMaterial=new THREE.MeshBasicMaterial({
        color:0xb8d8ff,transparent:true,opacity:0,depthWrite:false,
        blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
      });
      const beam=new THREE.Mesh(new THREE.ConeGeometry(1.25,8.5,24,1,true),beamMaterial);
      beam.position.set(s*.48,.62,6.1);
      beam.rotation.x=-Math.PI/2;
      beam.renderOrder=2;
      this.group.add(beam);
      this.headlightBeams.push({beam,material:beamMaterial});

      const headMaterial=white.clone();
      headMaterial.emissiveIntensity=.06;
      const hl=new THREE.Mesh(new THREE.BoxGeometry(.32,.08,.04),headMaterial);
      hl.position.set(s*.58,.80,2.08);
      this.group.add(hl);
      this.headlightMeshes.push(headMaterial);

      const tailMaterial=red.clone();
      tailMaterial.emissiveIntensity=.42;
      const tl=new THREE.Mesh(new THREE.BoxGeometry(.34,.09,.04),tailMaterial);
      tl.position.set(s*.58,.80,-2.05);
      this.group.add(tl);
      this.brakeLampMaterials.push(tailMaterial);
    }
    this.headlightsOn=false;
    this.brakeLightsOn=false;
  }

  setColor(color){this.color=color;this.paintMaterials.forEach(m=>m.color?.set(color));}

  setStance(values={}) {
    this.stance={
      rideHeight:Math.max(-.04,Math.min(.04,Number(values.rideHeight??this.stance.rideHeight)||0)),
      camber:Math.max(-5,Math.min(5,Number(values.camber??this.stance.camber)||0)),
      offset:Math.max(-.035,Math.min(.035,Number(values.offset??this.stance.offset)||0)),
    };
    this.wheelNodes.forEach((wheel,index)=>{
      const base=this.wheelBase[index];if(!base)return;
      const side=base.position.x<0?-1:1;
      wheel.position.x=base.position.x+side*this.stance.offset;
      wheel.position.y=base.position.y-this.stance.rideHeight;
      wheel.rotation.copy(base.rotation);
      wheel.rotation.z+=this.stance.camber*Math.PI/180*side;
    });
    this.refreshWheelLayout();
    return {...this.stance};
  }

  setWheelStyle(style='multi-spoke') {
    const allowed=['multi-spoke','turbofan','deep-dish'];
    this.wheelStyle=allowed.includes(style)?style:'multi-spoke';
    this.model?.traverse((object)=>{
      if(object.name!=='fallback-rim-spoke')return;
      const index=Number(object.userData.spokeIndex)||0;
      object.visible=this.wheelStyle==='multi-spoke'
        ||(this.wheelStyle==='turbofan'&&index%2===0);
    });
    return this.wheelStyle;
  }

  setWheelColor(color=this.rimColor) {
    this.rimColor=String(color||'#aeb8c2');
    const tint=new THREE.Color(this.rimColor);
    this.model?.traverse((object)=>{
      if(!object.isMesh)return;
      const objectName=(object.name||'').toLowerCase();
      const materialList=Array.isArray(object.material)?object.material:[object.material];
      const isRim=objectName.includes('fallback-rim')||objectName.includes('alloy')||objectName.includes('spoke')
        ||materialList.some(material=>/rim|alloy|spoke/i.test(material?.name||''));
      if(!isRim)return;
      materialList.forEach(material=>{
        if(!material?.color)return;
        material.color.copy(tint);
        material.metalness=Math.max(material.metalness??0,.82);
        material.roughness=Math.min(material.roughness??.35,.32);
      });
    });
    return this.rimColor;
  }

  captureAeroDefaults() {
    this.aeroDefaults=new Map();
    const spoilerPattern=/spoiler|rear.?wing|rear.?aero|aileron|gt.?wing|wing.?blade|ducktail/i;
    const exhaustPattern=/exhaust|tailpipe|muffler|exhaust.?tip/i;
    this.model?.traverse((object)=>{
      if(!object||object===this.model)return;
      const materials=Array.isArray(object.material)?object.material:[object.material];
      const materialNames=materials.map((material)=>material?.name||'').join(' ');
      const label=`${object.name||''} ${object.parent?.name||''} ${materialNames}`.toLowerCase();
      const spoiler=spoilerPattern.test(label);
      const exhaust=exhaustPattern.test(label);
      if(spoiler||exhaust)this.aeroDefaults.set(object,{visible:object.visible,kind:spoiler?'spoiler':'exhaust'});
    });
  }

  setAeroOptions({spoiler=this.spoilerStyle,exhaust=this.exhaustStyle}={}) {
    const spoilers=['factory','ducktail','gt-wing','time-attack'];
    const exhausts=['factory','dual','quad','titanium'];
    this.spoilerStyle=spoilers.includes(spoiler)?spoiler:'factory';
    this.exhaustStyle=exhausts.includes(exhaust)?exhaust:'factory';
    if(this.customAeroGroup){
      this.model?.remove(this.customAeroGroup);
      disposeObject3D(this.customAeroGroup);
      this.customAeroGroup=null;
    }
    for(const [object,entry] of this.aeroDefaults){
      if(!object?.parent)continue;
      object.visible=entry.visible
        && !(entry.kind==='spoiler'&&this.spoilerStyle!=='factory')
        && !(entry.kind==='exhaust'&&this.exhaustStyle!=='factory');
    }
    if(!this.model)return {spoiler:this.spoilerStyle,exhaust:this.exhaustStyle};
    if(this.spoilerStyle==='factory'&&this.exhaustStyle==='factory'){
      return {spoiler:this.spoilerStyle,exhaust:this.exhaustStyle};
    }

    const bounds=this.aeroBounds??new THREE.Box3().setFromObject(this.model);
    const size=bounds.getSize(new THREE.Vector3());
    if(![size.x,size.y,size.z].every(Number.isFinite)||size.x<.4||size.y<.3||size.z<1){
      return {spoiler:this.spoilerStyle,exhaust:this.exhaustStyle};
    }
    const group=new THREE.Group();
    group.name='slide-district-custom-aero';
    group.userData.noDamage=true;

    if(this.spoilerStyle!=='factory'){
      const carbon=new THREE.MeshStandardMaterial({color:0x10171c,metalness:.78,roughness:.27});
      const alloy=new THREE.MeshStandardMaterial({color:0x9baab3,metalness:.88,roughness:.24});
      const span=size.x*(this.spoilerStyle==='time-attack'?.99:this.spoilerStyle==='gt-wing'?.91:.68);
      const rearZ=bounds.min.z+size.z*.085;
      const deckY=bounds.min.y+size.y*.68;
      if(this.spoilerStyle==='ducktail'){
        const lip=new THREE.Mesh(
          new RoundedBoxGeometry(span,.045*size.y,.058*size.z,5,.018*size.y),
          carbon
        );
        lip.name='custom-ducktail-spoiler';
        lip.position.set(0,deckY+size.y*.085,rearZ);
        lip.rotation.x=-.055;
        lip.castShadow=true;lip.receiveShadow=true;group.add(lip);
      }else{
        const timeAttack=this.spoilerStyle==='time-attack';
        const supportHeight=size.y*(timeAttack?.25:.17);
        const bladeY=deckY+supportHeight+size.y*.035;
        const chord=size.z*(timeAttack?.095:.078);
        const blade=new THREE.Mesh(
          new RoundedBoxGeometry(span,size.y*.034,chord,5,size.y*.012),
          carbon
        );
        blade.name='custom-time-attack-wing-blade';
        blade.position.set(0,bladeY,rearZ);
        blade.castShadow=true;blade.receiveShadow=true;group.add(blade);
        for(const side of [-1,1]){
          const support=new THREE.Mesh(
            new RoundedBoxGeometry(size.x*.027,supportHeight,size.z*.025,3,size.x*.008),
            alloy
          );
          support.name='custom-aero-wing-support';
          support.position.set(side*span*.22,deckY+supportHeight*.48,rearZ);
          support.castShadow=true;group.add(support);
          if(timeAttack){
            const plate=new THREE.Mesh(
              new RoundedBoxGeometry(size.x*.025,supportHeight*.92,chord*1.14,3,size.x*.006),
              carbon
            );
            plate.name='custom-aero-endplate';
            plate.position.set(side*span*.49,bladeY,rearZ);
            plate.castShadow=true;group.add(plate);
          }
        }
        if(timeAttack){
          const lower=new THREE.Mesh(
            new RoundedBoxGeometry(span*.82,size.y*.022,chord*.62,4,size.y*.008),
            alloy
          );
          lower.name='custom-time-attack-lower-plane';
          lower.position.set(0,deckY+supportHeight*.38,rearZ+size.z*.025);
          lower.castShadow=true;group.add(lower);
        }
      }
    }

    if(this.exhaustStyle!=='factory'){
      const count=this.exhaustStyle==='quad'?4:2;
      const positions=count===4?[-.32,-.12,.12,.32]:[-.27,.27];
      const radius=Math.max(.026,Math.min(.075,size.x*.032));
      const length=Math.max(.12,Math.min(.24,size.z*.055));
      const bodyY=bounds.min.y+size.y*.17;
      const rearZ=bounds.min.z-size.z*.012;
      const metal=new THREE.MeshPhysicalMaterial({
        color:this.exhaustStyle==='titanium'?0x5c9ab4:0xaeb9c0,
        metalness:.94,roughness:this.exhaustStyle==='titanium'?.19:.27,
        clearcoat:.72,clearcoatRoughness:.16
      });
      const dark=new THREE.MeshStandardMaterial({color:0x141b20,metalness:.48,roughness:.48});
      for(const fraction of positions){
        const x=fraction*size.x;
        const tip=new THREE.Mesh(new THREE.CylinderGeometry(radius*.92,radius,length,20,1),metal);
        tip.name='custom-exhaust-tip';tip.rotation.x=Math.PI/2;
        tip.position.set(x,bodyY,rearZ);tip.castShadow=true;group.add(tip);
        const inner=new THREE.Mesh(new THREE.CylinderGeometry(radius*.62,radius*.62,length*.66,18,1),dark);
        inner.name='custom-exhaust-inner';
        inner.rotation.x=Math.PI/2;
        inner.position.set(x,bodyY,rearZ-size.z*.018);
        group.add(inner);
      }
    }
    if(group.children.length){
      this.model.add(group);
      this.customAeroGroup=group;
    }else{
      disposeObject3D(group);
    }
    return {spoiler:this.spoilerStyle,exhaust:this.exhaustStyle};
  }

  setHeadlights(on){
    this.headlightsOn=Boolean(on);
    this.frontGlow?.forEach(light=>{light.intensity=this.headlightsOn?7.5:0;});
    this.headlightSpots?.forEach(light=>{light.intensity=this.headlightsOn?52:0;});
    this.headlightMeshes?.forEach(material=>{material.emissiveIntensity=this.headlightsOn?2.3:.06;});
    this.headlightBeams?.forEach(({beam,material})=>{material.opacity=this.headlightsOn?.085:0;beam.visible=this.headlightsOn;});
  }
  setBrakeLights(on){
    this.brakeLightsOn=Boolean(on);
    this.rearGlow?.forEach(light=>{light.intensity=this.brakeLightsOn?6.2:.45;});
    this.brakeLampMaterials?.forEach(material=>{material.emissiveIntensity=this.brakeLightsOn?3.5:.42;});
  }

  update(state,dt,input={}){
    this.group.position.set(state.x,this.worldHeight+(state.heave??0),state.z);
    this.group.rotation.set(state.pitch??0,state.yaw,state.roll??0,'YXZ');
    this.setBrakeLights((input.brake??0)>.08 || (state.forwardSpeed??0)<-1.2);
    if(this.steerAction){
      const duration=this.animationClips.get('steer')?.duration??3.2;
      const maxSteer=Math.max(.2,state.steeringMax??.54);
      const normalized=clampDamage((state.wheelSteer?.[0]??0)/maxSteer,-1,1);
      this.steerAction.time=normalized>=0?normalized*duration*.25:duration+normalized*duration*.25;
    }
    this.mixer?.update(dt);
    for(const [name,profile] of this.panelAnimationProfiles){
      const action=this.animationActions.get(name);
      if(profile.freezeAt!==null&&profile.freezeAt!==undefined&&action&&!action.paused&&action.time>=profile.freezeAt){
        action.time=profile.freezeAt;
        action.paused=true;
      }
    }
    this.wheelNodes.forEach((wheel,i)=>{
      const base=this.wheelBase[i];
      if(base){
        const side=base.position.x<0?-1:1;
        wheel.position.x=base.position.x+side*this.stance.offset;
        wheel.position.y=base.position.y+((state.wheelCompression?.[i]??.11)-.11)-this.stance.rideHeight;
        wheel.rotation.copy(base.rotation);
        wheel.rotation.z+=this.stance.camber*Math.PI/180*side;
        wheel.rotation[this.wheelSpinAxis]-=(state.wheelOmega?.[i]??0)*dt;
        if(i<2)wheel.rotation.y=base.rotation.y+(state.wheelSteer?.[i]??0);
      }
    });
  }

  dispose(){
    if (this.disposed) return;
    this.disposed=true;
    this.mixer?.stopAllAction();
    disposeObject3D(this.group);
    this.scene.remove(this.group);
  }
}
