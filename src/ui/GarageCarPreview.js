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
    this.framingOffset=0;this.framingDistance=0;
    this.ownedEnvironmentObjects=[];this.ownedStageObjects=[];
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:!this.performanceMode,alpha:false,powerPreference:this.performanceMode?'low-power':'high-performance',preserveDrawingBuffer:false});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.performanceMode?1:1.65));this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=this.performanceMode ? 0.84 : 0.79;
    this.renderer.shadowMap.enabled=!this.performanceMode;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x09131c);this.scene.fog=new THREE.Fog(0x09131c,62,145);this.scene.environmentIntensity=this.performanceMode ? 0.72 : 0.94;
    this.pmrem=new THREE.PMREMGenerator(this.renderer);this.pmrem.compileEquirectangularShader();
    const room=new RoomEnvironment();this.environmentTarget=this.pmrem.fromScene(room,.04);this.scene.environment=this.environmentTarget.texture;room.dispose();
    this.camera=new THREE.PerspectiveCamera(36,1,.1,160);this.camera.position.set(7.5,4.2,8.5);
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
    brandContext.fillStyle='#f0f7fa';brandContext.font='900 72px Arial';brandContext.textAlign='center';brandContext.fillText('NIGHT FOR DRIFT',512,88);
    brandContext.fillStyle='#83a8b7';brandContext.font='700 25px Arial';brandContext.fillText('MOTORSPORT  /  PERFORMANCE LAB',512,137);
    const brandTexture=new THREE.CanvasTexture(brandCanvas);brandTexture.colorSpace=THREE.SRGBColorSpace;
    const brandSign=new THREE.Mesh(new THREE.PlaneGeometry(13,2.25),new THREE.MeshBasicMaterial({map:brandTexture,toneMapped:false}));brandSign.position.set(0,4.45,-16.55);this.addEnvironmentObject(brandSign);
    this.buildWorkshopDetails();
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
  buildWorkshopDetails(){
    const sceneObjects=[];
    const rubber=new THREE.MeshStandardMaterial({color:0x101316,roughness:.96});
    const rimMetal=new THREE.MeshStandardMaterial({color:0x9ca9b0,metalness:.92,roughness:.23});
    const cabinetPaint=new THREE.MeshStandardMaterial({color:0x1b2b35,metalness:.68,roughness:.34});
    const drawerPaint=new THREE.MeshStandardMaterial({color:0x344c59,metalness:.72,roughness:.29});
    const warmAccent=new THREE.MeshStandardMaterial({color:0xd08b4d,metalness:.62,roughness:.3});
    const shelfMetal=new THREE.MeshStandardMaterial({color:0x4c5c64,metalness:.82,roughness:.31});
    const gold=new THREE.MeshPhysicalMaterial({color:0xe6b953,metalness:.9,roughness:.2,clearcoat:1,clearcoatRoughness:.12});
    const tireGeo=new THREE.TorusGeometry(.56,.17,10,28);
    const rimGeo=new THREE.CylinderGeometry(.39,.39,.11,24);
    const tireCount=12;
    const tires=new THREE.InstancedMesh(tireGeo,rubber,tireCount);
    const rims=new THREE.InstancedMesh(rimGeo,rimMetal,tireCount);
    tires.name='garage-stacked-racing-tires';
    rims.name='garage-stacked-wheel-rims';
    const dummy=new THREE.Object3D();
    let tireIndex=0;
    for(const rackX of [-14.4,-12.8,12.8,14.4]){
      const shelf=new THREE.Mesh(new THREE.BoxGeometry(1.45,.12,1.34),shelfMetal);
      shelf.position.set(rackX,.16,-13.7);this.addEnvironmentObject(shelf);
      for(let level=0;level<3;level++){
        const y=.38+level*.37;
        dummy.position.set(rackX,y,-13.7);dummy.rotation.set(Math.PI/2,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
        tires.setMatrixAt(tireIndex,dummy.matrix);
        dummy.rotation.set(0,0,0);dummy.updateMatrix();rims.setMatrixAt(tireIndex,dummy.matrix);
        tireIndex++;
      }
    }
    tires.instanceMatrix.needsUpdate=true;rims.instanceMatrix.needsUpdate=true;
    this.addEnvironmentObject(tires);this.addEnvironmentObject(rims);

    // Low tool cabinets frame the showroom without covering the car silhouette.
    for(const side of [-1,1]){
      const cabinet=new THREE.Group();cabinet.name='garage-professional-tool-cabinet';
      const x=side*13.4,z=-8.25;
      const body=new THREE.Mesh(new THREE.BoxGeometry(3.35,1.25,1.0),cabinetPaint);
      body.position.set(x,.67,z);body.castShadow=true;cabinet.add(body);
      const top=new THREE.Mesh(new THREE.BoxGeometry(3.52,.12,1.12),shelfMetal);
      top.position.set(x,1.35,z);cabinet.add(top);
      for(let drawer=0;drawer<4;drawer++){
        const y=.28+drawer*.27;
        const face=new THREE.Mesh(new THREE.BoxGeometry(2.98,.19,.055),drawerPaint);
        face.position.set(x,y,z+.53);cabinet.add(face);
        const handle=new THREE.Mesh(new THREE.BoxGeometry(.48,.045,.045),warmAccent);
        handle.position.set(x,y,z+.575);cabinet.add(handle);
      }
      for(const wheelX of [-1.18,1.18]){
        const caster=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.12,10),rubber);
        caster.rotation.z=Math.PI/2;caster.position.set(x+wheelX,.10,z);cabinet.add(caster);
      }
      this.addEnvironmentObject(cabinet);
    }

    // Original workshop poster artwork keeps the garage branded without third-party logos.
    const makePoster=(title,subtitle,accent,variant)=>{
      const canvas=document.createElement('canvas');canvas.width=320;canvas.height=420;
      const ctx=canvas.getContext('2d');
      const gradient=ctx.createLinearGradient(0,0,320,420);
      gradient.addColorStop(0,'#0c1821');gradient.addColorStop(1,'#243b49');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,320,420);
      ctx.strokeStyle=accent;ctx.lineWidth=7;ctx.strokeRect(12,12,296,396);
      ctx.fillStyle=accent;ctx.globalAlpha=.22;
      for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(-50+i*90,280);ctx.lineTo(120+i*90,80);ctx.lineTo(155+i*90,80);ctx.lineTo(-15+i*90,280);ctx.fill();}
      ctx.globalAlpha=1;
      ctx.fillStyle='#f0f7fb';ctx.font='900 30px Arial';ctx.textAlign='center';ctx.fillText('NIGHT FOR DRIFT',160,70);
      ctx.fillStyle=accent;ctx.font='900 22px Arial';ctx.fillText(title,160,119);
      ctx.strokeStyle=accent;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(40,145);ctx.lineTo(280,145);ctx.stroke();
      ctx.fillStyle='#d5e0e5';ctx.font='700 18px Arial';ctx.fillText(subtitle,160,370);
      ctx.fillStyle=accent;ctx.font='900 58px Arial';ctx.fillText(variant,160,265);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
      const poster=new THREE.Mesh(new THREE.PlaneGeometry(2.65,3.45),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));
      poster.position.set(variant==='01'?-8.2:variant==='02'?8.2:0,5.55,-16.63);
      if(variant==='03')poster.position.y=7.25;
      poster.name='garage-original-workshop-poster';this.addEnvironmentObject(poster);
    };
    makePoster('DRIFT SPEC','TYRE / CAMBER / ALIGN',' #42d8ec'.trim(),'01');
    makePoster('NIGHT RUN','GRIP / SLIP / CONTROL','#ffb96f','02');
    makePoster('PERFORMANCE','NFD LAB','#8fc7e8','03');

    // A compact trophy shelf and three distinct cups reproduce the motorsport workshop feel.
    const trophyShelf=new THREE.Mesh(new THREE.BoxGeometry(6.6,.18,.72),shelfMetal);
    trophyShelf.position.set(0,3.13,-16.14);trophyShelf.castShadow=true;this.addEnvironmentObject(trophyShelf);
    const cupProfile=[
      new THREE.Vector2(0,0),new THREE.Vector2(.17,0),new THREE.Vector2(.2,.08),
      new THREE.Vector2(.31,.38),new THREE.Vector2(.29,.49),new THREE.Vector2(.19,.52),
      new THREE.Vector2(.13,.41),new THREE.Vector2(.1,.18),new THREE.Vector2(0,.18),
    ];
    const cupGeo=new THREE.LatheGeometry(cupProfile,20);
    const cupCount=3;
    const cups=new THREE.InstancedMesh(cupGeo,gold,cupCount);
    const bases=new THREE.InstancedMesh(new THREE.CylinderGeometry(.24,.27,.11,20),gold,cupCount);
    const handles=new THREE.InstancedMesh(new THREE.TorusGeometry(.18,.035,8,18),gold,cupCount*2);
    cups.name='garage-motorsport-trophies';
    let handleIndex=0;
    for(let i=0;i<cupCount;i++){
      const x=(i-1)*1.75,scale=i===1?1.18:.92;
      dummy.position.set(x,3.35, -15.62);dummy.scale.set(scale,scale,scale);dummy.updateMatrix();cups.setMatrixAt(i,dummy.matrix);
      dummy.position.set(x,3.37,-15.62);dummy.scale.set(scale,scale,scale);dummy.updateMatrix();bases.setMatrixAt(i,dummy.matrix);
      for(const side of [-1,1]){
        dummy.position.set(x+side*.27*scale,3.69,-15.62);
        dummy.rotation.set(0,0,side*.18);dummy.scale.set(scale,scale,scale);dummy.updateMatrix();
        handles.setMatrixAt(handleIndex++,dummy.matrix);
      }
    }
    handles.count=handleIndex;
    cups.instanceMatrix.needsUpdate=true;bases.instanceMatrix.needsUpdate=true;handles.instanceMatrix.needsUpdate=true;
    this.addEnvironmentObject(cups);this.addEnvironmentObject(bases);this.addEnvironmentObject(handles);

    // Pegboard tools and a wheel-alignment chart add small, readable workshop details.
    const pegboard=new THREE.Mesh(new THREE.BoxGeometry(7.7,1.35,.10),cabinetPaint);
    pegboard.position.set(0,5.1,-16.58);this.addEnvironmentObject(pegboard);
    const toolGeo=new THREE.BoxGeometry(.075,.48,.055);
    const toolBits=new THREE.InstancedMesh(toolGeo,warmAccent,18);
    toolBits.name='garage-wall-mounted-tools';
    for(let i=0;i<18;i++){
      dummy.position.set(-3.3+(i%9)*.82,4.85+Math.floor(i/9)*.48,-16.49);
      dummy.rotation.set(0,0,(i%3-1)*.12);dummy.scale.set(1,1+(i%4)*.24,1);dummy.updateMatrix();toolBits.setMatrixAt(i,dummy.matrix);
    }
    toolBits.instanceMatrix.needsUpdate=true;this.addEnvironmentObject(toolBits);

    const wallStripe=new THREE.Mesh(new THREE.BoxGeometry(34,.08,.08),new THREE.MeshBasicMaterial({color:0x39cfe0,toneMapped:false}));
    wallStripe.position.set(0,1.35,-16.62);this.addEnvironmentObject(wallStripe);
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
    const direction=new THREE.Vector3(1,.34,1.28).normalize();
    const cameraRight=new THREE.Vector3(direction.z,0,-direction.x).normalize();
    // The menu's session card covers the right side of the showroom. Shift only
    // that preview's camera target so the entire body remains visible on the left.
    this.framingOffset=this.performanceMode?radius*.52:0;
    target.addScaledVector(cameraRight,this.framingOffset);
    const distance=radius/Math.sin(THREE.MathUtils.degToRad(this.camera.fov/2))*(this.performanceMode?.62:.90);
    this.framingDistance=distance;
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
