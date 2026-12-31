import './prepare-home-artwork.mjs';
import { cp, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const decoderSets = [
  {
    label: 'DRACO GLTF',
    source: path.join(root, 'node_modules/three/examples/jsm/libs/draco/gltf'),
    destination: path.join(root, 'public/draco/gltf'),
    requiredFiles: ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js'],
  },
  {
    label: 'Basis KTX2',
    source: path.join(root, 'node_modules/three/examples/jsm/libs/basis'),
    destination: path.join(root, 'public/basis'),
    requiredFiles: ['basis_transcoder.js', 'basis_transcoder.wasm'],
  },
];

for (const set of decoderSets) {
  await mkdir(set.destination, { recursive: true });
  for (const name of set.requiredFiles) {
    const sourceFile = path.join(set.source, name);
    try {
      const info = await stat(sourceFile);
      if (!info.isFile() || info.size < 1024) throw new Error('Fichier invalide ou trop petit.');
    } catch (error) {
      throw new Error(`Décodeur ${set.label} introuvable dans three.js : ${sourceFile} (${error?.message || error})`);
    }
  }
  await cp(set.source, set.destination, { recursive: true, force: true });
  const totalBytes = (await Promise.all(set.requiredFiles.map(async (name) => (await stat(path.join(set.destination, name))).size)))
    .reduce((sum, size) => sum + size, 0);
  console.log(`${set.label} installé localement : ${set.requiredFiles.join(', ')} · ${(totalBytes / 1024).toFixed(0)} Ko.`);
}
