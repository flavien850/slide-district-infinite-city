import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { seeded } from '../utils/math.js';
import { loadGLTFWithStatus } from '../core/AssetLoading.js';
import { loadDiagnostics } from '../core/LoadDiagnostics.js';

const bodyGeo = new RoundedBoxGeometry(1.82, .58, 4.0, 4, .12);
const cabinGeo = new RoundedBoxGeometry(1.48, .66, 1.9, 4, .12);
const wheelGeo = new THREE.CylinderGeometry(.36, .36, .25, 20);
const tireMat = new THREE.MeshStandardMaterial({ color: 0x101214, roughness: .97 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x1d3443, metalness: .5, roughness: .12, clearcoat: 1 });
const MODEL_URLS = [
  { kind: 'car', length: 4.25, local: `${import.meta.env.BASE_URL}assets/models/sport-hatch.glb`, remote: 'https://cdn.3dassets.dev/assets/32494/v1/model.glb' },
  { kind: 'car', length: 4.25, local: `${import.meta.env.BASE_URL}assets/models/premium-sedan.glb`, remote: 'https://cdn.3dassets.dev/assets/32492/v1/model.glb' },
  { kind: 'car', length: 4.25, local: `${import.meta.env.BASE_URL}assets/models/gt-coupe.glb`, remote: 'https://cdn.3dassets.dev/assets/32488/v1/model.glb' },
  { kind: 'car', length: 4.25, local: `${import.meta.env.BASE_URL}assets/models/sport-sedan.glb`, remote: 'https://cdn.3dassets.dev/assets/32514/v1/model.glb' },
  { kind: 'car', length: 4.25, local: `${import.meta.env.BASE_URL}assets/models/coupe-suv.glb`, remote: 'https://cdn.3dassets.dev/assets/32518/v1/model.glb' },
  { kind: 'car', length: 4.25, local: `${import.meta.env.BASE_URL}assets/models/convertible.glb`, remote: 'https://cdn.3dassets.dev/assets/32491/v1/model.glb' },
  { kind: 'bus', length: 7.65, local: `${import.meta.env.BASE_URL}assets/models/city-transit-bus.glb`, remote: 'https://cdn.3dassets.dev/assets/20030/v1/model.glb' },
  { kind: 'taxi', length: 4.82, local: `${import.meta.env.BASE_URL}assets/models/yellow-taxi-cab.glb`, remote: 'https://cdn.3dassets.dev/assets/32522/v1/model.glb' },
  { kind: 'van', length: 5.39, local: `${import.meta.env.BASE_URL}assets/models/electric-delivery-van.glb`, remote: 'https://cdn.3dassets.dev/assets/32525/v1/model.glb' },
  { kind: 'motorcycle', length: 2.30, local: `${import.meta.env.BASE_URL}assets/models/blue-sport-bike.glb`, remote: 'https://cdn.3dassets.dev/assets/18683/v1/model.glb' },
  { kind: 'bus', length: 11.14, local: `${import.meta.env.BASE_URL}assets/models/double-decker-bus.glb`, remote: 'https://cdn.3dassets.dev/assets/34196/v1/model.glb' },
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
  constructor(scene, quality, diagnostics = loadDiagnostics) {
    this.scene = scene;
    this.diagnostics = diagnostics;
    this.max = quality.traffic;
    this.qualityName = quality.name;
    this.cars = [];
    this.disposed = false;
    this.loader = new GLTFLoader();
    // Traffic uses its own templates: never borrow the player's model, which may
    // be replaced in the garage while traffic objects are still alive.
    this.templates = [];
    this.ownedTemplates = [];
    this.spawn(0, 0);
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
      validModels.forEach(disposeAssetRoot);
      return;
    }
    this.ownedTemplates.push(...validModels.map(item => item.scene));
    this.templates = [...validModels];
    this.cars.forEach((car, index) => this.applyTemplate(car, index));
    if (validModels.length) this.diagnostics.done('traffic-models', 'Voitures de circulation 3D', `${validModels.length}/${selectedModels.length} modèles 3D chargés (voitures, bus, taxi, fourgon et moto selon la qualité).`);
    else this.diagnostics.fallback('traffic-models', 'Voitures de circulation 3D', 'Les modèles externes ne répondent pas ; les véhicules légers restent actifs.');
  }

  createFallbackVisual(color) {
    const visual = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({ color, metalness: .65, roughness: .3, clearcoat: .75 });
    const body = new THREE.Mesh(bodyGeo, paint); body.position.y = .78; body.castShadow = true; visual.add(body);
    const cabin = new THREE.Mesh(cabinGeo, glassMat); cabin.position.set(0, 1.35, -.1); visual.add(cabin);
    const wheels = [];
    for (const x of [-.92, .92]) for (const z of [-1.25, 1.25]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat); wheel.rotation.z = Math.PI / 2; wheel.position.set(x, .4, z); visual.add(wheel); wheels.push(wheel);
    }
    return { visual, ownedMaterial: paint, imported: false, wheels };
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
    car.wheels = [];
    visual.traverse((object) => { if (/wheel|tyre|tire/i.test(object.name)) car.wheels.push(object); });
  }

  spawn(px, pz) {
    const rand = seeded(912831);
    for (let i = 0; i < this.max; i++) {
      const root = new THREE.Group();
      const color = [0x1b2b39, 0x69757c, 0x9b2e2b, 0xc0c1bd, 0x303c49, 0x85694d][i % 6];
      const fallback = this.createFallbackVisual(color);
      root.add(fallback.visual);
      const ownMaterials = [fallback.ownedMaterial];
      const ownGeometries = [];
      const headMat = new THREE.MeshBasicMaterial({ color: 0xddeeff });
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xf21e1a });
      ownMaterials.push(headMat, tailMat);
      for (const side of [-1, 1]) {
        const frontGeo = new THREE.BoxGeometry(.24, .07, .04);
        const front = new THREE.Mesh(frontGeo, headMat);
        front.position.set(side * .55, .76, 2.0); root.add(front);
        const rearGeo = new THREE.BoxGeometry(.27, .08, .04);
        const rear = new THREE.Mesh(rearGeo, tailMat);
        rear.position.set(side * .58, .78, -2); root.add(rear);
        ownGeometries.push(frontGeo, rearGeo);
      }
      const axis = rand() > .5 ? 'x' : 'z', dir = rand() > .5 ? 1 : -1;
      const lane = (i % 2 ? 1 : -1) * 5.5;
      const offset = (i + 1) * 29 * (i % 2 ? 1 : -1);
      root.position.set(axis === 'x' ? px + offset : px + lane, 0, axis === 'z' ? pz + offset : pz + lane);
      root.rotation.y = axis === 'x' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (dir > 0 ? 0 : Math.PI);
      this.scene.add(root);
      const car = { root, visual: fallback.visual, imported: false, wheels: fallback.wheels, axis, dir, lane, speed: 8 + rand() * 12, turnTimer: rand() * 8, ownMaterials, ownGeometries };
      this.cars.push(car);
      if (this.templates.length) this.applyTemplate(car, i);
    }
  }

  update(dt, px, pz) {
    this.cars.forEach((car) => {
      car.turnTimer -= dt;
      if (car.axis === 'x') car.root.position.x += car.dir * car.speed * dt;
      else car.root.position.z += car.dir * car.speed * dt;
      if (Math.abs(car.root.position.x - px) > 155 || Math.abs(car.root.position.z - pz) > 155) {
        if (car.axis === 'x') { car.root.position.x = px - car.dir * 130; car.root.position.z = pz + car.lane; }
        else { car.root.position.z = pz - car.dir * 130; car.root.position.x = px + car.lane; }
      }
      if (car.turnTimer < 0 && Math.random() < .002) { car.dir *= -1; car.root.rotation.y += Math.PI; car.turnTimer = 5; }
      car.wheels.forEach((wheel) => { wheel.rotation.x -= car.speed * dt / .34; });
    });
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
