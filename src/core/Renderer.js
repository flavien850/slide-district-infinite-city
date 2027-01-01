import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadDiagnostics } from './LoadDiagnostics.js';

const GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    amount: { value: 0.18 },
    vignette: { value: 0.22 },
    grain: { value: 0.006 },
    time: { value: 0 },
    wetness: { value: 0 },
    night: { value: 0 },
    cityTint: { value: new THREE.Vector3(0.01, 0.025, 0.04) },
  },
  vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float amount;
    uniform float vignette;
    uniform float grain;
    uniform float time;
    uniform float wetness;
    uniform float night;
    uniform vec3 cityTint;
    varying vec2 vUv;
    float noise(vec2 p){
      return fract(sin(dot(p,vec2(12.9898,78.233))+time*13.0)*43758.5453);
    }
    void main(){
      vec4 source=texture2D(tDiffuse,vUv);
      vec3 col=max(source.rgb,vec3(0.0));
      float l=dot(col,vec3(.2126,.7152,.0722));
      float shadowWeight=1.0-smoothstep(.08,.72,l);
      float highlightWeight=smoothstep(.42,.95,l);

      // Controlled film contrast keeps dark bodywork readable while retaining bright neon.
      col=(col-vec3(.18))*(1.035+amount*.045)+vec3(.18);
      vec3 coolShadows=vec3(.012,.036,.060)+cityTint*.35;
      vec3 warmHighlights=vec3(.070,.030,.008);
      col+=coolShadows*shadowWeight*amount;
      col+=warmHighlights*highlightWeight*amount;

      float luminance=dot(col,vec3(.2126,.7152,.0722));
      col=mix(vec3(luminance),col,1.035-wetness*.045);
      col=mix(col,col*vec3(1.015,1.0,.975),wetness*.14);
      col=pow(max(col,vec3(0.0)),vec3(.985));

      vec2 centred=(vUv-vec2(.5))*vec2(1.0,.92);
      float edge=dot(centred,centred);
      float vignetteAmount=vignette*(.70+night*.42);
      col*=1.0-vignetteAmount*smoothstep(.12,.66,edge);

      float grainAmount=grain*(.55+night*.45);
      col+=(noise(vUv*vec2(1800.,1000.))-.5)*grainAmount;
      gl_FragColor=vec4(max(col,vec3(0.0)),source.a);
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
    this.renderer.toneMappingExposure = 0.76;
    this.renderer.shadowMap.enabled = this.profile.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = true;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9ab5c5);
    this.scene.fog = new THREE.FogExp2(0x9ab5c5, 0.00028);
    this.camera = new THREE.PerspectiveCamera(67, window.innerWidth / window.innerHeight, 0.1, 6200);
    this.camera.position.set(0, 5, -12);
    this.sky = new Sky();
    this.sky.scale.setScalar(450000);
    this.sky.material.depthWrite = false;
    this.sky.frustumCulled = false;
    this.skySunPosition = new THREE.Vector3(0, 1, 0);
    this.sky.position.copy(this.camera.position);
    this.scene.add(this.sky);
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
    const memory = navigator.deviceMemory || 8;
    const cores = navigator.hardwareConcurrency || 8;
    const lowDevice = memory <= 4 || cores <= 4;
    // Use measured memory and CPU capacity, not the operating-system brand.
    // Modern Chromebooks can have enough GPU/CPU headroom for balanced rendering.
    if (q === 'auto') q = lowDevice ? 'low' : 'balanced';
    if (q === 'low') return { name: 'ÉCONOMIE', pixelRatio: 0.85, antialias: false, shadows: false, shadowSize: 512, bloom: false, bloomStrength: 0, renderScale: 0.78, far: 270, pedestrians: 8, traffic: 4 };
    if (q === 'high') return { name: 'ÉLEVÉ', pixelRatio: 1.45, antialias: true, shadows: true, shadowSize: 1536, bloom: true, bloomStrength: 0.52, renderScale: 1, far: 620, pedestrians: 30, traffic: 11 };
    if (q === 'ultra') return { name: 'ULTRA', pixelRatio: 1.7, antialias: true, shadows: true, shadowSize: 2048, bloom: true, bloomStrength: 0.68, renderScale: 1, far: 690, pedestrians: 36, traffic: 14 };
    return { name: 'ÉQUILIBRÉ', pixelRatio: 1.12, antialias: false, shadows: true, shadowSize: 768, bloom: true, bloomStrength: 0.25, renderScale: 0.9, far: 390, pedestrians: 16, traffic: 7 };
  }

  setupLights() {
    this.hemi = new THREE.HemisphereLight(0xc3e0ff, 0x303038, 0.82);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffdfb1, 1.7);
    this.sun.position.set(-75, 110, 30);
    this.sun.castShadow = this.profile.shadows;
    this.sun.shadow.mapSize.set(this.profile.shadowSize, this.profile.shadowSize);
    this.sun.shadow.camera.left = -100; this.sun.shadow.camera.right = 100;
    this.sun.shadow.camera.top = 100; this.sun.shadow.camera.bottom = -100;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 280;
    this.sun.shadow.bias = -0.00022;
    this.sun.shadow.normalBias = 0.025;
    this.sun.shadow.radius = this.profile.name === 'ULTRA' ? 5 : this.profile.name === 'ÉLEVÉ' ? 3 : 2;
    this.scene.add(this.sun);
    this.sunTarget = new THREE.Object3D(); this.scene.add(this.sunTarget); this.sun.target = this.sunTarget;
    this.fill = new THREE.DirectionalLight(0x78a9e3, 0.32); this.fill.position.set(60, 35, -80); this.scene.add(this.fill);
  }

  setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.62;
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
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), this.profile.bloomStrength, 0.42, 0.86);
    this.bloomPass.threshold = 0.86;
    this.bloomPass.radius = 0.42;
    this.composer.addPass(this.bloomPass);
    this.gradePass = new ShaderPass(GRADE_SHADER);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(new OutputPass());
  }

  setRenderPixelRatio(value) {
    const ratio = Math.max(0.62, Math.min(Number(value) || 1, 2));
    this.renderer.setPixelRatio(ratio);
    this.composer?.setPixelRatio?.(ratio);
    return ratio;
  }

  setQuality(q) {
    const old = this.profile;
    this.profile = this.resolveQuality(q);
    this.quality = q;
    this.setRenderPixelRatio(Math.min(window.devicePixelRatio || 1, this.profile.pixelRatio));
    this.renderer.shadowMap.enabled = this.profile.shadows;
    this.sun.castShadow = this.profile.shadows;
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.sun.shadow.mapSize.set(this.profile.shadowSize, this.profile.shadowSize);
    this.sun.shadow.radius = this.profile.name === 'ULTRA' ? 5 : this.profile.name === 'ÉLEVÉ' ? 3 : 2;
    this.sun.shadow.needsUpdate = true;
    if (this.profile.bloom && !this.composer) this.setupPostProcessing();
    if (this.profile.bloom && this.bloomPass) {
      this.bloomPass.strength = this.profile.bloomStrength;
      this.bloomPass.radius = this.profile.name === 'ÉLEVÉ' ? 0.44 : 0.38;
      this.bloomPass.threshold = this.profile.name === 'ÉLEVÉ' ? 0.86 : 0.90;
    }
    if (!this.profile.bloom && this.composer) { this.composer.dispose(); this.composer = null; this.bloomPass = null; this.gradePass = null; }
    this.resize();
    return { old, current: this.profile };
  }

  updateLighting({ time = 15, wetness = 0, city = 'tokyo' } = {}) {
    const day = Math.max(0, Math.sin((time - 6) / 24 * Math.PI * 2));
    const dusk = Math.exp(-Math.pow((time - 19.2) / 1.8, 2));
    const night = 1 - day;
    const wet = Math.max(0, Math.min(1, wetness));
    const cityTints = {
      tokyo: new THREE.Vector3(0.015, 0.045, 0.075),
      paris: new THREE.Vector3(0.075, 0.045, 0.018),
      la: new THREE.Vector3(0.075, 0.030, 0.012),
      port: new THREE.Vector3(0.065, 0.050, 0.020),
      alps: new THREE.Vector3(0.020, 0.055, 0.070),
      forest: new THREE.Vector3(0.025, 0.060, 0.035),
      desert: new THREE.Vector3(0.090, 0.047, 0.016),
      london: new THREE.Vector3(0.080, 0.050, 0.023),
      seoul: new THREE.Vector3(0.025, 0.060, 0.105),
      dubai: new THREE.Vector3(0.090, 0.060, 0.024),
      neo: new THREE.Vector3(0.090, 0.025, 0.105),
    };
    const sky = new THREE.Color().setRGB(0.010 + day * 0.105 + dusk * 0.09, 0.018 + day * 0.17 + dusk * 0.05, 0.042 + day * 0.27 - dusk * 0.015);
    this.scene.background.copy(sky);
    this.scene.fog.color.copy(sky);
    // More restrained daylight preserves road texture and vehicle paint under
    // both PLATEAU's aerial tiles and the procedural PBR city materials.
    this.scene.fog.density = 0.000006 + night * 0.000028 + wet * 0.000014;
    const solarPhase = ((time - 6) / 12) * Math.PI;
    const sunElevation = Math.sin(solarPhase);
    const sunPhi = Math.acos(THREE.MathUtils.clamp(sunElevation, -0.98, 0.98));
    const sunTheta = THREE.MathUtils.degToRad(180 + (time - 12) * 15);
    this.skySunPosition.setFromSphericalCoords(1, sunPhi, sunTheta);
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms.sunPosition.value.copy(this.skySunPosition);
    skyUniforms.turbidity.value = 0.34 + wet * 0.95 + dusk * 0.42;
    skyUniforms.rayleigh.value = 0.24 + day * 0.06;
    skyUniforms.mieCoefficient.value = 0.00004 + wet * 0.00048 + dusk * 0.00022;
    skyUniforms.mieDirectionalG.value = 0.62;
    this.sky.position.copy(this.camera.position);
    this.sun.intensity = 0.03 + day * 0.42 + dusk * 0.14;
    this.sun.color.setRGB(1, 0.84 + day * 0.10, 0.72 + day * 0.18);
    this.sun.position.copy(this.skySunPosition).multiplyScalar(180);
    // Urban night scenes need a readable ambient floor: street fixtures and
    // vehicle lamps should shape the contrast, not leave every facade crushed.
    this.hemi.intensity = 0.18 + day * 0.25;
    this.hemi.color.set(0xa6cfff); this.hemi.groundColor.set(0x36323a);
    this.fill.intensity = 0.08 + night * 0.27 + wet * 0.035;
    this.renderer.toneMappingExposure = 0.53 + day * 0.045 + dusk * 0.025 - wet * 0.02;
    this.scene.environmentIntensity = 0.36 + day * 0.08 + night * 0.14 + wet * 0.06;
    if (this.gradePass) {
      this.gradePass.uniforms.amount.value = night * 0.62 + dusk * 0.34 + wet * 0.16;
      this.gradePass.uniforms.wetness.value = wet;
      this.gradePass.uniforms.night.value = night;
      this.gradePass.uniforms.cityTint.value.copy(cityTints[city] || cityTints.tokyo);
    }
    if (this.bloomPass) {
      const glowFactor = 0.20 + night * 0.48 + dusk * 0.20 + wet * 0.14;
      this.bloomPass.strength = this.profile.bloomStrength * glowFactor;
      this.bloomPass.threshold = Math.max(0.82, 0.95 - night * 0.12 - wet * 0.05);
      this.bloomPass.radius = 0.36 + night * 0.18 + wet * 0.06;
    }
    return { day, night, dusk, wetness: wet };
  }

  update(dt) {
    this.elapsed += dt;
    if (this.gradePass) this.gradePass.uniforms.time.value = this.elapsed;
    this.fpsFrames++;
    this.fpsTime += dt;
    this.scaleTimer += dt;
    if (this.fpsTime > 1) { this.fps = this.fpsFrames / this.fpsTime; this.fpsFrames = 0; this.fpsTime = 0; }
    if (this.scaleTimer > 1.5) {
      this.scaleTimer = 0;
      const ratio=this.renderer.getPixelRatio();
      const target=Math.min(window.devicePixelRatio||1,this.profile.pixelRatio);
      let nextRatio=ratio;
      if (this.fps < 38 && ratio > 0.62) nextRatio=Math.max(0.62,ratio*0.84);
      else if (this.fps < 47 && ratio > 0.68) nextRatio=Math.max(0.68,ratio*0.92);
      else if (this.fps < 53 && ratio > 0.74) nextRatio=Math.max(0.74,ratio*0.97);
      else if (this.fps > 58 && ratio < target) nextRatio=Math.min(target,ratio*1.025);
      if (Math.abs(nextRatio-ratio) > 0.001) this.setRenderPixelRatio(nextRatio);
    }
  }

  render() {
    this.sky.position.copy(this.camera.position);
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
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.environmentTexture?.dispose();
  }
}
