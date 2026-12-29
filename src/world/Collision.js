const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * 2D oriented-box (vehicle) vs axis-aligned-box (static world) SAT collision.
 * The vehicle hull is a 4.4 m x 2.3 m rectangle by default. `radius` remains
 * the half-width compatibility argument used by earlier builds.
 * The collision normal points from the obstacle back toward the vehicle.
 */
export function resolveAABBCollision(state, colliders, radius = 1.15) {
  const halfWidth = Math.max(0.55, radius);
  const halfLength = halfWidth * 1.86;
  const yaw = state.yaw ?? 0;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const right = { x: c, z: -s };
  const forward = { x: s, z: c };
  let hit = false;

  for (const obstacle of colliders) {
    const wallX = (obstacle.minX + obstacle.maxX) * 0.5;
    const wallZ = (obstacle.minZ + obstacle.maxZ) * 0.5;
    const wallHalfX = Math.max(0, (obstacle.maxX - obstacle.minX) * 0.5);
    const wallHalfZ = Math.max(0, (obstacle.maxZ - obstacle.minZ) * 0.5);
    const dx = state.x - wallX;
    const dz = state.z - wallZ;
    const axes = [
      { x: 1, z: 0, carRadius: halfWidth * Math.abs(right.x) + halfLength * Math.abs(forward.x), wallRadius: wallHalfX },
      { x: 0, z: 1, carRadius: halfWidth * Math.abs(right.z) + halfLength * Math.abs(forward.z), wallRadius: wallHalfZ },
      { x: right.x, z: right.z, carRadius: halfWidth, wallRadius: wallHalfX * Math.abs(right.x) + wallHalfZ * Math.abs(right.z) },
      { x: forward.x, z: forward.z, carRadius: halfLength, wallRadius: wallHalfX * Math.abs(forward.x) + wallHalfZ * Math.abs(forward.z) },
    ];

    const candidates = [];
    let separated = false;
    for (const axis of axes) {
      const distance = dx * axis.x + dz * axis.z;
      const overlap = axis.carRadius + axis.wallRadius - Math.abs(distance);
      if (overlap <= 0) { separated = true; break; }
      let sign;
      if (Math.abs(distance) > 1e-5) sign = Math.sign(distance);
      else {
        const velocityOnAxis = (state.vx ?? 0) * axis.x + (state.vz ?? 0) * axis.z;
        sign = velocityOnAxis > 0 ? -1 : 1;
      }
      const nx = axis.x * sign;
      const nz = axis.z * sign;
      const approach = -((state.vx ?? 0) * nx + (state.vz ?? 0) * nz);
      candidates.push({ overlap, nx, nz, approach });
    }
    if (separated || !candidates.length) continue;

    // The SAT minimum-translation axis is normally preferred. If a direction is
    // actually being hit and lies within 0.38 m of that minimum, prefer it; this
    // handles thin barriers without turning a parallel scrape into a crash.
    const minOverlap = Math.min(...candidates.map((candidate) => candidate.overlap));
    const approaching = candidates.filter((candidate) => candidate.approach > 0.05 && candidate.overlap <= minOverlap + 0.38);
    const pool = approaching.length ? approaching : candidates;
    pool.sort((a, b) => a.overlap - b.overlap);
    const contact = pool[0];
    const incomingVx = state.vx ?? 0;
    const incomingVz = state.vz ?? 0;
    const impactSpeed = Math.max(0, contact.approach);

    // Minimum translation vector plus a small epsilon prevents the same overlap
    // from firing every simulation sub-step.
    const correction = contact.overlap + 0.002;
    state.x += contact.nx * correction;
    state.z += contact.nz * correction;

    // A small restitution retains some mechanical rebound; tangential motion is
    // damped slightly to represent tyre/body friction against the obstacle.
    const normalVelocity = incomingVx * contact.nx + incomingVz * contact.nz;
    if (normalVelocity < 0) {
      const restitution = obstacle.restitution ?? 0.12;
      state.vx = incomingVx - (1 + restitution) * normalVelocity * contact.nx;
      state.vz = incomingVz - (1 + restitution) * normalVelocity * contact.nz;
    } else {
      // A vehicle can begin a sub-step already intersecting a thin collider.
      // Reduce its outward normal speed while the positional correction extracts it.
      const extraction = 0.22;
      state.vx = incomingVx - normalVelocity * (1 - extraction) * contact.nx;
      state.vz = incomingVz - normalVelocity * (1 - extraction) * contact.nz;
    }
    const afterNormal = state.vx * contact.nx + state.vz * contact.nz;
    const tangentX = state.vx - afterNormal * contact.nx;
    const tangentZ = state.vz - afterNormal * contact.nz;
    state.vx = afterNormal * contact.nx + tangentX * 0.985;
    state.vz = afterNormal * contact.nz + tangentZ * 0.985;
    state.yawRate = (state.yawRate ?? 0) * (1 - clamp(impactSpeed / 30, 0.08, 0.42));
    state.impact = Math.max(state.impact ?? 0, impactSpeed);

    if (impactSpeed > 2.5) {
      state.collisionSequence = (state.collisionSequence ?? 0) + 1;
      const rightProjection = contact.nx * right.x + contact.nz * right.z;
      const forwardProjection = contact.nx * forward.x + contact.nz * forward.z;
      const supportDistance = halfWidth * Math.abs(rightProjection) + halfLength * Math.abs(forwardProjection);
      const contactX = state.x - contact.nx * supportDistance;
      const contactZ = state.z - contact.nz * supportDistance;
      state.lastCollision = {
        sequence: state.collisionSequence,
        nx: contact.nx,
        nz: contact.nz,
        impactSpeed,
        colliderType: obstacle.type ?? 'obstacle',
        x: contactX,
        z: contactZ,
        yaw,
      };
    }
    hit = true;
  }
  return hit;
}
