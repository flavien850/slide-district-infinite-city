import * as T from "three"
import { Grid, Props, V, color } from "./geometry.ts"
import { ground } from "./map.ts"
import { elevation, roof } from "./buildings.ts"
import {
  cityBuildings,
  cityDistrictAt,
  cityFences,
  cityRamp,
  isConstructionZone
} from "./city-layout.ts"

type RoadPath = { points: [number, number][], width: number }
const streets: RoadPath[] = [
  { points: [[948, 710], [946, 692], [946, 674], [947, 653], [949, 631], [953, 605], [957, 584]], width: 10.5 },
  { points: [[946, 671], [922, 670], [899, 668], [876, 665], [850, 660]], width: 8.5 },
  { points: [[946, 628], [923, 625], [900, 624], [876, 622], [850, 620]], width: 8.0 },
  { points: [[947, 602], [924, 598], [901, 596], [879, 595], [859, 594]], width: 7.5 },
  { points: [[879, 674], [879, 651], [880, 632], [881, 611], [884, 586]], width: 7.2 },
  { points: [[914, 674], [915, 652], [916, 632], [916, 608], [918, 585]], width: 7.2 },
  { points: [[948, 651], [974, 652], [996, 653], [1017, 657], [1043, 663]], width: 8.5 },
  { points: [[1015, 654], [1025, 670], [1030, 682], [1030, 701]], width: 7.0 },
  { points: [[985, 605], [1006, 607], [1025, 607], [1046, 606]], width: 7.0 }
]

const asphalt = asphaltMaterial()
const concrete = new T.MeshStandardMaterial({ color: 0x969990, roughness: 0.94, metalness: 0.015 })
const marking = new T.MeshBasicMaterial({ color: 0xe9e5d5, toneMapped: false })
const yellowPaint = new T.MeshBasicMaterial({ color: 0xe7b83f, toneMapped: false })
const glassSignMaterials = new Map<string, T.MeshBasicMaterial>()

function asphaltMaterial() {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = "#303438"
  ctx.fillRect(0, 0, 512, 512)
  let seed = 37521
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 14500; i++) {
    const value = Math.floor(35 + random() * 58)
    ctx.fillStyle = `rgba(${value},${value + 1},${value + 2},${0.13 + random() * 0.19})`
    const size = 0.35 + random() * 1.6
    ctx.fillRect(random() * 512, random() * 512, size, size)
  }
  for (let i = 0; i < 22; i++) {
    ctx.strokeStyle = `rgba(15,17,18,${0.12 + random() * 0.16})`
    ctx.lineWidth = 0.5 + random() * 1.2
    ctx.beginPath()
    const x = random() * 512, y = random() * 512
    ctx.moveTo(x, y)
    ctx.lineTo(x + (random() - 0.5) * 28, y + 3 + random() * 32)
    ctx.stroke()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(2.4, 2.4)
  texture.anisotropy = 8
  return new T.MeshStandardMaterial({ map: texture, color: 0xd1d2cf, roughness: 0.94, metalness: 0.015 })
}

function citySign(scene: T.Scene, x: number, y: number, z: number, yaw: number, width: number, height: number, title: string, subtitle: string, colour: string) {
  let material = glassSignMaterials.get(title)
  if (!material) {
    const canvas = document.createElement("canvas")
    canvas.width = 768
    canvas.height = 256
    const ctx = canvas.getContext("2d")!
    ctx.fillStyle = colour
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = "#f4f0e5"
    ctx.font = "700 64px Arial, sans-serif"
    ctx.fillText(title, 36, 112)
    ctx.fillStyle = "#d1d8d5"
    ctx.font = "500 28px Arial, sans-serif"
    ctx.fillText(subtitle, 39, 166)
    ctx.fillStyle = "rgba(255,255,255,.32)"
    ctx.fillRect(34, 24, 4, 207)
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 8
    material = new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide, toneMapped: false })
    glassSignMaterials.set(title, material)
  }
  const panel = new T.Mesh(new T.PlaneGeometry(width, height), material)
  panel.position.set(x, y, z)
  panel.rotation.y = yaw
  panel.castShadow = true
  scene.add(panel)
  return panel
}

function roadRibbon(scene: T.Scene, props: Props, points: [number, number][], width: number) {
  const curve = new T.CatmullRomCurve3(points.map(([x, z]) => new V(x, 0, z)), false, "catmullrom", 0.38)
  const steps = Math.max(12, Math.ceil(curve.getLength() * 1.65))
  const grid = new Grid(9)
  const sidewalkL = new Grid(3)
  const sidewalkR = new Grid(3)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const p = curve.getPointAt(t)
    const tangent = curve.getTangentAt(t)
    const rightX = tangent.z
    const rightZ = -tangent.x
    props.planting.reserve(p.x, p.z, width * 0.5 + 4)
    for (let k = -4; k <= 4; k++) {
      const across = (k / 4) * width * 0.5
      const x = p.x + rightX * across
      const z = p.z + rightZ * across
      props.cover.terrain.clear(x, z, width * 0.28 + 1.2, 1.4, Math.atan2(-tangent.z, tangent.x))
      grid.add(x, ground(x, z) + 0.16, z, color(0xffffff, 0.98 + 0.02 * Math.sin(i * 0.47 + k)), k / 4, i / 7)
    }
    for (const [gridSide, sign] of [[sidewalkL, -1], [sidewalkR, 1]] as const) {
      for (let k = 0; k <= 2; k++) {
        const across = sign * (width * 0.5 + 1.05 + k * 0.95)
        const x = p.x + rightX * across
        const z = p.z + rightZ * across
        const y = ground(x, z) + 0.19 + (k === 2 ? 0.025 : 0)
        gridSide.add(x, y, z, color(k === 2 ? 0x999d97 : 0xb9b9af), k / 2, i / 6)
        props.cover.terrain.clear(x, z, 1.3, 1.25, Math.atan2(-tangent.z, tangent.x))
      }
    }
    if (i % 5 === 0) {
      const yaw = Math.atan2(tangent.x, -tangent.z)
      const edgeX = p.x + rightX * (width * 0.5 + 0.75)
      const edgeZ = p.z + rightZ * (width * 0.5 + 0.75)
      props.place("footing", edgeX, ground(edgeX, edgeZ) + 0.25, edgeZ, 0.17, 0.2, 0.52, 0x777e7a, yaw)
    }
  }
  grid.mesh(scene, asphalt).receiveShadow = true
  sidewalkL.mesh(scene, concrete)
  sidewalkR.mesh(scene, concrete)
}

function lineMark(scene: T.Scene, x: number, z: number, yaw: number, width: number, depth: number, tint = 0xe7e6dc) {
  const mesh = new T.Mesh(new T.BoxGeometry(width, 0.018, depth), tint === 0xe7e6dc ? marking : yellowPaint)
  mesh.position.set(x, ground(x, z) + 0.205, z)
  mesh.rotation.y = yaw
  mesh.receiveShadow = false
  scene.add(mesh)
}

function roadMarkings(scene: T.Scene, props: Props) {
  // Broken centre lines follow the boulevard; crosswalks mark the busy junctions.
  for (let z = 592; z <= 686; z += 13) lineMark(scene, 947, z, 0, 0.14, 4.4, 0xe7e6dc)
  for (const z of [622, 668]) {
    for (let i = -5; i <= 5; i++) {
      lineMark(scene, 947 + i * 0.46, z, 0, 0.25, 4.0)
      lineMark(scene, 947 + i * 0.46, z + 6.5, 0, 0.25, 4.0)
    }
    for (const side of [-1, 1]) {
      const x = 947 + side * 8
      lineMark(scene, x, z + 3.2, 0, 0.12, 8.8, 0xe5b83f)
    }
  }
  // Parking bays along the workshop street.
  for (let i = 0; i < 4; i++) {
    const x = 989 + i * 5.2
    lineMark(scene, x, 602, 0, 0.13, 5.2)
    lineMark(scene, x, 609, 0, 0.13, 5.2)
  }
  for (const [x, z] of [[920, 668], [947, 628], [985, 652], [1015, 655]]) {
    props.place("accessCover", x, ground(x, z) + 0.19, z, 0.82, 0.06, 0.82, 0x777d7d, 0)
  }
}

function createUrbanBuilding(props: Props, scene: T.Scene, building: (typeof cityBuildings)[number], index: number) {
  const y = ground(building.x, building.z)
  const put = elevation(props, building.x, y, building.z, building.yaw, { x: building.x, z: building.z }, "plaster")
  const width = building.width, depth = building.depth, height = building.height
  const isGarage = building.kind === "garage" || building.kind === "workshop"
  const floors = building.floors
  const wallFinish = isGarage ? "totan" : building.kind === "residence" ? "timber" : "plaster"
  put(0, height / 2, 0, width, height, depth, building.tint, 0, wallFinish)
  put(0, 0.28, 0, width + 0.55, 0.42, depth + 0.55, 0x777a76, 0, "footing")
  // Strong slab bands break up the vertical wall planes and cast small shadows.
  for (let floor = 1; floor < floors; floor++) {
    const h = floor * (height / floors)
    put(0, h, depth * 0.5 + 0.08, width + 0.35, 0.16, 0.22, 0x9ba09d, 0, "steelwork")
    put(0, h, -depth * 0.5 - 0.08, width + 0.35, 0.16, 0.22, 0x8e9795, 0, "steelwork")
    for (const side of [-1, 1]) put(side * (width * 0.5 + 0.08), h, 0, 0.19, 0.16, depth + 0.26, 0x8e9795, 0, "steelwork")
  }
  // Flat roof with a substantial parapet, drainage and mechanical plant.
  put(0, height + 0.23, 0, width + 0.45, 0.34, depth + 0.45, 0x626a69, 0, "totan")
  for (const side of [-1, 1]) {
    put(side * (width * 0.5 - 0.12), height + 0.72, 0, 0.22, 0.96, depth, 0x858a86, 0, "plaster")
    put(0, height + 0.72, side * (depth * 0.5 - 0.12), width, 0.96, 0.22, 0x858a86, 0, "plaster")
  }
  for (let floor = 0; floor < floors; floor++) {
    const floorY = 1.35 + floor * (height - 1.4) / floors
    const cols = Math.max(3, Math.floor(width / 3.15))
    for (let col = 0; col < cols; col++) {
      const u = -width * 0.5 + (col + 0.5) * width / cols
      if (isGarage && floor === 0) continue
      const paneW = isGarage ? 1.4 : 1.55
      const paneH = floor === 0 && building.kind === "shop" ? 2.5 : 1.36
      put(u, floorY, depth * 0.5 + 0.075, paneW, paneH, 0.055, 0xa2bdc3, 0, "glass")
      put(u, floorY - paneH * 0.5 - 0.08, depth * 0.5 + 0.13, paneW + 0.24, 0.12, 0.16, 0x4e5e60, 0, "timber")
      for (const dx of [-1, 1]) put(u + dx * (paneW * 0.5 + 0.055), floorY, depth * 0.5 + 0.135, 0.09, paneH + 0.12, 0.12, 0x566163, 0, "framing")
      if (!isGarage && floor > 0) {
        const balconyY = floorY - paneH * 0.62
        put(u, balconyY, depth * 0.5 + 0.9, paneW + 0.48, 0.11, 1.55, 0x858c89, 0, "steelwork")
        for (let rail = -2; rail <= 2; rail++) {
          put(u + rail * (paneW + 0.24) / 4, balconyY + 0.54, depth * 0.5 + 1.54, 0.055, 1.0, 0.055, 0x46514f, 0, "steelwork")
        }
        put(u, balconyY + 1.02, depth * 0.5 + 1.54, paneW + 0.35, 0.065, 0.065, 0x586361, 0, "steelwork")
      }
    }
  }
  if (isGarage) {
    const bays = building.kind === "workshop" ? 2 : 3
    for (let bay = 0; bay < bays; bay++) {
      const u = (bay - (bays - 1) / 2) * (width / bays - 0.45)
      put(u, 2.15, depth * 0.5 + 0.13, width / bays - 0.84, 3.65, 0.12, 0x4e5656, 0, "totan")
      for (let slat = 0; slat < 13; slat++) {
        const yy = 0.55 + slat * 0.255
        put(u, yy, depth * 0.5 + 0.22, width / bays - 0.92, 0.052, 0.15, slat % 2 ? 0x78817f : 0x626c6b, 0, "steelwork")
      }
      put(u, 4.2, depth * 0.5 + 0.24, width / bays - 1.05, 0.19, 0.17, 0x41494b, 0, "steelwork")
    }
    put(0, height + 1.18, depth * 0.5 + 0.17, width * 0.68, 0.38, 0.17, 0xe0b44d, 0, "board")
  } else {
    // Deep shopfront glazing, door frames, a canopy and individual lamps.
    put(0, 1.86, depth * 0.5 + 0.08, width * 0.76, 2.55, 0.055, 0x8ea9ae, 0, "store")
    put(-width * 0.29, 1.82, depth * 0.5 + 0.16, 0.2, 2.7, 0.2, 0x594f45, 0, "timber")
    put(width * 0.29, 1.82, depth * 0.5 + 0.16, 0.2, 2.7, 0.2, 0x594f45, 0, "timber")
    put(0, 3.18, depth * 0.5 + 0.82, width * 0.9, 0.21, 1.65, 0x677577, 0, "tin")
    for (const side of [-1, 1]) {
      put(side * width * 0.41, 2.74, depth * 0.5 + 1.37, 0.12, 0.88, 0.12, 0x596566, 0, "steelwork")
      put(side * width * 0.41, 0.53, depth * 0.5 + 1.37, 0.2, 0.76, 0.2, 0x858b85, 0, "footing")
    }
    put(0, 0.64, depth * 0.5 + 0.18, 1.24, 1.15, 0.09, 0x555d5d, 0, "entry")
  }
  for (let unit = 0; unit < (isGarage ? 2 : 3); unit++) {
    const x = -width * 0.28 + unit * width * 0.28
    put(x, height + 0.72, -depth * 0.19 + unit * 1.8, 1.3, 0.85, 1.05, 0x777f80, 0, "condenser")
    put(x, height + 1.18, -depth * 0.19 + unit * 1.8, 1.02, 0.09, 0.85, 0x4f5656, 0, "steelwork")
  }
  for (let side = -1; side <= 1; side += 2) {
    put(side * (width * 0.36), height + 0.98, 0, 0.13, 0.16, 0.13, 0xb6b8ad, 0, "lamp")
  }
  if (building.kind === "residence") {
    // Railings, flower troughs, satellite dishes and outdoor condensers.
    for (const unit of [-1, 1]) {
      const x = unit * width * 0.27
      put(x, 1.02, depth * 0.5 + 1.08, 2.35, 0.34, 0.55, 0x6a7470, 0, "footing")
      for (let i = -2; i <= 2; i++) put(x + i * 0.4, 2.2, depth * 0.5 + 1.38, 0.055, 1.7, 0.055, 0x45514e, 0, "steelwork")
    }
  }
  const signYaw = building.yaw
  const signX = building.x + Math.sin(signYaw) * (depth * 0.5 + 0.36)
  const signZ = building.z + Math.cos(signYaw) * (depth * 0.5 + 0.36)
  citySign(scene, signX, y + height - 1.35, signZ, signYaw, Math.min(12.5, width * 0.82), 1.3,
    building.kind === "garage" || building.kind === "workshop" ? "MOTOR WORKS" : building.kind === "residence" ? "KAWAMORI" : index % 2 ? "KAWAMORI MART" : "CITY PLAZA",
    building.id.toUpperCase(), building.kind === "garage" || building.kind === "workshop" ? "#293b43" : "#33434a")
  props.contact(building.x, building.z, width * 0.5 + 0.6, depth * 0.5 + 0.6, building.yaw, 0.62)
  props.planting.reserve(building.x, building.z, Math.max(width, depth) * 0.73)
}

function streetFurniture(props: Props) {
  // Repeated lights use the same batchable fittings as the existing village.
  const lampSites: [number, number, number][] = [
    [943, 692, 0], [943, 672, 0], [943, 650, 0], [943, 628, 0], [949, 606, 0],
    [879, 667, Math.PI / 2], [879, 642, Math.PI / 2], [879, 619, Math.PI / 2],
    [986, 650, Math.PI / 2], [1008, 656, Math.PI / 2], [1026, 667, 0]
  ]
  for (const [x, z, yaw] of lampSites) {
    const y = ground(x, z)
    props.place("pole", x, y + 4.4, z, 0.17, 8.7, 0.17, 0x3c4748, yaw)
    props.place("pole", x + 0.55, y + 8.15, z, 1.25, 0.12, 0.13, 0x4b5655, yaw)
    props.place("lamp", x + 1.08, y + 8.05, z, 0.48, 0.23, 0.42, 0xffe6af, yaw)
  }
  // Utility poles, overhead cables, hydrants, benches and planters.
  for (const [x, z] of [[853, 674], [900, 674], [972, 669], [993, 610], [1048, 609]]) {
    const y = ground(x, z)
    props.place("pole", x, y + 5.3, z, 0.23, 10.6, 0.23, 0x685e52)
    for (const side of [-1, 1]) {
      props.beam(new V(x, y + 8.8, z), new V(x + side * 1.3, y + 8.8, z), 0.11, 0x4b4842)
      props.place("accessCover", x + side * 1.05, y + 8.7, z, 0.18, 0.09, 0.18, 0x777975)
    }
    props.place("box", x + 1.05, y + 5.2, z, 0.34, 0.82, 0.36, 0x767a70)
    props.place("fitting", x + 1.1, y + 4.85, z, 0.18, 0.15, 0.18, 0x373f3d)
  }
  for (const [x, z] of [[870, 658], [905, 655], [960, 643], [986, 620]]) {
    const y = ground(x, z)
    props.place("box", x, y + 0.83, z, 0.8, 1.65, 0.8, 0xe2e1d7)
    props.place("glass", x, y + 0.93, z + 0.42, 0.52, 0.86, 0.06, 0x90b9be)
    for (let i = 0; i < 4; i++) props.place("peg", x - 0.17 + i * 0.11, y + 0.87, z + 0.47, 0.055, 0.09, 0.05, 0xd8b84f)
  }
  for (const [x, z] of [[850, 643], [894, 644], [916, 604], [978, 595]]) {
    const y = ground(x, z)
    props.place("box", x, y + 0.46, z, 2.05, 0.2, 0.56, 0x746e61)
    props.place("box", x, y + 0.86, z - 0.23, 2.05, 0.74, 0.13, 0x705644)
    for (const side of [-1, 1]) {
      props.place("pole", x + side * 0.74, y + 0.2, z, 0.12, 0.4, 0.12, 0x4f5551)
    }
  }
  for (const [x, z] of [[842, 649], [900, 649], [961, 643], [977, 615], [980, 598]]) {
    const y = ground(x, z)
    props.place("planter", x, y + 0.48, z, 1.15, 0.92, 1.15, 0x777c70)
    props.place("satsuki", x, y + 1.02, z, 1.04, 1.22, 1.04, 0xc3b3a5)
  }
  // Traffic signals at the two main intersections.
  for (const [x, z] of [[939, 669], [955, 627]]) {
    const y = ground(x, z)
    props.place("pole", x, y + 3.3, z, 0.13, 6.6, 0.13, 0x3e4847)
    props.place("box", x + 0.45, y + 5.3, z, 0.54, 1.35, 0.36, 0x242c2c)
    for (let i = 0; i < 3; i++) props.place("lamp", x + 0.45, y + 5.65 - i * 0.38, z + 0.19, 0.22, 0.22, 0.08, [0xd14f39, 0xd4b33f, 0x55a26a][i])
  }
}

function constructionSite(scene: T.Scene, props: Props) {
  // Construction pad and the graded approach to the kicker ramp.
  const pad = new Grid(9)
  for (let z = 651; z <= 703; z += 2.8) {
    for (let x = 1004; x <= 1075; x += 8.875) {
      const y = ground(x, z) + 0.045
      pad.add(x, y, z, color(0x918b7e, 0.93 + 0.08 * Math.sin(x * 0.17 + z * 0.11)), x / 5, z / 5)
    }
  }
  const padMesh = pad.mesh(scene, concrete)
  padMesh.receiveShadow = true

  // Safety fence posts, orange mesh rails and warning panels. The southern
  // gate remains open for driving directly into the site.
  for (const fence of cityFences) {
    const dx = fence.x2 - fence.x1, dz = fence.z2 - fence.z1
    const length = Math.hypot(dx, dz)
    const steps = Math.ceil(length / 2.8)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, x = fence.x1 + dx * t, z = fence.z1 + dz * t
      const y = ground(x, z)
      props.place("pole", x, y + 1.55, z, 0.11, 3.1, 0.11, 0x4b5657)
      if (i < steps) {
        const nx = fence.x1 + dx * (i + 1) / steps, nz = fence.z1 + dz * (i + 1) / steps
        props.beam(new V(x, y + 2.55, z), new V(nx, ground(nx, nz) + 2.55, nz), 0.06, 0xe78b3f)
        props.beam(new V(x, y + 0.55, z), new V(nx, ground(nx, nz) + 0.55, nz), 0.045, 0xd9a34b)
      }
    }
  }
  citySign(scene, 1008, ground(1008, 704) + 3.1, 703.4, 0, 8.5, 1.5, "KAWAMORI BUILD", "WORK ZONE · KEEP OUT", "#c65b2d")

  // Container office, storage container and a prefabricated canteen.
  const container = (x: number, z: number, w: number, d: number, tint: number) => {
    const y = ground(x, z) + 1.3
    props.place("totan", x, y, z, w, 2.6, d, tint)
    for (let side = -1; side <= 1; side++) {
      props.place("steelwork", x + side * w / 3, y, z + d / 2 + 0.05, 0.08, 2.6, 0.1, 0x8b928f)
      props.place("steelwork", x, y + 1.1, z + d / 2 + 0.08, w, 0.07, 0.1, 0x858e8b)
    }
    for (let seam = -5; seam <= 5; seam++) props.place("framing", x + seam * w / 11, y, z + d / 2 + 0.1, 0.035, 2.34, 0.06, 0x777f7e)
    for (const s of [-1, 1]) props.place("footing", x + s * (w * 0.36), ground(x, z) + 0.22, z, 0.7, 0.38, 0.75, 0x575b58)
  }
  container(1058, 684, 15, 4.2, 0x9d754e)
  container(1058, 677, 15, 4.2, 0x496a74)
  container(1054, 656, 12, 4.0, 0xb8b3a7)

  // Concrete formwork and an unfinished three-storey shell with scaffolding.
  const structure = elevation(props, 1066, ground(1066, 661), 661, -0.02, { x: 1066, z: 661 }, "footing")
  structure(0, 1.05, 0, 13, 2.1, 8.2, 0x85857e)
  for (let floor = 1; floor <= 3; floor++) {
    const y = floor * 3.1
    for (const side of [-1, 1]) {
      structure(side * 6.2, y, 0, 0.23, 3.0, 8.4, 0x7d817c)
      structure(0, y, side * 3.95, 13, 3.0, 0.22, 0x858983)
    }
    structure(0, y + 1.5, 0, 13, 0.28, 8.3, 0x777b76)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 6; i++) {
      const z = 657 + i * 1.32
      const y = ground(1076, z)
      props.place("steelwork", 1076.5, y + 5.0, z, 0.12, 10, 0.12, 0xc17b35)
      props.beam(new V(1076.5, y + 0.2, z), new V(1076.5 + side * 0.25, y + 9.6, z), 0.06, 0xe39a4a)
    }
    for (let level = 1; level <= 4; level++) {
      const y = 657 + level * 1.95
      props.beam(new V(1076, y, 656), new V(1076, y, 665), 0.06, 0xd88d3f)
    }
  }
  // Rebar bundles, pipe stacks, formwork boards and cement bags.
  for (let stack = 0; stack < 4; stack++) {
    const x = 1009 + stack * 7.2
    for (let rod = 0; rod < 9; rod++) {
      const z = 650.8 + rod * 0.25
      props.beam(new V(x, ground(x, z) + 0.6 + (rod % 2) * 0.12, z), new V(x + 5.2, ground(x + 5.2, z) + 0.6 + (rod % 2) * 0.12, z), 0.055, 0x6d716c, true)
    }
    for (let level = 0; level < 3; level++) props.place("box", x + 2.6, ground(x + 2.6, 654) + 0.28 + level * 0.47, 654, 5.3, 0.42, 1.8, level % 2 ? 0x8e8d83 : 0xaaa79c)
  }
  for (let i = 0; i < 12; i++) {
    const x = 1008 + (i % 6) * 2.2, z = 661 + Math.floor(i / 6) * 5
    const y = ground(x, z)
    props.place("box", x, y + 0.52, z, 1.05, 1.0, 0.72, 0x98958b)
    props.place("fitting", x, y + 1.03, z, 0.88, 0.04, 0.56, 0xb4afa0)
  }
  for (const [x, z] of [[1048, 670], [1048, 665], [1050, 659]]) {
    const y = ground(x, z)
    props.place("pole", x, y + 0.56, z, 0.22, 1.12, 0.22, 0xed8337)
    props.place("framing", x, y + 1.03, z, 0.3, 0.1, 0.3, 0xf0bf50)
  }

  // The ramp is a true height-field slope. Its surface, side guard rails,
  // triangular braces and painted lip all follow the same graded profile.
  const ramp = cityRamp
  const rampGrid = new Grid(7)
  const steps = 42
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const z = ramp.startZ + (ramp.lipZ - ramp.startZ) * t
    for (let k = -3; k <= 3; k++) {
      const x = ramp.centerX + k * ramp.halfWidth / 3
      rampGrid.add(x, ground(x, z) + 0.035, z, color(k === 0 ? 0x666d6d : 0x7c817e), k / 6 + 0.5, t * 5)
    }
  }
  rampGrid.mesh(scene, concrete)
  for (const side of [-1, 1]) {
    const x = ramp.centerX + side * ramp.halfWidth
    for (let i = 0; i <= 9; i++) {
      const t = i / 9
      const z = ramp.startZ + (ramp.lipZ - ramp.startZ) * t
      const y = ground(x, z)
      props.place("steelwork", x, y + 0.7, z, 0.11, 1.4, 0.11, 0xe19a39)
      if (i < 9) props.beam(new V(x, y + 1.25, z), new V(x, ground(x, z - 2.1) + 1.25, z - 2.1), 0.075, 0x46545a)
      props.beam(new V(x, y + 0.15, z), new V(x, y + 0.15, z - 1.1), 0.07, 0xdac28b)
    }
  }
  for (let stripe = -4; stripe <= 4; stripe++) {
    const x = ramp.centerX + stripe * 1.1
    const z = ramp.lipZ + 0.25
    props.place("steelwork", x, ground(x, z) + 0.12, z, 0.62, 0.08, 0.28, stripe % 2 ? 0xe5a63d : 0x22292c)
  }

  // A tracked excavator, not a flat prop: undercarriage, tracks, cab,
  // rotating house, two articulated boom sections and bucket.
  const ex = 1050, ez = 687, ey = ground(ex, ez)
  props.place("totan", ex, ey + 0.75, ez, 4.5, 0.9, 2.1, 0x363e3e)
  for (const side of [-1, 1]) {
    props.place("totan", ex, ey + 0.49, ez + side * 1.14, 4.7, 0.72, 0.48, 0x252c2d)
    for (let i = -4; i <= 4; i++) props.place("steelwork", ex + i * 0.5, ey + 0.49, ez + side * 1.4, 0.075, 0.52, 0.15, 0x757b78)
  }
  props.place("box", ex - 0.1, ey + 1.8, ez, 2.7, 1.45, 2.0, 0xd79c2d)
  props.place("glass", ex - 0.1, ey + 2.0, ez + 1.05, 1.45, 1.1, 0.08, 0x83a2a3)
  props.place("totan", ex + 0.3, ey + 2.45, ez - 0.7, 1.75, 0.18, 1.6, 0xd9a139)
  const boomA = new V(ex - 1.0, ey + 2.5, ez - 0.2)
  const boomB = new V(ex - 4.5, ey + 5.0, ez - 0.1)
  const boomC = new V(ex - 6.7, ey + 2.6, ez + 0.1)
  props.beam(boomA, boomB, 0.56, 0xd4a03e)
  props.beam(boomB, boomC, 0.38, 0xd4a03e)
  props.beam(boomC, new V(ex - 7.3, ey + 1.7, ez + 0.2), 0.25, 0x464e4d)
  for (const side of [-1, 1]) {
    props.beam(new V(ex - 1, ey + 1.2, ez + side * 0.76), new V(ex - 4.5, ey + 4.7, ez + side * 0.38), 0.11, 0x4a5150)
    props.beam(new V(ex - 4.5, ey + 4.7, ez + side * 0.38), new V(ex - 6.7, ey + 2.5, ez + side * 0.38), 0.095, 0x4a5150)
  }
}

function districtPlanters(props: Props) {
  for (const [x, z, size] of [
    [844, 677, 1.1], [899, 678, 1.0], [929, 649, 0.9],
    [966, 666, 1.1], [980, 638, 0.9], [991, 608, 0.85], [954, 584, 0.9]
  ] as [number, number, number][]) {
    const y = ground(x, z)
    props.place("planter", x, y + 0.42, z, size * 1.8, 0.82, size, 0x777d75)
    for (let i = -2; i <= 2; i++) props.place("satsuki", x + i * size * 0.3, y + 0.88, z, size * 0.66, 1.2, size * 0.66, 0xe1e0cf, i + x)
    props.contact(x, z, size, size * 0.6, 0, 0.7)
  }
}

export function city(scene: T.Scene, props: Props) {
  // Service roads link the city back to the existing Fuji loop.
  for (const street of streets) roadRibbon(scene, props, street.points, street.width)
  roadMarkings(scene, props)
  cityBuildings.forEach((building, index) => createUrbanBuilding(props, scene, building, index))
  streetFurniture(props)
  districtPlanters(props)
  constructionSite(scene, props)
}
