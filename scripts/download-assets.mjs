import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_MODEL_BYTES = 32 * 1024 * 1024;
const MAX_TEXTURE_BYTES = 20 * 1024 * 1024;
const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 40_000;

// Only resources whose model page/download and CC0 status were checked are listed here.
// A failed optional asset never prevents the playable procedural fallback from starting.
export const MANIFEST = [
  // Download the free starter vehicle first so the showroom can use the HD local GLB immediately.
  { id: 'sports-car', category: 'cars', url: 'https://cdn.3dassets.dev/assets/32495/v1/model.glb', file: 'public/assets/models/mid-engine-sports-car.glb', license: 'CC0-1.0' },
  { id: 'engine-loop-0', category: 'audio', url: 'https://opengameart.org/sites/default/files/loop_0.wav', source: 'https://opengameart.org/content/racing-car-engine-sound-loops', author: 'domasx2', file: 'public/audio/engine/loop_0.wav', license: 'CC0-1.0' },
  { id: 'engine-loop-1', category: 'audio', url: 'https://opengameart.org/sites/default/files/loop_1.wav', source: 'https://opengameart.org/content/racing-car-engine-sound-loops', author: 'domasx2', file: 'public/audio/engine/loop_1.wav', license: 'CC0-1.0' },
  { id: 'engine-loop-2', category: 'audio', url: 'https://opengameart.org/sites/default/files/loop_2.wav', source: 'https://opengameart.org/content/racing-car-engine-sound-loops', author: 'domasx2', file: 'public/audio/engine/loop_2.wav', license: 'CC0-1.0' },
  { id: 'engine-loop-3', category: 'audio', url: 'https://opengameart.org/sites/default/files/loop_3.wav', source: 'https://opengameart.org/content/racing-car-engine-sound-loops', author: 'domasx2', file: 'public/audio/engine/loop_3.wav', license: 'CC0-1.0' },
  { id: 'engine-loop-4', category: 'audio', url: 'https://opengameart.org/sites/default/files/loop_4.wav', source: 'https://opengameart.org/content/racing-car-engine-sound-loops', author: 'domasx2', file: 'public/audio/engine/loop_4.wav', license: 'CC0-1.0' },
  { id: 'engine-loop-5', category: 'audio', url: 'https://opengameart.org/sites/default/files/loop_5.wav', source: 'https://opengameart.org/content/racing-car-engine-sound-loops', author: 'domasx2', file: 'public/audio/engine/loop_5.wav', license: 'CC0-1.0' },
  { id: 'city-blue-sports', category: 'traffic-vehicles', url: 'https://tevy.dev/models/electric-gt/v1/lod1.glb', file: 'public/assets/models/city-blue-sports.glb', license: 'CC0-1.0' },
  { id: 'city-modern-sedan', category: 'traffic-vehicles', url: 'https://tevy.dev/models/family-sedan/v1/lod1.glb', file: 'public/assets/models/city-modern-sedan.glb', license: 'CC0-1.0' },
  { id: 'city-navy-sedan', category: 'traffic-vehicles', url: 'https://tevy.dev/models/estate-car/v1/lod1.glb', file: 'public/assets/models/city-navy-sedan.glb', license: 'CC0-1.0' },
  { id: 'city-blue-sedan', category: 'traffic-vehicles', url: 'https://tevy.dev/models/city-taxi/v1/lod1.glb', file: 'public/assets/models/city-blue-sedan.glb', license: 'CC0-1.0' },
  { id: 'sport-hatch', category: 'cars', url: 'https://cdn.3dassets.dev/assets/32494/v1/model.glb', file: 'public/assets/models/hot-hatch-cc0.glb', license: 'CC0-1.0' },
  { id: 'premium-sedan', category: 'cars', url: 'https://cdn.3dassets.dev/assets/32492/v1/model.glb', file: 'public/assets/models/executive-saloon-cc0.glb', license: 'CC0-1.0' },
  { id: 'gt-coupe', category: 'cars', url: 'https://cdn.3dassets.dev/assets/32488/v1/model.glb', file: 'public/assets/models/grand-touring-coupe.glb', license: 'CC0-1.0' },
  { id: 'sport-sedan', category: 'cars', url: 'https://cdn.3dassets.dev/assets/32514/v1/model.glb', file: 'public/assets/models/sports-saloon-cc0.glb', license: 'CC0-1.0' },
  { id: 'coupe-suv', category: 'cars', url: 'https://cdn.3dassets.dev/assets/32518/v1/model.glb', file: 'public/assets/models/coupe-suv-cc0.glb', license: 'CC0-1.0' },
  { id: 'convertible', category: 'cars', url: 'https://cdn.3dassets.dev/assets/32491/v1/model.glb', file: 'public/assets/models/convertible-roof-up.glb', license: 'CC0-1.0' },
  { id: 'drift-classic-coupe', category: 'cars', url: 'https://cdn.3dassets.dev/assets/32515/v1/model.glb', file: 'public/assets/models/classic-muscle-coupe.glb', license: 'CC0-1.0' },
  { id: 'red-sports-coupe', category: 'cars', url: 'https://tevy.dev/models/rally-car/v1/lod0.glb', file: 'public/assets/models/red-sports-coupe.glb', license: 'CC0-1.0' },
  { id: 'retro-wedge', category: 'cars', url: 'https://tevy.dev/models/classic-coupe/v1/lod0.glb', file: 'public/assets/models/retro-wedge.glb', license: 'CC0-1.0' },
  { id: 'city-bus', category: 'traffic-vehicles', url: 'https://tevy.dev/models/city-bus/v1/lod1.glb', file: 'public/assets/models/city-transit-bus.glb', license: 'CC0-1.0' },
  { id: 'licensed-taxi', category: 'traffic-vehicles', url: 'https://tevy.dev/models/city-taxi/v1/lod1.glb', file: 'public/assets/models/yellow-taxi-cab.glb', license: 'CC0-1.0' },
  { id: 'delivery-van', category: 'traffic-vehicles', url: 'https://tevy.dev/models/delivery-van/v1/lod1.glb', file: 'public/assets/models/electric-delivery-van.glb', license: 'CC0-1.0' },
  { id: 'road-motorcycle', category: 'traffic-vehicles', url: 'https://tevy.dev/models/delivery-scooter/v1/lod1.glb', file: 'public/assets/models/blue-sport-bike.glb', license: 'CC0-1.0' },
  { id: 'double-decker-bus', category: 'traffic-vehicles', url: 'https://tevy.dev/models/city-bus/v1/lod1.glb', file: 'public/assets/models/double-decker-bus.glb', license: 'CC0-1.0' },
  { id: 'neon-transit-bench', category: 'street-props', url: 'https://tevy.dev/models/park-bench/v1/lod1.glb', file: 'public/assets/models/neon-transit-bench.glb', license: 'CC0-1.0' },
  { id: 'slatted-park-bench', category: 'street-props', url: 'https://tevy.dev/models/park-bench/v1/lod1.glb', file: 'public/assets/models/slatted-park-bench.glb', license: 'CC0-1.0' },
  { id: 'platform-shelter', category: 'street-props', url: 'https://tevy.dev/models/glass-bus-shelter/v1/lod1.glb', file: 'public/assets/models/platform-shelter.glb', license: 'CC0-1.0' },
  { id: 'recycling-station', category: 'street-props', url: 'https://tevy.dev/models/city-litter-bin/v1/lod1.glb', file: 'public/assets/models/recycling-station.glb', license: 'CC0-1.0' },
  { id: 'casual-walker', category: 'people', url: 'https://tevy.dev/models/casual-walker/v1/lod1.glb', file: 'public/assets/models/casual-walker.glb', license: 'CC0-1.0' },
  { id: 'casual-walker-lod0', category: 'people-close-lod', url: 'https://tevy.dev/models/casual-walker/v1/lod0.glb', file: 'public/assets/models/casual-walker-lod0.glb', license: 'CC0-1.0' },
  { id: 'hiker', category: 'people', url: 'https://tevy.dev/models/hiker/v1/lod1.glb', file: 'public/assets/models/hiker.glb', license: 'CC0-1.0' },
  { id: 'road-worker', category: 'people', url: 'https://tevy.dev/models/road-worker/v1/lod1.glb', file: 'public/assets/models/road-worker.glb', license: 'CC0-1.0' },
  { id: 'road-worker-lod0', category: 'people-close-lod', url: 'https://tevy.dev/models/road-worker/v1/lod0.glb', file: 'public/assets/models/road-worker-lod0.glb', license: 'CC0-1.0' },
  { id: 'construction-kit', category: 'construction', url: 'https://tevy.dev/models/scaffolding-kit/v1/lod1.glb', file: 'public/assets/models/construction-kit.glb', license: 'CC0-1.0' },
  { id: 'japanese-bookshop', category: 'street-props', url: 'https://tevy.dev/models/storefront-module/v2/lod1.glb', file: 'public/assets/models/japanese-bookshop.glb', license: 'CC0-1.0' },
  { id: 'japanese-external-staircase', category: 'street-props', url: 'https://tevy.dev/models/housing-facade-stair/v1/lod1.glb', file: 'public/assets/models/japanese-external-staircase.glb', license: 'CC0-1.0' },
  { id: 'realistic-street-lamp', category: 'street-props', url: 'https://tevy.dev/models/city-street-lamp/v1/lod1.glb', file: 'public/assets/models/modern-led-street-light.glb', license: 'CC0-1.0' },
  { id: 'japanese-cherry-tree', category: 'vegetation', url: 'https://tevy.dev/models/cherry-blossom-tree/v1/lod1.glb', file: 'public/assets/models/cherry-tree.glb', license: 'CC0-1.0' },
  { id: 'drink-vending-machine', category: 'street-props', url: 'https://tevy.dev/models/drink-vending-machine-blue/v1/lod0.glb', file: 'public/assets/models/drink-vending-machine.glb', license: 'CC0-1.0' },
  { id: 'traffic-family-sedan', category: 'traffic-vehicles', url: 'https://tevy.dev/models/family-sedan/v1/lod1.glb', file: 'public/assets/models/traffic-family-sedan.glb', license: 'CC0-1.0' },
  { id: 'traffic-electric-gt', category: 'traffic-vehicles', url: 'https://tevy.dev/models/electric-gt/v1/lod1.glb', file: 'public/assets/models/traffic-electric-gt.glb', license: 'CC0-1.0' },
  { id: 'traffic-supercar', category: 'traffic-vehicles', url: 'https://tevy.dev/models/supercar/v2/lod1.glb', file: 'public/assets/models/traffic-supercar.glb', license: 'CC0-1.0' },
  { id: 'traffic-suv', category: 'traffic-vehicles', url: 'https://tevy.dev/models/suv/v1/lod1.glb', file: 'public/assets/models/traffic-suv.glb', license: 'CC0-1.0' },
  { id: 'tevy-izakaya-front', category: 'urban-landmark', url: 'https://tevy.dev/models/izakaya-front/v1/lod0.glb', file: 'public/assets/models/izakaya-alley.glb', license: 'CC0-1.0' },
  { id: 'tevy-pencil-building', category: 'urban-landmark', url: 'https://tevy.dev/models/pencil-building/v1/lod1.glb', file: 'public/assets/models/japanese-school-street.glb', license: 'CC0-1.0' },
  { id: 'tevy-apartment-block', category: 'urban-landmark', url: 'https://tevy.dev/models/apartment-block/v2/lod1.glb', file: 'public/assets/models/apartment-block.glb', license: 'CC0-1.0' },
  { id: 'tevy-housing-facade-shop', category: 'urban-landmark', url: 'https://tevy.dev/models/housing-facade-shop/v1/lod1.glb', file: 'public/assets/models/tokyo-shop-facade.glb', license: 'CC0-1.0' },
  { id: 'tevy-ac-unit', category: 'street-props', url: 'https://tevy.dev/models/ac-unit-on-ground-blocks/v1/lod1.glb', file: 'public/assets/models/japanese-ac-unit.glb', license: 'CC0-1.0' },
  { id: 'japanese-school-street', category: 'urban-landmark', url: 'https://tevy.dev/models/pencil-building/v1/lod1.glb', file: 'public/assets/models/japanese-school-street.glb', license: 'CC0-1.0' },
  { id: 'izakaya-alley', category: 'urban-landmark', url: 'https://tevy.dev/models/izakaya-front/v1/lod0.glb', file: 'public/assets/models/izakaya-alley.glb', license: 'CC0-1.0' },
  { id: 'parked-sedan', category: 'parked-vehicles', url: 'https://tevy.dev/models/family-sedan/v1/lod1.glb', file: 'public/assets/models/realistic-black-car.glb', license: 'CC0-1.0' },
  { id: 'urban-street-01', category: 'hdri', url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/urban_street_01_1k.hdr', file: 'public/assets/hdri/urban-street-01.hdr', license: 'CC0-1.0' },
  {
    id: 'asphalt030-photogrammetry', category: 'pbr-textures', type: 'ambientcg-zip',
    url: 'https://ambientcg.com/get?file=Asphalt030_1K-JPG.zip',
    files: {
      'Asphalt030_1K-JPG_Color.jpg': 'public/assets/pbr/asphalt/Asphalt030_1K_Color.jpg',
      'Asphalt030_1K-JPG_NormalGL.jpg': 'public/assets/pbr/asphalt/Asphalt030_1K_NormalGL.jpg',
      'Asphalt030_1K-JPG_Roughness.jpg': 'public/assets/pbr/asphalt/Asphalt030_1K_Roughness.jpg',
    },
    license: 'CC0-1.0',
  },
  {
    id: 'asphalt033-granular-road', category: 'pbr-textures', type: 'ambientcg-zip',
    url: 'https://ambientcg.com/get?file=Asphalt033_1K-JPG.zip',
    files: {
      'Asphalt033_1K-JPG_Color.jpg': 'public/assets/pbr/asphalt/Asphalt033_1K_Color.jpg',
      'Asphalt033_1K-JPG_NormalGL.jpg': 'public/assets/pbr/asphalt/Asphalt033_1K_NormalGL.jpg',
      'Asphalt033_1K-JPG_Roughness.jpg': 'public/assets/pbr/asphalt/Asphalt033_1K_Roughness.jpg',
    },
    license: 'CC0-1.0',
  },
  {
    id: 'concrete047a-pavement', category: 'pbr-textures', type: 'ambientcg-zip',
    url: 'https://ambientcg.com/get?file=Concrete047A_1K-JPG.zip',
    files: {
      'Concrete047A_1K-JPG_Color.jpg': 'public/assets/pbr/concrete/Concrete047A_1K_Color.jpg',
      'Concrete047A_1K-JPG_NormalGL.jpg': 'public/assets/pbr/concrete/Concrete047A_1K_NormalGL.jpg',
      'Concrete047A_1K-JPG_Roughness.jpg': 'public/assets/pbr/concrete/Concrete047A_1K_Roughness.jpg',
    },
    license: 'CC0-1.0',
  },
  {
    id: 'bricks105-facade', category: 'pbr-textures', type: 'ambientcg-zip',
    url: 'https://ambientcg.com/get?file=Bricks105_1K-JPG.zip',
    files: {
      'Bricks105_1K-JPG_Color.jpg': 'public/assets/pbr/brick/Bricks105_1K_Color.jpg',
      'Bricks105_1K-JPG_NormalGL.jpg': 'public/assets/pbr/brick/Bricks105_1K_NormalGL.jpg',
      'Bricks105_1K-JPG_Roughness.jpg': 'public/assets/pbr/brick/Bricks105_1K_Roughness.jpg',
    },
    license: 'CC0-1.0',
  },
  {
    id: 'ground107-construction-rubble', category: 'pbr-textures', type: 'ambientcg-zip',
    url: 'https://ambientcg.com/get?file=Ground107_1K-JPG.zip',
    files: {
      'Ground107_1K-JPG_Color.jpg': 'public/assets/pbr/ground/Ground107_1K_Color.jpg',
      'Ground107_1K-JPG_NormalGL.jpg': 'public/assets/pbr/ground/Ground107_1K_NormalGL.jpg',
      'Ground107_1K-JPG_Roughness.jpg': 'public/assets/pbr/ground/Ground107_1K_Roughness.jpg',
    },
    license: 'CC0-1.0',
  },
  {
    id: 'asphalt-damage001-road-patches', category: 'pbr-textures', type: 'ambientcg-zip',
    url: 'https://ambientcg.com/get?file=AsphaltDamage001_1K-JPG.zip',
    files: {
      'AsphaltDamage001_1K-JPG_Color.jpg': 'public/assets/pbr/asphalt-damage/AsphaltDamage001_1K_Color.jpg',
      'AsphaltDamage001_1K-JPG_NormalGL.jpg': 'public/assets/pbr/asphalt-damage/AsphaltDamage001_1K_NormalGL.jpg',
      'AsphaltDamage001_1K-JPG_Roughness.jpg': 'public/assets/pbr/asphalt-damage/AsphaltDamage001_1K_Roughness.jpg',
    },
    license: 'CC0-1.0',
  },
];

const summary = [];

function findEndOfCentralDirectory(buffer) {
  const min = Math.max(0, buffer.length - 65_557);
  for (let offset = buffer.length - 22; offset >= min; offset--) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) return offset;
  }
  throw new Error('Archive ZIP invalide : signature de fin introuvable.');
}

/** Extracts selected files from a regular ZIP archive (stored or deflate entries). */
export function extractZipEntries(buffer, wantedNames = []) {
  const wanted = new Set(wantedNames);
  const eocd = findEndOfCentralDirectory(buffer);
  const entryCount = buffer.readUInt16LE(eocd + 10);
  const directoryOffset = buffer.readUInt32LE(eocd + 16);
  const output = new Map();
  let cursor = directoryOffset;

  for (let index = 0; index < entryCount; index++) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error('Archive ZIP invalide : entrée du répertoire central corrompue.');
    }
    const method = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8').replaceAll('\\', '/');
    cursor += 46 + nameLength + extraLength + commentLength;

    const normalizedName = name.split('/').pop();
    if (!wanted.has(normalizedName)) continue;
    if (uncompressedSize > MAX_TEXTURE_BYTES || compressedSize > MAX_TEXTURE_BYTES) {
      throw new Error(`Entrée ZIP trop volumineuse : ${normalizedName}`);
    }
    if (buffer.readUInt32LE(localOffset) !== 0x04034b50) throw new Error(`En-tête local invalide : ${normalizedName}`);
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = buffer.subarray(start, start + compressedSize);
    let content;
    if (method === 0) content = Buffer.from(compressed);
    else if (method === 8) content = inflateRawSync(compressed, { maxOutputLength: MAX_TEXTURE_BYTES });
    else throw new Error(`Compression ZIP non prise en charge (${method}) pour ${normalizedName}`);
    if (content.length !== uncompressedSize) throw new Error(`Taille ZIP incorrecte : ${normalizedName}`);
    if (content.length < 4 || content[0] !== 0xff || content[1] !== 0xd8) throw new Error(`Texture JPEG invalide : ${normalizedName}`);
    output.set(normalizedName, content);
  }

  const missing = [...wanted].filter((name) => !output.has(name));
  if (missing.length) throw new Error(`Textures manquantes dans l'archive : ${missing.join(', ')}`);
  return output;
}

async function fetchWithTimeout(url, maxBytes) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'SlideDistrictAssetInstaller/2.0' },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
    const declared = Number(response.headers.get('content-length') || 0);
    if (declared > maxBytes) throw new Error(`Fichier trop volumineux (${declared} octets)`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 64 || bytes.length > maxBytes) throw new Error(`Taille de fichier non valide (${bytes.length} octets)`);
    return bytes;
  } finally {
    clearTimeout(timer);
  }
}

async function existingFile(file, minBytes = 64) {
  try {
    const info = await stat(path.join(ROOT, file));
    return info.size >= minBytes && info.size <= MAX_MODEL_BYTES;
  } catch { return false; }
}

async function installGLBOrHDR(asset) {
  const min = asset.file.endsWith('.hdr') ? 16 : 64;
  if (await existingFile(asset.file, min)) {
    const info = await stat(path.join(ROOT, asset.file));
    console.log(`DÉJÀ PRÉSENT  ${asset.id} (${(info.size / 1048576).toFixed(2)} Mo)`);
    return { id: asset.id, status: 'present', file: asset.file, bytes: info.size, license: asset.license };
  }
  console.log(`TÉLÉCHARGEMENT ${asset.id} depuis ${new URL(asset.url).host}`);
  const bytes = await fetchWithTimeout(asset.url, MAX_MODEL_BYTES);
  if (asset.file.endsWith('.glb') && bytes.subarray(0, 4).toString('ascii') !== 'glTF') {
    throw new Error('Le serveur n’a pas renvoyé un fichier GLB valide (signature glTF absente).');
  }
  if (asset.file.endsWith('.hdr') && !bytes.subarray(0, 10).toString('ascii').includes('RADIANCE')) {
    throw new Error('Le serveur n’a pas renvoyé un fichier HDR Radiance valide.');
  }
  const target = path.join(ROOT, asset.file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
  console.log(`INSTALLÉ       ${asset.id} (${(bytes.length / 1048576).toFixed(2)} Mo)`);
  return { id: asset.id, status: 'downloaded', file: asset.file, bytes: bytes.length, license: asset.license, source: asset.url };
}

async function installAmbientCG(asset) {
  const outputs = Object.values(asset.files);
  const existing = await Promise.all(outputs.map((file) => existingFile(file, 1024)));
  if (existing.every(Boolean)) {
    return { id: asset.id, status: 'present', files: outputs, license: asset.license };
  }
  console.log(`TÉLÉCHARGEMENT PBR ${asset.id} depuis ambientCG`);
  const archive = await fetchWithTimeout(asset.url, MAX_TEXTURE_BYTES);
  const extracted = extractZipEntries(archive, Object.keys(asset.files));
  for (const [name, relativePath] of Object.entries(asset.files)) {
    const target = path.join(ROOT, relativePath);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, extracted.get(name));
    console.log(`TEXTURE INSTALLÉE ${relativePath}`);
  }
  return { id: asset.id, status: 'downloaded', files: outputs, archiveBytes: archive.length, license: asset.license, source: asset.url };
}

async function installAudio(asset) {
  if (await existingFile(asset.file, 44)) {
    const info = await stat(path.join(ROOT, asset.file));
    return { id: asset.id, status: 'present', file: asset.file, bytes: info.size, license: asset.license, source: asset.source, author: asset.author };
  }
  console.log(`TÉLÉCHARGEMENT AUDIO ${asset.id} depuis OpenGameArt`);
  const bytes = await fetchWithTimeout(asset.url, MAX_AUDIO_BYTES);
  if (bytes.subarray(0, 4).toString('ascii') !== 'RIFF' || bytes.subarray(8, 12).toString('ascii') !== 'WAVE') {
    throw new Error('La source audio n’a pas renvoyé un fichier WAV valide.');
  }
  const target = path.join(ROOT, asset.file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
  return { id: asset.id, status: 'downloaded', file: asset.file, bytes: bytes.length, license: asset.license, source: asset.source, author: asset.author };
}

async function installAsset(asset) {
  if (asset.category === 'audio') return installAudio(asset);
  if (asset.type === 'ambientcg-zip') return installAmbientCG(asset);
  return installGLBOrHDR(asset);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  for (let offset = 0; offset < MANIFEST.length; offset += 3) {
    const batch = MANIFEST.slice(offset, offset + 3);
    const results = await Promise.all(batch.map(async (asset) => {
      try {
        return await installAsset(asset);
      } catch (error) {
        console.error(`ÉCHEC          ${asset.id} — ${error.message}`);
        return { id: asset.id, status: 'failed', file: asset.file ?? null, files: asset.files ? Object.values(asset.files) : undefined, license: asset.license, source: asset.url, error: error.message };
      }
    }));
    summary.push(...results);
  }

  await mkdir(path.join(ROOT, 'public/assets'), { recursive: true });
  const report = { generatedAt: new Date().toISOString(), assets: summary };
  await writeFile(path.join(ROOT, 'public/assets/install-report.json'), JSON.stringify(report, null, 2));
  const failed = summary.filter((item) => item.status === 'failed');
  const ready = summary.length - failed.length;
  console.log(`\nBILAN : ${ready}/${summary.length} ressources prêtes.`);
  console.log('Le jeu conserve ses modèles procéduraux de secours si une ressource manque.');
  if (failed.length) console.warn(`${failed.length} ressource(s) manquante(s) : voir public/assets/install-report.json.`);
}
