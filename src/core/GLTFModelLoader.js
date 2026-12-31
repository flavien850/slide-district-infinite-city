import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Texture transcoding is shared once per renderer; geometry uses Three.js Meshopt.
const transcoderByRenderer = new WeakMap();

export function getSharedKTX2Loader(renderer, manager) {
  if (!renderer?.isWebGLRenderer) return null;
  let transcoder = transcoderByRenderer.get(renderer);
  if (!transcoder) {
    transcoder = new KTX2Loader(manager);
    transcoder.setTranscoderPath(import.meta.env.BASE_URL + 'basis/');
    transcoder.setWorkerLimit(2);
    transcoder.detectSupport(renderer);
    transcoderByRenderer.set(renderer, transcoder);
  }
  return transcoder;
}

export function createGLTFModelLoader(renderer, manager) {
  const loader = new GLTFLoader(manager);
  loader.setMeshoptDecoder(MeshoptDecoder);
  const transcoder = getSharedKTX2Loader(renderer, manager);
  if (transcoder) loader.setKTX2Loader(transcoder);
  return loader;
}

export function disposeGLTFModelTranscoders(renderer) {
  const transcoder = renderer ? transcoderByRenderer.get(renderer) : null;
  if (!transcoder) return false;
  transcoder.dispose();
  transcoderByRenderer.delete(renderer);
  return true;
}
