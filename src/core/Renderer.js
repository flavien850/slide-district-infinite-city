import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadDiagnostics } from './LoadDiagnostics.js';

const GRADE_SHADER = {
  uniforms: { tDiffuse: { value: null }, amount: { value: 0.18 }, vignette: { value: 0.22 }, grain: { value: 0.012 }, time: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float amount; uniform float vignette; uniform float grain; uniform float time; varying vec2 vUv;
    float noise(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+time*13.0)*43758.5453);}
    void main(){vec4 c=texture2D(tDiffuse,vUv); vec3 col=c.rgb; float l=dot(col,vec3(.2126,.7152,.0722));
      vec3 cool=col*vec3(.94,1.015,1.055); vec3 warm=col*vec3(1.055,1.005,.94); col=mix(cool,warm,smoothstep(.15,.82,l)*.30);
      col=mix(col,vec3(l),-amount*.05); col=pow(max(col,vec3(0.0)),vec3(.985));
      float d=distance(vUv,vec2(.5)); col*=1.0-vignette*smoothstep(.32,.78,d);
      col+=(noise(vUv*vec2(1800.,1000.))-.5)*grain; gl_FragColor=vec4(col,c.a);
    }`
};

export class GameRenderer {
  constructor(canvas, quality = 'auto', diagnostics = loadDiagnostics) {
    this.canvas = canvas;
    this.diagnostics = diagnostics;
    this.disposed = false;
    this.quality = quality;
    this.profile = this.resolveQuality(quality);
    const gl = canvas.getContext('webgl2', { antialias: this.profile.antialias, alpha: false, powerPreference: 'high-performance', stencil: false, depth: true, preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL 2 indisponible. Mets à jour Chrome et active l’accélération graphique.');
    this.renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: this.profile.antialias, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.profile.pixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = this.profile.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = true;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9ab5c5);
    this.scene.fog = new THREE.FogExp2(0x9ab5c5, 0.00155);
    this.camera = new THREE.PerspectiveCamera(67, window.innerWidth / window.innerHeight, 0.1, 950);
    this.camera.position.set(0, 5, -12);
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.composer = null;
    this.bloomPass = null;
    this.gradePass = null;
    this.resizeHandler = () => this.resize();
    window.addEventListener('resize', this.resizeHandler, { passive: true });
    this.setupLights();
    this.setupEnvironment();
    this.setupPostProcessing();
    this.fpsFrames = 0; this.fpsTime = 0; this.fps = 60; this.scaleTimer = 0;
  }

  resolveQuality(q) {
    const memory = navigator.deviceMemory || 4;
    const cores = navigator.hardwareConcurrency || 4;
    const chromeOS = /CrOS|Chromebook/i.test(navigator.userAgent);
    const lowDevice = memory <= 4 || cores <= 4 || chromeOS;
    // Auto starts conservatively on Chromebooks / low-memory devices so the
    // first scene does not allocate expensive shadows and bloom by default.
    if (q === 'auto') q = lowDevice ? 'low' : 'balanced';
    if (q === 'low') return { name: 'ÉCONOMIE', pixelRatio: 0.85, antialias: false, shadows: false, shadowSize: 512, bloom: false, bloomStrength: 0, renderScale: 0.78, far: 270, pedestrians: 8, traffic: 3 };
    if (q === 'high') return { name: 'ÉLEVÉ', pixelRatio: 1.45, antialias: true, shadows: true, shadowSize: 1536, bloom: true, bloomStrength: 0.45, renderScale: 1, far: 600, pedestrians: 28, traffic: 7 };
    return { name: 'ÉQUILIBRÉ', pixelRatio: 1.12, antialias: false, shadows: true, shadowSize: 768, bloom: true, bloomStrength: 0.25, renderScale: 0.9, far: 390, pedestrians: 16, traffic: 5 };
  }

  setupLights() {
    this.hemi = new THREE.HemisphereLight(0xc3e0ff, 0x303038, 1.2);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffdfb1, 3.2);
    this.sun.position.set(-75, 110, 30);
    this.sun.castShadow = this.profile.shadows;
    this.sun.shadow.mapSize.set(this.profile.shadowSize, this.profile.shadowSize);
    this.sun.shadow.camera.left = -100; this.sun.shadow.camera.right = 100;
    this.sun.shadow.camera.top = 100; this.sun.shadow.camera.bottom = -100;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 280;
    this.sun.shadow.bias = -0.00022;
    this.sun.shadow.normalBias = 0.025;
    this.scene.add(this.sun);
    this.sunTarget = new THREE.Object3D(); this.scene.add(this.sunTarget); this.sun.target = this.sunTarget;
    this.fill = new THREE.DirectionalLight(0x78a9e3, 0.55); this.fill.position.set(60, 35, -80); this.scene.add(this.fill);
  }

  setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    this.scene.environment = env;
    room.dispose(); pmrem.dispose();
    this.environmentTexture = env;
    // Prefer the locally installed HDRI so the published game does not wait on a third-party host.
    const candidates = [
      { url: `${import.meta.env.BASE_URL}assets/hdri/urban-street-01.hdr`, id: 'environment-hdri-local', label: 'HDRI locale', timeout: 6500 },
      { url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/urban_street_01_1k.hdr', id: 'environment-hdri-online', label: 'HDRI Poly Haven', timeout: 11000 },
    ];
    this.diagnostics.start('environment-hdri', 'Éclairage HDRI', 'Une carte de réflexion de studio reste active pendant la recherche du HDRI urbain.');
    this.hdriPromise = (async () => {
      for (const candidate of candidates) {
        this.diagnostics.start(candidate.id, candidate.label, `Recherche de ${new URL(candidate.url, location.href).host}…`);
        const hdr = await new Promise((resolve) => {
          let settled = false;
          const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            this.diagnostics.fallback(candidate.id, candidate.label, `Délai dépassé après ${Math.round(candidate.timeout / 1000)} s.`);
            resolve(null);
          }, candidate.timeout);
          new RGBELoader().load(candidate.url, (texture) => {
            if (settled) { texture.dispose(); return; }
            settled = true; clearTimeout(timer); resolve(texture);
          }, (event) => {
            if (settled) return;
            const percent = event?.total > 0 ? Math.round(event.loaded / event.total * 100) : null;
            const detail = event?.loaded ? `${(event.loaded / 1024 / 1024).toFixed(2)} Mo reçus` : 'Téléchargement HDRI…';
            this.diagnostics.progress(candidate.id, candidate.label, percent === null ? detail : `${detail} · ${percent}%`, percent);
          }, (error) => {
            if (settled) return;
            settled = true; clearTimeout(timer);
            this.diagnostics.fallback(candidate.id, candidate.label, error?.message || 'Ressource indisponible.');
            resolve(null);
          });
        });
        if (!hdr) continue;
        if (this.disposed) { hdr.dispose(); return false; }
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        const gen = new THREE.PMREMGenerator(this.renderer);
        const tex = gen.fromEquirectangular(hdr).texture;
        const previousEnvironment = this.environmentTexture;
        this.scene.environment = tex;
        this.environmentTexture = tex;
        if (previousEnvironment && previousEnvironment !== tex) previousEnvironment.dispose();
        hdr.dispose(); gen.dispose();
        this.diagnostics.done('environment-hdri', 'Éclairage HDRI', `Réflexions urbaines chargées depuis ${candidate.label}.`);
        return true;
      }
      this.diagnostics.fallback('environment-hdri', 'Éclairage HDRI', 'Les deux sources sont indisponibles ; l’environnement de studio intégré reste actif.');
      return false;
    })();
  }

  setupPostProcessing() {
    if (!this.profile.bloom) return;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), this.profile.bloomStrength, 0.45, 0.78);
    this.bloomPass.threshold = 0.78;
    this.bloomPass.radius = 0.55;
    this.composer.addPass(this.bloomPass);
    this.gradePass = new ShaderPass(GRADE_SHADER);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(new OutputPass());
  }

  setQuality(q) {
    const old = this.profile;
    this.profile = this.resolveQuality(q);
    this.quality = q;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.profile.pixelRatio));
    this.renderer.shadowMap.enabled = this.profile.shadows;
    this.sun.castShadow = this.profile.shadows;
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.sun.shadow.mapSize.set(this.profile.shadowSize, this.profile.shadowSize);
    this.sun.shadow.needsUpdate = true;
    if (this.profile.bloom && !this.composer) this.setupPostProcessing();
    if (this.profile.bloom && this.bloomPass) {
      this.bloomPass.strength = this.profile.bloomStrength;
      this.bloomPass.radius = this.profile.name === 'ÉLEVÉ' ? 0.62 : 0.48;
      this.bloomPass.threshold = this.profile.name === 'ÉLEVÉ' ? 0.72 : 0.82;
    }
    if (!this.profile.bloom && this.composer) { this.composer.dispose(); this.composer = null; this.bloomPass = null; this.gradePass = null; }
    this.resize();
    return { old, current: this.profile };
  }

  updateLighting({ time = 15, wetness = 0, city = 'tokyo' } = {}) {
    const day = Math.max(0, Math.sin((time - 6) / 24 * Math.PI * 2));
    const dusk = Math.exp(-Math.pow((time - 19.2) / 1.8, 2));
    const night = 1 - day;
    const sky = new THREE.Color().setRGB(0.025 + day * 0.33 + dusk * 0.28, 0.045 + day * 0.49 + dusk * 0.12, 0.09 + day * 0.58 - dusk * 0.03);
    this.scene.background.copy(sky);
    this.scene.fog.color.copy(sky);
    this.scene.fog.density = 0.0011 + night * 0.00065;
    this.sun.intensity = 0.06 + day * 3.1 + dusk * 0.85;
    this.sun.color.setRGB(1, 0.80 + day * 0.16, 0.62 + day * 0.34);
    this.sun.position.set(-75, 15 + day * 120, 35);
    this.hemi.intensity = 0.12 + day * 1.25;
    this.hemi.color.set(0x9acfff); this.hemi.groundColor.set(0x282b33);
    this.fill.intensity = 0.12 + night * 0.24;
    this.renderer.toneMappingExposure = 0.80 + day * 0.28 + dusk * 0.08;
    if (this.gradePass) this.gradePass.uniforms.amount.value = night * 0.32 + dusk * 0.12;
    return { day, night, dusk };
  }

  update(dt) {
    this.elapsed += dt;
    if (this.gradePass) this.gradePass.uniforms.time.value = this.elapsed;
    this.fpsFrames++;
    this.fpsTime += dt;
    this.scaleTimer += dt;
    if (this.fpsTime > 1) { this.fps = this.fpsFrames / this.fpsTime; this.fpsFrames = 0; this.fpsTime = 0; }
    if (this.scaleTimer > 3) {
      this.scaleTimer = 0;
      if (this.fps < 34 && this.renderer.getPixelRatio() > 0.75) this.renderer.setPixelRatio(Math.max(0.75, this.renderer.getPixelRatio() * 0.88));
      else if (this.fps > 56 && this.renderer.getPixelRatio() < this.profile.pixelRatio) this.renderer.setPixelRatio(Math.min(this.profile.pixelRatio, this.renderer.getPixelRatio() * 1.04));
    }
  }

  render() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener('resize', this.resizeHandler);
    this.composer?.dispose();
    this.renderer.dispose();
    this.environmentTexture?.dispose();
  }
}
