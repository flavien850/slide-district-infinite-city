const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createDamageState() {
  return {
    bodyIntegrity: 1,
    panels: { front: 0, rear: 0, left: 0, right: 0 },
    engineHealth: 1,
    brakeHealth: 1,
    suspensionHealth: [1, 1, 1, 1],
    alignmentOffset: 0,
    impacts: 0,
    lastImpact: null,
  };
}

function impactZone(hit) {
  if (hit.zone) return hit.zone;
  const yaw = hit.yaw ?? 0;
  const localX = (hit.nx ?? 0) * Math.cos(yaw) - (hit.nz ?? 0) * Math.sin(yaw);
  const localZ = (hit.nx ?? 0) * Math.sin(yaw) + (hit.nz ?? 0) * Math.cos(yaw);
  // The collision normal points from the obstacle back toward the car.
  if (localZ < -0.55) return 'front';
  if (localZ > 0.55) return 'rear';
  return localX > 0 ? 'left' : 'right';
}

/**
 * Accumulates a deterministic, speed/energy-based damage model.
 * This is a gameplay approximation, not a certified crash model.
 */
export function applyImpactDamage(damage, hit, mass = 1320) {
  const impactSpeed = Math.max(0, Number(hit?.impactSpeed) || 0);
  if (impactSpeed < 4.5) return { applied: false, zone: null, severity: 0, energyKJ: 0 };

  const energyKJ = 0.5 * Math.max(500, mass) * impactSpeed ** 2 / 1000;
  const severity = clamp((impactSpeed - 4.5) / 22, 0, 1);
  const zone = impactZone(hit);
  const panelDamage = clamp(0.025 + severity * 0.19 + energyKJ / 6500, 0, 0.48);
  damage.panels[zone] = clamp((damage.panels[zone] ?? 0) + panelDamage, 0, 1);
  damage.bodyIntegrity = clamp(damage.bodyIntegrity - panelDamage * 0.44, 0.08, 1);
  damage.impacts += 1;

  const yaw = hit.yaw ?? 0;
  const localX = (hit.nx ?? 0) * Math.cos(yaw) - (hit.nz ?? 0) * Math.sin(yaw);
  const localZ = (hit.nx ?? 0) * Math.sin(yaw) + (hit.nz ?? 0) * Math.cos(yaw);
  const axle = zone === 'front' ? [0, 1] : zone === 'rear' ? [2, 3] : (localX > 0 ? [1, 3] : [0, 2]);
  const suspensionLoss = severity * (0.035 + energyKJ / 9000);
  for (const index of axle) damage.suspensionHealth[index] = clamp(damage.suspensionHealth[index] - suspensionLoss, 0.18, 1);

  const frontal = zone === 'front';
  if (frontal) damage.engineHealth = clamp(damage.engineHealth - severity * (0.018 + energyKJ / 25000), 0.35, 1);
  if (zone === 'left' || zone === 'right') {
    damage.alignmentOffset = clamp(damage.alignmentOffset + Math.sign(localX || 1) * severity * 0.014, -0.095, 0.095);
    damage.brakeHealth = clamp(damage.brakeHealth - severity * 0.018, 0.5, 1);
  }
  damage.lastImpact = { zone, impactSpeed, energyKJ, severity };
  return { applied: true, zone, severity, energyKJ, panelDamage };
}

export function repairVehicleDamage(damage) {
  const fresh = createDamageState();
  Object.assign(damage, fresh);
  return damage;
}

export function getVehicleCondition(damage) {
  const suspension = damage.suspensionHealth.reduce((sum, value) => sum + value, 0) / 4;
  return clamp((damage.bodyIntegrity * 0.48 + damage.engineHealth * 0.24 + damage.brakeHealth * 0.10 + suspension * 0.18) * 100, 0, 100);
}
