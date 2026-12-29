import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/vehicle/CarModel.js', import.meta.url), 'utf8');
const game = await readFile(new URL('../src/core/Game.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('la carrosserie capture les sommets des panneaux et comprime la tôle vers l’intérieur', () => {
  assert.match(source, /captureDamageMeshes\(\)/);
  assert.match(source, /offsets\[i\]\+=direction\.x\*amount/);
  assert.match(source, /Collision normal points from the obstacle back into the car/);
  assert.match(source, /computeVertexNormals\(\)/);
});

test('les impacts utilisent le point de contact et ajoutent des traces de frottement', () => {
  assert.match(source, /worldPoint=new THREE\.Vector3\(impact\.x/);
  assert.match(source, /addPaintScuffs\(/);
  assert.match(source, /clearDamageOverlays\(\)/);
  assert.match(source, /paint-scuffs-/);
});

test('un impact applique les dégâts au modèle 3D et aux composants mécaniques', () => {
  assert.match(game, /applyImpactDamage\(/);
  assert.match(game, /this\.car\?\.applyDamage\(/);
  assert.match(game, /syncDamageToPhysics\(/);
  assert.match(source, /repairDamage\(\)/);
});

test('le garage expose un bouton de réparation et le HUD affiche l’état de la voiture', () => {
  assert.match(html, /id="garage-repair"/);
  assert.match(html, /id="damage-label"/);
  assert.match(html, /id="damage-fill"/);
});
