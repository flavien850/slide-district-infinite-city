import { cp, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'node_modules/three/examples/jsm/libs/draco/gltf');
const destination = path.join(root, 'public/draco/gltf');
const requiredFiles = ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js'];

await mkdir(destination, { recursive: true });
for (const name of requiredFiles) {
  const sourceFile = path.join(source, name);
  try {
    const info = await stat(sourceFile);
    if (!info.isFile() || info.size < 1024) throw new Error('Fichier invalide ou trop petit.');
  } catch (error) {
    throw new Error('Décodeur Draco introuvable dans three.js : ' + sourceFile + ' (' + (error?.message || error) + ')');
  }
}
await cp(source, destination, { recursive: true, force: true });
const totalBytes = (await Promise.all(requiredFiles.map(async (name) => (await stat(path.join(destination, name))).size)))
  .reduce((sum, size) => sum + size, 0);
console.log('DRACO GLTF installé localement : ' + requiredFiles.join(', ') + ' · ' + (totalBytes / 1024).toFixed(0) + ' Ko.');
