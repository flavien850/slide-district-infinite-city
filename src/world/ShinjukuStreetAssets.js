import * as THREE from 'three';
import { createGLTFModelLoader } from '../core/GLTFModelLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadGLTFWithStatus } from '../core/AssetLoading.js';
import { loadDiagnostics } from '../core/LoadDiagnostics.js';

const MODEL_BASE = import.meta.env.BASE_URL + 'assets/models/';
const ASSETS = [
  { key: 'tree', file: 'cherry-tree.glb', label: 'Sakura japonais haute définition' },
  { key: 'vending', file: 'drink-vending-machine.glb', label: 'Distributeur japonais détaillé' },
  { key: 'lamp', file: 'modern-led-street-light.glb', label: 'Lampadaire urbain détaillé' },
  { key: 'bench', file: 'slatted-park-bench.glb', label: 'Banc urbain bois et acier' },
  { key: 'shelter', file: 'platform-shelter.glb', label: 'Abribus vitré' },
  { key: 'recycling', file: 'recycling-station.glb', label: 'Station de tri japonaise' },
  { key: 'car', file: 'realistic-black-car.glb', label: 'Berline stationnée haute définition' },
  { key: 'bookshop', file: 'japanese-bookshop.glb', label: 'Vitrine commerciale japonaise' },
  { key: 'alley', file: 'izakaya-alley.glb', label: 'Ruelle Izakaya et ramen' },
  { key: 'school', file: 'japanese-school-street.glb', label: 'Immeuble japonais étroit avec escalier extérieur' },
  { key: 'apartment', file: 'apartment-block.glb', label: 'Grand immeuble résidentiel à façades éclairées' },
  { key: 'shopFacade', file: 'tokyo-shop-facade.glb', label: 'Façade commerciale urbaine lumineuse' },
  { key: 'ac', file: 'japanese-ac-unit.glb', label: 'Climatiseurs extérieurs japonais' },
];

function disposeSceneGeometry(root) {
  const geometries = new Set();
  root?.traverse((object) => { if (object.isMesh && object.geometry) geometries.add(object.geometry); });
  geometries.forEach((geometry) => geometry.dispose());
}

function disposeWholeScene(root) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  root?.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!material) continue;
      materials.add(material);
      for (const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap']) if (material[key]) textures.add(material[key]);
    }
  });
  geometries.forEach((item) => item.dispose());
  textures.forEach((item) => item.dispose());
  materials.forEach((item) => item.dispose());
}

function mergeStaticScene(root) {
  root.updateMatrixWorld(true);
  const inverseRoot = root.matrixWorld.clone().invert();
  const batches = new Map();
  root.traverse((object) => {
    if (!object.isMesh || object.isSkinnedMesh || !object.geometry || Array.isArray(object.material) || !object.material) return;
    const geometry = object.geometry.clone();
    geometry.applyMatrix4(inverseRoot.clone().multiply(object.matrixWorld));
    const signature = Object.entries(geometry.attributes).sort(([a],[b]) => a.localeCompare(b))
      .map(([name, attribute]) => name + ':' + attribute.itemSize + ':' + attribute.normalized).join('|') + '|index:' + Boolean(geometry.index);
    const key = object.material.uuid + '::' + signature;
    if (!batches.has(key)) batches.set(key, { material: object.material, geometries: [] });
    batches.get(key).geometries.push(geometry);
  });
  const mergedRoot = new THREE.Group();
  mergedRoot.name = 'merged-static-glb';
  for (const batch of batches.values()) {
    const merged = batch.geometries.length === 1 ? batch.geometries[0] : mergeGeometries(batch.geometries, false);
    if (merged) {
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, batch.material);
      mesh.castShadow = true; mesh.receiveShadow = true;
      mergedRoot.add(mesh);
    } else {
      batch.geometries.forEach((geometry) => {
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, batch.material);
        mesh.castShadow = true; mesh.receiveShadow = true;
        mergedRoot.add(mesh);
      });
    }
  }
  return mergedRoot;
}

export class ShinjukuStreetAssets {
  constructor(scene, anchor = {}, { onReady = null, renderer } = {}) {
    this.scene = scene;
    this.anchor = {
      x: Number.isFinite(anchor.x) ? anchor.x : 0,
      y: Number.isFinite(anchor.y) ? anchor.y : 0,
      z: Number.isFinite(anchor.z) ? anchor.z : 0,
      yaw: Number.isFinite(anchor.yaw) ? anchor.yaw : 0,
    };
    this.onReady = typeof onReady === 'function' ? onReady : null;
    this.loader = createGLTFModelLoader(renderer);
    this.models = new Map();
    this.disposed = false;
    this.hasVegetation = false;
    this.hasStreetFurniture = false;
    this.lightCount = 0;
    this.root = new THREE.Group();
    this.root.name = 'shinjuku-cc0-high-detail-street-life';
    this.root.position.set(this.anchor.x, this.anchor.y, this.anchor.z);
    this.root.rotation.y = this.anchor.yaw;
    this.scene.add(this.root);
    this.loadPromise = this.load();
  }

  async loadOne(asset) {
    const gltf = await loadGLTFWithStatus(this.loader, MODEL_BASE + asset.file, 'shinjuku-asset-' + asset.key, asset.label, {
      timeoutMs: 15000, onLateSuccess: (late) => disposeWholeScene(late.scene),
    });
    if (!gltf?.scene) return null;
    const merged = mergeStaticScene(gltf.scene);
    disposeSceneGeometry(gltf.scene);
    return merged.children.length ? merged : null;
  }

  async load() {
    loadDiagnostics.start('shinjuku-real-street-assets', 'Architecture japonaise et mobilier 3D', 'Chargement local des modèles CC0 détaillés, puis instanciation des objets répétés.');
    const loaded = [];
    for (let offset = 0; offset < ASSETS.length; offset += 2) {
      const batch = await Promise.all(ASSETS.slice(offset, offset + 2).map(async (asset) => [asset.key, await this.loadOne(asset)]));
      loaded.push(...batch);
      if (this.disposed) { loaded.forEach(([, model]) => { if (model) this.disposeWholeModel(model); }); return; }
      for (const [key, model] of batch) if (model) this.models.set(key, model);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }

    const tree = this.models.get('tree');
    if (tree) {
      const placements = [];
      // Keep cherry trees on the outer sidewalk edge, in front of the
      // building row. The former 20 m offset hid almost every canopy behind facades.
      for (let index = 0, distance = -108; distance <= 108; distance += 30, index++) {
        for (const side of [-1, 1]) placements.push({
          x: side * (14.4 + (index % 2) * .65), y: 0, z: distance,
          yaw: side * Math.PI * .5, scale: .94 + (index % 3) * .08,
        });
      }
      this.addInstances(tree, placements, 'shinjuku-sakura-trees');
      this.hasVegetation = true;
    }

    const lamp = this.models.get('lamp');
    if (lamp) {
      const placements = [];
      // Lamps sit beside the curb where their silhouettes and light pools are
      // actually visible from the driving camera.
      for (const distance of [-90, -54, -18, 18, 54, 90]) {
        for (const side of [-1, 1]) placements.push({
          x: side * 11.35, y: 0, z: distance,
          yaw: side * Math.PI * .5, scale: 1,
        });
      }
      this.addInstances(lamp, placements, 'shinjuku-real-street-lamps', true);
    }
    const vending = this.models.get('vending');
    if (vending) this.addInstances(vending, [
      { x: -13.1, y: 0, z: -64, yaw: Math.PI * .5, scale: 1 },
      { x: 13.1, y: 0, z: -8, yaw: -Math.PI * .5, scale: 1 },
      { x: -13.1, y: 0, z: 58, yaw: Math.PI * .5, scale: 1 },
      { x: 13.1, y: 0, z: 118, yaw: -Math.PI * .5, scale: 1 },
    ], 'shinjuku-drink-vending-machines');
    const bench = this.models.get('bench');
    if (bench) this.addInstances(bench, [
      { x: -14.2, y: 0, z: -70, yaw: Math.PI * .5, scale: 1 },
      { x: 14.2, y: 0, z: -10, yaw: -Math.PI * .5, scale: 1 },
      { x: -14.2, y: 0, z: 54, yaw: Math.PI * .5, scale: 1 },
      { x: 14.2, y: 0, z: 112, yaw: -Math.PI * .5, scale: 1 },
    ], 'shinjuku-detailed-benches');
    const recycling = this.models.get('recycling');
    if (recycling) this.addInstances(recycling, [
      { x: 13.4, y: 0, z: -76, yaw: -Math.PI * .5, scale: 1 },
      { x: -13.4, y: 0, z: -8, yaw: Math.PI * .5, scale: 1 },
      { x: 13.4, y: 0, z: 62, yaw: -Math.PI * .5, scale: 1 },
      { x: -13.4, y: 0, z: 120, yaw: Math.PI * .5, scale: 1 },
    ], 'shinjuku-recycling-stations');
    const shelter = this.models.get('shelter');
    if (shelter) this.addInstances(shelter, [
      { x: 14.45, y: 0, z: -104, yaw: -Math.PI * .5, scale: 1 },
      { x: -14.45, y: 0, z: 104, yaw: Math.PI * .5, scale: 1 },
    ], 'shinjuku-glass-bus-shelters');
    const car = this.models.get('car');
    if (car) this.addInstances(car, [
      { x: -11.2, y: 0, z: -78, yaw: 0, scale: 1 },
      { x: 11.2, y: 0, z: -14, yaw: Math.PI, scale: 1 },
      { x: -11.2, y: 0, z: 54, yaw: 0, scale: 1 },
      { x: 11.2, y: 0, z: 116, yaw: Math.PI, scale: 1 },
    ], 'shinjuku-parked-detailed-cars', true);
    const bookshop = this.models.get('bookshop');
    if (bookshop) {
      this.addScene(bookshop, { x: -17.5, y: 0, z: -76, yaw: Math.PI * .5, scale: 1 }, 'shinjuku-bookshop-facade-west-a');
      this.addScene(bookshop, { x: 17.5, y: 0, z: -4, yaw: -Math.PI * .5, scale: 1 }, 'shinjuku-bookshop-facade-east');
      this.addScene(bookshop, { x: -17.5, y: 0, z: 88, yaw: Math.PI * .5, scale: 1 }, 'shinjuku-bookshop-facade-west-b');
    }
    const alley = this.models.get('alley');
    if (alley) {
      this.addScene(alley, { x: -22.5, y: 0, z: 76, yaw: -Math.PI * .5, scale: 1 }, 'shinjuku-izakaya-night-alley-west');
      this.addScene(alley, { x: 22.5, y: 0, z: -78, yaw: Math.PI * .5, scale: 1 }, 'shinjuku-izakaya-night-alley-east');
    }
    const school = this.models.get('school');
    if (school) this.addScene(school, { x: 23, y: 0, z: 126, yaw: Math.PI * .5, scale: 1 }, 'shinjuku-japanese-city-landmark');
    const apartment = this.models.get('apartment');
    if (apartment) {
      this.addScene(apartment, { x: -24, y: 0, z: -104, yaw: Math.PI * .5, scale: .82 }, 'shinjuku-lit-residential-tower-west');
      this.addScene(apartment, { x: 24, y: 0, z: 30, yaw: -Math.PI * .5, scale: .82 }, 'shinjuku-lit-residential-tower-east');
    }
    const shopFacade = this.models.get('shopFacade');
    if (shopFacade) {
      this.addScene(shopFacade, { x: -18.5, y: 0, z: -34, yaw: Math.PI * .5, scale: 1 }, 'shinjuku-neon-shop-facade-west');
      this.addScene(shopFacade, { x: 18.5, y: 0, z: 48, yaw: -Math.PI * .5, scale: 1 }, 'shinjuku-neon-shop-facade-east-a');
      this.addScene(shopFacade, { x: -18.5, y: 0, z: 116, yaw: Math.PI * .5, scale: 1 }, 'shinjuku-neon-shop-facade-west-b');
    }
    const ac = this.models.get('ac');
    if (ac) this.addInstances(ac, [
      { x: -18.2, y: 0, z: -18, yaw: Math.PI * .5, scale: 1 },
      { x: -18.2, y: 0, z: 54, yaw: Math.PI * .5, scale: 1 },
      { x: 18.2, y: 0, z: -88, yaw: -Math.PI * .5, scale: 1 },
      { x: 18.2, y: 0, z: 112, yaw: -Math.PI * .5, scale: 1 },
    ], 'shinjuku-wall-mounted-air-conditioners');

    this.addRoadMarkings();
    this.addStreetIllumination();
    const propCount = ['lamp','vending','bench','recycling','shelter','car','bookshop','alley','school','apartment','shopFacade','ac'].filter((key) => this.models.has(key)).length;
    this.hasStreetFurniture = propCount >= 4;
    const count = this.models.size;
    if (count) loadDiagnostics.done('shinjuku-real-street-assets', 'Vie urbaine 3D · Shinjuku', count + '/' + ASSETS.length + ' modèles CC0 chargés ; scènes japonaises fusionnées par matériau, arbres et mobilier instanciés.');
    else loadDiagnostics.fallback('shinjuku-real-street-assets', 'Vie urbaine 3D · Shinjuku', 'Les modèles détaillés sont indisponibles ; le mobilier procédural de secours reste actif.');
    this.onReady?.({ vegetation: this.hasVegetation, streetFurniture: this.hasStreetFurniture, count });
  }

  addScene(source, transform, name) {
    const clone = source.clone(true);
    clone.name = name;
    clone.position.set(transform.x, transform.y, transform.z);
    clone.rotation.y = transform.yaw ?? 0;
    clone.scale.setScalar(transform.scale ?? 1);
    clone.traverse((object) => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; object.frustumCulled = true; } });
    this.root.add(clone);
  }

  addInstances(source, placements, name, castShadow = false) {
    const group = new THREE.Group();
    group.name = name;
    const dummy = new THREE.Object3D();
    for (const part of source.children) {
      if (!part.isMesh) continue;
      const instances = new THREE.InstancedMesh(part.geometry, part.material, placements.length);
      instances.name = name + '-material-' + (part.material?.name || 'surface');
      instances.castShadow = castShadow; instances.receiveShadow = true; instances.frustumCulled = true;
      placements.forEach((placement, index) => {
        dummy.position.set(placement.x, placement.y, placement.z);
        dummy.rotation.set(0, placement.yaw ?? 0, 0);
        dummy.scale.setScalar(placement.scale ?? 1);
        dummy.updateMatrix();
        instances.setMatrixAt(index, dummy.matrix);
      });
      instances.instanceMatrix.needsUpdate = true;
      instances.computeBoundingSphere();
      group.add(instances);
    }
    this.root.add(group);
  }

  addStreetIllumination() {
    const group = new THREE.Group();
    group.name = 'shinjuku-warm-practical-street-lighting';
    const glowMaterial = new THREE.MeshBasicMaterial({ color: 0xffe1b8, toneMapped: false });
    const glowGeometry = new THREE.SphereGeometry(0.13, 10, 8);
    const distances = [-62, 0, 62];
    for (const distance of distances) {
      for (const side of [-1, 1]) {
        const light = new THREE.PointLight(0xffd4a3, 118, 44, 2);
        light.name = 'shinjuku-street-light-pool-' + side + '-' + distance;
        light.position.set(side * 11.35, 5.95, distance);
        light.castShadow = false;
        group.add(light);
        const emitter = new THREE.Mesh(glowGeometry, glowMaterial);
        emitter.name = 'shinjuku-street-lamp-emitter-' + side + '-' + distance;
        emitter.position.copy(light.position);
        group.add(emitter);
      }
    }
    this.root.add(group);
    this.lightCount = distances.length * 2;
  }

  addRoadMarkings() {
    const white = new THREE.MeshStandardMaterial({ color: 0xd7d8d2, roughness: .94, metalness: 0 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x3e4548, metalness: .56, roughness: .72 });
    const manhole = new THREE.MeshStandardMaterial({ color: 0x62686b, metalness: .66, roughness: .7 });
    const dummy = new THREE.Object3D();
    const dashGeometry = new THREE.PlaneGeometry(.14, 2.35); dashGeometry.rotateX(-Math.PI * .5);
    const dashes = new THREE.InstancedMesh(dashGeometry, white, 31);
    for (let i = 0; i < 31; i++) { dummy.position.set(0, .115, -116 + i * 7.7); dummy.updateMatrix(); dashes.setMatrixAt(i, dummy.matrix); }
    dashes.instanceMatrix.needsUpdate = true; dashes.computeBoundingSphere(); dashes.name = 'shinjuku-reflective-center-lane-markings'; this.root.add(dashes);
    const edgeGeometry = new THREE.PlaneGeometry(.12, 228); edgeGeometry.rotateX(-Math.PI * .5);
    for (const x of [-8.05, 8.05]) { const edge = new THREE.Mesh(edgeGeometry, white); edge.position.set(x, .105, 0); edge.name = 'shinjuku-road-edge-line'; this.root.add(edge); }
    const crosswalkGeometry = new THREE.PlaneGeometry(1, .42); crosswalkGeometry.rotateX(-Math.PI * .5);
    const crosswalk = new THREE.InstancedMesh(crosswalkGeometry, white, 9);
    for (let i = 0; i < 9; i++) { dummy.position.set(-7.2 + i * 1.8, .12, 132); dummy.updateMatrix(); crosswalk.setMatrixAt(i, dummy.matrix); }
    crosswalk.instanceMatrix.needsUpdate = true; crosswalk.computeBoundingSphere(); crosswalk.name = 'shinjuku-zebra-crossing'; this.root.add(crosswalk);
    const drainGeometry = new THREE.BoxGeometry(.78, .025, .24);
    const drains = new THREE.InstancedMesh(drainGeometry, darkMetal, 12);
    for (let i = 0; i < 12; i++) { dummy.position.set(i % 2 ? 8.35 : -8.35, .105, -112 + Math.floor(i / 2) * 38); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); drains.setMatrixAt(i, dummy.matrix); }
    drains.instanceMatrix.needsUpdate = true; drains.computeBoundingSphere(); drains.name = 'shinjuku-road-drain-grates'; this.root.add(drains);
    const manholeGeometry = new THREE.CylinderGeometry(.42, .42, .035, 28);
    const manholes = new THREE.InstancedMesh(manholeGeometry, manhole, 3);
    [-78, 20, 112].forEach((z, index) => { dummy.position.set(index === 1 ? 5.6 : -5.8, .12, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); manholes.setMatrixAt(index, dummy.matrix); });
    manholes.instanceMatrix.needsUpdate = true; manholes.computeBoundingSphere(); manholes.name = 'shinjuku-road-manhole-covers'; this.root.add(manholes);
  }

  disposeWholeModel(root) {
    const geometry = new Set(), materials = new Set(), textures = new Set();
    root?.traverse((object) => {
      if (object.geometry) geometry.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (!material) continue; materials.add(material);
        for (const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap']) if (material[key]) textures.add(material[key]);
      }
    });
    geometry.forEach((item) => item.dispose()); textures.forEach((item) => item.dispose()); materials.forEach((item) => item.dispose());
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.root);
    const geometry = new Set(), materials = new Set(), textures = new Set();
    const collect = (root) => root?.traverse((object) => {
      if (object.geometry) geometry.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (!material) continue; materials.add(material);
        for (const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap']) if (material[key]) textures.add(material[key]);
      }
    });
    this.models.forEach(collect); collect(this.root);
    geometry.forEach((item) => item.dispose()); textures.forEach((item) => item.dispose()); materials.forEach((item) => item.dispose());
    this.models.clear(); this.root.clear();
  }
}
