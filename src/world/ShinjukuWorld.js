import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { TilesRenderer } from '3d-tiles-renderer/three';
import { GLTFExtensionsPlugin, ReorientationPlugin } from '3d-tiles-renderer/three/plugins';
import { loadDiagnostics } from '../core/LoadDiagnostics.js';
import { getSharedKTX2Loader } from '../core/GLTFModelLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createPBRTextures } from './PBRTextures.js';
import { PedestrianSystem } from './PedestrianSystem.js';
import { ShinjukuStreetAssets } from './ShinjukuStreetAssets.js';

// Shinjuku-ku, Tokyo: national 3D city model (Project PLATEAU (MLIT), Shinjuku-ku 2025. Attribution: Project PLATEAU / Ministry of Land, Infrastructure, Transport and Tourism (MLIT).
// Coordinates are converted to a local, Y-up frame around Nishi-Shinjuku.
export const SHINJUKU_ORIGIN = Object.freeze({
  latitude: 35.6895,
  longitude: 139.6917,
  ellipsoidHeight: 37,
});

export const PLAYABLE_HALF_EXTENT = 2700; // 5.4 km square; no infinite procedural chunks.

export const SHINJUKU_TILESETS = Object.freeze({
  buildings: 'https://api.plateauview.mlit.go.jp/datacatalog/3dtiles/13104-bldg-lod2-latest/tileset.json',
  roads: 'https://api.plateauview.mlit.go.jp/datacatalog/3dtiles/13104-tran-lod3-latest/tileset.json',
  vegetation: 'https://api.plateauview.mlit.go.jp/datacatalog/3dtiles/13104-veg-lod3-latest/tileset.json',
  streetFurniture: 'https://api.plateauview.mlit.go.jp/datacatalog/3dtiles/13104-frn-lod3-latest/tileset.json',
});

const REQUIRED_LAYERS = ['buildings', 'roads'];
const OPTIONAL_LAYERS = ['vegetation', 'streetFurniture'];
const radians = (degrees) => degrees * Math.PI / 180;
const EARTH_CIRCUMFERENCE = 40075016.68557849;
const ORTHO_ZOOM = 18;
const ORTHO_RADIUS = 2;
const waitFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

function layerLabel(id) {
  return ({
    buildings: 'Bâtiments réels · LOD2',
    roads: 'Routes réelles · LOD3',
    vegetation: 'Végétation urbaine · LOD3',
    streetFurniture: 'Mobilier urbain · LOD3',
  })[id] ?? id;
}

export class ShinjukuWorld {
  constructor(scene, { camera, renderer, quality, diagnostics = loadDiagnostics, onRealWorldReady = null } = {}) {
    if (!scene || !camera || !renderer) {
      throw new Error('ShinjukuWorld attend la scène Three.js, la caméra et le renderer.');
    }
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.quality = quality;
    this.diagnostics = diagnostics;
    this.onRealWorldReady = typeof onRealWorldReady === 'function' ? onRealWorldReady : null;
    this.lastRoadSearchAt = -Infinity;
    this.tileUpdateAccumulator = 0;
    this.streetLifeAccumulator = 0;
    this.disposed = false;
    this.ready = false;
    this.realDataReady = false;
    this.usingFallback = false;
    this.fallbackGroup = null;
    this.fallbackRoadMaterial = null;
    this.fallbackColliders = [];
    this.nightDressingGroup = null;
    this.nightDressingColliders = [];
    this.realDataReadyAt = 0;
    this.readySince = 0;
    this.proceduralVegetationGroup = null;
    this.proceduralFurnitureGroup = null;
    this.pedestrians = null;
    this.streetAssets = null;
    this.streetLifeStarted = false;
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(import.meta.env.BASE_URL + 'draco/gltf/');
    this.dracoLoader.preload();
    this.layers = new Map();
    this.loadedModels = { buildings: 0, roads: 0, vegetation: 0, streetFurniture: 0 };
    this.failedLayers = new Map();
    // PLATEAU Tokyo 23 wards aerial orthophotos, 2023. 5x5 viewport cache
    // at z18 (~0.5 m/px) follows the car instead of downloading a city-sized atlas.
    this.orthoZoom = ORTHO_ZOOM;
    this.orthoRadius = ORTHO_RADIUS;
    this.orthoTiles = new Map();
    this.orthoGroundY = -0.82;
    this.orthoPending = new Set();
    this.orthoDesired = new Set();
    this.orthoFailed = false;
    this.orthoCenterKey = '';
    this.orthoLoader = new THREE.TextureLoader();
    this.orthoLoader.setCrossOrigin('anonymous');
    this.orthoLatitudeScale = Math.cos(radians(SHINJUKU_ORIGIN.latitude));
    this.orthoTileSize = (EARTH_CIRCUMFERENCE / (2 ** this.orthoZoom)) * this.orthoLatitudeScale;
    this.orthoGeometry = new THREE.PlaneGeometry(this.orthoTileSize, this.orthoTileSize);
    this.orthoGroup = new THREE.Group();
    this.orthoGroup.name = 'plateau-tokyo-2023-aerial-ground-imagery';
    this.scene.add(this.orthoGroup);
    this.orthoOriginX = SHINJUKU_ORIGIN.longitude / 360 * EARTH_CIRCUMFERENCE;
    this.orthoOriginNorth = Math.log(Math.tan(Math.PI / 4 + radians(SHINJUKU_ORIGIN.latitude) / 2)) * (EARTH_CIRCUMFERENCE / (2 * Math.PI));
    this.chunks = new Map();
    this.spawnPoint = { x: 0, z: 0, yaw: 0 };
    this.collisionSequence = 0;
    this.collisionCooldown = 0;
    this.roadWetness = 0;
    this.roadMaterialBaselines = new WeakMap();
    this.roadPBRTextures = createPBRTextures('asphalt', [8, 8], 256);
    this.roadPBRMaterialCount = 0;
    this.roadPBRDirty = true;
    this.fallbackPBRTextures = null;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.firstHitOnly = true;
    this.intersections = [];
    this.boundaryLine = this.createBoundary();
    this.scene.add(this.boundaryLine);
    this.camera.far = Math.max(this.camera.far, 6200);
    this.camera.updateProjectionMatrix();
    this.createTileLayers();
  }

  createBoundary() {
    const h = PLAYABLE_HALF_EXTENT;
    const points = [
      new THREE.Vector3(-h, 0.16, -h),
      new THREE.Vector3(h, 0.16, -h),
      new THREE.Vector3(h, 0.16, h),
      new THREE.Vector3(-h, 0.16, h),
      new THREE.Vector3(-h, 0.16, -h),
    ];
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({
      color: 0xffb56b,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const line = new THREE.Line(geometry, material);
    line.name = 'shinjuku-real-world-play-boundary';
    line.frustumCulled = false;
    return line;
  }

  createTileLayers() {
    const origin = {
      lat: radians(SHINJUKU_ORIGIN.latitude),
      lon: radians(SHINJUKU_ORIGIN.longitude),
      height: SHINJUKU_ORIGIN.ellipsoidHeight,
      recenter: true,
      azimuth: 0,
    };
    for (const [id, url] of Object.entries(SHINJUKU_TILESETS)) {
      const required = REQUIRED_LAYERS.includes(id);
      const label = layerLabel(id);
      this.diagnostics.start('shinjuku-' + id, label, 'Connexion au catalogue officiel PLATEAU · ' + (required ? 'couche indispensable' : 'détail complémentaire') + '.');
      try {
        const tiles = new TilesRenderer(url);
        // PLATEAU's B3DM tiles contain Draco-compressed glTF geometry.
        // One decoder is shared by the city's four streamed layers.
        tiles.registerPlugin(new GLTFExtensionsPlugin({
          dracoLoader: this.dracoLoader,
          ktxLoader: getSharedKTX2Loader(this.renderer),
          meshoptDecoder: MeshoptDecoder,
          autoDispose: false,
        }));
        tiles.registerPlugin(new ReorientationPlugin(origin));
        tiles.setCamera(this.camera);
        tiles.setResolutionFromRenderer(this.camera, this.renderer);
        tiles.group.name = 'plateau-shinjuku-2025-' + id;
        this.scene.add(tiles.group);
        const layer = { id, url, tiles, required, models: 0, rootLoaded: false, lastError: null };
        tiles.addEventListener('load-root-tileset', () => {
          layer.rootLoaded = true;
          this.diagnostics.progress('shinjuku-' + id, label, 'Catalogue 3D reçu · chargement des géométries visibles…', 18);
        });
        tiles.addEventListener('load-model', () => {
          layer.models++;
          this.loadedModels[id] = layer.models;
          if (id === 'roads') {
            // TilesRenderer may emit load-model before attaching decoded meshes.
            // Defer PBR application until updateTiles() has advanced the renderer.
            this.roadPBRDirty = true;
            if (this.roadWetness > 0) this.applyRoadWetness(tiles.group);
          }
          this.diagnostics.progress('shinjuku-' + id, label, layer.models + ' modèle(s) 3D reçus.', Math.min(96, 24 + layer.models * 9));
          this.activateRealWorldIfReady();
        });
        tiles.addEventListener('load-error', (event) => {
          const message = event?.error?.message || event?.message || 'Échec de chargement d’une tuile 3D.';
          layer.lastError = message;
          this.failedLayers.set(id, message);
          this.diagnostics.fallback('shinjuku-' + id, label, message);
        });
        this.layers.set(id, layer);
      } catch (error) {
        const message = error?.message || String(error);
        this.failedLayers.set(id, message);
        this.diagnostics.fallback('shinjuku-' + id, label, message);
      }
    }
  }

  updateTiles() {
    if (this.disposed) return;
    this.camera.updateMatrixWorld(true);
    for (const layer of this.layers.values()) {
      try {
        layer.tiles.setResolutionFromRenderer(this.camera, this.renderer);
        layer.tiles.update();
        if (layer.id === 'roads' && this.roadPBRDirty) {
          const touched = this.applyRoadSurfacePBR(layer.tiles.group);
          if (touched > 0) this.roadPBRDirty = false;
        }
      } catch (error) {
        const message = error?.message || String(error);
        layer.lastError = message;
        this.failedLayers.set(layer.id, message);
        this.diagnostics.fallback('shinjuku-' + layer.id, layerLabel(layer.id), message);
      }
    }
    this.activateRealWorldIfReady();
    this.updateOrthophotos();
  }

  activateRealWorldIfReady() {
    if (this.realDataReady) return true;
    if (this.disposed || REQUIRED_LAYERS.some((id) => this.loadedModels[id] < 1)) return false;

    // A tileset may be present before its road meshes can be raycasted. Do not
    // remove the playable street until a real asphalt surface provides a valid spawn.
    const now = performance.now();
    if (now - this.lastRoadSearchAt < 900) return false;
    this.lastRoadSearchAt = now;
    const realSpawn = this.findNearestRoad();
    if (!realSpawn) return false;

    const previousSpawn = { ...(this.spawnPoint ?? { x: 0, z: 0, yaw: 0 }) };
    const wasFallback = this.usingFallback || Boolean(this.fallbackGroup);
    // Keep the visual density consistent even on a very fast PLATEAU response:
    // create the authored local district dressing before its road is discarded.
    if (!this.fallbackGroup && !this.nightDressingGroup) this.createFallbackStartStreet();
    this.spawnPoint = realSpawn;
    this.orthoGroundY = (Number.isFinite(realSpawn.y) ? realSpawn.y : 0) - 0.32;
    for (const entry of this.orthoTiles.values()) entry.mesh.position.y = this.orthoGroundY;
    this.realDataReady = true;
    this.realDataReadyAt = now;
    this.readySince = now;
    this.reanchorStreetLife(realSpawn);
    this.usingFallback = false;
    this.ready = true;
    this.chunks.set('shinjuku-2025-real-tiles', true);
    // Keep the locally authored Japanese street dressing around the true road
    // spawn. PLATEAU provides accurate buildings/roads, but the first visible
    // tileset window can be sparse; removing every fallback prop made the
    // supposedly real city look like an empty white test map.
    if (this.fallbackGroup) this.promoteFallbackStreetToNightDressing(realSpawn);
    this.diagnostics.done('shinjuku-startup', 'Ville réelle · Shinjuku', 'Voirie et bâtiments officiels chargés ; décor nocturne local conservé autour de la chaussée réelle.');
    this.diagnostics.done('shinjuku-buildings', layerLabel('buildings'), this.loadedModels.buildings + ' modèles 3D chargés.');
    this.diagnostics.done('shinjuku-roads', layerLabel('roads'), this.loadedModels.roads + ' modèles 3D chargés.');

    if (wasFallback && this.onRealWorldReady) {
      try {
        this.onRealWorldReady({ ...realSpawn }, previousSpawn);
      } catch (error) {
        this.diagnostics.fallback('shinjuku-spawn-sync', 'Départ sur la chaussée réelle', error?.message || String(error));
      }
    }
    return true;
  }

  updateOrthophotos() {
    if (this.disposed || !this.orthoGroup) return;
    const n = 2 ** this.orthoZoom;
    // ReorientationPlugin uses local X west and local Z north.
    const mercatorX = this.orthoOriginX - this.camera.position.x / this.orthoLatitudeScale;
    const northing = this.orthoOriginNorth + this.camera.position.z / this.orthoLatitudeScale;
    const centerX = Math.floor((mercatorX / EARTH_CIRCUMFERENCE + 0.5) * n);
    const centerY = Math.floor((0.5 - northing / EARTH_CIRCUMFERENCE) * n);
    const centerKey = `${centerX}/${centerY}`;
    if (centerKey === this.orthoCenterKey) return;
    this.orthoCenterKey = centerKey;

    const desired = new Set();
    for (let dy = -this.orthoRadius; dy <= this.orthoRadius; dy++) {
      for (let dx = -this.orthoRadius; dx <= this.orthoRadius; dx++) {
        const tileX = centerX + dx;
        const tileY = centerY + dy;
        if (tileX < 0 || tileY < 0 || tileX >= n || tileY >= n) continue;
        const key = `${this.orthoZoom}/${tileX}/${tileY}`;
        desired.add(key);
      }
    }
    this.orthoDesired = desired;

    for (const [key, entry] of this.orthoTiles) {
      if (desired.has(key)) continue;
      this.orthoGroup.remove(entry.mesh);
      entry.material.map?.dispose();
      entry.material.dispose();
      this.orthoTiles.delete(key);
    }

    for (const key of desired) {
      if (this.orthoTiles.has(key) || this.orthoPending.has(key)) continue;
      this.loadOrthophotoTile(key);
    }
  }

  loadOrthophotoTile(key) {
    if (this.disposed || this.orthoPending.has(key)) return;
    const [zoomText, xText, yText] = key.split('/');
    const zoom = Number(zoomText);
    const tileX = Number(xText);
    const tileY = Number(yText);
    const n = 2 ** zoom;
    const projectedTileSize = EARTH_CIRCUMFERENCE / n;
    const mercatorX = ((tileX + 0.5) / n - 0.5) * EARTH_CIRCUMFERENCE;
    const northing = (0.5 - (tileY + 0.5) / n) * EARTH_CIRCUMFERENCE;
    const localX = -(mercatorX - this.orthoOriginX) * this.orthoLatitudeScale;
    const localZ = (northing - this.orthoOriginNorth) * this.orthoLatitudeScale;
    const url = `https://api.plateauview.mlit.go.jp/tiles/plateau-ortho-2023/${zoom}/${tileX}/${tileY}.png`;
    this.orthoPending.add(key);
    this.orthoLoader.load(url, (texture) => {
      this.orthoPending.delete(key);
      if (this.disposed || !this.orthoDesired.has(key)) {
        texture.dispose();
        return;
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      const material = new THREE.MeshBasicMaterial({
        color: 0xc9d0d2,
        map: texture,
        side: THREE.DoubleSide,
        depthWrite: true,
        toneMapped: true,
      });
      const mesh = new THREE.Mesh(this.orthoGeometry, material);
      mesh.name = `plateau-ortho-2023-${tileX}-${tileY}`;
      mesh.position.set(localX, this.orthoGroundY, localZ);
      mesh.rotation.x = Math.PI / 2;
      mesh.frustumCulled = true;
      this.orthoGroup.add(mesh);
      this.orthoTiles.set(key, { mesh, material });
    }, undefined, (error) => {
      this.orthoPending.delete(key);
      if (!this.orthoFailed && !this.disposed) {
        this.orthoFailed = true;
        this.diagnostics.fallback(
          'shinjuku-orthophoto',
          'Photographies aériennes · PLATEAU 2023',
          error?.message || 'Le service d’orthophotos est indisponible ; le modèle 3D des bâtiments et des routes reste actif.'
        );
      }
    });
  }

  createFallbackStartStreet() {
    if (this.fallbackGroup || this.disposed) return;
    const group = new THREE.Group();
    group.name = 'temporary-local-start-street';
    this.fallbackPBRTextures = createPBRTextures('asphalt', [2, 18], 256);
    for (const texture of [this.fallbackPBRTextures.map, this.fallbackPBRTextures.normalMap, this.fallbackPBRTextures.roughnessMap]) {
      texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    }
    this.fallbackRoadMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: this.fallbackPBRTextures.map,
      normalMap: this.fallbackPBRTextures.normalMap,
      roughnessMap: this.fallbackPBRTextures.roughnessMap,
      roughness: 0.92,
      metalness: 0.015,
      clearcoat: 0.08,
      clearcoatRoughness: 0.72,
    });
    this.fallbackRoadMaterial.normalScale.set(0.16, 0.16);
    const concrete = new THREE.MeshStandardMaterial({ color: 0x777a78, roughness: 0.96 });
    const curb = new THREE.MeshStandardMaterial({ color: 0xb9b8ae, roughness: 0.88 });
    const whiteLine = new THREE.MeshStandardMaterial({ color: 0xe9e9df, roughness: 0.82 });
    const yellowLine = new THREE.MeshStandardMaterial({ color: 0xd7b84f, roughness: 0.8 });
    const lampMetal = new THREE.MeshStandardMaterial({ color: 0x202b31, metalness: 0.72, roughness: 0.34 });
    const lampGlass = new THREE.MeshStandardMaterial({ color: 0xc5d5d8, emissive: 0x9ebfc8, emissiveIntensity: 0.7, roughness: 0.28 });
    const addPlane = (width, length, material, x, y, z, name) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), material);
      mesh.name = name;
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    const addBox = (width, height, length, material, x, y, z, name) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), material);
      mesh.name = name;
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    addPlane(180, 320, concrete, 0, -0.18, 0, 'temporary-concrete-ground');
    addPlane(18, 280, this.fallbackRoadMaterial, 0, 0, 0, 'temporary-asphalt-road');
    addPlane(6.5, 280, concrete, -13.1, -0.06, 0, 'temporary-left-sidewalk');
    addPlane(6.5, 280, concrete, 13.1, -0.06, 0, 'temporary-right-sidewalk');
    addBox(0.25, 0.34, 280, curb, -9.15, 0.02, 0, 'temporary-left-curb');
    addBox(0.25, 0.34, 280, curb, 9.15, 0.02, 0, 'temporary-right-curb');
    addBox(0.13, 0.018, 280, yellowLine, -0.24, 0.012, 0, 'temporary-centre-yellow-line-left');
    addBox(0.13, 0.018, 280, yellowLine, 0.24, 0.012, 0, 'temporary-centre-yellow-line-right');
    addBox(0.11, 0.02, 280, whiteLine, -8.45, 0.012, 0, 'temporary-left-edge-line');
    addBox(0.11, 0.02, 280, whiteLine, 8.45, 0.012, 0, 'temporary-right-edge-line');
    for (let z = -126; z <= 126; z += 13) {
      addBox(0.11, 0.02, 5.2, whiteLine, -4.25, 0.012, z, 'temporary-lane-dash-left-' + z);
      addBox(0.11, 0.02, 5.2, whiteLine, 4.25, 0.012, z, 'temporary-lane-dash-right-' + z);
    }
    for (let i = 0; i < 13; i++) {
      addBox(15.8, 0.025, 0.48, whiteLine, 0, 0.014, 15 + i * 0.86, 'temporary-crosswalk-' + i);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const z = -108 + i * 36;
        const x = side * 12.1;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 5.2, 10), lampMetal);
        pole.name = 'temporary-streetlight-pole-' + side + '-' + i;
        pole.position.set(x, 2.6, z);
        pole.castShadow = true;
        group.add(pole);
        addBox(0.95, 0.075, 0.075, lampMetal, x - side * 0.42, 4.9, z, 'temporary-streetlight-arm-' + side + '-' + i);
        addBox(0.42, 0.13, 0.24, lampGlass, x - side * 0.82, 4.8, z, 'temporary-streetlight-head-' + side + '-' + i);
      }
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 13; i++) {
        const z = -120 + i * 20;
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.82, 10), lampMetal);
        bollard.name = 'temporary-sidewalk-bollard-' + side + '-' + i;
        bollard.position.set(side * 10.1, 0.41, z);
        group.add(bollard);
      }
    }

    // Build an entire temporary Shinjuku block, not just an empty road.
    // The street remains usable when the official PLATEAU endpoints are slow.
    this.fallbackColliders.length = 0;

    const facadeCanvas=document.createElement('canvas');
    facadeCanvas.width=512;facadeCanvas.height=512;
    const facadeCtx=facadeCanvas.getContext('2d');
    const facadeGradient=facadeCtx.createLinearGradient(0,0,512,512);
    facadeGradient.addColorStop(0,'#66717a');facadeGradient.addColorStop(.48,'#384650');facadeGradient.addColorStop(1,'#202d38');
    facadeCtx.fillStyle=facadeGradient;facadeCtx.fillRect(0,0,512,512);
    for(let i=0;i<2200;i++){
      const x=(i*83+17)%512,y=(i*191+31)%512;
      const shade=70+(i*17)%90,alpha=.025+(i%7)*.008;
      facadeCtx.fillStyle='rgba('+shade+','+shade+','+shade+','+alpha+')';
      facadeCtx.fillRect(x,y,1+(i%4),1+(i%3));
    }
    for(let y=0;y<512;y+=64){
      facadeCtx.fillStyle='rgba(6,13,19,.32)';facadeCtx.fillRect(0,y,512,4);
      facadeCtx.fillStyle='rgba(214,226,230,.16)';facadeCtx.fillRect(0,y+4,512,2);
    }
    const facadeTexture=new THREE.CanvasTexture(facadeCanvas);
    facadeTexture.colorSpace=THREE.SRGBColorSpace;
    facadeTexture.wrapS=THREE.RepeatWrapping;facadeTexture.wrapT=THREE.RepeatWrapping;
    facadeTexture.repeat.set(1.2,1.7);
    facadeTexture.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
    const facadeColors=[0x98a0a2,0x69757d,0x7d7770,0x53626b,0x8c8176,0x56646b,0xaba39a,0x485761];
    const facadeMaterials=facadeColors.map(color=>new THREE.MeshStandardMaterial({color,map:facadeTexture,roughness:.88,metalness:.08}));
    const shopGlass=new THREE.MeshPhysicalMaterial({color:0x9bb7c1,metalness:.42,roughness:.19,clearcoat:.72,clearcoatRoughness:.16,transparent:true,opacity:.76,depthWrite:false,envMapIntensity:1.05});
    const frameMaterial=new THREE.MeshStandardMaterial({color:0x27343c,metalness:.78,roughness:.34});
    const roofMaterial=new THREE.MeshStandardMaterial({color:0x293740,metalness:.52,roughness:.62});
    const awningMaterials=[
      new THREE.MeshStandardMaterial({color:0xb83d32,roughness:.72}),
      new THREE.MeshStandardMaterial({color:0xd9d3c4,roughness:.78}),
      new THREE.MeshStandardMaterial({color:0x275a70,roughness:.7}),
      new THREE.MeshStandardMaterial({color:0xb88a46,roughness:.72}),
    ];
    const litWindowMaterial=new THREE.MeshPhysicalMaterial({color:0xffffff,emissive:0xffc782,emissiveIntensity:.22,roughness:.24,metalness:.1});
    const windowGeometry=new THREE.BoxGeometry(.065,1.28,2.12);
    const frameHorizontalGeometry=new THREE.BoxGeometry(.12,.085,2.42);
    const frameVerticalGeometry=new THREE.BoxGeometry(.12,1.48,.085);
    const windowRecords=[],frameHorizontalRecords=[],frameVerticalRecords=[];
    const storeNames=['NISHI AUTO','ラーメン横丁','DRIFT PARTS','TOKYO MOTOR','NIGHT CAFE','TUNING LAB','SHINJUKU 24H','GARAGE SUPPLY'];
    const signAccents=['#39d8e8','#e5a450','#f06a50','#d6e5ec','#7ad1a7','#e8c66c','#ed7d89','#70a9d8'];

    const addStoreSign=(side,faceX,y,z,label,accent,index)=>{
      const signCanvas=document.createElement('canvas');
      signCanvas.width=768;signCanvas.height=144;
      const signCtx=signCanvas.getContext('2d');
      const signBg=signCtx.createLinearGradient(0,0,768,144);
      signBg.addColorStop(0,'#08151e');signBg.addColorStop(.55,'#1b303a');signBg.addColorStop(1,'#07131c');
      signCtx.fillStyle=signBg;signCtx.fillRect(0,0,768,144);
      signCtx.fillStyle=accent;signCtx.fillRect(0,0,14,144);signCtx.fillRect(754,0,14,144);
      signCtx.fillStyle='rgba(255,255,255,.13)';signCtx.fillRect(24,16,720,3);
      signCtx.font='900 57px Arial, sans-serif';signCtx.textAlign='center';signCtx.textBaseline='middle';
      signCtx.fillStyle='#f3f8fa';signCtx.shadowColor=accent;signCtx.shadowBlur=12;
      signCtx.fillText(label,384,76,700);
      const texture=new THREE.CanvasTexture(signCanvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
      const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false});
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(6.6,.96),material);
      sign.name='shinjuku-fallback-neon-shop-sign-'+index;
      sign.position.set(faceX-side*.22,y,z);
      sign.rotation.y=-side*Math.PI/2;
      group.add(sign);
    };

    let buildingIndex=0;
    for(const side of [-1,1]){
      for(let index=0;index<8;index++){
        const width=12.4+(index%3)*1.35;
        const depth=22+(index%4)*1.7;
        const height=[15,21,29,18,34,24,17,27][index];
        const centerX=side*(24.6+(index%2)*1.1);
        const centerZ=-112+index*32+(side===1?4:-3);
        const material=facadeMaterials[(index+(side>0?3:0))%facadeMaterials.length];
        const faceX=centerX-side*width*.5;

        addBox(width,height,depth,material,centerX,height*.5,centerZ,'shinjuku-fallback-architecture-block-'+buildingIndex);
        addBox(width+.32,.42,depth+.32,roofMaterial,centerX,.22,centerZ,'shinjuku-fallback-building-plinth-'+buildingIndex);
        addBox(width+.3,.28,depth+.3,roofMaterial,centerX,height-.12,centerZ,'shinjuku-fallback-building-roof-cap-'+buildingIndex);
        addBox(.16,height,.18,frameMaterial,faceX-side*.09,height*.5,centerZ-depth*.5+.35,'shinjuku-fallback-building-edge-'+buildingIndex+'a');
        addBox(.16,height,.18,frameMaterial,faceX-side*.09,height*.5,centerZ+depth*.5-.35,'shinjuku-fallback-building-edge-'+buildingIndex+'b');

        this.fallbackColliders.push({
          minX:centerX-width*.5,maxX:centerX+width*.5,
          minZ:centerZ-depth*.5,maxZ:centerZ+depth*.5,
          type:'fallback-building',
        });

        addBox(.08,2.45,depth*.62,shopGlass,faceX-side*.08,1.38,centerZ,'shinjuku-fallback-shopfront-glass-'+buildingIndex);
        for(const zOff of [-depth*.31,0,depth*.31]){
          addBox(.16,2.5,.12,frameMaterial,faceX-side*.15,1.38,centerZ+zOff,'shinjuku-fallback-shopfront-frame-'+buildingIndex);
        }
        addBox(.92,.16,depth*.7,awningMaterials[index%awningMaterials.length],faceX-side*.48,2.82,centerZ,'shinjuku-fallback-shopfront-awning-'+buildingIndex);
        addBox(.18,.92,depth*.67,frameMaterial,faceX-side*.18,3.48,centerZ,'shinjuku-fallback-shop-sign-backing-'+buildingIndex);
        addStoreSign(side,faceX,3.5,centerZ,storeNames[(index+(side>0?2:0))%storeNames.length],signAccents[(index+buildingIndex)%signAccents.length],buildingIndex);

        const floors=Math.max(2,Math.floor((height-5.2)/3.3));
        for(let floor=1;floor<=floors;floor++){
          const y=3.25+floor*3.0;
          if(y>height-2.0)continue;
          for(const slot of [-1,0,1]){
            const z=centerZ+slot*depth*.27;
            const x=faceX-side*.1;
            const lit=((index*3+floor+slot*5+buildingIndex)%6)!==0;
            windowRecords.push({x,y,z,color:lit?0xf9bd79:0x253644});
            frameHorizontalRecords.push({x:faceX-side*.15,y:y-.72,z});
            frameHorizontalRecords.push({x:faceX-side*.15,y:y+.72,z});
            frameVerticalRecords.push({x:faceX-side*.15,y,z:z-1.17});
            frameVerticalRecords.push({x:faceX-side*.15,y,z:z+1.17});
          }
        }
        if(index%2===0){
          const balconyY=Math.min(height-3,8.2);
          addBox(.72,.15,depth*.58,roofMaterial,faceX-side*.34,balconyY,centerZ,'shinjuku-fallback-balcony-slab-'+buildingIndex);
          for(const zOff of [-depth*.28,0,depth*.28]){
            addBox(.09,.9,.09,frameMaterial,faceX-side*.62,balconyY+.48,centerZ+zOff,'shinjuku-fallback-balcony-post-'+buildingIndex);
          }
          addBox(.09,.09,depth*.58,frameMaterial,faceX-side*.62,balconyY+.9,centerZ,'shinjuku-fallback-balcony-rail-'+buildingIndex);
        }
        for(let unit=0;unit<2;unit++){
          const ac=new THREE.Mesh(new THREE.BoxGeometry(1.35,.72,.95),roofMaterial);
          ac.name='shinjuku-fallback-rooftop-hvac-'+buildingIndex+'-'+unit;
          ac.position.set(centerX+(unit?2.8:-2.8),height+.38,centerZ+(unit?3:-3));
          ac.castShadow=true;ac.receiveShadow=true;group.add(ac);
          addBox(.95,.12,.08,frameMaterial,ac.position.x,ac.position.y+.1,ac.position.z+.51,'shinjuku-fallback-hvac-grille-'+buildingIndex+'-'+unit);
        }
        if(index%3===0){
          const antenna=new THREE.Mesh(new THREE.CylinderGeometry(.035,.05,3.3,8),frameMaterial);
          antenna.name='shinjuku-fallback-rooftop-antenna-'+buildingIndex;
          antenna.position.set(centerX,height+1.6,centerZ);
          group.add(antenna);
          addBox(1.0,.07,.07,frameMaterial,centerX,height+2.35,centerZ,'shinjuku-fallback-antenna-crossbar-'+buildingIndex);
        }
        buildingIndex++;
      }
    }

    const addInstances=(name,geometry,material,records,withColors=false)=>{
      if(!records.length)return;
      const mesh=new THREE.InstancedMesh(geometry,material,records.length);
      mesh.name=name;mesh.frustumCulled=false;
      const dummy=new THREE.Object3D();
      records.forEach((record,index)=>{
        dummy.position.set(record.x,record.y,record.z);
        dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
        mesh.setMatrixAt(index,dummy.matrix);
        if(withColors&&record.color)mesh.setColorAt(index,new THREE.Color(record.color));
      });
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      group.add(mesh);
    };
    addInstances('shinjuku-fallback-window-glass',windowGeometry,litWindowMaterial,windowRecords,true);
    addInstances('shinjuku-fallback-window-horizontal-frames',frameHorizontalGeometry,frameMaterial,frameHorizontalRecords);
    addInstances('shinjuku-fallback-window-vertical-frames',frameVerticalGeometry,frameMaterial,frameVerticalRecords);

    const vendingBody=new THREE.MeshStandardMaterial({color:0x263e50,metalness:.6,roughness:.3});
    const vendingScreen=new THREE.MeshPhysicalMaterial({color:0x63d5e7,emissive:0x16869c,emissiveIntensity:.65,roughness:.25,metalness:.24});
    const planterMaterial=new THREE.MeshStandardMaterial({color:0x525e5b,roughness:.95});
    const trunkMaterial=new THREE.MeshStandardMaterial({color:0x4c382a,roughness:.95});
    const leafMaterial=new THREE.MeshStandardMaterial({color:0x365f46,roughness:.9});
    for(const side of [-1,1]){
      for(const z of [-92,-34,28,90]){
        const machine=new THREE.Group();
        machine.name='shinjuku-fallback-vending-machine';
        const body=new THREE.Mesh(new THREE.BoxGeometry(.82,1.92,.68),vendingBody);
        body.position.y=.96;body.castShadow=true;machine.add(body);
        const glass=new THREE.Mesh(new THREE.BoxGeometry(.04,1.22,.53),vendingScreen);
        glass.position.set(-side*.43,1.14,0);machine.add(glass);
        const machineBase=new THREE.Mesh(new THREE.BoxGeometry(.9,.12,.74),frameMaterial);
        machineBase.position.y=.08;machine.add(machineBase);
        machine.position.set(side*15.05,0,z);
        group.add(machine);
      }
      for(const z of [-120,-64,-8,48,104]){
        addBox(1.05,.72,1.05,planterMaterial,side*15.65,.36,z,'shinjuku-fallback-tree-planter');
        const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.14,.22,2.7,8),trunkMaterial);
        trunk.position.set(side*15.65,2.05,z);trunk.castShadow=true;group.add(trunk);
        const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.35,2),leafMaterial);
        crown.position.set(side*15.65,3.8,z);crown.scale.set(1.05,1.32,1.05);crown.castShadow=true;group.add(crown);
      }
    }

    for(const side of [-1,1]){
      for(const z of [-108,-36,36,108]){
        const pole=new THREE.Mesh(new THREE.CylinderGeometry(.08,.14,9.3,10),lampMetal);
        pole.name='shinjuku-fallback-utility-pole';
        pole.position.set(side*17.35,4.65,z);pole.castShadow=true;group.add(pole);
        addBox(1.6,.13,.14,lampMetal,side*17.35,8.6,z,'shinjuku-fallback-utility-crossbar');
      }
      const points=[new THREE.Vector3(side*16.8,8.95,-112),new THREE.Vector3(side*16.9,8.7,-56),new THREE.Vector3(side*17.1,8.85,0),new THREE.Vector3(side*17.05,8.7,56),new THREE.Vector3(side*16.9,8.95,112)];
      const wireCurve=new THREE.CatmullRomCurve3(points);
      const wire=new THREE.Mesh(new THREE.TubeGeometry(wireCurve,48,.018,5,false),lampMetal);
      wire.name='shinjuku-fallback-overhead-utility-wire';group.add(wire);
    }
    for(const z of [-72,0,72]){
      const span=new THREE.CatmullRomCurve3([
        new THREE.Vector3(-17.2,9.0,z),new THREE.Vector3(-6,8.35,z+1),new THREE.Vector3(6,8.35,z+1),new THREE.Vector3(17.2,9.0,z)
      ]);
      const cable=new THREE.Mesh(new THREE.TubeGeometry(span,24,.015,5,false),lampMetal);
      cable.name='shinjuku-fallback-cross-street-cable';group.add(cable);
    }

    const makeParkedCar=(side,z,color,rotation=0)=>{
      const parked=new THREE.Group();parked.name='shinjuku-fallback-parked-vehicle';
      const paint=new THREE.MeshPhysicalMaterial({color,metalness:.72,roughness:.24,clearcoat:1,clearcoatRoughness:.16});
      const glass=new THREE.MeshPhysicalMaterial({color:0x122632,metalness:.35,roughness:.12,clearcoat:1,clearcoatRoughness:.06});
      const rubber=new THREE.MeshStandardMaterial({color:0x101214,roughness:.96});
      const rim=new THREE.MeshStandardMaterial({color:0xb5c0c6,metalness:.94,roughness:.22});
      const body=new THREE.Mesh(new THREE.BoxGeometry(1.9,.64,4.35),paint);
      body.position.y=.72;body.castShadow=true;body.receiveShadow=true;parked.add(body);
      const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.55,.62,2.15),glass);
      cabin.position.set(0,1.29,-.16);cabin.castShadow=true;parked.add(cabin);
      const hood=new THREE.Mesh(new THREE.BoxGeometry(1.72,.1,1.2),paint);
      hood.position.set(0,1.03,1.36);parked.add(hood);
      const grille=new THREE.Mesh(new THREE.BoxGeometry(.94,.18,.07),frameMaterial);
      grille.position.set(0,.66,2.2);parked.add(grille);
      const lampMaterial=new THREE.MeshBasicMaterial({color:0xe9f3ff,toneMapped:false});
      const tailMaterial=new THREE.MeshBasicMaterial({color:0xc52c26,toneMapped:false});
      for(const wheelX of [-.93,.93])for(const wheelZ of [-1.34,1.34]){
        const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.22,20),rubber);
        wheel.rotation.z=Math.PI/2;wheel.position.set(wheelX,.38,wheelZ);parked.add(wheel);
        const hub=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.24,18),rim);
        hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);parked.add(hub);
      }
      for(const x of [-.62,.62]){
        const front=new THREE.Mesh(new THREE.BoxGeometry(.42,.12,.06),lampMaterial);front.position.set(x,.85,2.2);parked.add(front);
        const rear=new THREE.Mesh(new THREE.BoxGeometry(.4,.13,.06),tailMaterial);rear.position.set(x,.85,-2.2);parked.add(rear);
      }
      parked.position.set(side*12.35,0,z);parked.rotation.y=rotation;group.add(parked);
    };
    makeParkedCar(-1,-82,0x263f55,0);
    makeParkedCar(1,-12,0x9a3d32,Math.PI);
    makeParkedCar(-1,66,0xe1e2db,Math.PI);

    const personColors=[0x2d687b,0xb36a43,0x65724d,0x7a4650,0x424d69,0xb79a54];
    const humanMetal=new THREE.MeshStandardMaterial({color:0x17232c,roughness:.82});
    for(let i=0;i<8;i++){
      const side=i%2===0?-1:1;
      const z=-104+Math.floor(i/2)*58+(i%3)*8;
      const person=new THREE.Group();person.name='shinjuku-fallback-pedestrian';
      const outfit=new THREE.MeshStandardMaterial({color:personColors[i%personColors.length],roughness:.88});
      const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.18,.55,4,8),outfit);
      torso.position.y=1.18;person.add(torso);
      const head=new THREE.Mesh(new THREE.SphereGeometry(.14,12,10),new THREE.MeshStandardMaterial({color:0xc69c78,roughness:.92}));
      head.position.y=1.75;person.add(head);
      for(const legX of [-.1,.1]){
        const leg=new THREE.Mesh(new THREE.CylinderGeometry(.065,.075,.56,7),humanMetal);
        leg.position.set(legX,.43,0);person.add(leg);
      }
      for(const armX of [-.23,.23]){
        const arm=new THREE.Mesh(new THREE.CylinderGeometry(.05,.055,.52,7),outfit);
        arm.position.set(armX,1.16,0);arm.rotation.z=armX>0?-.2:.2;person.add(arm);
      }
      person.position.set(side*14.15,0,z);person.rotation.y=side===1?Math.PI*.82:-Math.PI*.18;group.add(person);
    }

    const trafficPole=new THREE.Mesh(new THREE.CylinderGeometry(.075,.12,6.6,10),lampMetal);
    trafficPole.name='shinjuku-fallback-traffic-signal-pole';
    trafficPole.position.set(9.75,3.3,-4);group.add(trafficPole);
    addBox(1.35,.14,.14,lampMetal,9.2,6.45,-4,'shinjuku-fallback-signal-arm');
    const signalBox=new THREE.Mesh(new THREE.BoxGeometry(.46,1.36,.42),frameMaterial);
    signalBox.position.set(8.65,5.9,-4);group.add(signalBox);
    const signalColors=[0xe23a32,0xf2bc45,0x43c984];
    signalColors.forEach((color,index)=>{
      const lamp=new THREE.Mesh(new THREE.SphereGeometry(.14,12,10),new THREE.MeshBasicMaterial({color,emissive:color,emissiveIntensity:.35,toneMapped:false}));
      lamp.position.set(8.4,6.34-index*.42,-3.76);group.add(lamp);
    });

    const manholeMaterial=new THREE.MeshStandardMaterial({color:0x4a555b,metalness:.68,roughness:.62});
    const manholeRim=new THREE.MeshStandardMaterial({color:0x727c80,metalness:.82,roughness:.38});
    for(const z of [-96,-24,52,112]){
      const manhole=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.035,28),manholeMaterial);
      manhole.position.set(-5.6,.025,z);group.add(manhole);
      const rim=new THREE.Mesh(new THREE.TorusGeometry(.48,.035,6,32),manholeRim);
      rim.rotation.x=Math.PI/2;rim.position.set(-5.6,.045,z);group.add(rim);
      addBox(1.05,.025,.18,manholeMaterial,8.0,.022,z-7,'shinjuku-fallback-storm-drain');
    }
    for(const [x,z,width,length] of [[-2.8,-60,2.6,9],[3.6,4,2.0,6],[-1.4,78,3.2,11],[4.4,116,2.5,5]]){
      const patch=new THREE.Mesh(new THREE.PlaneGeometry(width,length),new THREE.MeshStandardMaterial({color:0x242a2d,roughness:.98}));
      patch.name='shinjuku-fallback-asphalt-repair-patch';
      patch.rotation.x=-Math.PI/2;patch.position.set(x,.012,z);group.add(patch);
    }

    this.fallbackGroup = group;
    this.scene.add(group);
  }


  promoteFallbackStreetToNightDressing(spawn = this.spawnPoint ?? { x: 0, z: 0, y: 0, yaw: 0 }) {
    const source = this.fallbackGroup;
    if (!source || this.disposed || this.nightDressingGroup) return false;

    const dressing = new THREE.Group();
    dressing.name = 'shinjuku-night-district-dressing';
    const roadOnly = (name = '') => (
      name === 'temporary-concrete-ground'
      || name === 'temporary-asphalt-road'
      || name === 'temporary-left-sidewalk'
      || name === 'temporary-right-sidewalk'
      || name === 'temporary-left-curb'
      || name === 'temporary-right-curb'
      || name === 'temporary-centre-yellow-line-left'
      || name === 'temporary-centre-yellow-line-right'
      || name === 'temporary-left-edge-line'
      || name === 'temporary-right-edge-line'
      || name.startsWith('temporary-lane-dash-')
      || name.startsWith('temporary-crosswalk-')
      || name === 'shinjuku-fallback-asphalt-repair-patch'
    );

    // Reparent only the props/buildings. The temporary road, sidewalks and
    // painted markings stay behind and are disposed because PLATEAU owns the
    // playable road surface now.
    for (const child of [...source.children]) {
      if (roadOnly(child.name)) continue;
      source.remove(child);
      dressing.add(child);
    }

    const x = Number.isFinite(spawn.x) ? spawn.x : 0;
    const z = Number.isFinite(spawn.z) ? spawn.z : 0;
    const y = Number.isFinite(spawn.y) ? spawn.y : 0;
    const yaw = Number.isFinite(spawn.yaw) ? spawn.yaw : 0;
    dressing.position.set(x, y, z);
    dressing.rotation.y = yaw;
    dressing.updateMatrixWorld(true);
    this.scene.add(dressing);

    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    this.nightDressingColliders = this.fallbackColliders.map((item) => {
      const corners = [
        [item.minX, item.minZ], [item.minX, item.maxZ],
        [item.maxX, item.minZ], [item.maxX, item.maxZ],
      ].map(([localX, localZ]) => ({
        x: x + cos * localX + sin * localZ,
        z: z - sin * localX + cos * localZ,
      }));
      return {
        minX: Math.min(...corners.map((point) => point.x)),
        maxX: Math.max(...corners.map((point) => point.x)),
        minZ: Math.min(...corners.map((point) => point.z)),
        maxZ: Math.max(...corners.map((point) => point.z)),
        type: 'façade de quartier',
      };
    });

    this.nightDressingGroup = dressing;
    this.disposeFallbackStreet();
    return true;
  }

  disposeFallbackStreet() {
    if (!this.fallbackGroup) return;
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    this.fallbackGroup.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of list) {
        if (!material) continue;
        materials.add(material);
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) {
          if (material[key]) textures.add(material[key]);
        }
      }
    });
    this.scene.remove(this.fallbackGroup);
    this.fallbackColliders.length=0;
    geometries.forEach((geometry) => geometry.dispose());
    textures.forEach((texture) => texture.dispose());
    materials.forEach((material) => material.dispose());
    this.fallbackGroup = null;
    this.fallbackRoadMaterial = null;
    this.fallbackPBRTextures = null;
  }

  setWeather(wetness = 0) {
    const next = Math.max(0, Math.min(1, Number(wetness) || 0));
    if (Math.abs(next - this.roadWetness) < 0.025) return;
    this.roadWetness = next;
    const roads = this.layers.get('roads')?.tiles?.group;
    if (roads) this.applyRoadWetness(roads);
    if (this.fallbackRoadMaterial) {
      this.fallbackRoadMaterial.roughness = 0.94 + (0.42 - 0.94) * next;
      this.fallbackRoadMaterial.metalness = 0.015 + 0.08 * next;
    }
  }

  applyRoadSurfacePBR(root) {
    if (!root || !this.roadPBRTextures) return 0;
    let touched = 0;
    root.traverse((object) => {
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material || !('roughness' in material)) continue;
        let changed = false;
        // PLATEAU road meshes often arrive without a base-colour texture and
        // with roughness=0. Leaving them untouched makes the night road render
        // nearly white and mirror-smooth. Supply the same tileable asphalt map
        // used by the local district and normalize the physical surface values.
        if (!material.map) {
          material.map = this.roadPBRTextures.map;
          changed = true;
        }
        if (!material.normalMap) {
          material.normalMap = this.roadPBRTextures.normalMap;
          material.normalScale?.set(0.14, 0.14);
          changed = true;
        }
        if (!material.roughnessMap) {
          material.roughnessMap = this.roadPBRTextures.roughnessMap;
          changed = true;
        }
        if (Number.isFinite(material.roughness) && material.roughness < 0.55) {
          material.roughness = 0.86;
          changed = true;
        }
        if ('metalness' in material && Number.isFinite(material.metalness) && material.metalness > 0.08) {
          material.metalness = 0.025;
          changed = true;
        }
        if (changed) {
          material.needsUpdate = true;
          touched++;
        }
      }
    });
    this.roadPBRMaterialCount += touched;
    return touched;
  }

  applyRoadWetness(root) {
    root?.traverse((object) => {
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material || !('roughness' in material)) continue;
        let baseline = this.roadMaterialBaselines.get(material);
        if (!baseline) {
          baseline = {
            roughness: material.roughness ?? 0.82,
            clearcoat: material.clearcoat ?? 0,
            clearcoatRoughness: material.clearcoatRoughness ?? 0.5,
          };
          this.roadMaterialBaselines.set(material, baseline);
        }
        material.roughness = baseline.roughness + (0.34 - baseline.roughness) * this.roadWetness;
        if ('clearcoat' in material) {
          material.clearcoat = baseline.clearcoat + (0.38 - baseline.clearcoat) * this.roadWetness;
          material.clearcoatRoughness = baseline.clearcoatRoughness + (0.24 - baseline.clearcoatRoughness) * this.roadWetness;
        }
      }
    });
  }

  setQuality(profile) {
    this.quality = profile;
    const errorTarget = profile?.name === 'ÉCONOMIE' ? 24
      : profile?.name === 'ÉQUILIBRÉ' ? 14
      : profile?.name === 'ÉLEVÉ' ? 8 : 5;
    for (const layer of this.layers.values()) {
      layer.tiles.errorTarget = errorTarget;
    }
  }

  async prepareInitialArea(_x = 0, _z = 0, onProgress = () => {}) {
    if (this.disposed) throw new Error('Le monde réel a été détruit avant le chargement.');
    if (this.ready) return true;
    const started = performance.now();
    const timeoutMs = 6500;
    this.camera.position.set(0, 170, 260);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld(true);
    const requiredCount = REQUIRED_LAYERS.length;
    let lastReport = -1000;
    while (!this.disposed && performance.now() - started < timeoutMs) {
      this.updateTiles();
      const readyCount = REQUIRED_LAYERS.filter((id) => this.loadedModels[id] > 0).length;
      const elapsed = performance.now() - started;
      if (readyCount === requiredCount) break;
      if (elapsed - lastReport >= 700) {
        const details = REQUIRED_LAYERS.map((id) => {
          if (this.loadedModels[id] > 0) return id + ': OK';
          if (this.layers.get(id)?.rootLoaded) return id + ': métadonnées reçues';
          if (this.failedLayers.has(id)) return id + ': erreur';
          return id + ': connexion';
        }).join(' · ');
        onProgress(readyCount, requiredCount, elapsed / 1000, 'loading', details);
        lastReport = elapsed;
      }
      if (REQUIRED_LAYERS.every((id) => this.loadedModels[id] < 1 && this.failedLayers.has(id))) break;
      await waitFrame();
    }
    if (this.disposed) throw new Error('Chargement de Shinjuku annulé.');
    const elapsedSeconds = (performance.now() - started) / 1000;
    const missing = REQUIRED_LAYERS.filter((id) => this.loadedModels[id] < 1);
    const realWorldReady = this.activateRealWorldIfReady();
    if (realWorldReady) {
      this.diagnostics.done('shinjuku-startup', 'Ville réelle · Shinjuku', elapsedSeconds.toFixed(1) + ' s · départ sur une chaussée réelle, bâtiments et routes officiels prêts.');
    } else {
      this.createFallbackStartStreet();
      this.spawnPoint = { x: 0, z: 0, yaw: 0 };
      this.ready = true;
      this.readySince = performance.now();
      this.usingFallback = true;
      const details = missing.map((id) => {
        const issue = this.failedLayers.get(id);
        return issue ? layerLabel(id) + ' : ' + issue : layerLabel(id);
      });
      if (missing.length === 0) details.push('recherche de la chaussée réelle en cours');
      for (const id of missing) {
        const issue = this.failedLayers.get(id);
        this.diagnostics.fallback('shinjuku-' + id, layerLabel(id), issue || 'Le serveur PLATEAU n’a pas livré de géométrie dans le délai de démarrage.');
      }
      this.diagnostics.fallback(
        'shinjuku-startup',
        'Rue de secours · démarrage non bloqué',
        'Après ' + elapsedSeconds.toFixed(1) + ' s, les couches suivantes ne sont pas prêtes : ' + details.join(' · ') + '. La rue locale reste active jusqu’à ce qu’une chaussée PLATEAU soit exploitable.'
      );
    }
    for (const id of OPTIONAL_LAYERS) {
      if (this.loadedModels[id] > 0) {
        this.diagnostics.done('shinjuku-' + id, layerLabel(id), this.loadedModels[id] + ' modèles 3D chargés.');
      } else {
        const issue = this.failedLayers.get(id);
        this.diagnostics.fallback('shinjuku-' + id, layerLabel(id), issue || 'Cette couche facultative continue de se charger en arrière-plan.');
      }
    }
    onProgress(REQUIRED_LAYERS.filter((id) => this.loadedModels[id] > 0).length, requiredCount, elapsedSeconds, this.usingFallback ? 'fallback' : 'ready', this.usingFallback ? 'La rue locale est ouverte ; les vraies tuiles continuent de charger.' : 'Bâtiments et routes officiels prêts.');
    return true;
  }

  findNearestRoad() {
    const roads = this.layers.get('roads')?.tiles;
    if (!roads || this.loadedModels.roads < 1) return null;

    // Shinjuku has overpasses and elevated expressways. With firstHitOnly=true the
    // raycaster returns the upper deck and can place the player above the street.
    const previousFirstHitOnly = this.raycaster.firstHitOnly;
    this.raycaster.firstHitOnly = false;
    const findRoadSurface = (x, z) => {
      this.raycaster.set(
        new THREE.Vector3(x, 280, z),
        new THREE.Vector3(0, -1, 0),
      );
      this.raycaster.near = 0;
      this.raycaster.far = 520;
      this.intersections.length = 0;
      roads.raycast(this.raycaster, this.intersections);
      let best = null;
      for (const item of this.intersections) {
        const y = item.point?.y;
        if (!Number.isFinite(y)) continue;
        if (!best || Math.abs(y) < Math.abs(best.point.y)) best = item;
      }
      return best;
    };

    try {
      const candidates = [{ x: 0, z: 0 }];
      for (let radius = 18; radius <= 270; radius += 18) {
        const steps = Math.max(12, Math.round(radius / 6));
        for (let i = 0; i < steps; i++) {
          const angle = i / steps * Math.PI * 2;
          candidates.push({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius });
        }
      }

      let bestFallback = null;
      for (const candidate of candidates) {
        const hit = findRoadSurface(candidate.x, candidate.z);
        if (!hit) continue;
        const heightError = Math.abs(hit.point.y);
        const radialDistance = Math.hypot(candidate.x, candidate.z);
        const score = heightError * 1.35 + radialDistance * .04;
        const current = { ...candidate, y: hit.point.y, score };

        // Prefer normal street elevation (within 12 m of this recentered city frame).
        // If no such road is loaded, retain the least elevated valid road as a fallback.
        if (!bestFallback || score < bestFallback.score) bestFallback = current;
        if (heightError > 12) continue;

        const probe = 15;
        const eastWest = Number(Boolean(findRoadSurface(candidate.x - probe, candidate.z)))
          + Number(Boolean(findRoadSurface(candidate.x + probe, candidate.z)));
        const northSouth = Number(Boolean(findRoadSurface(candidate.x, candidate.z - probe)))
          + Number(Boolean(findRoadSurface(candidate.x, candidate.z + probe)));
        return {
          x: candidate.x, z: candidate.z, y: hit.point.y,
          yaw: eastWest > northSouth ? Math.PI / 2 : 0,
          surface: 'street-level',
        };
      }

      if (!bestFallback) return null;
      const probe = 15;
      const eastWest = Number(Boolean(findRoadSurface(bestFallback.x - probe, bestFallback.z)))
        + Number(Boolean(findRoadSurface(bestFallback.x + probe, bestFallback.z)));
      const northSouth = Number(Boolean(findRoadSurface(bestFallback.x, bestFallback.z - probe)))
        + Number(Boolean(findRoadSurface(bestFallback.x, bestFallback.z + probe)));
      return {
        x: bestFallback.x, z: bestFallback.z, y: bestFallback.y,
        yaw: eastWest > northSouth ? Math.PI / 2 : 0,
        surface: 'lowest-available-road',
      };
    } finally {
      this.raycaster.firstHitOnly = previousFirstHitOnly;
    }
  }

  createProceduralVegetation() {
    if(this.disposed||this.proceduralVegetationGroup)return;
    const group=new THREE.Group();
    group.name='shinjuku-procedural-street-vegetation';
    const trunkMaterial=new THREE.MeshStandardMaterial({color:0x55402f,roughness:.94});
    const planterMaterial=new THREE.MeshStandardMaterial({color:0x414d51,metalness:.18,roughness:.86});
    const planterGlowMaterial=new THREE.MeshStandardMaterial({
      color:0x55d8e8,emissive:0x1aa8ba,emissiveIntensity:.82,roughness:.28
    });
    const leafMaterials=[
      new THREE.MeshStandardMaterial({color:0x284f3e,roughness:.9}),
      new THREE.MeshStandardMaterial({color:0x355e45,roughness:.88}),
      new THREE.MeshStandardMaterial({color:0x456d4c,roughness:.91}),
      new THREE.MeshStandardMaterial({color:0x29483c,roughness:.92}),
    ];
    const trunkGeo=new THREE.CylinderGeometry(.13,.22,4.0,10);
    const canopyGeo=new THREE.IcosahedronGeometry(1.46,2);
    const planterGeo=new THREE.BoxGeometry(2.15,.58,1.9);
    const glowGeo=new THREE.BoxGeometry(1.72,.045,.055);
    const base=this.spawnPoint??{x:0,z:0,yaw:0},yaw=base.yaw??0;
    const forwardX=Math.sin(yaw),forwardZ=Math.cos(yaw);
    const sideX=Math.cos(yaw),sideZ=-Math.sin(yaw);
    const distances=[-144,-108,-72,-36,0,36,72,108,144];
    const records=[];
    for(const side of [-1,1])for(let index=0;index<distances.length;index++){
      const distance=distances[index];
      const offset=side*(20.2+(index%3)*.65);
      records.push({
        x:(base.x??0)+forwardX*distance+sideX*offset,
        y:base.y??0,
        z:(base.z??0)+forwardZ*distance+sideZ*offset,
        scale:.86+((index*7+side*3+distances.length)%6)*.075,
        side,index,
      });
    }
    const planters=new THREE.InstancedMesh(planterGeo,planterMaterial,records.length);
    const trunks=new THREE.InstancedMesh(trunkGeo,trunkMaterial,records.length);
    const crowns=new THREE.InstancedMesh(canopyGeo,leafMaterials[1],records.length*3);
    const planterLights=new THREE.InstancedMesh(glowGeo,planterGlowMaterial,records.length);
    planters.name='shinjuku-street-tree-planters';
    trunks.name='shinjuku-street-tree-trunks';
    crowns.name='shinjuku-street-tree-canopy-clusters';
    planterLights.name='shinjuku-luminous-planter-trims';
    const dummy=new THREE.Object3D();
    let crownIndex=0;
    const clusters=[
      {along:0,height:4.7,scale:[1.18,1.08,1.16]},
      {along:-.78,height:4.25,scale:[.9,.92,.92]},
      {along:.74,height:4.34,scale:[.94,.98,.92]},
    ];
    records.forEach((record,index)=>{
      const yawOffset=(record.index%2)*.12;
      dummy.position.set(record.x,record.y+.29,record.z);
      dummy.rotation.set(0,yaw+yawOffset,0);
      dummy.scale.set(1,1,1);
      dummy.updateMatrix();
      planters.setMatrixAt(index,dummy.matrix);

      dummy.position.set(record.x,record.y+2.0*record.scale,record.z);
      dummy.rotation.set(0,yaw+yawOffset,0);
      dummy.scale.set(record.scale,record.scale,record.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(index,dummy.matrix);

      clusters.forEach((cluster,clusterIndex)=>{
        dummy.position.set(
          record.x+forwardX*cluster.along*record.scale,
          record.y+cluster.height*record.scale,
          record.z+forwardZ*cluster.along*record.scale
        );
        dummy.rotation.set(.04,yaw+yawOffset+clusterIndex*.63+record.index*.11,.025);
        dummy.scale.set(cluster.scale[0]*record.scale,cluster.scale[1]*record.scale,cluster.scale[2]*record.scale);
        dummy.updateMatrix();
        crowns.setMatrixAt(crownIndex,dummy.matrix);
        crowns.setColorAt(crownIndex,new THREE.Color(leafMaterials[(record.index+clusterIndex)%leafMaterials.length].color));
        crownIndex++;
      });

      dummy.position.set(record.x+sideX*record.side*.88,record.y+.62,record.z+sideZ*record.side*.88);
      dummy.rotation.set(0,yaw+yawOffset,0);
      dummy.scale.set(1,1,1);
      dummy.updateMatrix();
      planterLights.setMatrixAt(index,dummy.matrix);
    });
    crowns.count=crownIndex;
    for(const mesh of [planters,trunks,crowns,planterLights]){
      mesh.instanceMatrix.needsUpdate=true;
      mesh.castShadow=mesh===trunks||mesh===crowns;
      mesh.receiveShadow=true;
      mesh.frustumCulled=true;
    }
    if(crowns.instanceColor)crowns.instanceColor.needsUpdate=true;
    group.add(planters,trunks,crowns,planterLights);
    this.scene.add(group);
    this.proceduralVegetationGroup=group;
  }

  createProceduralStreetFurniture() {
    if(this.disposed||this.proceduralFurnitureGroup)return;
    const group=new THREE.Group();group.name='shinjuku-procedural-street-furniture';
    const metal=new THREE.MeshStandardMaterial({color:0x293840,metalness:.76,roughness:.34});
    const dark=new THREE.MeshStandardMaterial({color:0x111c22,metalness:.42,roughness:.52});
    const glass=new THREE.MeshPhysicalMaterial({color:0x315e6c,metalness:.2,roughness:.18,clearcoat:.8});
    const vending=new THREE.MeshStandardMaterial({color:0xb83c36,metalness:.25,roughness:.34});
    const screen=new THREE.MeshStandardMaterial({color:0x72d9e7,emissive:0x1c98a9,emissiveIntensity:.48,roughness:.26});
    const benchMaterial=new THREE.MeshStandardMaterial({color:0x70685b,roughness:.85});
    const base=this.spawnPoint??{x:0,z:0,yaw:0},yaw=base.yaw??0;
    const forwardX=Math.sin(yaw),forwardZ=Math.cos(yaw),sideX=Math.cos(yaw),sideZ=-Math.sin(yaw);
    const place=(distance,offset)=>new THREE.Vector3((base.x??0)+forwardX*distance+sideX*offset,base.y??0,(base.z??0)+forwardZ*distance+sideZ*offset);
    const lampPoleGeo=new THREE.CylinderGeometry(.07,.12,6.8,8),lampHeadGeo=new THREE.BoxGeometry(.78,.13,.34);
    const poles=[-112,-42,30,102].map((distance,index)=>({p:place(distance,index%2===0?19:-19),angle:yaw+.22*(index%2?1:-1)}));
    const lampPoles=new THREE.InstancedMesh(lampPoleGeo,metal,poles.length),lampHeads=new THREE.InstancedMesh(lampHeadGeo,screen,poles.length),dummy=new THREE.Object3D();
    poles.forEach((record,index)=>{
      dummy.position.set(record.p.x,record.p.y+3.4,record.p.z);dummy.rotation.y=record.angle;dummy.updateMatrix();lampPoles.setMatrixAt(index,dummy.matrix);
      dummy.position.set(record.p.x,record.p.y+6.85,record.p.z);dummy.rotation.y=record.angle;dummy.updateMatrix();lampHeads.setMatrixAt(index,dummy.matrix);
    });
    group.add(lampPoles,lampHeads);
    for(const [index,distance] of [-82,-8,76].entries()){
      const p=place(distance,index%2===0?15.7:-15.7),machine=new THREE.Group();machine.name='shinjuku-local-vending-machine';
      const body=new THREE.Mesh(new THREE.BoxGeometry(.9,1.9,.68),vending);body.position.y=.98;body.castShadow=true;machine.add(body);
      const display=new THREE.Mesh(new THREE.BoxGeometry(.045,1.22,.5),screen);display.position.set(-.47,1.15,0);machine.add(display);
      for(let row=0;row<4;row++)for(let col=0;col<3;col++){const can=new THREE.Mesh(new THREE.BoxGeometry(.11,.12,.08),glass);can.position.set(-.5+col*.15,.66+row*.2,-.18);machine.add(can);}
      machine.position.copy(p);machine.rotation.y=yaw+(index%2?Math.PI:0);group.add(machine);
    }
    for(const [index,distance] of [-118,-52,24,94].entries()){
      const p=place(distance,index%2===0?-19:19),bench=new THREE.Group();bench.name='shinjuku-sidewalk-bench';
      const seat=new THREE.Mesh(new THREE.BoxGeometry(1.9,.12,.52),benchMaterial);seat.position.y=.48;bench.add(seat);
      const back=new THREE.Mesh(new THREE.BoxGeometry(1.9,.68,.1),benchMaterial);back.position.set(0,.82,-.22);bench.add(back);
      for(const x of [-.72,.72]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.1,.48,.1),metal);leg.position.set(x,.22,0);bench.add(leg);}
      bench.position.copy(p);bench.rotation.y=yaw+(index%2?Math.PI/2:-Math.PI/2);group.add(bench);
    }
    const signalPole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.12,4.2,8),metal);signalPole.position.copy(place(0,12.5));signalPole.position.y+=2.1;group.add(signalPole);
    const signalBox=new THREE.Mesh(new THREE.BoxGeometry(.46,1.28,.32),dark);signalBox.position.set(signalPole.position.x,signalPole.position.y+1.12,signalPole.position.z);group.add(signalBox);
    for(let i=0;i<3;i++){const lens=new THREE.Mesh(new THREE.SphereGeometry(.12,12,8),new THREE.MeshBasicMaterial({color:[0xff4a43,0xffc64a,0x55d88d][i]}));lens.position.set(signalBox.position.x,signalBox.position.y+.38-i*.34,signalBox.position.z+.18);group.add(lens);}
    for(const [index,distance] of [-65,80].entries()){
      const p=place(distance,index===0?-12.4:12.4),car=new THREE.Group();car.name='shinjuku-local-parked-car';
      const body=new THREE.Mesh(new THREE.BoxGeometry(1.92,.56,4.3),new THREE.MeshPhysicalMaterial({color:index===0?0x243b4c:0x7a3330,metalness:.55,roughness:.27,clearcoat:.65}));
      body.position.y=.76;body.castShadow=true;car.add(body);
      const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.62,.68,1.9),glass);cabin.position.set(0,1.32,-.05);car.add(cabin);
      for(const side of [-1,1])for(const z of [-1.35,1.35]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.22,18),dark);wheel.rotation.z=Math.PI/2;wheel.position.set(side*.91,.42,z);car.add(wheel);}
      const lamps=new THREE.Mesh(new THREE.BoxGeometry(1.5,.15,.06),screen);lamps.position.set(0,.9,2.18);car.add(lamps);
      car.position.copy(p);car.rotation.y=yaw+(index===0?Math.PI:0);group.add(car);
    }
    group.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true;}});
    this.scene.add(group);this.proceduralFurnitureGroup=group;
  }

  disposeSupplementalGroup(group) {
    if(!group)return;this.scene.remove(group);
    const geometries=new Set(),materials=new Set(),textures=new Set();
    group.traverse(object=>{
      if(object.geometry)geometries.add(object.geometry);
      for(const material of Array.isArray(object.material)?object.material:[object.material]){
        if(!material)continue;materials.add(material);
        for(const key of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap'])if(material[key])textures.add(material[key]);
      }
    });
    geometries.forEach(geometry=>geometry.dispose());materials.forEach(material=>material.dispose());textures.forEach(texture=>texture.dispose());
  }

  reanchorStreetLife(anchor) {
    if (!this.streetLifeStarted || !this.streetLifeAnchor || !anchor) return;
    const previous=this.streetLifeAnchor;
    const dx=(anchor.x??0)-(previous.x??0);
    const dy=(anchor.y??0)-(previous.y??0);
    const dz=(anchor.z??0)-(previous.z??0);
    if(Math.abs(dx)+Math.abs(dy)+Math.abs(dz)>0.001){
      this.streetAssets?.root?.position.add(new THREE.Vector3(dx,dy,dz));
      if(this.pedestrians){
        this.pedestrians.centerX+=dx;
        this.pedestrians.centerZ+=dz;
        this.pedestrians.groundY=anchor.y??0;
        this.pedestrians.people.forEach(person=>{
          person.x+=dx;person.z+=dz;
          if(person.root)person.root.position.add(new THREE.Vector3(dx,dy,dz));
        });
      }
    }
    this.streetLifeAnchor={...anchor};
  }

  updateSupplementalStreetLife() {
    // Start the high-detail city life on the playable fallback street too.
    // Previously this method required realDataReady, so a valid fallback start
    // could remain a row of empty facades while PLATEAU was still streaming.
    const readyAt=this.readySince||this.realDataReadyAt;
    if(!this.ready||this.disposed||!readyAt||performance.now()-readyAt<1800)return;
    if(!this.streetLifeStarted)this.startStreetLife();
    // A few streamed tiles do not cover the whole visible district. Keep the local street dressing until the official layers have useful coverage.
    if(this.streetAssets?.hasVegetation || this.loadedModels.vegetation>=10){this.disposeSupplementalGroup(this.proceduralVegetationGroup);this.proceduralVegetationGroup=null;}
    else if(!this.proceduralVegetationGroup)this.createProceduralVegetation();
    if(this.streetAssets?.hasStreetFurniture || this.loadedModels.streetFurniture>=8){this.disposeSupplementalGroup(this.proceduralFurnitureGroup);this.proceduralFurnitureGroup=null;}
    else if(!this.proceduralFurnitureGroup)this.createProceduralStreetFurniture();
  }

  startStreetLife() {
    if (this.disposed || this.streetLifeStarted) return false;
    this.streetLifeStarted = true;
    const anchor = this.spawnPoint ?? { x: 0, y: 0, z: 0, yaw: 0 };
    this.streetLifeAnchor = { ...anchor };
    const crowdSize = Math.min(22, Math.max(12, this.quality?.pedestrians ?? 16));
    this.pedestrians = new PedestrianSystem(this.scene, crowdSize, { groundY: anchor.y ?? 0, centerX: anchor.x ?? 0, centerZ: anchor.z ?? 0, renderer: this.renderer });
    this.streetAssets = new ShinjukuStreetAssets(this.scene, anchor, {
      renderer: this.renderer,
      onReady: ({ vegetation, streetFurniture }) => {
        if (this.disposed) return;
        if (vegetation && this.proceduralVegetationGroup) {
          this.disposeSupplementalGroup(this.proceduralVegetationGroup);
          this.proceduralVegetationGroup = null;
        }
        if (streetFurniture && this.proceduralFurnitureGroup) {
          this.disposeSupplementalGroup(this.proceduralFurnitureGroup);
          this.proceduralFurnitureGroup = null;
        }
      },
    });
    this.diagnostics.done('shinjuku-street-life', 'Vie urbaine · Shinjuku', crowdSize + ' habitants 3D animés et accessoires de rue haute définition en chargement.');
    return true;
  }

  update(dt = 0, _state, _time, _weather) {
    const delta = Math.min(0.25, Math.max(0, Number(dt) || 0));
    if (_state && this.pedestrians) this.pedestrians.update(delta, _state.x, _state.z);
    // Tile selection and texture streaming are expensive and do not need to run
    // at the simulation's full frame rate. Keep physics/rendering smooth while
    // the city streamer refreshes at ~8 Hz.
    this.tileUpdateAccumulator += delta;
    if (this.tileUpdateAccumulator >= 0.12) {
      this.tileUpdateAccumulator %= 0.12;
      this.updateTiles();
    }
    this.streetLifeAccumulator += delta;
    if (this.streetLifeAccumulator >= 0.5) {
      this.streetLifeAccumulator %= 0.5;
      this.updateSupplementalStreetLife();
    }
  }

  createCollision(state, nx, nz, impactSpeed, type, x = state.x, z = state.z, y = 0.67) {
    state.x += nx * 0.16;
    state.z += nz * 0.16;
    const normalVelocity = state.vx * nx + state.vz * nz;
    if (normalVelocity < 0) {
      state.vx -= 1.12 * normalVelocity * nx;
      state.vz -= 1.12 * normalVelocity * nz;
    }
    state.impact = Math.max(state.impact ?? 0, impactSpeed);
    if (impactSpeed > 0.15) {
      state.collisionSequence = (state.collisionSequence ?? 0) + 1;
      this.collisionSequence = state.collisionSequence;
      state.lastCollision = {
        sequence: state.collisionSequence,
        nx, nz, impactSpeed,
        colliderType: type,
        x, y, z,
        yaw: state.yaw,
      };
    }
    return impactSpeed > 0.15;
  }

  resolveCollision(state, _radius = 1.18) {
    if (this.disposed || !this.ready) return false;
    this.collisionCooldown = Math.max(0, this.collisionCooldown - 1 / 120);
    const edge = PLAYABLE_HALF_EXTENT - 2.5;
    if (state.x < -edge) { state.x = -edge; return this.createCollision(state, 1, 0, Math.abs(state.vx), 'limite-du-quartier'); }
    if (state.x > edge) { state.x = edge; return this.createCollision(state, -1, 0, Math.abs(state.vx), 'limite-du-quartier'); }
    if (state.z < -edge) { state.z = -edge; return this.createCollision(state, 0, 1, Math.abs(state.vz), 'limite-du-quartier'); }
    if (state.z > edge) { state.z = edge; return this.createCollision(state, 0, -1, Math.abs(state.vz), 'limite-du-quartier'); }
    if (this.collisionCooldown > 0) return false;

    // The local night-street façades remain as collision geometry after their
    // road/ground meshes have been replaced by the official PLATEAU tiles.
    const radius = Math.max(.9, _radius || 1.18);
    for (const obstacle of this.nightDressingColliders) {
      if (state.x + radius < obstacle.minX || state.x - radius > obstacle.maxX
        || state.z + radius < obstacle.minZ || state.z - radius > obstacle.maxZ) continue;
      const overlapX = Math.min(state.x + radius - obstacle.minX, obstacle.maxX - (state.x - radius));
      const overlapZ = Math.min(state.z + radius - obstacle.minZ, obstacle.maxZ - (state.z - radius));
      let nx = 0, nz = 0;
      if (overlapX < overlapZ) {
        nx = state.x < (obstacle.minX + obstacle.maxX) * .5 ? -1 : 1;
        state.x = nx < 0 ? obstacle.minX - radius - .03 : obstacle.maxX + radius + .03;
      } else {
        nz = state.z < (obstacle.minZ + obstacle.maxZ) * .5 ? -1 : 1;
        state.z = nz < 0 ? obstacle.minZ - radius - .03 : obstacle.maxZ + radius + .03;
      }
      const impactSpeed = Math.max(0, -(state.vx * nx + state.vz * nz));
      this.collisionCooldown = .26;
      return this.createCollision(state, nx, nz, impactSpeed, obstacle.type, state.x, state.z, .7);
    }

    const buildings = this.layers.get('buildings')?.tiles;
    if (!buildings || this.loadedModels.buildings < 1) {
      const radius=Math.max(.9,_radius||1.18);
      for(const obstacle of this.fallbackColliders){
        if(state.x+radius<obstacle.minX||state.x-radius>obstacle.maxX||state.z+radius<obstacle.minZ||state.z-radius>obstacle.maxZ)continue;
        const overlapX=Math.min(state.x+radius-obstacle.minX,obstacle.maxX-(state.x-radius));
        const overlapZ=Math.min(state.z+radius-obstacle.minZ,obstacle.maxZ-(state.z-radius));
        let nx=0,nz=0;
        if(overlapX<overlapZ){
          nx=state.x<(obstacle.minX+obstacle.maxX)*.5?-1:1;
          state.x=nx<0?obstacle.minX-radius-.03:obstacle.maxX+radius+.03;
        }else{
          nz=state.z<(obstacle.minZ+obstacle.maxZ)*.5?-1:1;
          state.z=nz<0?obstacle.minZ-radius-.03:obstacle.maxZ+radius+.03;
        }
        const impactSpeed=Math.max(0,-(state.vx*nx+state.vz*nz));
        this.collisionCooldown=.26;
        return this.createCollision(state,nx,nz,impactSpeed,obstacle.type??'bâtiment de secours',state.x,state.z,.7);
      }
      return false;
    }
    const forward = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    const right = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    const samples = [
      { x: state.x + forward.x * 1.35, z: state.z + forward.z * 1.35, dir: forward },
      { x: state.x + forward.x * 1.35 + right.x * 0.68, z: state.z + forward.z * 1.35 + right.z * 0.68, dir: forward },
      { x: state.x + forward.x * 1.35 - right.x * 0.68, z: state.z + forward.z * 1.35 - right.z * 0.68, dir: forward },
      { x: state.x - forward.x * 0.35, z: state.z - forward.z * 0.35, dir: right },
      { x: state.x - forward.x * 0.35, z: state.z - forward.z * 0.35, dir: right.clone().negate() },
    ];
    for (const sample of samples) {
      this.raycaster.set(
        new THREE.Vector3(sample.x, 1.05, sample.z),
        sample.dir,
      );
      this.raycaster.near = 0;
      this.raycaster.far = 2.6;
      this.intersections.length = 0;
      buildings.raycast(this.raycaster, this.intersections);
      const hit = this.intersections.find((item) => item.distance <= 2.55);
      if (!hit) continue;
      const nx = -sample.dir.x;
      const nz = -sample.dir.z;
      const impactSpeed = Math.max(0, -(state.vx * sample.dir.x + state.vz * sample.dir.z));
      if (impactSpeed > 0.1) {
        this.collisionCooldown = 0.26;
        return this.createCollision(state, nx, nz, impactSpeed, 'bâtiment', hit.point.x, hit.point.z, hit.point.y);
      }
      return false;
    }
    return false;
  }

  drawMap(ctx, state, large = false) {
    if (!ctx || !state) return;
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    const size = Math.min(width, height);
    const pad = large ? 28 : 10;
    const extent = PLAYABLE_HALF_EXTENT * 2;
    const scale = (size - pad * 2) / extent;
    const px = width * 0.5 + state.x * scale;
    const py = height * 0.5 + state.z * scale;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#09141c';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(255,255,255,.12)';
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      const p = size * 0.5 + i * (size - pad * 2) / 5;
      ctx.beginPath(); ctx.moveTo(p, pad); ctx.lineTo(p, size - pad); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pad, p); ctx.lineTo(size - pad, p); ctx.stroke();
    }
    ctx.strokeStyle = '#e7aa68';
    ctx.lineWidth = large ? 3 : 1.5;
    ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${large ? 14 : 9}px sans-serif`;
    ctx.fillText('SHINJUKU · TOKYO', pad + 5, pad + (large ? 22 : 14));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-state.yaw);
    ctx.fillStyle = '#47d8ef';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.62)';
    ctx.font = '10px sans-serif';
    ctx.fillText('5,4 km', pad + 5, height - pad - 5);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.disposeFallbackStreet();
    this.disposeSupplementalGroup(this.nightDressingGroup);
    this.nightDressingGroup = null;
    this.nightDressingColliders.length = 0;
    this.disposeSupplementalGroup(this.proceduralVegetationGroup);
    this.disposeSupplementalGroup(this.proceduralFurnitureGroup);
    this.proceduralVegetationGroup=null;this.proceduralFurnitureGroup=null;
    this.pedestrians?.dispose();this.pedestrians=null;
    this.streetAssets?.dispose();this.streetAssets=null;this.streetLifeAnchor=null;
    for (const layer of this.layers.values()) {
      this.scene.remove(layer.tiles.group);
      layer.tiles.dispose();
    }
    this.layers.clear();
    this.dracoLoader?.dispose();
    for (const entry of this.orthoTiles.values()) {
      this.orthoGroup.remove(entry.mesh);
      entry.material.map?.dispose();
      entry.material.dispose();
    }
    this.orthoTiles.clear();
    this.orthoPending.clear();
    this.orthoDesired.clear();
    this.orthoGeometry.dispose();
    this.roadPBRTextures?.dispose();
    this.roadPBRTextures = null;
    this.scene.remove(this.orthoGroup);
    this.boundaryLine.geometry.dispose();
    this.boundaryLine.material.dispose();
    this.scene.remove(this.boundaryLine);
  }
}
