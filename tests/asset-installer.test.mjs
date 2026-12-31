import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { extractZipEntries, MANIFEST } from '../scripts/download-assets.mjs';

function makeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const [name, bytesLike] of Object.entries(entries)) {
    const nameBytes = Buffer.from(name);
    const plain = Buffer.from(bytesLike);
    const compressed = deflateRawSync(plain);
    const local = Buffer.alloc(30 + nameBytes.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(plain.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    nameBytes.copy(local, 30);
    localParts.push(local, compressed);

    const central = Buffer.alloc(46 + nameBytes.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(plain.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBytes.copy(central, 46);
    centralParts.push(central);
    offset += local.length + compressed.length;
  }
  const centralSize = centralParts.reduce((sum, item) => sum + item.length, 0);
  const central = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(entries).length, 8);
  eocd.writeUInt16LE(Object.keys(entries).length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, central, eocd]);
}

test('l’installateur extrait les trois cartes JPG PBR d’une archive ZIP standard', () => {
  const jpeg = (seed) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(`texture-${seed}`)]);
  const zip = makeZip({
    'Asphalt030_1K_Color.jpg': jpeg('color'),
    'Asphalt030_1K_NormalGL.jpg': jpeg('normal'),
    'Asphalt030_1K_Roughness.jpg': jpeg('roughness'),
    'not-used.txt': Buffer.from('ignored'),
  });
  const extracted = extractZipEntries(zip, [
    'Asphalt030_1K_Color.jpg',
    'Asphalt030_1K_NormalGL.jpg',
    'Asphalt030_1K_Roughness.jpg',
  ]);
  assert.equal(extracted.size, 3);
  assert.equal(extracted.get('Asphalt030_1K_Color.jpg').subarray(0, 3).toString('hex'), 'ffd8ff');
  assert.equal(extracted.get('Asphalt030_1K_Roughness.jpg').toString('utf8', 4), 'texture-roughness');
});

test('un ZIP ne contenant pas toutes les cartes requises est refusé avec les noms manquants', () => {
  const zip = makeZip({ 'Asphalt030_1K_Color.jpg': Buffer.from([0xff, 0xd8, 0xff, 0xe0]) });
  assert.throws(() => extractZipEntries(zip, ['Asphalt030_1K_Color.jpg', 'Asphalt030_1K_NormalGL.jpg']), /Asphalt030_1K_NormalGL\.jpg/);
});

test('le manifeste utilise des sources contrôlées et comprend les ressources PBR photogrammétriques', () => {
  assert.equal(MANIFEST.some((asset) => asset.type === 'ambientcg-zip' && asset.id === 'asphalt030-photogrammetry'), true);
  const blockedCarSources=MANIFEST.filter((asset)=>['cars','traffic-vehicles'].includes(asset.category)&&asset.url.includes('mint.gg'));
  assert.equal(blockedCarSources.length,0,'les voitures doivent venir de sources CDN CORS accessibles');
  const carAssets=MANIFEST.filter((asset)=>['cars','traffic-vehicles'].includes(asset.category));
  assert.ok(carAssets.length>=20);
  assert.ok(carAssets.every((asset)=>asset.license==='CC0-1.0'));
  assert.ok(carAssets.every((asset)=>asset.url.includes('/v') && asset.url.endsWith('.glb')));
  assert.ok(carAssets.every((asset)=>asset.url.startsWith('https://tevy.dev/models/')));
  assert.equal(carAssets.some((asset)=>asset.url.includes('3dassets.dev')),false,'aucun GLB joueur ne doit dépendre du CDN qui ne résout pas');
  for (const path of ['supercar/v2/lod0.glb','rally-car/v1/lod0.glb','family-sedan/v1/lod0.glb','electric-gt/v1/lod0.glb','estate-car/v1/lod0.glb','suv/v1/lod0.glb','classic-coupe/v1/lod0.glb','muscle-car/v1/lod0.glb']) {
    assert.ok(carAssets.some((asset)=>asset.url==='https://tevy.dev/models/'+path),path);
  }
  for (const id of ['city-bus', 'licensed-taxi', 'delivery-van', 'road-motorcycle', 'japanese-bookshop', 'japanese-external-staircase', 'realistic-street-lamp', 'city-blue-sports', 'city-navy-sedan', 'japanese-cherry-tree', 'drink-vending-machine']) {
    assert.equal(MANIFEST.some((asset) => asset.id === id), true, `${id} absent du manifeste`);
  }
});


test('le catalogue v5 ajoute deux scènes de quartier Tokyo CC0 et cinq surfaces PBR photogrammétriques', () => {
  for (const id of ['japanese-school-street', 'izakaya-alley']) {
    assert.equal(MANIFEST.some((asset) => asset.id === id && asset.license === 'CC0-1.0'), true, `${id} absent du manifeste`);
  }
  for (const id of ['asphalt033-granular-road', 'concrete047a-pavement', 'bricks105-facade', 'ground107-construction-rubble', 'asphalt-damage001-road-patches']) {
    assert.equal(MANIFEST.some((asset) => asset.id === id && asset.type === 'ambientcg-zip'), true, `${id} absent du manifeste`);
  }
});
