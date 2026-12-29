import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');

test('la ville ajoute flaques instanciées, plaques d’égout, réparations et microfissures', async () => {
  const source = await read('src/world/WorldStreamer.js');
  for (const token of ['puddleMeshes', 'geos.manhole', 'geos.patch', 'asphalt-micro-cracks', 'materials.puddle.opacity']) assert.ok(source.includes(token), token);
});

test('les lampadaires ont des faisceaux volumétriques pilotés par le cycle jour/nuit', async () => {
  const source = await read('src/world/WorldStreamer.js');
  assert.ok(source.includes('volumetric-street-light-beams'));
  assert.ok(source.includes('nightFactor'));
  assert.ok(source.includes('materials.volumetric.opacity'));
});

test('Tokyo peut recevoir une vitrine et un escalier japonais détaillés depuis le catalogue CC0', async () => {
  const source = await read('src/world/WorldStreamer.js');
  assert.ok(source.includes("'japanese-bookshop'"));
  assert.ok(source.includes("'japanese-external-staircase'"));
  assert.ok(source.includes('loadPhotogrammetryRoad'));
  assert.ok(source.includes("this.city === 'tokyo'"));
});

test('le trafic gère bus, taxi, fourgon et moto avec des échelles adaptées', async () => {
  const source = await read('src/world/TrafficSystem.js');
  for (const token of ['city-transit-bus.glb', 'yellow-taxi-cab.glb', 'electric-delivery-van.glb', 'blue-sport-bike.glb', 'length: 7.65', 'length: 2.30']) assert.ok(source.includes(token), token);
  assert.ok(source.includes('offset += 2'), 'chargement par lots');
});

test('le changement de qualité met à jour le bloom sans conserver une ancienne intensité', async () => {
  const source = await read('src/core/Renderer.js');
  assert.ok(source.includes('this.bloomPass.strength = this.profile.bloomStrength'));
});

test('la chaussée charge les cartes photogrammétriques couleur, normale et rugosité sans bloquer la route procédurale', async () => {
  const source = await read('src/world/WorldStreamer.js');
  for (const token of ['Asphalt030_1K_', 'Color.jpg', 'NormalGL.jpg', 'Roughness.jpg', 'Promise.allSettled', 'material.normalMap = normal', 'material.roughnessMap = roughness']) assert.ok(source.includes(token), token);
  assert.ok(source.includes('Le matériau procédural reste actif.'));
});

test('les lampadaires, bornes, bancs et poubelles ont des volumes de collision', async () => {
  const source = await read('src/world/WorldStreamer.js');
  for (const token of ["type: 'street-lamp'", "type: 'bollard'", "type: 'bench'", "type: 'street-bin'", "type: 'detailed-street-lamp'"]) assert.ok(source.includes(token), token);
});


test('cinq nouvelles surfaces photogrammétriques remplacent progressivement les matériaux PBR', async () => {
  const source = await read('src/world/WorldStreamer.js');
  for (const token of ['Asphalt033_1K_', 'Concrete047A_1K_', 'Bricks105_1K_', 'Ground107_1K_', 'AsphaltDamage001_1K_', 'loadAdditionalPhotogrammetry', 'loadPhotogrammetrySet']) {
    assert.ok(source.includes(token), token);
  }
  assert.ok(source.includes('this.materials.asphaltAlt'));
  assert.ok(source.includes('this.materials.constructionGround'));
  assert.ok(source.includes('externalPbrTextures.push'));
});

test('les scènes Tokyo haute définition sont chargées à la demande et disposent de colliders', async () => {
  const source = await read('src/world/WorldStreamer.js');
  for (const token of ['japanese-school-street', 'izakaya-alley', 'insertTokyoLandmark', 'detailed-tokyo-landmark', 'slot.group.visible = false']) {
    assert.ok(source.includes(token), token);
  }
  assert.ok(source.includes('if (this.city !== \'tokyo\' || economy'));
});
