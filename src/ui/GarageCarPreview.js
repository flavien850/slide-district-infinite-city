import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

const byId = (id) => document.getElementById(id);
function makeConcreteTexture() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#242b31';ctx.fillRect(0,0,512,512);
  let seed=8147;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<6200;i++){const shade=Math.round(75+random()*70);ctx.fillStyle='rgba('+shade+','+shade+','+shade+','+(0.025+random()*.075).toFixed(3)+')';const size=.5+random()*2.2;ctx.fillRect(random()*512,random()*512,size,size);}
  ctx.strokeStyle='rgba(180,198,207,.035)';ctx.lineWidth=1;
  for(let x=0;x<=512;x+=256){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,512);ctx.stroke();}
  for(let y=0;y<=512;y+=256){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(512,y);ctx.stroke();}
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=THREE.RepeatWrapping;texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(7,7);texture.anisotropy=4;return texture;
}
function countModelTriangles(root){let triangles=0,meshes=0;root?.traverse(object=>{if(!object.isMesh||!object.geometry)return;meshes++;const g=object.geometry,index=g.index,position=g.attributes?.position;triangles+=index?Math.floor(index.count/3):position?Math.floor(position.count/3):0;});return {triangles,meshes};}

/** Real selected GLB in a separate, interactive studio showroom. */
export class GarageCarPreview {
  constructor(canvas,{performanceMode=false}={}){
    if(!canvas)throw new Error('Canvas 3D du garage introuvable.');
    this.performanceMode=Boolean(performanceMode);
    this.canvas=canvas;this.disposed=false;this.vehicle=null;this.modelRoot=null;this.model=null;this.mixer=null;
    this.lastWidth=0;this.lastHeight=0;this.renderedFrames=0;this.triangleCount=0;this.meshCount=0;
    this.vehicleId=null;this.vehicleImported=false;this.wheelCount=0;this.wheelNodesAreVirtual=false;
    this.ownedEnvironmentObjects=[];this.ownedStageObjects=[];
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:!this.performanceMode,alpha:false,powerPreference:this.performanceMode?'low-power':'high-performance',preserveDrawingBuffer:false});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.performanceMode?1:1.65));this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=this.performanceMode ? 0.84 : 0.79;
    this.renderer.shadowMap.enabled=!this.performanceMode;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x09131c);this.scene.fog=new THREE.Fog(0x09131c,62,145);this.scene.environmentIntensity=this.performanceMode ? 0.72 : 0.94;
    this.pmrem=new THREE.PMREMGenerator(this.renderer);this.pmrem.compileEquirectangularShader();
    const room=new RoomEnvironment();this.environmentTarget=this.pmrem.fromScene(room,.04);this.scene.environment=this.environmentTarget.texture;room.dispose();
    this.camera=new THREE.PerspectiveCamera(38,1,.1,160);this.camera.position.set(7.5,4.2,8.5);
    this.scene.add(new THREE.HemisphereLight(0xb9dcf4,0x151b21,this.performanceMode?.72:.82));
    const key=new THREE.DirectionalLight(0xffe6c6,this.performanceMode?1.35:1.55);key.position.set(5.5,10,7);key.castShadow=!this.performanceMode;key.shadow.mapSize.set(this.performanceMode?512:1024,this.performanceMode?512:1024);
    key.shadow.camera.left=-8;key.shadow.camera.right=8;key.shadow.camera.top=8;key.shadow.camera.bottom=-8;
    key.shadow.camera.near=.1;key.shadow.camera.far=35;key.shadow.bias=-.0002;key.shadow.normalBias=.02;this.scene.add(key);
    const fill=new THREE.DirectionalLight(0x75bfe8,this.performanceMode?.42:.62);fill.position.set(-8,5,3);this.scene.add(fill);
    const rim=new THREE.DirectionalLight(0xf0f6ff,this.performanceMode?.62:1.05);rim.position.set(-1,6,-9);this.scene.add(rim);
    const floorTexture=makeConcreteTexture();
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(90,90),new THREE.MeshStandardMaterial({map:floorTexture,color:0x77838a,metalness:.12,roughness:.68}));
    floor.rotation.x=-Math.PI/2;floor.position.y=-.22;floor.receiveShadow=true;this.addEnvironmentObject(floor);
    const wallMaterial=new THREE.MeshStandardMaterial({color:0x111c25,metalness:.52,roughness:.58});
    const wallAccent=new THREE.MeshStandardMaterial({color:0x263743,metalness:.7,roughness:.36});
    const backWall=new THREE.Mesh(new THREE.BoxGeometry(38,9,.5),wallMaterial);backWall.position.set(0,4.2,-17);this.addEnvironmentObject(backWall);
    const leftWall=new THREE.Mesh(new THREE.BoxGeometry(.5,9,36),wallMaterial);leftWall.position.set(-18,4.2,0);this.addEnvironmentObject(leftWall);
    const rightWall=new THREE.Mesh(new THREE.BoxGeometry(.5,9,36),wallMaterial);rightWall.position.set(18,4.2,0);this.addEnvironmentObject(rightWall);
    for(const x of [-14,-8,8,14]){const pillar=new THREE.Mesh(new THREE.BoxGeometry(.38,8,.48),wallAccent);pillar.position.set(x,3.8,-16.55);pillar.castShadow=true;this.addEnvironmentObject(pillar);}
    const rearPanel=new THREE.Mesh(new THREE.BoxGeometry(30,2.7,.12),wallAccent);rearPanel.position.set(0,4.4,-16.68);this.addEnvironmentObject(rearPanel);
    const brandCanvas=document.createElement('canvas');brandCanvas.width=1024;brandCanvas.height=192;
    const brandContext=brandCanvas.getContext('2d');const brandGradient=brandContext.createLinearGradient(0,0,1024,0);
    brandGradient.addColorStop(0,'#08141d');brandGradient.addColorStop(.5,'#132d3a');brandGradient.addColorStop(1,'#08141d');
    brandContext.fillStyle=brandGradient;brandContext.fillRect(0,0,1024,192);brandContext.fillStyle='#35d1df';brandContext.fillRect(0,0,13,192);brandContext.fillRect(1011,0,13,192);
    brandContext.fillStyle='#f0f7fa';brandContext.font='900 72px Arial';brandContext.textAlign='center';brandContext.fillText('SLIDE DISTRICT',512,88);
    brandContext.fillStyle='#83a8b7';brandContext.font='700 25px Arial';brandContext.fillText('MOTORSPORT  /  PERFORMANCE LAB',512,137);
    const brandTexture=new THREE.CanvasTexture(brandCanvas);brandTexture.colorSpace=THREE.SRGBColorSpace;
    const brandSign=new THREE.Mesh(new THREE.PlaneGeometry(13,2.25),new THREE.MeshBasicMaterial({map:brandTexture,toneMapped:false}));brandSign.position.set(0,4.45,-16.55);this.addEnvironmentObject(brandSign);
    const ledWhite=new THREE.MeshStandardMaterial({color:0xd9f4ff,emissive:0x9bdcff,emissiveIntensity:1.25,roughness:.22});
    const ledCyan=new THREE.MeshStandardMaterial({color:0x42d8ec,emissive:0x19b9d1,emissiveIntensity:1.1,roughness:.24});
    for(const z of [-5.5,-1.7,2.1,5.9]){const strip=new THREE.Mesh(new THREE.BoxGeometry(13,.055,.22),ledWhite);strip.position.set(0,7.85,z);this.addEnvironmentObject(strip);}
    for(const side of [-1,1]){const strip=new THREE.Mesh(new THREE.BoxGeometry(.10,6.1,.09),ledCyan);strip.position.set(side*17.65,3.75,-1);this.addEnvironmentObject(strip);if(!this.performanceMode){const wash=new THREE.PointLight(side<0?0x52d9ef:0xffbd82,8,24,2);wash.position.set(side*11,4.2,1.5);this.scene.add(wash);}}
    if(!this.performanceMode)for(const x of [-5,5]){const wash=new THREE.PointLight(0xe5f4ff,5,20,2);wash.position.set(x,6.7,-4);this.scene.add(wash);}
    this.stage=new THREE.Group();this.stage.name='garage-turntable';this.scene.add(this.stage);
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=256;
    const shadowContext=shadowCanvas.getContext('2d');const shadowGradient=shadowContext.createRadialGradient(128,128,12,128,128,122);
    shadowGradient.addColorStop(0,'rgba(0,0,0,.62)');shadowGradient.addColorStop(.48,'rgba(0,0,0,.28)');shadowGradient.addColorStop(1,'rgba(0,0,0,0)');
    shadowContext.fillStyle=shadowGradient;shadowContext.fillRect(0,0,256,256);
    const shadowTexture=new THREE.CanvasTexture(shadowCanvas);shadowTexture.colorSpace=THREE.SRGBColorSpace;
    const carShadow=new THREE.Mesh(new THREE.PlaneGeometry(6.9,4.1),new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,opacity:.52,depthWrite:false,toneMapped:false}));
    carShadow.name='garage-soft-car-contact-shadow';carShadow.rotation.x=-Math.PI/2;carShadow.position.y=.148;this.stage.add(carShadow);this.ownedStageObjects.push(carShadow);
    const pedestal=new THREE.Mesh(new THREE.CylinderGeometry(3.55,3.72,.28,96),new THREE.MeshPhysicalMaterial({color:0x172b37,metalness:.82,roughness:.24,clearcoat:1,clearcoatRoughness:.16}));
    pedestal.position.y=0;pedestal.receiveShadow=true;pedestal.castShadow=true;this.stage.add(pedestal);this.ownedStageObjects.push(pedestal);
    const outerRing=new THREE.Mesh(new THREE.TorusGeometry(3.47,.038,10,128),new THREE.MeshBasicMaterial({color:0x2bd9e8}));
    outerRing.rotation.x=Math.PI/2;outerRing.position.y=.145;this.stage.add(outerRing);this.ownedStageObjects.push(outerRing);
    const insetRing=new THREE.Mesh(new THREE.TorusGeometry(3.08,.014,8,128),new THREE.MeshBasicMaterial({color:0xffb86b,transparent:true,opacity:.8}));
    insetRing.rotation.x=Math.PI/2;insetRing.position.y=.147;this.stage.add(insetRing);this.ownedStageObjects.push(insetRing);
    const markings=new THREE.Group();
    for(let i=0;i<24;i++){const tick=new THREE.Mesh(new THREE.BoxGeometry(.035,.008,.23),new THREE.MeshBasicMaterial({color:i%3===0?0xe7f4f8:0x4c8797,transparent:true,opacity:i%3===0?.8:.4}));const a=i/24*Math.PI*2;tick.position.set(Math.sin(a)*3.27,.148,Math.cos(a)*3.27);tick.rotation.y=a;markings.add(tick);}
    this.stage.add(markings);this.ownedStageObjects.push(markings);
    const floorRing=new THREE.Mesh(new THREE.TorusGeometry(4.05,.014,6,144),new THREE.MeshBasicMaterial({color:0x4b8797,transparent:true,opacity:.38}));
    floorRing.rotation.x=Math.PI/2;floorRing.position.y=-.195;this.addEnvironmentObject(floorRing);
    const grid=new THREE.GridHelper(34,34,0x355d6a,0x1d303a);grid.position.y=-.19;
    if(Array.isArray(grid.material))grid.material.forEach(material=>{material.transparent=true;material.opacity=.11;});else{grid.material.transparent=true;grid.material.opacity=.11;}
    this.addEnvironmentObject(grid);
    const bayMarks=new THREE.Group();bayMarks.name='garage-service-bay-floor-markings';
    const bayPaint=new THREE.MeshBasicMaterial({color:0x8aa6b2,transparent:true,opacity:.22,toneMapped:false});
    for(const side of [-1,1])for(const z of [-5,5]){const line=new THREE.Mesh(new THREE.BoxGeometry(.045,.008,7.5),bayPaint);line.position.set(side*6.2,-.185,z);bayMarks.add(line);}
    for(const side of [-1,1]){const line=new THREE.Mesh(new THREE.BoxGeometry(1.7,.008,.045),bayPaint);line.position.set(side*6.2,-.185,0);bayMarks.add(line);}
    this.addEnvironmentObject(bayMarks);
    this.controls=new OrbitControls(this.camera,canvas);this.controls.target.set(0,1,0);this.controls.enableDamping=true;this.controls.dampingFactor=.075;
    this.controls.enablePan=false;this.controls.minDistance=4.8;this.controls.maxDistance=16;this.controls.minPolarAngle=.55;this.controls.maxPolarAngle=1.48;
    this.controls.autoRotate=true;this.controls.autoRotateSpeed=.42;this.controls.update();
    this.resizeObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>this.resize()):null;this.resizeObserver?.observe(canvas);this.resize();
  }
  addEnvironmentObject(object){this.scene.add(object);this.ownedEnvironmentObjects.push(object);return object;}
  setVehicle(vehicle){
    if(this.disposed)return false;this.vehicle=vehicle??null;
    if(this.modelRoot){this.modelRoot.traverse(object=>{if(object.isSkinnedMesh)object.skeleton?.dispose();});this.stage.remove(this.modelRoot);this.modelRoot=null;this.model=null;this.mixer=null;}
    if(!vehicle?.model)return false;
    const root=new THREE.Group();root.name='garage-preview-car';
    const model=cloneSkeleton(vehicle.model);
    model.traverse(object=>{if(!object.isMesh)return;object.castShadow=true;object.receiveShadow=true;object.frustumCulled=false;});
    root.add(model);root.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(root);if(bounds.isEmpty())return false;
    const center=bounds.getCenter(new THREE.Vector3());root.position.set(-center.x,.15-bounds.min.y,-center.z);root.updateMatrixWorld(true);
    const fittedBounds=new THREE.Box3().setFromObject(root),sphere=fittedBounds.getBoundingSphere(new THREE.Sphere());
    const target=new THREE.Vector3(0,Math.max(.55,sphere.center.y*.92),0),radius=Math.max(.75,sphere.radius);
    const distance=radius/Math.sin(THREE.MathUtils.degToRad(this.camera.fov/2))*(this.performanceMode?1.04:.98),direction=new THREE.Vector3(1,.36,1.32).normalize();
    this.camera.position.copy(target).addScaledVector(direction,distance);this.camera.near=Math.max(.05,radius*.012);this.camera.far=Math.max(80,radius*16);this.camera.updateProjectionMatrix();
    this.controls.target.copy(target);this.controls.minDistance=Math.max(4.4,radius*1.15);this.controls.maxDistance=Math.max(11,radius*3.4);this.controls.update();
    this.modelRoot=root;this.model=model;this.stage.add(root);this.mixer=vehicle.animationClips?.size?new THREE.AnimationMixer(model):null;this.syncPanels(vehicle);
    const metrics=countModelTriangles(model);this.triangleCount=metrics.triangles;this.meshCount=metrics.meshes;
    this.vehicleId=vehicle.id??null;this.vehicleImported=Boolean(vehicle.imported);this.wheelCount=vehicle.wheelNodes?.length??0;this.wheelNodesAreVirtual=Boolean(vehicle.wheelNodesAreVirtual);
    const status=byId('garage-preview-status'),name=byId('garage-preview-model'),wheels=byId('garage-preview-wheel-count');
    if(status)status.textContent=this.vehicleImported?'GLB RÉEL · CHARGÉ':'MODÈLE PROCÉDURAL';
    if(name)name.textContent=String(this.vehicleId??'VÉHICULE').toUpperCase();
    if(wheels)wheels.textContent=this.wheelNodesAreVirtual?'4 CONTACTS PHYSIQUES · ROUES FIXES':'4 ROUES · PIVOTS ANIMÉS';
    return true;
  }
  syncPanels(vehicle=this.vehicle){
    if(!vehicle||!this.mixer)return false;this.mixer.stopAllAction();
    for(const [panel,open] of Object.entries(vehicle.panelState??{})){
      const animationName=panel==='doors'?(open?'door-open':'door-close'):panel==='bonnet'?(open?'bonnet-open':'bonnet-close'):(open?'boot-open':'boot-close');
      const clip=vehicle.animationClips?.get(animationName);if(!clip)continue;
      const action=this.mixer.clipAction(clip);action.reset();action.enabled=true;action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.setEffectiveTimeScale(1);
      const profile=vehicle.panelAnimationProfiles?.get(animationName);action.play();if(profile?.start)action.time=profile.start;
      if(open&&profile?.freezeAt){action.time=profile.freezeAt;action.paused=true;}
    }
    this.mixer.update(0);return true;
  }
  resize(){
    if(this.disposed||!this.renderer)return;const width=Math.max(0,Math.floor(this.canvas.clientWidth)),height=Math.max(0,Math.floor(this.canvas.clientHeight));
    if(width<8||height<8)return;if(width===this.lastWidth&&height===this.lastHeight)return;
    this.lastWidth=width;this.lastHeight=height;this.renderer.setSize(width,height,false);this.camera.aspect=width/height;this.camera.updateProjectionMatrix();
  }
  render(dt=0){
    if(this.disposed||!this.renderer)return;this.resize();if(this.lastWidth<8||this.lastHeight<8)return;
    this.controls.update();this.mixer?.update(Math.min(Math.max(dt,0),.05));this.renderer.render(this.scene,this.camera);this.renderedFrames++;
  }
  dispose(){
    if(this.disposed)return;this.disposed=true;this.resizeObserver?.disconnect();this.controls?.dispose();
    if(this.modelRoot){this.stage.remove(this.modelRoot);this.modelRoot=null;}
    for(const root of [...this.ownedEnvironmentObjects,...this.ownedStageObjects]){
      const geometries=new Set(),materials=new Set(),textures=new Set();
      root.traverse(object=>{if(object.geometry)geometries.add(object.geometry);for(const material of Array.isArray(object.material)?object.material:[object.material]){
        if(!material)continue;materials.add(material);for(const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'])if(material[key])textures.add(material[key]);
      }});
      geometries.forEach(geometry=>geometry.dispose());materials.forEach(material=>material.dispose());textures.forEach(texture=>texture.dispose());
    }
    this.environmentTarget?.dispose();this.pmrem?.dispose();this.renderer?.dispose();
  }
}
