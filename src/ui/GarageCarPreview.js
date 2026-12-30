import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/**
 * Small independent showroom renderer for the garage modal.
 * The vehicle geometry/materials are cloned by hierarchy but shared by reference,
 * keeping the preview lightweight while retaining the actual selected GLB.
 */
export class GarageCarPreview {
  constructor(canvas) {
    if (!canvas) throw new Error('Canvas 3D du garage introuvable.');
    this.canvas=canvas;
    this.disposed=false;
    this.vehicle=null;
    this.modelRoot=null;
    this.model=null;
    this.mixer=null;
    this.lastWidth=0;
    this.lastHeight=0;

    this.renderer=new THREE.WebGLRenderer({
      canvas,
      antialias:true,
      alpha:false,
      powerPreference:'low-power',
      preserveDrawingBuffer:false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=.92;
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;

    this.scene=new THREE.Scene();
    this.scene.background=new THREE.Color(0x07121b);
    this.scene.fog=new THREE.Fog(0x07121b,18,42);

    this.camera=new THREE.PerspectiveCamera(36,1,.1,80);
    this.camera.position.set(6.7,3.8,7.8);

    const hemi=new THREE.HemisphereLight(0xb9e8ff,0x141820,1.05);
    this.scene.add(hemi);
    const key=new THREE.DirectionalLight(0xffe6c6,2.25);
    key.position.set(5.5,9,6.5);
    key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    key.shadow.camera.left=-8;key.shadow.camera.right=8;
    key.shadow.camera.top=8;key.shadow.camera.bottom=-8;
    key.shadow.bias=-.0002;
    this.scene.add(key);
    const fill=new THREE.DirectionalLight(0x63c8f4,1.05);
    fill.position.set(-7,4,2);
    this.scene.add(fill);
    const rim=new THREE.DirectionalLight(0xe4f6ff,1.75);
    rim.position.set(-1,5,-8);
    this.scene.add(rim);

    const floor=new THREE.Mesh(
      new THREE.PlaneGeometry(80,80),
      new THREE.MeshStandardMaterial({color:0x101923,metalness:.28,roughness:.72})
    );
    floor.rotation.x=-Math.PI/2;
    floor.position.y=-.12;
    floor.receiveShadow=true;
    this.scene.add(floor);

    this.stage=new THREE.Group();
    this.stage.name='garage-turntable';
    this.scene.add(this.stage);
    const pedestal=new THREE.Mesh(
      new THREE.CylinderGeometry(3.35,3.5,.20,72),
      new THREE.MeshPhysicalMaterial({color:0x172b37,metalness:.72,roughness:.28,clearcoat:1,clearcoatRoughness:.2})
    );
    pedestal.position.y=0;
    pedestal.receiveShadow=true;
    pedestal.castShadow=true;
    this.stage.add(pedestal);

    const insetRing=new THREE.Mesh(
      new THREE.TorusGeometry(3.12,.025,8,96),
      new THREE.MeshBasicMaterial({color:0x2bd9e8})
    );
    insetRing.rotation.x=Math.PI/2;
    insetRing.position.y=.106;
    this.stage.add(insetRing);

    const floorRing=new THREE.Mesh(
      new THREE.TorusGeometry(3.85,.012,6,128),
      new THREE.MeshBasicMaterial({color:0x487789,transparent:true,opacity:.48})
    );
    floorRing.rotation.x=Math.PI/2;
    floorRing.position.y=-.105;
    this.scene.add(floorRing);

    const grid=new THREE.GridHelper(36,36,0x356071,0x1a303d);
    grid.position.y=-.105;
    if(Array.isArray(grid.material)){
      grid.material.forEach(material=>{material.transparent=true;material.opacity=.25;});
    }else{
      grid.material.transparent=true;grid.material.opacity=.25;
    }
    this.scene.add(grid);

    this.controls=new OrbitControls(this.camera,canvas);
    this.controls.target.set(0,.92,0);
    this.controls.enableDamping=true;
    this.controls.dampingFactor=.065;
    this.controls.enablePan=false;
    this.controls.minDistance=5.4;
    this.controls.maxDistance=12;
    this.controls.minPolarAngle=.58;
    this.controls.maxPolarAngle=1.52;
    this.controls.autoRotate=true;
    this.controls.autoRotateSpeed=.55;
    this.controls.update();

    this.resizeObserver=typeof ResizeObserver!=='undefined'
      ?new ResizeObserver(()=>this.resize())
      :null;
    this.resizeObserver?.observe(canvas);
    this.resize();
  }

  setVehicle(vehicle) {
    if(this.disposed)return false;
    this.vehicle=vehicle??null;
    if(this.modelRoot){
      this.stage.remove(this.modelRoot);
      this.modelRoot=null;this.model=null;this.mixer=null;
    }
    if(!vehicle?.model)return false;

    const root=new THREE.Group();
    root.name='garage-preview-car';
    const model=vehicle.model.clone(true);
    model.traverse(object=>{
      if(!object.isMesh)return;
      object.castShadow=true;
      object.receiveShadow=true;
      object.frustumCulled=false;
    });
    root.add(model);
    root.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(root);
    if(!bounds.isEmpty()){
      const center=bounds.getCenter(new THREE.Vector3());
      root.position.x=-center.x;
      root.position.z=-center.z;
      root.position.y=.115-bounds.min.y;
    }
    this.modelRoot=root;
    this.model=model;
    this.stage.add(root);
    this.mixer=vehicle.animationClips?.size?new THREE.AnimationMixer(model):null;
    this.syncPanels(vehicle);
    this.camera.position.set(6.7,3.8,7.8);
    this.controls.target.set(0,.92,0);
    this.controls.update();
    return true;
  }

  syncPanels(vehicle=this.vehicle) {
    if(!vehicle||!this.mixer)return false;
    this.mixer.stopAllAction();
    for(const [panel,open] of Object.entries(vehicle.panelState??{})){
      const animationName=panel==='doors'
        ?(open?'door-open':'door-close')
        :panel==='bonnet'
          ?(open?'bonnet-open':'bonnet-close')
          :(open?'boot-open':'boot-close');
      const clip=vehicle.animationClips?.get(animationName);
      if(!clip)continue;
      const action=this.mixer.clipAction(clip);
      action.reset();
      action.enabled=true;
      action.setLoop(THREE.LoopOnce,1);
      action.clampWhenFinished=true;
      action.setEffectiveTimeScale(1);
      const profile=vehicle.panelAnimationProfiles?.get(animationName);
      action.play();
      if(profile?.start)action.time=profile.start;
      if(open&&profile?.freezeAt){
        action.time=profile.freezeAt;
        action.paused=true;
      }
    }
    this.mixer.update(0);
    return true;
  }

  resize() {
    if(this.disposed||!this.renderer)return;
    const width=Math.max(0,Math.floor(this.canvas.clientWidth));
    const height=Math.max(0,Math.floor(this.canvas.clientHeight));
    if(width<8||height<8)return;
    if(width===this.lastWidth&&height===this.lastHeight)return;
    this.lastWidth=width;this.lastHeight=height;
    this.renderer.setSize(width,height,false);
    this.camera.aspect=width/height;
    this.camera.updateProjectionMatrix();
  }

  render(dt=0) {
    if(this.disposed||!this.renderer)return;
    this.resize();
    if(this.lastWidth<8||this.lastHeight<8)return;
    this.controls.update();
    this.mixer?.update(Math.min(Math.max(dt,0),.05));
    this.renderer.render(this.scene,this.camera);
  }

  dispose() {
    if(this.disposed)return;
    this.disposed=true;
    this.resizeObserver?.disconnect();
    this.controls?.dispose();
    if(this.modelRoot){
      // Model geometry and materials are shared with the driving car. Remove the
      // clone only; do not dispose resources still used by the main renderer.
      this.stage.remove(this.modelRoot);
      this.modelRoot=null;
    }
    this.renderer?.dispose();
  }
}
