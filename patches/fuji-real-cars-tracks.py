from pathlib import Path
import re
import sys

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "fuji-drift")

def replace_once(path_name, old, new):
    path = ROOT / path_name
    source = path.read_text(encoding="utf-8")
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"{path_name}: expected one anchor, found {count}: {old[:100]!r}")
    path.write_text(source.replace(old, new, 1), encoding="utf-8")

# Move the existing hand-surveyed North Shore route into a shared route catalogue.
map_path = ROOT / "src/map.ts"
map_source = map_path.read_text(encoding="utf-8")
match = re.search(
    r"const knots = (\[[\s\S]*?\n\])\nexport const route = new CatmullRomCurve3",
    map_source
)
if not match:
    raise SystemExit("src/map.ts: original North Shore knot array not found")
north_shore = match.group(1)

layouts = {
    "cedar-sprint": [
        [125, 436, 48], [145, 389, 54], [190, 360, 61], [247, 365, 65],
        [292, 398, 70], [306, 445, 68], [278, 490, 58], [237, 526, 45],
        [188, 540, 37], [145, 515, 37], [121, 477, 43]
    ],
    "lakefront-run": [
        [475, 756, 6], [505, 714, 8], [562, 696, 11], [633, 704, 12],
        [699, 733, 11], [756, 779, 8], [775, 830, 6], [715, 858, 5],
        [644, 856, 5], [575, 833, 5], [520, 802, 6]
    ],
    "village-drift": [
        [845, 682, 16], [852, 646, 17], [882, 620, 19], [925, 600, 20],
        [978, 590, 19], [1025, 604, 18], [1060, 639, 17], [1054, 676, 16],
        [1015, 703, 16], [960, 709, 16], [905, 696, 16], [867, 690, 16]
    ],
    "shrine-descent": [
        [172, 235, 107], [185, 204, 111], [223, 190, 115], [273, 191, 119],
        [321, 219, 104], [355, 255, 90], [340, 297, 82], [304, 328, 76],
        [262, 323, 78], [231, 285, 96], [191, 263, 104]
    ],
    "fuji-crest-run": [
        [1070, 220, 105], [1125, 240, 98], [1195, 260, 90], [1265, 300, 82],
        [1330, 345, 78], [1360, 405, 69], [1340, 470, 60], [1285, 515, 51],
        [1215, 520, 45], [1150, 480, 48], [1110, 420, 65], [1090, 350, 84]
    ],
    "cherry-lane-sprint": [
        [870, 775, 8], [900, 730, 16], [950, 710, 19], [1010, 690, 24],
        [1075, 682, 28], [1145, 700, 25], [1205, 728, 19], [1235, 690, 24],
        [1200, 650, 29], [1140, 635, 33], [1070, 645, 31], [1005, 660, 28],
        [935, 690, 22]
    ],
    "upper-cedar-pass": [
        [330, 339, 76], [355, 300, 84], [403, 270, 90], [455, 226, 100],
        [507, 188, 115], [565, 160, 126], [613, 191, 119], [620, 248, 108],
        [579, 297, 95], [516, 333, 83], [442, 357, 76], [387, 319, 81]
    ]
}
# Spread the seven new loops over the shared Fuji valley so they become
# substantial closed races rather than short timed-sector fragments.
for layout_id, points in layouts.items():
    centre_x = sum(point[0] for point in points) / len(points)
    centre_z = sum(point[1] for point in points) / len(points)
    layouts[layout_id] = [
        [round(centre_x + (x - centre_x) * 1.5, 2),
         round(centre_z + (z - centre_z) * 1.5, 2), height]
        for x, z, height in points
    ]

layout_literal = "{\n  'north-shore': " + north_shore + ",\n"
for key, points in layouts.items():
    layout_literal += "  " + repr(key) + ": " + repr(points).replace("'", "") + ",\n"
layout_literal += "}"
# Python repr is valid JS except for booleans/None; route arrays contain only numbers.
layout_source = """import { CatmullRomCurve3, Vector3 } from 'three'

export type RaceKnot = [number, number, number]

export const raceLayouts: Record<string, RaceKnot[]> = """ + layout_literal + """

export type RaceLayoutId = 'north-shore' | 'cedar-sprint' | 'lakefront-run' | 'village-drift' | 'shrine-descent' | 'fuji-crest-run' | 'cherry-lane-sprint' | 'upper-cedar-pass'

function validRaceId(value: string): value is RaceLayoutId {
  return Object.prototype.hasOwnProperty.call(raceLayouts, value)
}

export const selectedRaceId: RaceLayoutId = (() => {
  try {
    const saved = localStorage.getItem('fuji-circuit-v1') ?? ''
    return validRaceId(saved) ? saved : 'north-shore'
  } catch {
    return 'north-shore'
  }
})()

export function routeLengthMeters(id: string): number {
  const points = raceLayouts[id] ?? raceLayouts['north-shore']
  const curve = new CatmullRomCurve3(
    points.map(([x, z, y]) => new Vector3(x, y, z)),
    true
  )
  curve.arcLengthDivisions = 12000
  return curve.getLength() * (1250 / 1448)
}
"""
# Replace Python repr formatting with valid JavaScript object syntax.
layout_source = layout_source.replace("'", "'")
(ROOT / "src/raceLayouts.ts").write_text(layout_source, encoding="utf-8")

replace_once(
    "src/map.ts",
    "import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'",
    "import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'\nimport { raceLayouts, selectedRaceId } from './raceLayouts.ts'"
)
map_source = map_path.read_text(encoding="utf-8")
map_source, count = re.subn(
    r"const knots = \[[\s\S]*?\n\]\nexport const route = new CatmullRomCurve3",
    "const knots = raceLayouts[selectedRaceId]\nexport const route = new CatmullRomCurve3",
    map_source,
    count=1
)
if count != 1:
    raise SystemExit("src/map.ts: could not switch route knots to the selected independent layout")
map_path.write_text(map_source, encoding="utf-8")

# All eight event entries become full laps; each distance is computed from its own spline.
circuits_path = ROOT / "src/circuits.ts"
circuits_source = circuits_path.read_text(encoding="utf-8")
if "routeLengthMeters" not in circuits_source:
    circuits_source = "import { routeLengthMeters } from './raceLayouts.ts'\n" + circuits_source
blocks = re.split(r"(?=  \{\n    id: ')", circuits_source)
seen = set()
updated = []
for block in blocks:
    found = re.search(r"id: '([^']+)'", block)
    if not found:
        updated.append(block)
        continue
    circuit_id = found.group(1)
    if circuit_id not in {"north-shore", *layouts.keys()}:
        updated.append(block)
        continue
    block, starts = re.subn(r"start: \s*(?:nearby\([^)]*\)\.s|[^,\n]+),", "start: 0,", block, count=1)
    if starts != 1:
        raise SystemExit(f"src/circuits.ts: missing start field for {circuit_id}")
    block, distances = re.subn(
        r"distance: [^,\n]+,",
        f"distance: routeLengthMeters('{circuit_id}'),",
        block,
        count=1
    )
    if distances != 1:
        raise SystemExit(f"src/circuits.ts: missing distance field for {circuit_id}")
    block = re.sub(r"fullLap: false,", "fullLap: true,", block, count=1)
    if "fullLap: true," not in block:
        raise SystemExit(f"src/circuits.ts: could not enable full lap for {circuit_id}")
    seen.add(circuit_id)
    updated.append(block)
expected_ids = {"north-shore", *layouts.keys()}
if seen != expected_ids:
    raise SystemExit("src/circuits.ts: route IDs do not match menu: " + ", ".join(sorted(expected_ids - seen)))
circuits_source = "".join(updated)
# All starts are now zero because each layout owns its own spline.
circuits_source, removed_map_import = re.subn(r"^import \{[^}]*\bnearby\b[^}]*\} from './map\.ts'\n", "", circuits_source, count=1, flags=re.M)
if removed_map_import != 1:
    raise SystemExit("src/circuits.ts: expected the now-unused nearby import")
if circuits_source.count("fullLap: true") != 8:
    raise SystemExit("src/circuits.ts: expected eight distinct full-lap circuits")
circuits_path.write_text(circuits_source, encoding="utf-8")

# Original procedural car models: unique body profiles, rooflines, track widths and wheelbases.
vehicle_models = r"""import * as T from 'three'

export const carModelForBuild = {
  street: 'r34',
  drift: 'silvia-s15',
  timeattack: 'supra-a80',
  touge: 'rx7-fd',
  rally: 'lancer-evo9',
  'night-run': 'nsx-na1',
  widebody: 'gr86-widebody'
} as const

export type CarModelId = typeof carModelForBuild[keyof typeof carModelForBuild]
const modelIds: CarModelId[] = [
  'r34', 'silvia-s15', 'supra-a80', 'rx7-fd',
  'lancer-evo9', 'nsx-na1', 'gr86-widebody'
]
export function isCarModel(value: string): value is CarModelId {
  return modelIds.includes(value as CarModelId)
}

type CarSpec = {
  length: number
  width: number
  wheelbase: number
  track: number
  roof: number
  colour: number
  accent: number
  spoiler: number
  hood: number
  bodyStyle: 'coupe' | 'sedan' | 'mid-engine' | 'fastback'
}

const specs: Record<Exclude<CarModelId, 'r34'>, CarSpec> = {
  'silvia-s15': {
    length: 4.45, width: 1.75, wheelbase: 2.525, track: 1.49,
    roof: 1.23, colour: 0xb9cbd8, accent: 0x28c6d9, spoiler: 0.17, hood: 0.82, bodyStyle: 'coupe'
  },
  'supra-a80': {
    length: 4.52, width: 1.81, wheelbase: 2.55, track: 1.54,
    roof: 1.28, colour: 0xd2d8e2, accent: 0xe9a64a, spoiler: 0.27, hood: 0.9, bodyStyle: 'fastback'
  },
  'rx7-fd': {
    length: 4.29, width: 1.76, wheelbase: 2.425, track: 1.49,
    roof: 1.19, colour: 0xf0c34d, accent: 0x282b30, spoiler: 0.11, hood: 0.86, bodyStyle: 'coupe'
  },
  'lancer-evo9': {
    length: 4.49, width: 1.77, wheelbase: 2.625, track: 1.51,
    roof: 1.34, colour: 0x66865a, accent: 0xe5d6b5, spoiler: 0.36, hood: 0.78, bodyStyle: 'sedan'
  },
  'nsx-na1': {
    length: 4.43, width: 1.81, wheelbase: 2.53, track: 1.52,
    roof: 1.16, colour: 0x9c2735, accent: 0xe7d2c2, spoiler: 0.09, hood: 0.92, bodyStyle: 'mid-engine'
  },
  'gr86-widebody': {
    length: 4.265, width: 1.91, wheelbase: 2.575, track: 1.62,
    roof: 1.28, colour: 0x355f9c, accent: 0x53d5d9, spoiler: 0.24, hood: 0.8, bodyStyle: 'fastback'
  }
}

function sideExtrusion(points: Array<[number, number]>, width: number): T.ExtrudeGeometry {
  const shape = new T.Shape()
  points.forEach(([x, y], index) => {
    if (index === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  })
  shape.closePath()
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035,
    curveSegments: 8
  })
  geometry.translate(0, 0, -width * 0.5)
  geometry.rotateY(Math.PI / 2)
  return geometry
}

function addMesh(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, name: string) {
  const mesh = new T.Mesh(geometry, material)
  mesh.name = name
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function addBox(
  parent: T.Object3D, material: T.Material, name: string,
  size: [number, number, number], position: [number, number, number]
) {
  const mesh = addMesh(parent, new T.BoxGeometry(...size), material, name)
  mesh.position.set(...position)
  return mesh
}

export function createVehicleModel(id: Exclude<CarModelId, 'r34'> | string): T.Group {
  const safeId = id in specs ? id as Exclude<CarModelId, 'r34'> : 'silvia-s15'
  const spec = specs[safeId]
  const root = new T.Group()
  root.name = safeId
  root.userData.modelId = safeId

  const paint = new T.MeshPhysicalMaterial({
    color: spec.colour, metalness: 0.66, roughness: 0.24,
    clearcoat: 0.94, clearcoatRoughness: 0.16
  })
  const darkPaint = new T.MeshPhysicalMaterial({
    color: 0x151b23, metalness: 0.68, roughness: 0.29, clearcoat: 0.5
  })
  const carbon = new T.MeshStandardMaterial({ color: 0x11161d, metalness: 0.42, roughness: 0.55 })
  const glass = new T.MeshPhysicalMaterial({
    color: 0x7fa8bd, metalness: 0.35, roughness: 0.12,
    transparent: true, opacity: 0.72, depthWrite: false
  })
  const rubber = new T.MeshStandardMaterial({ color: 0x101114, roughness: 0.91 })
  const alloy = new T.MeshStandardMaterial({ color: 0xb8c3cf, metalness: 0.92, roughness: 0.2 })
  const darkAlloy = new T.MeshStandardMaterial({ color: 0x303b48, metalness: 0.83, roughness: 0.28 })
  const headlamp = new T.MeshStandardMaterial({
    color: 0xe7f4ff, emissive: 0x789cba, emissiveIntensity: 0.36,
    metalness: 0.15, roughness: 0.18
  })
  const tailLamp = new T.MeshStandardMaterial({
    color: 0x7d111b, emissive: 0x9f1021, emissiveIntensity: 0.4,
    metalness: 0.16, roughness: 0.24
  })
  const brakeLights: T.Material[] = [tailLamp]
  const chassis = new T.Group()
  chassis.name = 'Chassis'
  root.add(chassis)

  const rear = -spec.length * 0.5
  const front = spec.length * 0.5
  const lower = 0.285
  const bodyProfile: Array<[number, number]> = [
    [rear, lower], [front, lower], [front, 0.46],
    [front - 0.12, 0.58], [front - 0.37, 0.65],
    [front - spec.hood * 0.72, 0.72],
    [rear + 1.14, 0.76], [rear + 0.72, 0.68],
    [rear + 0.28, 0.54], [rear, 0.49]
  ]
  const shell = addMesh(chassis, sideExtrusion(bodyProfile, spec.width), paint, 'Body shell')
  shell.material = paint

  const cabinRear = rear + (spec.bodyStyle === 'sedan' ? 0.7 : 0.86)
  const cabinFront = front - (spec.bodyStyle === 'mid-engine' ? 1.12 : 0.98)
  const roofTop = spec.roof
  const cabinProfile: Array<[number, number]> = [
    [cabinRear, 0.72], [cabinRear + 0.36, roofTop],
    [cabinFront - 0.12, roofTop], [cabinFront, 0.75]
  ]
  addMesh(chassis, sideExtrusion(cabinProfile, spec.width * 0.76), darkPaint, 'Cabin silhouette')

  const windowProfile: Array<[number, number]> = [
    [cabinRear + 0.14, 0.79], [cabinRear + 0.43, roofTop - 0.07],
    [cabinFront - 0.18, roofTop - 0.07], [cabinFront - 0.08, 0.81]
  ]
  addMesh(chassis, sideExtrusion(windowProfile, spec.width * 0.765), glass, 'Tinted glazing')
  addBox(chassis, paint, 'Roof panel',
    [spec.width * 0.67, 0.055, Math.max(0.55, cabinFront - cabinRear - 0.34)],
    [0, roofTop - 0.015, -(cabinFront + cabinRear) * 0.5])

  // Hood creases and an inset bonnet vent create different silhouettes from the front.
  addBox(chassis, darkPaint, 'Bonnet vent', [spec.width * 0.16, 0.018, 0.32], [0, 0.738, -spec.length * 0.31])
  for (const side of [-1, 1]) {
    const crease = addBox(chassis, darkPaint, 'Bonnet crease ' + side,
      [0.018, 0.015, spec.length * 0.24], [side * spec.width * 0.31, 0.742, -spec.length * 0.28])
    crease.rotation.y = side * 0.025
  }

  addBox(chassis, carbon, 'Front splitter', [spec.width * 1.01, 0.06, 0.25], [0, 0.315, -spec.length * 0.5])
  addBox(chassis, carbon, 'Rear diffuser', [spec.width * 0.96, 0.075, 0.25], [0, 0.32, spec.length * 0.5])
  addBox(chassis, darkPaint, 'Front grille', [spec.width * 0.32, 0.12, 0.024], [0, 0.48, -spec.length * 0.505])
  addBox(chassis, paint, 'Front bumper upper', [spec.width * 0.91, 0.14, 0.14], [0, 0.43, -spec.length * 0.49])
  addBox(chassis, paint, 'Rear bumper upper', [spec.width * 0.91, 0.14, 0.14], [0, 0.43, spec.length * 0.49])

  for (const side of [-1, 1]) {
    addBox(chassis, headlamp, 'Front lamp ' + side,
      [0.3, 0.095, 0.035], [side * spec.width * 0.31, 0.62, -spec.length * 0.5])
    const rearLamp = addBox(chassis, tailLamp, 'Rear lamp ' + side,
      [0.29, 0.105, 0.038], [side * spec.width * 0.31, 0.59, spec.length * 0.5])
    rearLamp.material = tailLamp
    addBox(chassis, darkPaint, 'Side skirt ' + side,
      [0.06, 0.13, spec.wheelbase * 0.79], [side * spec.width * 0.48, 0.31, 0])
    addBox(chassis, darkPaint, 'Wing mirror ' + side,
      [0.12, 0.08, 0.16], [side * spec.width * 0.49, 0.86, -spec.length * 0.16])
  }

  // Different roof/cabin and tail treatments for coupe, sedan, mid-engine and fastback bodies.
  if (spec.bodyStyle === 'sedan') {
    addBox(chassis, paint, 'Sedan rear deck', [spec.width * 0.78, 0.09, 0.52], [0, 0.77, spec.length * 0.31])
  } else if (spec.bodyStyle === 'mid-engine') {
    addBox(chassis, paint, 'Mid-engine rear deck', [spec.width * 0.78, 0.11, 0.62], [0, 0.75, spec.length * 0.31])
    addBox(chassis, carbon, 'Rear engine vent', [spec.width * 0.34, 0.018, 0.34], [0, 0.824, spec.length * 0.31])
  } else if (spec.bodyStyle === 'fastback') {
    const tail = addBox(chassis, paint, 'Fastback tail', [spec.width * 0.66, 0.12, 0.7], [0, 0.72, spec.length * 0.32])
    tail.rotation.x = -0.13
  }

  const wingHeight = 0.8 + spec.spoiler * 0.55
  if (spec.spoiler > 0.14) {
    addBox(chassis, carbon, 'Rear wing plane', [spec.width * 0.89, 0.045, 0.2], [0, wingHeight, spec.length * 0.39])
    for (const side of [-1, 1]) {
      addBox(chassis, alloy, 'Rear wing support ' + side, [0.035, spec.spoiler, 0.045],
        [side * spec.width * 0.31, 0.8 + spec.spoiler * 0.24, spec.length * 0.39])
    }
  }

  // Independent wheel pivots keep the custom bodies compatible with the Fuji suspension code.
  const wheelRadius = 0.3266
  const wheelIds = ['FL', 'FR', 'RL', 'RR']
  const corners = [
    [-1, -spec.wheelbase * 0.5], [1, -spec.wheelbase * 0.5],
    [-1, spec.wheelbase * 0.5], [1, spec.wheelbase * 0.5]
  ]
  const spokesMaterial = new T.MeshStandardMaterial({ color: spec.accent, metalness: 0.86, roughness: 0.25 })
  corners.forEach(([side, z], index) => {
    const upright = new T.Group()
    upright.name = 'Upright' + wheelIds[index]
    upright.position.set(side * spec.track * 0.5, 0, z)
    const wheel = new T.Group()
    wheel.name = 'Wheel' + wheelIds[index]
    const tyre = addMesh(wheel, new T.CylinderGeometry(wheelRadius, wheelRadius, 0.235, 28), rubber, 'Tyre')
    tyre.rotation.z = Math.PI * 0.5
    const rim = addMesh(wheel, new T.CylinderGeometry(0.225, 0.225, 0.244, 24), alloy, 'Alloy rim')
    rim.rotation.z = Math.PI * 0.5
    const inner = addMesh(wheel, new T.CylinderGeometry(0.156, 0.156, 0.248, 24), darkAlloy, 'Inner wheel')
    inner.rotation.z = Math.PI * 0.5
    const hub = addMesh(wheel, new T.CylinderGeometry(0.058, 0.058, 0.252, 16), spokesMaterial, 'Wheel hub')
    hub.rotation.z = Math.PI * 0.5
    for (let spoke = 0; spoke < 6; spoke++) {
      const spokeMesh = addBox(wheel, spokesMaterial, 'Wheel spoke ' + spoke,
        [0.025, 0.18, 0.025], [0, Math.sin(spoke * Math.PI / 3) * 0.105, Math.cos(spoke * Math.PI / 3) * 0.105])
      spokeMesh.rotation.x = spoke * Math.PI / 3
    }
    upright.add(wheel)
    root.add(upright)
  })
  root.userData.brakeLights = brakeLights
  return root
}
"""
(ROOT / "src/vehicleModels.ts").write_text(vehicle_models, encoding="utf-8")

# The custom loader no longer references every legacy setup helper. Strip
# import declarations only when none of their local bindings is used.
chase_path = ROOT / "src/chase.ts"
chase_existing = chase_path.read_text(encoding="utf-8")
legacy_import = re.compile(
    r"""^import\s+([\s\S]*?)\s+from\s+(['"][^'"]+['"]);?\s*\n""",
    re.M
)

def imported_local_names(clause):
    clause = clause.strip()
    if clause.startswith("type "):
        clause = clause[5:].strip()
    parts = clause.split(",", 1)
    names = []
    first = parts[0].strip()
    if first.startswith("* as "):
        names.append(first[5:].strip())
    elif first.startswith("{") and first.endswith("}"):
        named = first[1:-1]
        for item in named.split(","):
            item = re.sub(r"^type\s+", "", item.strip())
            if item:
                names.append(item.split(" as ")[-1].strip())
    elif first:
        names.append(first)
    if len(parts) > 1:
        tail = parts[1].strip()
        if tail.startswith("* as "):
            names.append(tail[5:].strip())
        elif tail.startswith("{") and tail.endswith("}"):
            for item in tail[1:-1].split(","):
                item = re.sub(r"^type\s+", "", item.strip())
                if item:
                    names.append(item.split(" as ")[-1].strip())
    return [name for name in names if re.match(r"^[A-Za-z_$][\w$]*$", name)]

removed_unused_imports = 0
for imported in reversed(list(legacy_import.finditer(chase_existing))):
    local_names = imported_local_names(imported.group(1))
    rest = chase_existing[:imported.start()] + chase_existing[imported.end():]
    code_only = re.sub(r"//[^\n]*|/\*[\s\S]*?\*/", "", rest)
    if local_names and all(
        not re.search(r"\b" + re.escape(name) + r"\b", code_only)
        for name in local_names
    ):
        chase_existing = rest
        removed_unused_imports += 1
# The old loader's body-kit helpers are no longer used: each selectable
# car now owns its body geometry and setup metadata.
chase_lines = chase_existing.splitlines(keepends=True)
bodykit_imports = [
    line for line in chase_lines
    if line.lstrip().startswith("import ") and "bodyKit.ts" in line
]
if len(bodykit_imports) != 1:
    raise SystemExit(f"src/chase.ts: expected one bodyKit import, found {len(bodykit_imports)}")
chase_existing = "".join(
    line for line in chase_lines
    if not (line.lstrip().startswith("import ") and "bodyKit.ts" in line)
)
print("Removed obsolete body kit import:", len(bodykit_imports))
chase_path.write_text(chase_existing, encoding="utf-8")
print("Fuji vehicle imports cleaned:", removed_unused_imports)

# Replace only the car loader; keep the original R34 GLB as one selectable vehicle and retain its original finish/driver rig.
chase_path = ROOT / "src/chase.ts"
chase_source = chase_path.read_text(encoding="utf-8")
if "from './vehicleModels.ts'" not in chase_source:
    chase_source = chase_source.replace(
        "import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'",
        "import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'\nimport { createVehicleModel, isCarModel, type CarModelId } from './vehicleModels.ts'",
        1
    )
new_loader = r"""export async function loadCar(reflection: T.Texture) {
  const loader = new GLTFLoader()
  const [{ scene: r34 }, { scene: person }, spray, surfaces] = await Promise.all([
    loadAsset(models.car, loader),
    loadAsset(models.driver, loader),
    loadAsset(finishes.spray, new T.TextureLoader()),
    carSurfaces()
  ])
  spray.wrapS = T.RepeatWrapping
  spray.anisotropy = 4

  r34.scale.setScalar(1 / meters)
  const updateFinish = finishCar(r34, reflection, spray, surfaces)
  const updateAfterfire = fitAfterfire(r34.getObjectByName('Chassis')!)
  const driverPose = seatDriver(r34.getObjectByName('Chassis')!, person, reflection)
  const root = new T.Group()
  root.name = 'Fuji selectable vehicle'
  const align = new T.Matrix4()

  type Rig = {
    id: CarModelId
    model: T.Group
    wheels: T.Object3D[]
    uprights: T.Object3D[]
    chassis: T.Object3D
    updateFinish?: typeof updateFinish
    updateAfterfire?: typeof updateAfterfire
    driverPose?: typeof driverPose
    brakeLights?: T.Material[]
  }
  const rigs = new Map<CarModelId, Rig>()
  function makeRig(model: T.Group, id: CarModelId, original = false): Rig {
    if (!original) model.scale.setScalar(1 / meters)
    const wheels = ['FL', 'FR', 'RL', 'RR'].map(key => model.getObjectByName('Wheel' + key)!)
    const uprights = ['FL', 'FR', 'RL', 'RR'].map(key => model.getObjectByName('Upright' + key)!)
    const chassis = model.getObjectByName('Chassis')
    if (wheels.some(item => !item) || uprights.some(item => !item) || !chassis) {
      throw new Error('Vehicle rig is missing a chassis, wheel or upright: ' + id)
    }
    return {
      id,
      model,
      wheels,
      uprights,
      chassis,
      ...(original ? { updateFinish, updateAfterfire, driverPose } : {}),
      brakeLights: model.userData.brakeLights as T.Material[] | undefined
    }
  }

  rigs.set('r34', makeRig(r34, 'r34', true))
  const alternativeIds: CarModelId[] = [
    'silvia-s15', 'supra-a80', 'rx7-fd', 'lancer-evo9', 'nsx-na1', 'gr86-widebody'
  ]
  for (const id of alternativeIds) rigs.set(id, makeRig(createVehicleModel(id), id))

  let active: Rig = rigs.get('r34')!
  const selectModel = (requested: string) => {
    const id = isCarModel(requested) ? requested : 'r34'
    const next = rigs.get(id) ?? rigs.get('r34')!
    if (active === next) return
    root.remove(active.model)
    active = next
    root.add(active.model)
  }
  let savedModel = 'r34'
  try { savedModel = localStorage.getItem('fuji-selected-car') ?? 'r34' } catch {}
  selectModel(savedModel)
  root.add(active.model)

  return {
    car: root,
    setModel: selectModel,
    // Retain the previous setup-menu API; physics modifiers live in vehicleSetup.ts.
    setBuild: (..._args: unknown[]) => {
      active.model.userData.vehicleSetup = selectedVehicleSetup()
    },
    getModelId: () => active.id,
    update(s: number, { center, direction, steer, normal }: Pose, driving?: Car) {
      root.position.copy(center)
      align.lookAt(origin, direction, normal ?? up)
      root.quaternion.setFromRotationMatrix(align)
      const spin = -(s / length) * turns * 2 * Math.PI
      const height = driving ?? contacts(s, center.x, center.z, Math.atan2(direction.x, -direction.z))
      const corners = ['fl', 'fr', 'rl', 'rr'] as const
      active.wheels.forEach((wheel, i) => {
        const side = i % 2 ? 1 : -1
        wheel.rotation.x = driving
          ? i < 2
            ? driving.frontSpin + side * driving.frontDiff
            : driving.rearSpin + side * driving.rearDiff
          : spin
        active.uprights[i].position.y = radius + height[corners[i]]
        if (i < 2) active.uprights[i].rotation.y = wheelSteer(steer, side)
      })
      active.chassis.position.y = driving?.heave ?? (height.fl + height.fr + height.rl + height.rr) * 0.25
      active.chassis.rotation.set(
        driving ? driving.pitch + driving.rake : 0,
        0,
        driving ? driving.roll + driving.camber : 0
      )
      if (active.driverPose) active.driverPose(driving)
      active.updateAfterfire?.(driving)
      active.updateFinish?.(!!driving?.braking, driving?.mudLeft, driving?.mudRight, driving?.forward)
      if (active.brakeLights) {
        for (const material of active.brakeLights) {
          if (material instanceof T.MeshStandardMaterial) {
            material.emissiveIntensity = driving?.braking ? 2.1 : 0.4
          }
        }
      }
    }
  }
}"""
start = chase_source.find("export async function loadCar(")
if start < 0:
    raise SystemExit("src/chase.ts: loadCar function not found")
chase_source = chase_source[:start] + new_loader + "\n"
chase_path.write_text(chase_source, encoding="utf-8")

# Give every garage tile a separate car identity and update its label.
builds = {
    "street": ("r34", "Skyline GT-R R34", "AWD · STREET SPEC", "#9aa9b9"),
    "drift": ("silvia-s15", "Silvia S15", "FR · DRIFT", "#55c8d8"),
    "timeattack": ("supra-a80", "Supra A80", "GT · TIME ATTACK", "#c5ceda"),
    "touge": ("rx7-fd", "RX-7 FD", "AGILITY · TOUGE", "#edc34c"),
    "rally": ("lancer-evo9", "Lancer Evo IX", "AWD · RALLY", "#789a67"),
    "night-run": ("nsx-na1", "NSX NA1", "MID-ENGINE · NIGHT", "#ac5262"),
    "widebody": ("gr86-widebody", "GR86 Widebody", "LIGHTWEIGHT · GT", "#4674b8")
}
index_path = ROOT / "index.html"
index_source = index_path.read_text(encoding="utf-8")
# The eight selectable routes are complete laps, so make that explicit on every card.
event_subtitles = {
    "north-shore": "FULL LOOP · GRAND PRIX",
    "cedar-sprint": "FULL LOOP · CEDAR SWITCHBACK",
    "lakefront-run": "FULL LOOP · LAKEFRONT",
    "village-drift": "FULL LOOP · VILLAGE",
    "shrine-descent": "FULL LOOP · SHRINE ROAD",
    "fuji-crest-run": "FULL LOOP · FUJI RIDGE",
    "cherry-lane-sprint": "FULL LOOP · CHERRY LANE",
    "upper-cedar-pass": "FULL LOOP · FOREST PASS"
}
for track_id, subtitle in event_subtitles.items():
    event_pattern = re.compile(
        r'(<button\\b[^>]*data-circuit="' + re.escape(track_id) + r'"[^>]*>[\\s\\S]*?<small>)[^<]*(</small>)',
        re.I
    )
    index_source, changed = event_pattern.subn(lambda match: match.group(1) + subtitle + match.group(2), index_source, count=1)
    if changed != 1:
        raise SystemExit(f"index.html: expected one event card for {track_id}")
for build_id, (model_id, label, subtitle, colour) in builds.items():
    pattern = re.compile(
        r'(<button\b[^>]*data-build="' + re.escape(build_id) + r'"[^>]*>)([\s\S]*?)(</button>)',
        re.I
    )
    found = list(pattern.finditer(index_source))
    if len(found) != 1:
        raise SystemExit(f"index.html: expected one build card for {build_id}, found {len(found)}")
    opening, body, closing = found[0].groups()
    opening = re.sub(r'\sdata-car-model="[^"]*"', "", opening)
    opening = opening[:-1] + f' data-car-model="{model_id}">'
    body = re.sub(r"<b>[\s\S]*?</b>", f"<b>{label}</b>", body, count=1)
    body = re.sub(r"<small>[\s\S]*?</small>", f"<small>{subtitle}</small>", body, count=1)
    body = re.sub(r"--paint:\s*#[0-9a-fA-F]{3,8}", f"--paint:{colour}", body, count=1)
    index_source = index_source[:found[0].start()] + opening + body + closing + index_source[found[0].end():]
# Reflect the corrected vehicle count and make it explicit that body shells differ.
index_source = index_source.replace(
    "Seven tuned R34 builds, each with its own paint, aero package and handling balance.",
    "Seven separate 3D cars with unique bodies, proportions, paint and driving setups."
)
index_path.write_text(index_source, encoding="utf-8")

# Make the showroom create the selected car rather than cloning the R34 every time.
map_menu_path = ROOT / "src/mapMenu.ts"
map_menu = map_menu_path.read_text(encoding="utf-8")
if "from './vehicleModels.ts'" not in map_menu:
    map_menu = map_menu.replace(
        "import { loadAsset, models } from './sceneAssets.ts'",
        "import { loadAsset, models } from './sceneAssets.ts'\nimport { createVehicleModel, isCarModel } from './vehicleModels.ts'",
        1
    )
old_model_line = "  const model = source.clone(true)"
if map_menu.count(old_model_line) != 1:
    raise SystemExit("src/mapMenu.ts: showroom model creation anchor missing")
new_model_line = """  let requestedModel = 'r34'
  try { requestedModel = localStorage.getItem('fuji-selected-car') ?? 'r34' } catch {}
  const selectedModel = isCarModel(requestedModel) ? requestedModel : 'r34'
  let model: Object3D = selectedModel === 'r34' ? source.clone(true) : createVehicleModel(selectedModel)"""
map_menu = map_menu.replace(old_model_line, new_model_line, 1)
scene_anchor = "  scene.add(model)\n\n  const span = Math.max(size.x, size.y, size.z, 1)"
scene_insert = """  scene.add(model)

  document.addEventListener('fuji-car-selected', event => {
    const requested = (event as CustomEvent<string>).detail ?? 'r34'
    const id = isCarModel(requested) ? requested : 'r34'
    const replacement: Object3D = id === 'r34' ? source.clone(true) : createVehicleModel(id)
    replacement.position.sub(new Box3().setFromObject(replacement).getCenter(new Vector3()))
    scene.remove(model)
    model = replacement
    scene.add(model)
  }, { signal })

  const span = Math.max(size.x, size.y, size.z, 1)"""
if map_menu.count(scene_anchor) != 1:
    raise SystemExit("src/mapMenu.ts: showroom scene insertion anchor missing")
map_menu = map_menu.replace(scene_anchor, scene_insert, 1)
map_menu_path.write_text(map_menu, encoding="utf-8")

# Bind card selection to both the race key and the selected 3D vehicle before the game scene is loaded.
start_path = ROOT / "src/start.ts"
start_source = start_path.read_text(encoding="utf-8")
if "from './vehicleModels.ts'" not in start_source:
    start_source = start_source.replace(
        "import { circuitProfiles } from './circuitProfiles.ts'",
        "import { circuitProfiles } from './circuitProfiles.ts'\nimport { circuits } from './circuits.ts'\nimport { selectedRaceId } from './raceLayouts.ts'\nimport { carModelForBuild } from './vehicleModels.ts'",
        1
    )
start_source = start_source.replace(
    "    write('[data-profile-distance]', profile.distance)",
    """    const selectedTrack = circuits.find(track => track.id === id)
    write('[data-profile-distance]', selectedTrack
      ? (selectedTrack.distance / 1000).toFixed(2) + ' KM'
      : profile.distance)
    // Refresh every event card: these are now complete loops, not the old sector distances.
    for (const track of circuits) {
      const card = document.querySelector<HTMLButtonElement>('[data-circuit="' + track.id + '"]')
      const distanceNode = card?.querySelector<HTMLElement>('strong')
      if (distanceNode) distanceNode.textContent = (track.distance / 1000).toFixed(2) + ' KM'
    }""",
    1
)
if "let selectedRaceForMenu" not in start_source:
    anchor = "\ninstallCircuitProfiles()\n"
    insertion = """\ninstallCircuitProfiles()

// The route is built when map.ts is imported. Persist a changed event and
// reload once before Play so the road mesh, physics, map preview and scenery
// all use the same newly selected layout.
let selectedRaceForMenu: string = selectedRaceId
document.body.dataset.fujiActiveRace = selectedRaceId
for (const card of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-circuit]'))) {
  card.classList.toggle('selected', card.dataset.circuit === selectedRaceForMenu)
}
document.querySelector<HTMLButtonElement>('[data-circuit="' + selectedRaceForMenu + '"]')?.click()
const selectedBuildForCar = Object.entries(carModelForBuild)
  .find(([, model]) => model === (() => {
    try { return localStorage.getItem('fuji-selected-car') ?? 'r34' } catch { return 'r34' }
  })())?.[0]
if (selectedBuildForCar) {
  document.querySelector('[data-build="' + selectedBuildForCar + '"]')?.classList.add('selected')
}

document.addEventListener('click', event => {
  const target = event.target instanceof Element ? event.target : null
  const circuitCard = target?.closest<HTMLButtonElement>('[data-circuit]')
  if (circuitCard?.dataset.circuit && circuits.some(track => track.id === circuitCard.dataset.circuit)) {
    selectedRaceForMenu = circuitCard.dataset.circuit
    try { localStorage.setItem('fuji-circuit-v1', selectedRaceForMenu) } catch {}
    for (const card of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-circuit]'))) {
      card.classList.toggle('selected', card === circuitCard)
    }
  }

  const buildCard = target?.closest<HTMLButtonElement>('[data-build]')
  const buildId = buildCard?.dataset.build as keyof typeof carModelForBuild | undefined
  if (buildId && carModelForBuild[buildId]) {
    const modelId = carModelForBuild[buildId]
    try { localStorage.setItem('fuji-selected-car', modelId) } catch {}
    document.dispatchEvent(new CustomEvent('fuji-car-selected', { detail: modelId }))
  }

  const playButton = target?.closest<HTMLButtonElement>('#play')
  if (playButton && selectedRaceForMenu !== selectedRaceId) {
    event.preventDefault()
    event.stopImmediatePropagation()
    try {
      localStorage.setItem('fuji-circuit-v1', selectedRaceForMenu)
      sessionStorage.setItem('fuji-auto-menu-start', 'race')
    } catch {}
    location.reload()
    return
  }

  const freeRoamButton = target?.closest<HTMLButtonElement>('#free-roam')
  if (freeRoamButton && selectedRaceForMenu !== 'north-shore') {
    event.preventDefault()
    event.stopImmediatePropagation()
    try {
      localStorage.setItem('fuji-circuit-v1', 'north-shore')
      sessionStorage.setItem('fuji-auto-menu-start', 'free-roam')
    } catch {}
    location.reload()
  }
}, true)"""
    if start_source.count(anchor) != 1:
        raise SystemExit("src/start.ts: circuit profile installation anchor missing")
    start_source = start_source.replace(anchor, insertion, 1)

# Auto-continue the action after the one-time rebuild, without asking for a second click.
menu_anchor = "  const menu = showMap(0, audio)"
menu_insert = """  const menu = showMap(0, audio)
  let autoStart = ''
  try {
    autoStart = sessionStorage.getItem('fuji-auto-menu-start') ?? ''
    if (autoStart) sessionStorage.removeItem('fuji-auto-menu-start')
  } catch {}
  if (autoStart === 'race') queueMicrotask(() => document.querySelector<HTMLButtonElement>('#play')?.click())
  if (autoStart === 'free-roam') queueMicrotask(() => document.querySelector<HTMLButtonElement>('#free-roam')?.click())"""
if start_source.count(menu_anchor) != 1:
    raise SystemExit("src/start.ts: showMap call anchor missing")
start_source = start_source.replace(menu_anchor, menu_insert, 1)
start_path.write_text(start_source, encoding="utf-8")

# Unit coverage verifies route geometry and model rigs, not just menu labels.
test_source = """import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Vector3 } from 'three'
import { circuits } from '../src/circuits.ts'
import { raceLayouts, routeLengthMeters } from '../src/raceLayouts.ts'
import { carModelForBuild, createVehicleModel, isCarModel } from '../src/vehicleModels.ts'

test('all eight Fuji events use independent closed route layouts', () => {
  const ids = Object.keys(raceLayouts).sort()
  assert.equal(ids.length, 8)
  assert.deepEqual(circuits.map(track => track.id).sort(), ids)
  const signatures = Object.values(raceLayouts).map(points => points.map(point => point.join(',')).join('|'))
  assert.equal(new Set(signatures).size, 8)
  assert.ok(ids.every(id => routeLengthMeters(id) > 500))
  assert.ok(circuits.every(track => track.fullLap && track.start === 0))
  assert.ok(circuits.every(track => Math.abs(track.distance - routeLengthMeters(track.id)) < 0.001))
})

test('the seven garage entries resolve to seven different 3D car models', () => {
  const buildIds = Object.keys(carModelForBuild)
  const modelIds = Object.values(carModelForBuild)
  assert.equal(buildIds.length, 7)
  assert.equal(new Set(modelIds).size, 7)
  assert.ok(modelIds.every(isCarModel))
})

test('each procedural car has its own body dimensions and complete suspension rig', () => {
  const ids = ['silvia-s15', 'supra-a80', 'rx7-fd', 'lancer-evo9', 'nsx-na1', 'gr86-widebody']
  const dimensions = ids.map(id => {
    const model = createVehicleModel(id)
    const bounds = new Box3().setFromObject(model)
    const size = bounds.getSize(new Vector3())
    assert.ok(model.getObjectByName('Chassis'))
    for (const corner of ['FL', 'FR', 'RL', 'RR']) {
      assert.ok(model.getObjectByName('Wheel' + corner), id + ' wheel ' + corner)
      assert.ok(model.getObjectByName('Upright' + corner), id + ' upright ' + corner)
    }
    return [size.x, size.y, size.z].map(value => value.toFixed(3)).join(':')
  })
  assert.equal(new Set(dimensions).size, ids.length)
})
"""
test_path = ROOT / "test" / "fuji-real-cars-tracks.test.ts"
if test_path.exists():
    raise SystemExit("test/fuji-real-cars-tracks.test.ts already exists")
test_path.write_text(test_source, encoding="utf-8")

# Upgrade earlier tests that still expected a single full GP and seven sprints.
# All eight selectable routes now close on their own spline.
for legacy_test in (ROOT / "test").glob("*.test.ts"):
    source = legacy_test.read_text(encoding="utf-8")
    source, changed = re.subn(
        r"(assert\.equal\(circuits\.filter\(track\s*=>\s*track\.fullLap\)\.length,\s*)1(\s*\))",
        r"\g<1>8\2",
        source
    )
    source = source.replace(
        "assert.equal(new Set(circuits.map(track => Math.round(track.start))).size, 8)",
        "assert.equal(new Set(circuits.map(track => track.id)).size, 8)"
    )
    source, distance_checks = re.subn(
        r"assert\.equal\(distances\.get\('([^']+)'\),\s*\d+\)",
        r"assert.equal(distances.get('\1'), routeLengthMeters('\1'))",
        source
    )
    if distance_checks:
        import_line = "import { circuits } from '../src/circuits.ts'"
        if import_line not in source:
            raise SystemExit(f"{legacy_test}: cannot update route distance assertions")
        source = source.replace(
            import_line,
            import_line + "\nimport { routeLengthMeters } from '../src/raceLayouts.ts'",
            1
        )
    source = source.replace(
        "one full GP and seven timed sectors",
        "eight separate full-lap circuits"
    ).replace(
        "one full GP and seven separate timed touge sectors",
        "eight independent full-lap touge circuits"
    ).replace(
        "one full GP and seven timed sectors with distinct starts",
        "eight full-lap circuits with independent geometry"
    )
    legacy_test.write_text(source, encoding="utf-8")

# Ensure browser QA exercises distinct car selection and a real layout switch.
browser_path = ROOT / "scripts" / "browser-smoke.mjs"
browser = browser_path.read_text(encoding="utf-8")
legacy_event_check = """  check('one full GP and seven timed touge sectors are advertised',
    eventLabels.length === 8 &&
    eventLabels.filter(label => label.includes('FULL LOOP') && label.includes('3.56')).length === 1 &&
    ['1.12', '0.93', '0.76', '1.34', '1.08', '1.21', '0.99'].every(distance =>
      eventLabels.some(label => label.includes(distance) && label.includes('KM') && !label.includes('FULL LOOP'))))"""
updated_event_check = """  check('eight independent full-lap circuits are advertised',
    eventLabels.length === 8 &&
    eventLabels.every(label => label.includes('FULL LOOP') && label.includes('KM')))"""
if browser.count(legacy_event_check) != 1:
    raise SystemExit("scripts/browser-smoke.mjs: legacy sector-count assertion missing")
browser = browser.replace(legacy_event_check, updated_event_check, 1)
qa_anchor = """  await page.locator('[data-build="widebody"]').click()
  check('Widebody GT can be selected', await page.locator('[data-build="widebody"]').evaluate(el => el.classList.contains('selected')))"""
qa_insert = """  await page.locator('[data-build="drift"]').click()
  check('garage selects a separate Silvia 3D model',
    await page.evaluate(() => localStorage.getItem('fuji-selected-car')) === 'silvia-s15')
  await page.locator('[data-build="timeattack"]').click()
  check('garage can switch to a different Supra 3D model',
    await page.evaluate(() => localStorage.getItem('fuji-selected-car')) === 'supra-a80')
  await page.locator('[data-build="street"]').click()
  check('original R34 remains selectable',
    await page.evaluate(() => localStorage.getItem('fuji-selected-car')) === 'r34')"""
if browser.count(qa_anchor) != 1:
    raise SystemExit("scripts/browser-smoke.mjs: garage selection QA anchor missing")
browser = browser.replace(qa_anchor, qa_insert, 1)
event_anchor = """  await page.locator('[data-circuit="fuji-crest-run"]').click()"""
event_insert = """  const routeBeforeSelection = await page.locator('.video-track-route polyline').getAttribute('points')
  await page.locator('[data-circuit="cedar-sprint"]').click()
  check('event selection persists its own race layout',
    await page.evaluate(() => localStorage.getItem('fuji-circuit-v1')) === 'cedar-sprint')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('#menu-shell').waitFor({ state: 'visible', timeout: 60000 })
  const activeRace = await page.evaluate(() => document.body.dataset.fujiActiveRace)
  const routeAfterSelection = await page.locator('.video-track-route polyline').getAttribute('points')
  check('selected race loads a different road geometry after rebuild',
    activeRace === 'cedar-sprint' && !!routeBeforeSelection && !!routeAfterSelection && routeBeforeSelection !== routeAfterSelection)
  await page.locator('[data-menu-tab="events"]').click()
  await page.locator('[data-circuit="fuji-crest-run"]').click()"""
if browser.count(event_anchor) != 1:
    raise SystemExit("scripts/browser-smoke.mjs: event selection QA anchor missing")
browser = browser.replace(event_anchor, event_insert, 1)
browser_path.write_text(browser, encoding="utf-8")

print("Eight independent Fuji layouts and seven selectable 3D cars installed.")
