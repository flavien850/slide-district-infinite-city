import * as THREE from 'three';
import { createGLTFModelLoader } from '../core/GLTFModelLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { seeded } from '../utils/math.js';
import { loadGLTFWithStatus } from '../core/AssetLoading.js';
import { loadDiagnostics } from '../core/LoadDiagnostics.js';

const bodyGeo = new RoundedBoxGeometry(1.82, .58, 4.0, 4, .12);
const cabinGeo = new RoundedBoxGeometry(1.48, .66, 1.9, 4, .12);
const wheelGeo = new THREE.CylinderGeometry(.36, .36, .25, 20);
const tireMat = new THREE.MeshStandardMaterial({ color: 0x101214, roughness: .97 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x1d3443, metalness: .5, roughness: .12, clearcoat: 1 });
const ROAD_GRID = 120;
let trafficSystemSequence = 0;
const MODEL_URLS = [
  { kind: 'car', length: 4.91, local: import.meta.env.BASE_URL + 'assets/models/traffic-family-sedan.glb', remote: 'https://tevy.dev/models/family-sedan/v1/lod1.glb' },
  { kind: 'car', length: 4.67, local: import.meta.env.BASE_URL + 'assets/models/traffic-electric-gt.glb', remote: 'https://tevy.dev/models/electric-gt/v1/lod1.glb' },
  { kind: 'car', length: 4.60, local: import.meta.env.BASE_URL + 'assets/models/traffic-supercar.glb', remote: 'https://tevy.dev/models/supercar/v2/lod1.glb' },
  { kind: 'car', length: 4.65, local: import.meta.env.BASE_URL + 'assets/models/traffic-suv.glb', remote: 'https://tevy.dev/models/suv/v1/lod1.glb' },
  { kind: 'taxi', length: 4.70, local: import.meta.env.BASE_URL + 'assets/models/yellow-taxi-cab.glb', remote: 'https://tevy.dev/models/city-taxi/v1/lod1.glb' },
  { kind: 'van', length: 5.95, local: import.meta.env.BASE_URL + 'assets/models/electric-delivery-van.glb', remote: 'https://tevy.dev/models/delivery-van/v1/lod1.glb' },
  { kind: 'bus', length: 12.4, local: import.meta.env.BASE_URL + 'assets/models/city-transit-bus.glb', remote: 'https://tevy.dev/models/city-bus/v1/lod1.glb' },
  { kind: 'motorcycle', length: 1.98, local: import.meta.env.BASE_URL + 'assets/models/blue-sport-bike.glb', remote: 'https://tevy.dev/models/delivery-scooter/v1/lod1.glb' },
];

function disposeAssetRoot(root) {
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

export class TrafficSystem {
  constructor(scene, quality, diagnostics = loadDiagnostics, { corridor = null, renderer } = {}) {
    this.scene = scene;
    this.diagnostics = diagnostics;
    this.max = quality.traffic;
    this.qualityName = quality.name;
    this.cars = [];
    this.disposed = false;
    this.corridor = corridor && Number.isFinite(corridor.yaw)
      ? { x: corridor.x ?? 0, y: corridor.y ?? 0, z: corridor.z ?? 0, yaw: corridor.yaw }
      : null;
    this.spawnSeed = ((Date.now() >>> 0) ^ Math.imul(++trafficSystemSequence, 0x9e3779b9)) >>> 0;
    this.loader = createGLTFModelLoader(renderer);
    this.templates = [];
    this.ownedTemplates = [];
    this.spawn(this.corridor?.x ?? 0, this.corridor?.z ?? 0);
    this.loadTrafficModels();
  }

  async loadTrafficModels() {
    this.diagnostics.start('traffic-models', 'Voitures de circulation 3D', 'Les voitures procédurales roulent immédiatement ; les modèles détaillés arrivent en arrière-plan.');
    const selectedModels = this.qualityName === 'ÉCONOMIE' ? MODEL_URLS.slice(0, 6)
      : this.qualityName === 'ÉQUILIBRÉ' ? MODEL_URLS.slice(0, 8) : MODEL_URLS;
    const validModels = [];
    // Download two models at a time instead of opening ten heavy GLB requests
    // together. Fallback traffic stays active while the batches arrive.
    for (let offset = 0; offset < selectedModels.length; offset += 2) {
      if (this.disposed) { validModels.forEach(item => disposeAssetRoot(item.scene)); return; }
      const batch = await Promise.all(selectedModels.slice(offset, offset + 2).map(async (source, localIndex) => {
        const index = offset + localIndex;
        for (const [kind, url] of [['local', source.local], ['remote', source.remote]]) {
          const gltf = await loadGLTFWithStatus(this.loader, url, `traffic-model-${index + 1}-${kind}`, `Trafic ${source.kind} · modèle ${index + 1} (${kind})`, {
            timeoutMs: kind === 'local' ? 5500 : 10500,
            onLateSuccess: kind === 'remote' ? late => disposeAssetRoot(late.scene) : null,
          });
          if (gltf) return { scene: gltf.scene, length: source.length, kind: source.kind };
          if (this.disposed) return null;
        }
        return null;
      }));
      validModels.push(...batch.filter(Boolean));
      if (this.disposed) { validModels.forEach(item => disposeAssetRoot(item.scene)); return; }
      this.templates = [...validModels];
      this.cars.forEach((car, index) => this.applyTemplate(car, index));
      await new Promise(resolve => requestAnimationFrame(() => resolve()));
    }
    if (this.disposed) {
      validModels.forEach((item) => disposeAssetRoot(item.scene));
      return;
    }
    this.ownedTemplates.push(...validModels.map(item => item.scene));
    this.templates = [...validModels];
    this.cars.forEach((car, index) => this.applyTemplate(car, index));
    if (validModels.length) this.diagnostics.done('traffic-models', 'Voitures de circulation 3D', `${validModels.length}/${selectedModels.length} modèles 3D chargés (voitures, bus, taxi, fourgon et moto selon la qualité).`);
    else this.diagnostics.fallback('traffic-models', 'Voitures de circulation 3D', 'Les modèles externes ne répondent pas ; les véhicules légers restent actifs.');
  }

  createFallbackVisual(color, variantIndex = 0) {
    const variants = [
      { kind:'sedan', length:4.55, width:1.88, height:.62, cabin:1, mass:1480 },
      { kind:'hatch', length:3.88, width:1.82, height:.64, cabin:.92, mass:1260 },
      { kind:'taxi', length:4.82, width:1.92, height:.66, cabin:1.02, mass:1580 },
      { kind:'van', length:5.35, width:2.02, height:.78, cabin:1.08, mass:2380 },
      { kind:'bus', length:7.7, width:2.48, height:1.08, cabin:1.28, mass:6200 },
      { kind:'motorcycle', length:2.25, width:.82, height:.58, cabin:.34, mass:230 },
      { kind:'coupe', length:4.18, width:1.9, height:.55, cabin:.78, mass:1340 },
    ];
    const shape=variants[variantIndex%variants.length];
    const visual=new THREE.Group();
    visual.name=`traffic-fallback-${shape.kind}`;
    const paintColor=shape.kind==='taxi'?0xe6b72d:shape.kind==='bus'?0x267d91:shape.kind==='van'?0xd7dfe3:color;
    const paint=new THREE.MeshPhysicalMaterial({color:paintColor,metalness:.65,roughness:.3,clearcoat:.75});
    const ownedMaterials=[paint];
    const body=new THREE.Mesh(bodyGeo,paint);
    body.position.y=shape.height*.65;
    body.scale.set(shape.width/1.82,shape.height/.58,shape.length/4.0);
    body.castShadow=true;
    visual.add(body);

    if(shape.kind==='motorcycle'){
      const tank=new THREE.Mesh(new THREE.SphereGeometry(.31,12,10),paint);
      tank.scale.set(.72,.7,1.35);
      tank.position.set(0,.8,.05);
      visual.add(tank);
      const seat=new THREE.Mesh(new THREE.BoxGeometry(.36,.16,.68),glassMat);
      seat.position.set(0,.87,-.48);
      visual.add(seat);
      const bar=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.92,8),tireMat);
      bar.rotation.z=Math.PI/2;
      bar.position.set(0,1.08,.46);
      visual.add(bar);
    }else{
      const cabin=new THREE.Mesh(cabinGeo,glassMat);
      cabin.position.set(0,shape.height+shape.cabin*.43,shape.kind==='hatch'?-0.12:shape.kind==='bus'?-0.1:-.12);
      cabin.scale.set(shape.width/1.48,shape.kind==='bus'?1.65:shape.cabin,shape.kind==='bus'?1.75:shape.length/4.0*.86);
      visual.add(cabin);
      if(shape.kind==='bus'){
        const stripeMaterial=new THREE.MeshBasicMaterial({color:0xf0f0ec});
        ownedMaterials.push(stripeMaterial);
        const stripe=new THREE.Mesh(new THREE.BoxGeometry(shape.width+.015,.18,shape.length*.86),stripeMaterial);
        stripe.position.set(0,shape.height*1.04,-.05);
        visual.add(stripe);
      }
    }

    const wheels=[];
    const wheelXs=shape.kind==='motorcycle'?[0]:[-shape.width*.43,shape.width*.43];
    const wheelZs=shape.kind==='motorcycle'?[-shape.length*.34,shape.length*.34]:[-shape.length*.31,shape.length*.31];
    for(const x of wheelXs)for(const z of wheelZs){
      const wheel=new THREE.Mesh(wheelGeo,tireMat);
      wheel.rotation.z=Math.PI/2;
      wheel.scale.set(shape.kind==='bus'?1.18:1,shape.kind==='bus'?1.12:shape.kind==='motorcycle'?.8:1,shape.kind==='bus'?1.18:1);
      wheel.position.set(x,shape.kind==='bus'?.48:.4,z);
      visual.add(wheel);
      wheels.push(wheel);
    }
    const halfLength=shape.length*.5;
    const halfWidth=shape.width*.5;
    return {visual,ownedMaterial:paint,ownedMaterials,imported:false,wheels,kind:shape.kind,halfLength,halfWidth,mass:shape.mass,length:shape.length,lightY:shape.height*.65};
  }

  applyTemplate(car, index) {
    if (!this.templates.length) return;
    const templateIndex = this.templates.length > this.cars.length
      ? Math.round(index * (this.templates.length - 1) / Math.max(this.cars.length - 1, 1))
      : index % this.templates.length;
    const entry = this.templates[templateIndex];
    const template = entry?.scene;
    if (!template || template === car.visual) return;
    car.visual?.parent?.remove(car.visual);
    const visual = template.clone(true);
    visual.traverse((object) => {
      if (object.isMesh) { object.castShadow = false; object.receiveShadow = true; }
    });
    const bounds = new THREE.Box3().setFromObject(visual);
    const size = bounds.getSize(new THREE.Vector3());
    const scale = (entry.length ?? 4.25) / Math.max(size.z, .1);
    visual.scale.setScalar(scale);
    const scaled = new THREE.Box3().setFromObject(visual);
    const center = scaled.getCenter(new THREE.Vector3());
    visual.position.set(-center.x, -scaled.min.y, -center.z);
    car.root.add(visual);
    car.visual = visual;
    car.imported = true;
    car.kind = entry.kind ?? 'car';
    car.halfLength = Math.max(1.1, (entry.length ?? 4.25) * 0.5);
    car.halfWidth = car.kind === 'bus' ? 1.32 : car.kind === 'motorcycle' ? 0.62 : car.kind === 'van' ? 1.18 : 1.02;
    car.mass = car.kind === 'bus' ? 6200 : car.kind === 'van' ? 2450 : car.kind === 'motorcycle' ? 230 : 1420;
    car.wheels = [];
    visual.traverse((object) => { if (/wheel|tyre|tire/i.test(object.name)) car.wheels.push(object); });
  }

  spawn(px, pz) {
    const positionSeed = (this.spawnSeed
      ^ Math.imul(Math.round(px * 10), 374761393)
      ^ Math.imul(Math.round(pz * 10), 668265263)) >>> 0;
    const colors = [0x1b2b39, 0x69757c, 0x9b2e2b, 0xc0c1bd, 0x303c49, 0x85694d, 0x315e51, 0x8a6a4e];
    for (let i = 0; i < this.max; i++) {
      // A separate random stream per vehicle prevents one car's choices from
      // changing every other car, and a new system receives a fresh traffic mix.
      const rand = seeded((positionSeed ^ Math.imul(i + 1, 0x9e3779b9)) >>> 0);
      const root = new THREE.Group();
      const color = colors[Math.floor(rand() * colors.length)];
      const fallback = this.createFallbackVisual(color, Math.floor(rand() * 7));
      root.add(fallback.visual);
      const ownMaterials = fallback.ownedMaterials || [fallback.ownedMaterial];
      const ownGeometries = [];
      const headMat = new THREE.MeshBasicMaterial({ color: 0xddeeff });
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xf21e1a });
      ownMaterials.push(headMat, tailMat);
      for (const side of [-1, 1]) {
        const frontGeo = new THREE.BoxGeometry(.24, .07, .04);
        const front = new THREE.Mesh(frontGeo, headMat);
        front.position.set(side * fallback.halfWidth * .78, fallback.lightY, fallback.halfLength * .91); root.add(front);
        const rearGeo = new THREE.BoxGeometry(.27, .08, .04);
        const rear = new THREE.Mesh(rearGeo, tailMat);
        rear.position.set(side * fallback.halfWidth * .78, fallback.lightY, -fallback.halfLength * .91); root.add(rear);
        ownGeometries.push(frontGeo, rearGeo);
      }
      const dir = this.corridor ? (i % 2 === 0 ? 1 : -1) : (rand() > .5 ? 1 : -1);
      const lane = this.corridor
        ? (dir > 0 ? -1 : 1) * (3.05 + rand() * .45)
        : (rand() > .5 ? 1 : -1) * (3.4 + rand() * 3.8);
      let offset = (rand() - .5) * 250;
      if (this.corridor && Math.abs(offset) < 30) offset = offset < 0 ? -36 : 36;
      const axis = this.corridor
        ? (Math.abs(Math.sin(this.corridor.yaw)) >= Math.abs(Math.cos(this.corridor.yaw)) ? 'x' : 'z')
        : (rand() > .5 ? 'x' : 'z');
      if (this.corridor) {
        const forwardX = Math.sin(this.corridor.yaw), forwardZ = Math.cos(this.corridor.yaw);
        const rightX = Math.cos(this.corridor.yaw), rightZ = -Math.sin(this.corridor.yaw);
        root.position.set(px + forwardX * offset + rightX * lane, this.corridor.y, pz + forwardZ * offset + rightZ * lane);
        root.rotation.y = this.corridor.yaw + (dir > 0 ? 0 : Math.PI);
      } else {
        root.position.set(axis === 'x' ? px + offset : px + lane, 0, axis === 'z' ? pz + offset : pz + lane);
        root.rotation.y = axis === 'x' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (dir > 0 ? 0 : Math.PI);
      }
      this.scene.add(root);
      const speed = 8.5 + rand() * 13.5;
      const vx = axis === 'x' ? dir * speed : 0;
      const vz = axis === 'z' ? dir * speed : 0;
      const car = {
        root, visual: fallback.visual, imported: false, wheels: fallback.wheels,
        kind: fallback.kind, axis, dir, lane, speed, vx, vz,
        halfLength: fallback.halfLength, halfWidth: fallback.halfWidth, mass: fallback.mass,
        collisionCooldown: 0, turnTimer: 4 + rand() * 12, turnRandom: rand,
        corridorDistance: offset, corridorDirection: dir,
        ownMaterials, ownGeometries,
      };
      this.cars.push(car);
      if (this.templates.length) this.applyTemplate(car, i);
    }
  }

  update(dt, px, pz, playerState = null) {
    if (this.corridor) {
      const yaw = this.corridor.yaw;
      const forwardX = Math.sin(yaw), forwardZ = Math.cos(yaw);
      const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
      const playerSpeed = playerState ? (playerState.vx ?? 0) * forwardX + (playerState.vz ?? 0) * forwardZ : 0;
      this.cars.forEach((car) => {
        car.collisionCooldown = Math.max(0, (car.collisionCooldown || 0) - dt);
        car.corridorDistance += (car.corridorDirection * car.speed - playerSpeed) * dt;
        if (car.corridorDistance > 158) car.corridorDistance = -158;
        if (car.corridorDistance < -158) car.corridorDistance = 158;
        car.root.position.set(px + forwardX * car.corridorDistance + rightX * car.lane, this.corridor.y, pz + forwardZ * car.corridorDistance + rightZ * car.lane);
        car.root.rotation.y = yaw + (car.corridorDirection > 0 ? 0 : Math.PI);
        car.vx = forwardX * car.corridorDirection * car.speed;
        car.vz = forwardZ * car.corridorDirection * car.speed;
        car.wheels.forEach((wheel) => { wheel.rotation.x -= car.speed * dt / .34; });
      });
      return;
    }
    this.cars.forEach((car) => {
      car.collisionCooldown = Math.max(0, (car.collisionCooldown || 0) - dt);
      car.turnTimer -= dt;
      car.root.position.x += car.vx * dt;
      car.root.position.z += car.vz * dt;
      car.speed = Math.hypot(car.vx, car.vz);

      // Cars only change street at a real grid crossing, rather than turning
      // randomly in the middle of a block. Their turn clock is time-based.
      if (car.turnTimer <= 0) {
        const x = car.root.position.x;
        const z = car.root.position.z;
        const intersectionX = Math.round(x / ROAD_GRID) * ROAD_GRID;
        const intersectionZ = Math.round(z / ROAD_GRID) * ROAD_GRID;
        const alongAxis = car.axis === 'x' ? x : z;
        const intersection = car.axis === 'x' ? intersectionX : intersectionZ;
        const atIntersection = Math.abs(alongAxis - intersection) <= 5.5;
        if (atIntersection) {
          if (car.turnRandom() < 0.34) {
            const turnSide = car.turnRandom() < 0.5 ? -1 : 1;
            const oldVx = car.vx, oldVz = car.vz;
            car.vx = -oldVz * turnSide;
            car.vz = oldVx * turnSide;
            car.axis = Math.abs(car.vx) > Math.abs(car.vz) ? 'x' : 'z';
            car.dir = car.axis === 'x' ? Math.sign(car.vx) : Math.sign(car.vz);
            car.lane = turnSide * (3.4 + car.turnRandom() * 3.8);
            if (car.axis === 'x') {
              car.root.position.x = intersectionX;
              car.root.position.z = intersectionZ + car.lane;
            } else {
              car.root.position.x = intersectionX + car.lane;
              car.root.position.z = intersectionZ;
            }
          }
          car.turnTimer = 10 + car.turnRandom() * 16;
        }
      }

      if (car.speed > .5) car.root.rotation.y = Math.atan2(car.vx, car.vz);
      if (Math.abs(car.root.position.x - px) > 155 || Math.abs(car.root.position.z - pz) > 155) {
        if (car.axis === 'x') {
          car.root.position.x = px - Math.sign(car.vx || car.dir) * 130;
          car.root.position.z = pz + car.lane;
        } else {
          car.root.position.z = pz - Math.sign(car.vz || car.dir) * 130;
          car.root.position.x = px + car.lane;
        }
      }
      car.wheels.forEach((wheel) => { wheel.rotation.x -= car.speed * dt / .34; });
    });
  }

  resolvePlayerCollision(state) {
    const playerForward = { x: Math.sin(state.yaw), z: Math.cos(state.yaw) };
    const playerRight = { x: Math.cos(state.yaw), z: -Math.sin(state.yaw) };
    const playerHalfLength = 2.28;
    const playerHalfWidth = .98;
    let nearest = null;

    for (const car of this.cars) {
      if (car.collisionCooldown > 0) continue;
      const yaw = car.root.rotation.y;
      const trafficForward = { x: Math.sin(yaw), z: Math.cos(yaw) };
      const trafficRight = { x: Math.cos(yaw), z: -Math.sin(yaw) };
      const dx = state.x - car.root.position.x;
      const dz = state.z - car.root.position.z;
      const axes = [playerForward, playerRight, trafficForward, trafficRight];
      let minimumOverlap = Infinity;
      let collisionNormal = null;
      let separated = false;

      for (const axis of axes) {
        const playerRadius =
          playerHalfLength * Math.abs(playerForward.x * axis.x + playerForward.z * axis.z) +
          playerHalfWidth * Math.abs(playerRight.x * axis.x + playerRight.z * axis.z);
        const trafficRadius =
          car.halfLength * Math.abs(trafficForward.x * axis.x + trafficForward.z * axis.z) +
          car.halfWidth * Math.abs(trafficRight.x * axis.x + trafficRight.z * axis.z);
        const signedDistance = dx * axis.x + dz * axis.z;
        const overlap = playerRadius + trafficRadius - Math.abs(signedDistance);
        if (overlap <= 0) { separated = true; break; }
        if (overlap < minimumOverlap) {
          minimumOverlap = overlap;
          const sign = signedDistance >= 0 ? 1 : -1;
          collisionNormal = { x: axis.x * sign, z: axis.z * sign };
        }
      }
      if (separated || !collisionNormal) continue;

      const nx = collisionNormal.x, nz = collisionNormal.z;
      // Separate the bodies before the next fixed physics step, preventing them
      // from remaining interpenetrated and generating a stream of duplicate hits.
      const separation = minimumOverlap + .025;
      state.x += nx * separation * .82;
      state.z += nz * separation * .82;
      car.root.position.x -= nx * separation * .18;
      car.root.position.z -= nz * separation * .18;

      const relativeX = state.vx - car.vx;
      const relativeZ = state.vz - car.vz;
      const closingSpeed = -(relativeX * nx + relativeZ * nz);
      const impactSpeed = Math.max(0, closingSpeed);
      if (closingSpeed > .05) {
        const restitution = .16;
        const playerMass = Math.max(500, state.mass || 1320);
        const trafficMass = Math.max(180, car.mass || 1420);
        const impulse = (1 + restitution) * closingSpeed / (1 / playerMass + 1 / trafficMass);
        state.vx += nx * impulse / playerMass;
        state.vz += nz * impulse / playerMass;
        car.vx -= nx * impulse / trafficMass;
        car.vz -= nz * impulse / trafficMass;
      }

      car.collisionCooldown = .42;
      car.turnTimer = 1.8;
      const event = {
        x: state.x - nx * .9,
        z: state.z - nz * .9,
        nx, nz,
        impactSpeed,
        otherKind: car.kind || 'car',
        sequence: 0,
      };
      if (!nearest || event.impactSpeed > nearest.impactSpeed) nearest = event;
    }
    return nearest;
  }

  dispose() {
    this.disposed = true;
    this.cars.forEach((car) => {
      this.scene.remove(car.root);
      car.ownMaterials.forEach((material) => material.dispose());
      car.ownGeometries.forEach((geometry) => geometry.dispose());
    });
    this.cars.length = 0;
    this.ownedTemplates.forEach(disposeAssetRoot);
    this.ownedTemplates.length = 0;
    this.templates.length = 0;
  }
}
