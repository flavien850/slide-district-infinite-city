import * as THREE from 'three';
import { createGLTFModelLoader } from '../core/GLTFModelLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadGLTFWithStatus } from '../core/AssetLoading.js';
import { loadDiagnostics } from '../core/LoadDiagnostics.js';

const PEOPLE = [
  { id: 'casual', localUrl: `${import.meta.env.BASE_URL}assets/models/casual-walker.glb`, url: 'https://tevy.dev/models/casual-walker/v1/lod1.glb', detailLocalUrl: `${import.meta.env.BASE_URL}assets/models/casual-walker-lod0.glb`, detailUrl: 'https://tevy.dev/models/casual-walker/v1/lod0.glb' },
  { id: 'hiker', localUrl: `${import.meta.env.BASE_URL}assets/models/hiker.glb`, url: 'https://tevy.dev/models/hiker/v1/lod1.glb' },
  { id: 'worker', localUrl: `${import.meta.env.BASE_URL}assets/models/road-worker.glb`, url: 'https://tevy.dev/models/road-worker/v1/lod1.glb', detailLocalUrl: `${import.meta.env.BASE_URL}assets/models/road-worker-lod0.glb`, detailUrl: 'https://tevy.dev/models/road-worker/v1/lod0.glb' },
];

function disposeGLTFScene(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root?.traverse((object) => {
    if (!object.isMesh) return;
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

export class PedestrianSystem {
  constructor(scene, max = 16, { groundY = 0, centerX = 0, centerZ = 0, renderer } = {}) {
    this.scene=scene;this.max=max;this.groundY=Number.isFinite(groundY)?groundY:0;this.centerX=Number.isFinite(centerX)?centerX:0;this.centerZ=Number.isFinite(centerZ)?centerZ:0;this.people=[];this.loader=createGLTFModelLoader(renderer);this.models=[];this.highDetailModels=[];this.loaded=false;this.disposed=false;this.lodClock=0;
    for(let i=0;i<max;i++){const axis=i%2?'x':'z',side=(i%4<2?-1:1)*(15.8+Math.random()*1.8);this.people.push({x:this.centerX+(axis==='z'?side:0),z:this.centerZ+(axis==='x'?side:0),axis,dir:i%3===0?-1:1,phase:Math.random()*Math.PI*2,speed:.7+Math.random()*.55,side,model:null,mixer:null,actions:{},idleClock:Math.random()*14});}
    this.createFallback();this.loadModels();
  }

  createFallback(){
    const max=this.max;const skin=new THREE.MeshStandardMaterial({color:0xc38d69,roughness:.88});
    const cloth=[0x243b52,0x793f36,0x435f48,0x6f6a78,0x394b60,0xb18a54].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.92}));
    const pants=[0x242a31,0x47515b,0x303d40,0x574b43].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.95}));
    this.torso=new THREE.InstancedMesh(new THREE.CapsuleGeometry(.20,.55,3,6),cloth[0],max);this.head=new THREE.InstancedMesh(new THREE.SphereGeometry(.14,8,7),skin,max);
    this.legL=new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.085,.68,7),pants[0],max);this.legR=new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.085,.68,7),pants[1],max);
    this.armL=new THREE.InstancedMesh(new THREE.CylinderGeometry(.055,.065,.63,7),cloth[1],max);this.armR=new THREE.InstancedMesh(new THREE.CylinderGeometry(.055,.065,.63,7),cloth[2],max);
    [this.torso,this.head,this.legL,this.legR,this.armL,this.armR].forEach(m=>{m.castShadow=false;m.receiveShadow=true;m.frustumCulled=false;this.scene.add(m);});
    this.dummy=new THREE.Object3D();
  }

  async loadModels(){
    loadDiagnostics.start('pedestrian-system', 'Habitants 3D', 'Les mannequins légers restent visibles pendant le chargement des personnages animés.');
    const loaded=await Promise.all(PEOPLE.map(async item=>{
      const candidates=[{url:item.localUrl,id:`pedestrian-${item.id}-local`,late:false},{url:item.url,id:`pedestrian-${item.id}-remote`,late:true}];
      for(const candidate of candidates){
        const gltf=await loadGLTFWithStatus(this.loader,candidate.url,candidate.id,`Personnage 3D · ${item.id}`,{
          timeoutMs:candidate.late?18000:25000,
          onLateSuccess:candidate.late?late=>disposeGLTFScene(late.scene):null,
        });
        if(gltf)return {...item,gltf};
        if(this.disposed)return null;
      }
      return null;
    }));
    if(this.disposed){ loaded.filter(Boolean).forEach(src=>disposeGLTFScene(src.gltf.scene)); return; }
    this.models=loaded.filter(Boolean);
    if(!this.models.length){
      loadDiagnostics.fallback('pedestrian-system', 'Habitants 3D', 'Les modèles animés sont indisponibles ; les habitants procéduraux restent actifs.');
      return;
    }
    // Replace the geometric placeholders with rigged CC0 people. LOD1 keeps the crowd affordable.
    [this.torso,this.head,this.legL,this.legR,this.armL,this.armR].forEach(m=>{this.scene.remove(m);m.geometry.dispose();m.material.dispose();});
    this.torso=this.head=this.legL=this.legR=this.armL=this.armR=null;
    this.people.forEach((p,i)=>this.setCharacterAsset(p,this.models[i%this.models.length],false));
    this.loaded=true;
    loadDiagnostics.done('pedestrian-system', 'Habitants 3D', `${this.models.length}/${PEOPLE.length} modèles LOD1 animés installés.`);
    this.loadHighDetailModels();
  }

  setCharacterAsset(person, source, highDetail = false){
    if(this.disposed||!source?.gltf?.scene)return;
    person.mixer?.stopAllAction();
    if(person.mixer&&person.model)person.mixer.uncacheRoot(person.model);
    person.model?.traverse(object=>{if(object.isSkinnedMesh)object.skeleton?.dispose();});
    if(person.root)this.scene.remove(person.root);
    const model=SkeletonUtils.clone(source.gltf.scene);
    model.traverse(o=>{if(o.isMesh){o.castShadow=highDetail;o.receiveShadow=true;o.frustumCulled=true;}});
    const bounds=new THREE.Box3().setFromObject(model);const size=bounds.getSize(new THREE.Vector3());
    model.scale.setScalar(1.76/Math.max(size.y,.01));
    const scaled=new THREE.Box3().setFromObject(model);model.position.y=-scaled.min.y;
    const root=new THREE.Group();root.add(model);this.scene.add(root);
    person.root=root;person.model=model;person.mixer=new THREE.AnimationMixer(model);person.actions={};person.assetKey=`${source.id}:${highDetail?'high':'lod1'}`;
    const walk=source.gltf.animations.find(c=>/walk/i.test(c.name))??source.gltf.animations[0];
    const idle=source.gltf.animations.find(c=>/idle/i.test(c.name));
    const wave=source.gltf.animations.find(c=>/wave/i.test(c.name));
    if(walk){person.actions.walk=person.mixer.clipAction(walk);person.actions.walk.play();}
    if(idle)person.actions.idle=person.mixer.clipAction(idle);
    if(wave)person.actions.wave=person.mixer.clipAction(wave);
    person.idleClock=4+Math.random()*15;
  }

  async loadHighDetailModels(){
    const details=PEOPLE.filter(item=>item.detailUrl);
    if(!details.length)return;
    loadDiagnostics.start('pedestrian-close-lod','Personnages proches haute définition','Chargement des LOD0 uniquement pour les passants proches.');
    const loaded=await Promise.all(details.map(async item=>{
      const candidates=[
        {url:item.detailLocalUrl,id:`pedestrian-${item.id}-lod0-local`,label:`Personnage détaillé ${item.id} · local`,timeoutMs:12000},
        {url:item.detailUrl,id:`pedestrian-${item.id}-lod0-online`,label:`Personnage détaillé ${item.id} · LOD0`,timeoutMs:16000},
      ];
      for(const candidate of candidates){
        const gltf=await loadGLTFWithStatus(this.loader,candidate.url,candidate.id,candidate.label,{timeoutMs:candidate.timeoutMs,onLateSuccess:late=>this.registerHighDetail(item.id,late)});
        if(gltf)return {id:item.id,gltf};
        if(this.disposed)return null;
      }
      return null;
    }));
    if(this.disposed){loaded.filter(Boolean).forEach(item=>disposeGLTFScene(item.gltf.scene));return;}
    for(const source of loaded.filter(Boolean))this.registerHighDetail(source.id,source);
    if(this.highDetailModels.length)loadDiagnostics.done('pedestrian-close-lod','Personnages proches haute définition',`${this.highDetailModels.length} modèles LOD0 prêts pour les passants proches.`);
    else loadDiagnostics.fallback('pedestrian-close-lod','Personnages proches haute définition','LOD0 indisponible ; les personnages LOD1 restent animés.');
  }

  registerHighDetail(id, source){
    if(this.disposed||this.highDetailModels.some(item=>item.id===id)){disposeGLTFScene(source.gltf?.scene??source.scene);return;}
    const entry=source.gltf?source:{id,gltf:source};
    if(!entry.gltf?.scene)return;
    this.highDetailModels.push(entry);
  }

  updateDetailLods(px,pz){
    if(!this.highDetailModels.length||!this.models.length)return;
    const nearest=this.people.map((person,index)=>({person,index,distance:Math.hypot(person.x-px,person.z-pz)})).sort((a,b)=>a.distance-b.distance);
    const close=new Set(nearest.filter(item=>item.distance<32).slice(0,2).map(item=>item.index));
    this.people.forEach((person,index)=>{
      const base=this.models[index%this.models.length];
      const desired=close.has(index)?(this.highDetailModels.find(item=>item.id===PEOPLE[index%PEOPLE.length].id)??this.highDetailModels[index%this.highDetailModels.length]):base;
      const high=desired!==base;
      const key=`${desired.id}:${high?'high':'lod1'}`;
      if(person.assetKey!==key)this.setCharacterAsset(person,desired,high);
    });
  }

  update(dt,px,pz){
    this.lodClock+=dt;
    if(this.lodClock>1.2){this.lodClock=0;this.updateDetailLods(px,pz);}
    this.people.forEach((p,i)=>{
      if(Math.hypot(p.x-px,p.z-pz)>115){p.x=px+(Math.random()-.5)*100;p.z=p.axis==='x'?pz+p.side:pz+(Math.random()-.5)*100;p.side=(p.dir>0?1:-1)*(15.8+Math.random()*1.8);}
      if(p.axis==='x'){p.x+=p.dir*p.speed*dt;if(Math.abs(p.x-px)>80)p.dir*=-1;p.z=Math.round(pz/120)*120+p.side;}
      else{p.z+=p.dir*p.speed*dt;if(Math.abs(p.z-pz)>80)p.dir*=-1;p.x=Math.round(px/120)*120+p.side;}
      const yaw=p.axis==='x'?(p.dir>0?Math.PI/2:-Math.PI/2):(p.dir>0?0:Math.PI);
      if(p.root){
        p.root.position.set(p.x,this.groundY,p.z);p.root.rotation.y=yaw;
        p.mixer?.update(dt);
        p.idleClock-=dt;
        if(p.idleClock<0&&p.actions.idle&&p.actions.walk){
          const toIdle=Math.random()<.25;
          p.actions.walk.fadeOut(.22);const a=toIdle?p.actions.idle:(p.actions.wave??p.actions.walk);a.reset().fadeIn(.22).play();
          p.idleClock=toIdle?2+Math.random()*3:5+Math.random()*12;
          if(a!==p.actions.walk)setTimeout(()=>{if(!this.disposed&&p.actions.walk){a.fadeOut(.2);p.actions.walk.reset().fadeIn(.2).play();}},2200);
        }
      } else {
        p.phase+=dt*p.speed*6;const swing=Math.sin(p.phase)*.42;
        const set=(mesh,pos,rot,scale)=>{this.dummy.position.set(...pos);this.dummy.rotation.set(...rot);this.dummy.scale.set(...scale);this.dummy.updateMatrix();mesh.setMatrixAt(i,this.dummy.matrix);};
        set(this.torso,[p.x,this.groundY+.98+Math.abs(Math.sin(p.phase*2))*.025,p.z],[0,yaw,0],[1,1,1]);
        set(this.head,[p.x,this.groundY+1.69+Math.abs(Math.sin(p.phase*2))*.025,p.z],[0,yaw,0],[1,1,1]);
        set(this.legL,[p.x+Math.cos(yaw)*-.13,this.groundY+.45,p.z+Math.sin(yaw)*-.13],[swing,yaw,.03],[1,1,1]);
        set(this.legR,[p.x+Math.cos(yaw)*.13,this.groundY+.45,p.z+Math.sin(yaw)*.13],[-swing,yaw,-.03],[1,1,1]);
        set(this.armL,[p.x+Math.cos(yaw)*-.27,this.groundY+1.02,p.z+Math.sin(yaw)*-.27],[-swing*.65,yaw,-.08],[1,1,1]);
        set(this.armR,[p.x+Math.cos(yaw)*.27,this.groundY+1.02,p.z+Math.sin(yaw)*.27],[swing*.65,yaw,.08],[1,1,1]);
      }
    });
    if(!this.loaded)[this.torso,this.head,this.legL,this.legR,this.armL,this.armR].forEach(m=>m.instanceMatrix.needsUpdate=true);
  }

  dispose(){this.disposed=true;this.people.forEach(p=>{p.mixer?.stopAllAction();if(p.mixer&&p.model)p.mixer.uncacheRoot(p.model);p.model?.traverse(object=>{if(object.isSkinnedMesh)object.skeleton?.dispose();});if(p.root)this.scene.remove(p.root);});
    this.models.forEach(src=>disposeGLTFScene(src.gltf.scene));this.highDetailModels.forEach(src=>disposeGLTFScene(src.gltf.scene));this.highDetailModels.length=0;[this.torso,this.head,this.legL,this.legR,this.armL,this.armR].filter(Boolean).forEach(m=>{this.scene.remove(m);m.geometry.dispose();m.material.dispose();});}
}
