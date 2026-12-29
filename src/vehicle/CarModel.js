import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadGLTFWithStatus } from '../core/AssetLoading.js';
import { loadDiagnostics } from '../core/LoadDiagnostics.js';

export const CAR_CATALOG = {
  sports: { label: 'Coupé sportif', localUrl: `${import.meta.env.BASE_URL}assets/models/sports-car.glb`, url: 'https://cdn.3dassets.dev/assets/32495/v1/model.glb', mass: 1320, power: 310000, torque: 470, drive: 'RWD', wheelbase: 2.64, track: 1.68, asset: 'Mid-engine sports car · 48.7k triangles · CC0' },
  hatch: { label: 'Compacte sportive', localUrl: `${import.meta.env.BASE_URL}assets/models/sport-hatch.glb`, url: 'https://cdn.3dassets.dev/assets/32494/v1/model.glb', mass: 1240, power: 225000, torque: 365, drive: 'RWD', wheelbase: 2.55, track: 1.58, asset: 'Hot hatch · 31.5k triangles · CC0' },
  sedan: { label: 'Berline premium', localUrl: `${import.meta.env.BASE_URL}assets/models/premium-sedan.glb`, url: 'https://cdn.3dassets.dev/assets/32492/v1/model.glb', mass: 1510, power: 285000, torque: 430, drive: 'RWD', wheelbase: 2.95, track: 1.62, asset: 'Executive saloon · 31.2k triangles · CC0' },
  gt: { label: 'Coupé grand tourisme', localUrl: `${import.meta.env.BASE_URL}assets/models/gt-coupe.glb`, url: 'https://cdn.3dassets.dev/assets/32488/v1/model.glb', mass: 1450, power: 335000, torque: 510, drive: 'RWD', wheelbase: 2.82, track: 1.62, asset: 'Grand touring coupe · 30.1k triangles · CC0' },
  sportSedan: { label: 'Berline sportive', localUrl: `${import.meta.env.BASE_URL}assets/models/sport-sedan.glb`, url: 'https://cdn.3dassets.dev/assets/32514/v1/model.glb', mass: 1580, power: 365000, torque: 520, drive: 'RWD', wheelbase: 2.88, track: 1.64, asset: 'Sports saloon · 31.5k triangles · CC0' },
  suv: { label: 'SUV coupé', localUrl: `${import.meta.env.BASE_URL}assets/models/coupe-suv.glb`, url: 'https://cdn.3dassets.dev/assets/32518/v1/model.glb', mass: 1840, power: 275000, torque: 470, drive: 'AWD', wheelbase: 2.91, track: 1.68, asset: 'Coupe SUV · 31.5k triangles · CC0' },
  convertible: { label: 'Cabriolet sportif', localUrl: `${import.meta.env.BASE_URL}assets/models/convertible.glb`, url: 'https://cdn.3dassets.dev/assets/32491/v1/model.glb', mass: 1490, power: 265000, torque: 395, drive: 'RWD', wheelbase: 2.67, track: 1.58, asset: 'Convertible · 29.1k triangles · CC0' },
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

function buildFallbackCar(color = '#16b9c9') {
  const root = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: .86, roughness: .18, clearcoat: 1, clearcoatRoughness: .065, envMapIntensity: 1.55, reflectivity: .82 });
  const rubberMat=rubber.clone(), rimMat=rim.clone(), darkMat=dark.clone(), glassMat=glass.clone(), redMat=red.clone(), whiteMat=white.clone();
  const body = addMesh(root, new RoundedBoxGeometry(1.86,.52,3.98,5,.16), paint, [0,.72,0]); body.name='body-shell';
  const hood = addMesh(root, new RoundedBoxGeometry(1.78,.18,1.08,4,.08), paint, [0,.99,1.32]); hood.name='hood-panel';
  const rear = addMesh(root, new RoundedBoxGeometry(1.78,.2,.9,4,.08), paint, [0,.99,-1.47]); rear.name='rear-panel';
  const cabin = addMesh(root, new RoundedBoxGeometry(1.48,.76,1.8,5,.12), paint, [0,1.24,-.08]); cabin.name='cabin-shell';
  const roof = addMesh(root, new RoundedBoxGeometry(1.32,.09,1.18,4,.04), darkMat, [0,1.65,-.12]); roof.name='roof-panel';
  addMesh(root, new RoundedBoxGeometry(1.34,.05,.08,3,.02), glassMat, [0,1.38,.83],[-.42,0,0]);
  addMesh(root, new RoundedBoxGeometry(1.30,.05,.08,3,.02), glassMat, [0,1.39,-1.03],[.46,0,0]);
  for(const s of [-1,1]){
    addMesh(root,new RoundedBoxGeometry(.05,.34,1.32,3,.025),glassMat,[s*.75,1.34,-.1],[0,0,-s*.04]);
    addMesh(root,new RoundedBoxGeometry(.17,.13,.28,3,.06),paint,[s*.96,1.2,.72]);
    addMesh(root,new RoundedBoxGeometry(.06,.38,.08,2,.02),darkMat,[s*.57,1.5,-1.65]);
    addMesh(root,new RoundedBoxGeometry(.10,.12,.62,3,.03),redMat,[s*.58,.78,-1.98]);
    addMesh(root,new RoundedBoxGeometry(.14,.11,.44,3,.03),whiteMat,[s*.58,.82,1.98]);
    addMesh(root,new THREE.CylinderGeometry(.075,.085,.22,18),rimMat,[s*.45,.45,-2.02],[Math.PI/2,0,0]);
  }
  addMesh(root,new RoundedBoxGeometry(2.12,.075,.34,4,.04),darkMat,[0,1.63,-1.78]);
  addMesh(root,new RoundedBoxGeometry(2.06,.07,.38,4,.04),paint,[0,1.66,-1.78]);
  addMesh(root,new RoundedBoxGeometry(1.52,.17,.22,4,.04),darkMat,[0,.48,-1.88]);
  // Wheels are independent pivots so steering and spin remain visible in the fallback.
  const wheels=[];
  for(const [x,z] of [[-.94,1.27],[.94,1.27],[-.94,-1.28],[.94,-1.28]]){
    const pivot=new THREE.Group();pivot.position.set(x,.46,z);root.add(pivot);
    addMesh(pivot,new THREE.CylinderGeometry(.39,.39,.29,32),rubberMat,[0,0,0],[0,0,Math.PI/2]);
    addMesh(pivot,new THREE.CylinderGeometry(.245,.245,.31,28),rimMat,[0,0,0],[0,0,Math.PI/2]);
    addMesh(pivot,new THREE.CylinderGeometry(.18,.18,.32,24),darkMat,[0,0,0],[0,0,Math.PI/2]);
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2;addMesh(pivot,new THREE.BoxGeometry(.045,.23,.055),rimMat,[0,Math.sin(a)*.11,Math.cos(a)*.11],[-a,0,0]);}
    wheels.push(pivot);
  }
  const frontLights=[],rearLights=[];
  return { root, wheels, paintMaterials:[paint], frontLights,rearLights, fallback:true };
}

export class CarModel {
  constructor(scene, { id='sports', color='#16b9c9' } = {}) {
    this.scene=scene;this.id=id;this.color=color;this.group=new THREE.Group();this.scene.add(this.group);this.disposed=false;
    this.loader=new GLTFLoader();this.model=null;this.wheelNodes=[];this.wheelBase=[];this.paintMaterials=[];this.mixer=null;this.rollAction=null;this.steerAction=null;this.imported=false;this.fallbackParts=null;this.damageOverlays=[];
    // The fallback car is installed synchronously. A slow or blocked model host
    // can never keep the start menu waiting for the vehicle to appear.
    this.installFallback();
    this.addHeadlightGlows();
    this.loadPromise=this.load();
  }

  installFallback() {
    if(this.disposed)return;
    if(this.model){this.group.remove(this.model);disposeObject3D(this.model);}
    this.fallbackParts=buildFallbackCar(this.color);
    this.model=this.fallbackParts.root;
    this.group.add(this.model);
    this.captureDamageMeshes();
    this.wheelNodes=this.fallbackParts.wheels;
    this.wheelBase=this.wheelNodes.map((node)=>({position:node.position.clone(),rotation:node.rotation.clone()}));
    this.paintMaterials=this.fallbackParts.paintMaterials;
    this.imported=false;
    loadDiagnostics.done('player-car-fallback','Voiture de secours','Carrosserie 3D de base prête immédiatement.');
  }

  installImportedModel(model) {
    if(this.disposed){disposeObject3D(model);return false;}

    // Validate the downloaded model before replacing the immediately visible car.
    // A bad/empty GLB must never make the vehicle disappear.
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const meshCount = [];
    model.traverse((object)=>{if(object.isMesh)meshCount.push(object);});
    const validBounds = [size.x,size.y,size.z].every(Number.isFinite)
      && size.x > 0.55 && size.y > 0.45 && size.z > 1.35
      && size.x < 8 && size.y < 5 && size.z < 18
      && meshCount.length >= 3;
    if(!validBounds){
      disposeObject3D(model);
      loadDiagnostics.fallback('player-car-quality','Modèle de voiture détaillé','Le fichier 3D reçu ne contient pas une carrosserie complète exploitable ; la voiture de secours est conservée.');
      return false;
    }

    const candidatePaintMaterials = [];
    model.traverse((obj)=>{
      if(obj.isMesh){
        obj.castShadow=true;
        obj.receiveShadow=true;
        // Small body-kit parts, mirrors, exhaust tips and splitters can otherwise
        // vanish when their imported bounding spheres are inaccurate.
        obj.frustumCulled=false;
      }
      const name=`${obj.name} ${obj.parent?.name ?? ''}`.toLowerCase();
      if(obj.isMesh){
        const materials=Array.isArray(obj.material)?obj.material:[obj.material];
        materials.forEach((mat)=>{
          if(!mat)return;
          const materialName=`${mat.name ?? ''} ${name}`.toLowerCase();
          const likelyPaint=/body|paint|car.?paint|shell|exterior/.test(materialName);
          const nonPaint=/glass|window|windshield|tire|tyre|rubber|wheel|rim|interior|lamp|light|headlamp|exhaust|carbon|spoiler|wing|brake|disc/.test(materialName);
          if((likelyPaint||(!nonPaint&&obj.isMesh)) && mat.color){
            mat.color.set(this.color);
            mat.metalness=Math.max(mat.metalness??0,.58);
            mat.roughness=Math.min(mat.roughness??.35,.24);
            mat.envMapIntensity=Math.max(mat.envMapIntensity??1,1.35);
            if('reflectivity' in mat)mat.reflectivity=Math.max(mat.reflectivity??0,.78);
            if('clearcoat' in mat){mat.clearcoat=1;mat.clearcoatRoughness=.065;}
            if(!candidatePaintMaterials.includes(mat))candidatePaintMaterials.push(mat);
          }
          if(/glass|window|windshield/.test(materialName)){mat.roughness=.12;mat.metalness=.38;mat.envMapIntensity=1.65;}
        });
      }
    });

    // Catalog cars are authored in metres, +Y up, +Z forward, with the rear at -Z.
    // Keep the original (unscaled) bounds for child attachments: child coordinates
    // are multiplied by model.scale too. Using scaled bounds here double-scaled the
    // added wing and made it float away from the boot on some cars.
    const targetLength=4.55;
    const scale=targetLength/size.z;
    model.scale.setScalar(scale);
    const scaledBounds=new THREE.Box3().setFromObject(model);
    const center=scaledBounds.getCenter(new THREE.Vector3());
    model.position.set(-center.x,-scaledBounds.min.y,-center.z);

    let hasRearWing = false;
    model.traverse((object)=>{
      if(/spoiler|rear.?wing|rear.?aero|aileron|gt.?wing/i.test(object.name || '')) hasRearWing = true;
    });
    if(!hasRearWing)this.addRearWing(bounds,model);

    const pivots=new Map();
    model.traverse((object)=>{if(/^wheel-(front|rear)-(left|right)$/i.test(object.name))pivots.set(object.name.toLowerCase(),object);});
    const wheelNames=['wheel-front-left','wheel-front-right','wheel-rear-left','wheel-rear-right'];
    const wheelNodes=wheelNames.map(name=>pivots.get(name)).filter(Boolean);
    const wheelBase=wheelNodes.map((node)=>({position:node.position.clone(),rotation:node.rotation.clone()}));

    // Install first, then dispose the previous model. The player always has a
    // complete visible car even if an imported model fails during final setup.
    const previous=this.model;
    const previousPaintMaterials=this.paintMaterials;
    const previousWheelNodes=this.wheelNodes;
    const previousWheelBase=this.wheelBase;
    const previousDamageMeshes=this.damageMeshes;
    this.group.add(model);
    this.model=model;
    this.paintMaterials=candidatePaintMaterials;
    this.wheelNodes=wheelNodes;
    this.wheelBase=wheelBase;
    try{
      this.captureDamageMeshes();
    }catch(error){
      this.group.remove(model);
      disposeObject3D(model);
      this.model=previous;
      this.paintMaterials=previousPaintMaterials;
      this.wheelNodes=previousWheelNodes;
      this.wheelBase=previousWheelBase;
      this.damageMeshes=previousDamageMeshes;
      loadDiagnostics.fallback('player-car-quality','Modèle de voiture détaillé',`Préparation du modèle impossible : ${error?.message||error}. La voiture de secours est conservée.`);
      return false;
    }
    if(previous){
      this.group.remove(previous);
      disposeObject3D(previous);
    }
    this.fallbackParts=null;
    this.imported=true;
    loadDiagnostics.done('player-car-quality','Modèle de voiture détaillé',`${wheelNodes.length} pivots de roues détectés ; carrosserie complète installée.`);
    return true;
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
    const candidates=[
      ...(src.localUrl?[{url:src.localUrl,id:`car-model-${this.id}-local`,label:`Voiture locale · ${src.label}`,late:false}]:[]),
      {url:src.url,id:`car-model-${this.id}-remote`,label:`Voiture en ligne · ${src.label}`,late:true},
    ];
    for(const candidate of candidates){
      const gltf=await loadGLTFWithStatus(this.loader,candidate.url,candidate.id,candidate.label,{
        timeoutMs:candidate.late?14000:6500,
        onLateSuccess:candidate.late?(late)=>this.installImportedModel(late.scene):null,
      });
      if(gltf&&!this.disposed){this.installImportedModel(gltf.scene);return this;}
      if(this.disposed)return this;
    }
    loadDiagnostics.fallback('player-car-quality','Modèle de voiture détaillé',`${src.asset} indisponible en local et en ligne ; la voiture 3D de secours reste pilotable.`);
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
      worldPoint=new THREE.Vector3(impact.x,.67,impact.z);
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
    this.group.position.set(state.x,state.heave??0,state.z);
    this.group.rotation.set(state.pitch??0,state.yaw,state.roll??0,'YXZ');
    this.setBrakeLights((input.brake??0)>.08 || (state.forwardSpeed??0)<-1.2);
    this.wheelNodes.forEach((wheel,i)=>{
      const base=this.wheelBase[i];
      if(base){
        wheel.position.y=base.position.y+((state.wheelCompression?.[i]??.11)-.11);
        wheel.rotation.x=base.rotation.x-(state.wheelOmega?.[i]??0)*dt;
        wheel.rotation.y=base.rotation.y+(i<2?(state.wheelSteer?.[i]??0):0);
        wheel.rotation.z=base.rotation.z;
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
