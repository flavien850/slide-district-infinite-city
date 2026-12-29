import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAABBCollision } from '../src/world/Collision.js';

const wall = [{ minX: 4, maxX: 8, minZ: -5, maxZ: 5, type: 'building' }];

test('le véhicule est repoussé hors du volume d’un bâtiment', () => {
  const s = { x: 7, z: 0, vx: 18, vz: 0, yawRate: .4 };
  assert.equal(resolveAABBCollision(s, wall, 1.2), true);
  assert.ok(s.x >= 9.19 || s.x <= 2.81);
  assert.ok(Math.abs(s.vx) < 18);
});

test('aucune collision lorsque le véhicule reste sur la chaussée', () => {
  const s = { x: 0, z: 0, vx: 12, vz: 0, yawRate: 0 };
  assert.equal(resolveAABBCollision(s, wall, 1.2), false);
  assert.equal(s.x, 0);
});

test('les collisions avec les barrières sont détectées', () => {
  const barrier = [{ minX: -1, maxX: 1, minZ: 2, maxZ: 3, type: 'barrier' }];
  const s = { x: 0, z: 2.3, vx: 0, vz: 25, yawRate: .8 };
  assert.equal(resolveAABBCollision(s, barrier, 1.2), true);
  assert.ok(s.z <= .81 || s.z >= 4.19);
});

test('la collision conserve la vitesse entrante pour calculer les dégâts', () => {
  const s = { x: 3, z: 0, vx: 18, vz: 0, yawRate: .4 };
  assert.equal(resolveAABBCollision(s, wall, 1.2), true);
  assert.ok(s.lastCollision.impactSpeed >= 17.9);
  assert.equal(s.lastCollision.nx, -1);
  assert.equal(s.lastCollision.sequence, 1);
});

test('la collision tient compte de la longueur et de l’orientation du véhicule', () => {
  const wallAhead = [{ minX: -4, maxX: 4, minZ: 2, maxZ: 3, type: 'barrier' }];
  const s = { x: 0, z: 0.4, vx: 0, vz: 24, yaw: 0, yawRate: 0.2 };
  assert.equal(resolveAABBCollision(s, wallAhead, 1.15), true);
  assert.ok(s.z < 0, `le pare-chocs avant doit rester en dehors de la barrière (z=${s.z})`);
  assert.ok(s.lastCollision.impactSpeed >= 23.9);
  assert.equal(s.lastCollision.colliderType, 'barrier');
});

test('une voiture en travers est détectée par sa boîte orientée', () => {
  const wall = [{ minX: 2.0, maxX: 2.5, minZ: -4, maxZ: 4, type: 'building' }];
  const yaw = Math.PI / 3;
  const s = { x: 0.9, z: 0, vx: 12, vz: 0, yaw, yawRate: 0.5 };
  assert.equal(resolveAABBCollision(s, wall, 1.15), true);
  assert.ok(s.lastCollision.impactSpeed > 0);
  assert.ok(Number.isFinite(s.x) && Number.isFinite(s.z));
});

test('un véhicule glissant parallèlement à un mur ne reçoit pas de choc frontal artificiel', () => {
  const wall = [{ minX: 2, maxX: 3, minZ: -8, maxZ: 8, type: 'building' }];
  const s = { x: 1.1, z: -2, vx: 0, vz: 16, yaw: 0, yawRate: 0 };
  assert.equal(resolveAABBCollision(s, wall, 1.15), true);
  assert.equal(s.lastCollision, undefined, 'un glissement parallèle ne doit pas créer un impact dommageable');
});


test('le point de contact d’un véhicule incliné suit le support réel de la boîte orientée', () => {
  const wall = [{ minX: 2, maxX: 2.5, minZ: -4, maxZ: 4, type: 'building' }];
  const s = { x: .9, z: 0, vx: 12, vz: 0, yaw: Math.PI / 3, yawRate: .5 };
  assert.equal(resolveAABBCollision(s, wall, 1.15), true);
  assert.ok(Math.abs(s.lastCollision.x - 2) < .02, `contact x=${s.lastCollision.x} doit être sur la face du mur`);
  assert.ok(Math.abs(s.lastCollision.z) < .02);
});
