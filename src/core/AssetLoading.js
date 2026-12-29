import { loadDiagnostics } from './LoadDiagnostics.js';

function disposeLateScene(root) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  root?.traverse?.((object) => {
    if (!object.isMesh) return;
    if (object.geometry) geometries.add(object.geometry);
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) {
      if (!material) continue;
      materials.add(material);
      for (const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap']) if (material[key]) textures.add(material[key]);
    }
  });
  geometries.forEach((value) => value.dispose());textures.forEach((value) => value.dispose());materials.forEach((value) => value.dispose());
}

function hostLabel(url) {
  try { return new URL(url, location.href).host; } catch { return 'ressource externe'; }
}

/**
 * Loads a GLTF without making game startup depend on a remote server.
 * Resolves to null after timeout/error; a late successful download can still be
 * installed through onLateSuccess. The loading panel records every transition.
 */
export function loadGLTFWithStatus(loader, url, stageId, label, {
  timeoutMs = 12000,
  onLateSuccess = null,
} = {}) {
  loadDiagnostics.start(stageId, label, `Connexion à ${hostLabel(url)}…`);
  return new Promise((resolve) => {
    let settled = false;
    let timedOut = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      timedOut = true;
      const message = `Délai dépassé après ${Math.round(timeoutMs / 1000)} s (${hostLabel(url)}). Le modèle de secours reste actif.`;
      loadDiagnostics.fallback(stageId, label, message);
      resolve(null);
    }, timeoutMs);

    loader.load(url, (gltf) => {
      if (settled) {
        if (timedOut) {
          if (onLateSuccess) {
            loadDiagnostics.done(stageId, label, `Téléchargement terminé après le délai initial (${hostLabel(url)}).`);
            try { onLateSuccess(gltf); } catch (error) { disposeLateScene(gltf.scene); loadDiagnostics.error(stageId, label, error?.message || error); }
          } else disposeLateScene(gltf.scene);
        }
        return;
      }
      settled = true;
      clearTimeout(timer);
      loadDiagnostics.done(stageId, label, `Modèle chargé depuis ${hostLabel(url)}.`);
      resolve(gltf);
    }, (event) => {
      const percent = event?.total > 0 ? Math.round(event.loaded / event.total * 100) : null;
      const loaded = event?.loaded ? `${(event.loaded / 1024 / 1024).toFixed(2)} Mo reçus` : 'Téléchargement…';
      loadDiagnostics.progress(stageId, label, percent === null ? loaded : `${loaded} · ${percent}%`, percent);
    }, (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const message = error?.message || error?.target?.statusText || 'Téléchargement impossible';
      loadDiagnostics.fallback(stageId, label, `${message} (${hostLabel(url)}). Modèle de secours utilisé.`);
      resolve(null);
    });
  });
}

export function withTimeout(promise, timeoutMs, fallbackValue = null) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallbackValue), timeoutMs)),
  ]);
}
