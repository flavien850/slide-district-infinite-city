import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

// One Basis transcoder per WebGL renderer is shared by every gameplay GLB loader.
const transcoderByRenderer = new WeakMap();

export function createGLTFModelLoader(renderer, manager) {
  if (!renderer?.isWebGLRenderer) {
    throw new Error('Un WebGLRenderer est requis pour décoder les textures KTX2 des modèles 3D.');
  }

  const loader = new GLTFLoader(manager);
  let transcoder = transcoderByRenderer.get(renderer);

  if (!transcoder) {
    transcoder = new KTX2Loader(manager);
    transcoder.setTranscoderPath(import.meta.env.BASE_URL + 'basis/');
    transcoder.setWorkerLimit(2);
    transcoder.detectSupport(renderer);
    transcoderByRenderer.set(renderer, transcoder);
  }

  loader.setKTX2Loader(transcoder);
  return loader;
}

export function disposeGLTFModelTranscoders(renderer) {
  const transcoder = renderer ? transcoderByRenderer.get(renderer) : null;
  if (!transcoder) return false;
  transcoder.dispose();
  transcoderByRenderer.delete(renderer);
  return true;
}
