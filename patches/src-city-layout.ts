export type CityDistrict = {
  id: string
  name: string
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export type CityBuilding = {
  id: string
  kind: "residence" | "midrise" | "shop" | "garage" | "workshop"
  x: number
  z: number
  width: number
  depth: number
  height: number
  yaw: number
  floors: number
  tint: number
}

export const cityDistricts: CityDistrict[] = [
  { id: "residential", name: "HILLSIDE RESIDENCES", minX: 830, maxX: 920, minZ: 570, maxZ: 692 },
  { id: "downtown", name: "KAWAMORI CENTRAL", minX: 918, maxX: 986, minZ: 566, maxZ: 690 },
  { id: "garages", name: "MOTOR WORKS", minX: 980, maxX: 1053, minZ: 590, maxZ: 661 },
  { id: "construction", name: "CONSTRUCTION SITE", minX: 998, maxX: 1084, minZ: 647, maxZ: 707 }
]

export const citySpawn = { x: 948, z: 684, yaw: 0 }

export const cityRamp = {
  id: "north-yard-launch",
  centerX: 1030,
  halfWidth: 5.8,
  startZ: 691,
  lipZ: 672,
  rise: 4.8,
  direction: "north" as const
}

export const cityBuildings: CityBuilding[] = [
  // Homes and compact apartment blocks in the west residential quarter.
  { id: "residence-01", kind: "residence", x: 855, z: 644, width: 15, depth: 12, height: 7.8, yaw: -0.07, floors: 2, tint: 0xd8d2c5 },
  { id: "residence-02", kind: "residence", x: 886, z: 644, width: 15, depth: 12, height: 8.6, yaw: 0.04, floors: 2, tint: 0xd1d7d4 },
  { id: "residence-03", kind: "residence", x: 913, z: 644, width: 13, depth: 12, height: 7.3, yaw: 0.08, floors: 2, tint: 0xe0d4c3 },
  { id: "residence-04", kind: "residence", x: 858, z: 603, width: 15, depth: 12, height: 8.1, yaw: -0.08, floors: 2, tint: 0xd5d9d4 },
  { id: "residence-05", kind: "residence", x: 887, z: 603, width: 16, depth: 13, height: 9.2, yaw: 0.03, floors: 3, tint: 0xe0d6ca },
  { id: "residence-06", kind: "residence", x: 914, z: 603, width: 13, depth: 12, height: 7.4, yaw: -0.04, floors: 2, tint: 0xcacfc9 },
  // Central shopping streets and mid-rise buildings.
  { id: "central-01", kind: "midrise", x: 932, z: 573, width: 17, depth: 13, height: 15.5, yaw: -0.04, floors: 4, tint: 0xc5c7c5 },
  { id: "central-02", kind: "shop", x: 968, z: 573, width: 17, depth: 13, height: 10.1, yaw: 0.02, floors: 3, tint: 0xd8d0c0 },
  { id: "central-03", kind: "shop", x: 932, z: 644, width: 17, depth: 13, height: 9.6, yaw: -0.03, floors: 3, tint: 0xd4c9ba },
  { id: "central-04", kind: "midrise", x: 968, z: 644, width: 17, depth: 13, height: 16.2, yaw: 0.03, floors: 4, tint: 0xc7d0cf },
  // Independent garages and parts workshops along the east connector.
  { id: "garage-01", kind: "garage", x: 1002, z: 618, width: 18, depth: 13, height: 6.8, yaw: 0.03, floors: 1, tint: 0x9ba5a5 },
  { id: "garage-02", kind: "garage", x: 1035, z: 618, width: 18, depth: 13, height: 7.4, yaw: -0.05, floors: 1, tint: 0xb0a79b },
  { id: "workshop-01", kind: "workshop", x: 1002, z: 635, width: 17, depth: 11, height: 7.1, yaw: 0.02, floors: 1, tint: 0x9ea5a4 },
  { id: "workshop-02", kind: "workshop", x: 1040, z: 635, width: 18, depth: 11, height: 7.3, yaw: -0.04, floors: 1, tint: 0xa59c90 }
]

export const cityFences = [
  // The construction gate is deliberately open in the middle of the south edge.
  { x1: 1003, z1: 704, x2: 1018, z2: 704 },
  { x1: 1042, z1: 704, x2: 1077, z2: 704 },
  { x1: 1003, z1: 704, x2: 1003, z2: 650 },
  { x1: 1003, z1: 650, x2: 1077, z2: 650 },
  { x1: 1077, z1: 650, x2: 1077, z2: 704 }
]

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function smooth(value: number, edge0: number, edge1: number) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

export function cityDistrictAt(x: number, z: number) {
  for (const district of [...cityDistricts].reverse()) {
    if (x >= district.minX && x <= district.maxX && z >= district.minZ && z <= district.maxZ)
      return district.name
  }
  return "FUJI OUTSKIRTS"
}

export function isCityArea(x: number, z: number) {
  return x > 814 && x < 1095 && z > 545 && z < 720
}

export function isConstructionZone(x: number, z: number) {
  return x >= 1003 && x <= 1077 && z >= 650 && z <= 704
}

// Regrade the open saddle into a gentle urban bench. The fade keeps the
// existing Fuji road and countryside heights intact at every approach.
export function cityGround(x: number, z: number, natural: number) {
  // Leave the surveyed main loop untouched where it enters the city.
  if (x > 900 && x < 1000 && z > 692) return natural
  const edge = Math.min(x - 820, 1087 - x, z - 551, 715 - z)
  const blend = smooth(edge, 0, 25)
  if (blend <= 0) return natural
  const level = 16.3 + (x - 950) * 0.009 + (700 - z) * 0.048
  return natural + (level - natural) * blend
}

// The launch is part of the ground mesh, not a decorative prop. Its
// 19-unit approach rises into a compact steel-and-concrete lip.
export function cityRampHeight(x: number, z: number) {
  const { centerX, halfWidth, startZ, lipZ, rise } = cityRamp
  if (z > startZ || z < lipZ) return 0
  const lateral = Math.abs(x - centerX)
  if (lateral >= halfWidth) return 0
  const shoulder = 1 - smooth(lateral, halfWidth - 1.1, halfWidth)
  const progress = clamp((startZ - z) / (startZ - lipZ), 0, 1)
  return rise * progress * shoulder
}

function resolveRect(x: number, z: number, building: CityBuilding, padding: number) {
  const dx = x - building.x, dz = z - building.z
  const c = Math.cos(building.yaw), s = Math.sin(building.yaw)
  const u = dx * c - dz * s
  const v = dx * s + dz * c
  const halfW = building.width * 0.5 + padding
  const halfD = building.depth * 0.5 + padding
  if (Math.abs(u) >= halfW || Math.abs(v) >= halfD) return undefined

  const penX = halfW - Math.abs(u)
  const penZ = halfD - Math.abs(v)
  if (penX < penZ) {
    const sign = u < 0 ? -1 : 1
    return { x: sign * (penX + 0.06) * c, z: -sign * (penX + 0.06) * s }
  }
  const sign = v < 0 ? -1 : 1
  return { x: sign * (penZ + 0.06) * s, z: sign * (penZ + 0.06) * c }
}

function resolveFence(x: number, z: number, fence: (typeof cityFences)[number], padding: number) {
  const dx = fence.x2 - fence.x1, dz = fence.z2 - fence.z1
  const len2 = dx * dx + dz * dz
  const t = clamp(((x - fence.x1) * dx + (z - fence.z1) * dz) / len2, 0, 1)
  const qx = fence.x1 + t * dx, qz = fence.z1 + t * dz
  const nx = x - qx, nz = z - qz
  const distance = Math.hypot(nx, nz)
  if (distance >= padding) return undefined
  const inverse = distance > 1e-5 ? 1 / distance : 1
  const fallbackX = Math.abs(dx) > Math.abs(dz) ? 0 : 1
  const fallbackZ = Math.abs(dx) > Math.abs(dz) ? 1 : 0
  return {
    x: (distance > 1e-5 ? nx * inverse : fallbackX) * (padding - distance + 0.06),
    z: (distance > 1e-5 ? nz * inverse : fallbackZ) * (padding - distance + 0.06)
  }
}

// Buildings and chain-link site fencing stop the vehicle in Free Roam.
// The street network and the jump entrance remain open.
export function resolveCityCollision(x: number, z: number, yaw: number) {
  if (!isCityArea(x, z)) return { x, z, hit: false }
  let px = x, pz = z, hit = false
  const padding = 2.15 + 0.22 * Math.abs(Math.sin(yaw))
  for (let pass = 0; pass < 3; pass++) {
    for (const building of cityBuildings) {
      const correction = resolveRect(px, pz, building, padding)
      if (!correction) continue
      px += correction.x
      pz += correction.z
      hit = true
    }
    for (const fence of cityFences) {
      const correction = resolveFence(px, pz, fence, 1.7)
      if (!correction) continue
      px += correction.x
      pz += correction.z
      hit = true
    }
  }
  return { x: px, z: pz, hit }
}
