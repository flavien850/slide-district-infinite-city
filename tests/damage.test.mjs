import test from 'node:test';
import assert from 'node:assert/strict';
import { applyImpactDamage, createDamageState, getVehicleCondition, repairVehicleDamage } from '../src/vehicle/VehicleDamage.js';

test('un petit contact ne déforme pas la carrosserie', () => {
  const damage = createDamageState();
  const result = applyImpactDamage(damage, { impactSpeed: 2, nx: 0, nz: -1, yaw: 0 });
  assert.equal(result.applied, false);
  assert.equal(damage.bodyIntegrity, 1);
});

test('un choc frontal rapide abîme le capot et réduit la santé moteur', () => {
  const damage = createDamageState();
  const result = applyImpactDamage(damage, { impactSpeed: 22, nx: 0, nz: -1, yaw: 0 }, 1320);
  assert.equal(result.applied, true);
  assert.equal(result.zone, 'front');
  assert.ok(damage.panels.front > 0);
  assert.ok(damage.engineHealth < 1);
  assert.ok(getVehicleCondition(damage) < 100);
});

test('un choc latéral dérègle la direction et abîme les freins', () => {
  const damage = createDamageState();
  const result = applyImpactDamage(damage, { impactSpeed: 18, nx: -1, nz: 0, yaw: 0 }, 1320);
  assert.equal(result.zone, 'right');
  assert.notEqual(damage.alignmentOffset, 0);
  assert.ok(damage.brakeHealth < 1);
});

test('la réparation restaure la carrosserie et les composants', () => {
  const damage = createDamageState();
  applyImpactDamage(damage, { impactSpeed: 25, nx: 0, nz: -1, yaw: 0 }, 1320);
  repairVehicleDamage(damage);
  assert.equal(getVehicleCondition(damage), 100);
  assert.equal(damage.impacts, 0);
  assert.equal(damage.engineHealth, 1);
});
