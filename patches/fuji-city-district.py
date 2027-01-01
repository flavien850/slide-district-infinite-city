from pathlib import Path
import sys

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "fuji-drift")
PATCHES = Path(__file__).resolve().parent

def replace_once(path_name, old, new):
    path = ROOT / path_name
    source = path.read_text(encoding="utf-8")
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"{path_name}: expected one anchor, found {count}: {old[:110]!r}")
    path.write_text(source.replace(old, new, 1), encoding="utf-8")

def append_test(name, content):
    path = ROOT / "test" / name
    if path.exists():
        raise SystemExit(f"Refusing to overwrite existing test: {path}")
    path.write_text(content, encoding="utf-8")

# Install the two source modules that describe the new city and render it
# using the same batching, textures, materials and lighting as Fuji Drift.
for name in ("city-layout.ts", "city.ts"):
    source = PATCHES / ("src-" + name)
    if not source.is_file():
        raise SystemExit(f"Missing city source file: {source}")
    (ROOT / "src" / name).write_text(source.read_text(encoding="utf-8"), encoding="utf-8")

# Grade a broad urban bench into the existing map, with a separate height
# field for the concrete launch ramp. The original loop wins at the road edge.
replace_once(
    "src/map.ts",
    "import { farmGrade } from './farmLots.ts'",
    "import { farmGrade } from './farmLots.ts'\nimport { cityGround, cityRampHeight } from './city-layout.ts'"
)
replace_once(
    "src/map.ts",
    """  return lerp(cut, h, Math.max(smooth(bank, -1, 16 + canyon * 13), smooth(z, 946, 968)))""",
    """  return lerp(cut, cityGround(x, z, h), Math.max(smooth(bank, -1, 16 + canyon * 13), smooth(z, 946, 968))) + cityRampHeight(x, z)"""
)

# Colour the construction yard as disturbed earth and give the other urban
# plots a paved/concrete base. The new road and sidewalk meshes sit above it.
replace_once(
    "src/land.ts",
    "import { floodedBeds } from './paddy.ts'",
    "import { floodedBeds } from './paddy.ts'\nimport { cityDistrictAt, isCityArea, isConstructionZone } from './city-layout.ts'"
)
replace_once(
    "src/land.ts",
    """  if (millEdge(x, z) < 1.6) return color(0xc3b29c, noise)""",
    """  if (isConstructionZone(x, z)) {
    const churn = Math.sin(x * 0.27 + z * 0.19) * Math.cos(z * 0.31 - x * 0.12)
    return color(churn > 0.18 ? 0x9b8b73 : 0x817767, noise * (0.9 + 0.16 * churn))
  }
  if (isCityArea(x, z) && cityDistrictAt(x, z) !== 'FUJI OUTSKIRTS')
    return color(0x90958d, noise * (0.92 + 0.05 * Math.sin(x * 0.17 + z * 0.13)))
  if (millEdge(x, z) < 1.6) return color(0xc3b29c, noise)"""
)

# Build the city during the normal world-place pass, before props.flush()
# batches all of its repeated details into the same renderer as Fuji.
replace_once(
    "src/places.ts",
    "import { lane } from './road.ts'",
    "import { lane } from './road.ts'\nimport { city } from './city.ts'"
)
replace_once(
    "src/places.ts",
    """  vergeGardens(props)
  junctions(props)
}""",
    """  vergeGardens(props)
  junctions(props)
  city(scene, props)
}"""
)

# The ramp is a real grade change. Detect a fast, aligned crossing of its lip
# and simulate a short ballistic arc; only city buildings/site fences collide
# in Free Roam, while the countryside remains open.
replace_once(
    "src/driving.ts",
    "import { bridgeClearance, bridges, clamp, frame, ground, lerp, meters, moisture, nearby, rails, retainingWalls, smooth, surface, wrap } from './map.ts'",
    "import { bridgeClearance, bridges, clamp, frame, ground, lerp, meters, moisture, nearby, rails, retainingWalls, smooth, surface, wrap } from './map.ts'\nimport { cityRamp, resolveCityCollision } from './city-layout.ts'"
)
replace_once(
    "src/driving.ts",
    "    recovered: false,",
    "    recovered: false,\n    airborne: false,\n    airHeight: 0,\n    airVelocity: 0,\n    jumpCooldownTicks: 0,"
)
replace_once(
    "src/driving.ts",
    """export function drive(car: Car, input: Input, freeRoam = false) {
  const road = freeRoam ? nearby(car.x, car.z) : undefined""",
    """export function drive(car: Car, input: Input, freeRoam = false) {
  const previousX = car.x, previousZ = car.z
  const road = freeRoam ? nearby(car.x, car.z) : undefined"""
)
replace_once(
    "src/driving.ts",
    """  const grip = gravity * lerp(friction[material]*(1+(.004-.031*damp)*adhesion), 0.92, verge)*load * selectedVehicleSetup().grip""",
    """  const airborneGrip = freeRoam && car.airborne ? 0.18 : 1
  const grip = gravity * lerp(friction[material]*(1+(.004-.031*damp)*adhesion), 0.92, verge)*load * selectedVehicleSetup().grip * airborneGrip"""
)
replace_once(
    "src/driving.ts",
    """  const hit = freeRoam ? false : contact(car)

  const velocity = Math.hypot(car.forward, car.sideways)""",
    """  const hit = freeRoam ? false : contact(car)

  if (freeRoam) {
    // The launcher faces north (negative Z). Only a clean, fast run over
    // the raised final section produces a jump; crawling over it stays grounded.
    const crossedLip =
      previousZ > cityRamp.lipZ && car.z <= cityRamp.lipZ &&
      previousZ < cityRamp.startZ + 1 &&
      Math.abs((previousX + car.x) * 0.5 - cityRamp.centerX) < cityRamp.halfWidth - 0.8 &&
      Math.cos(car.yaw) > 0.88 &&
      car.forward > 13.5 &&
      Math.abs(car.sideways) < 11
    if (!car.airborne && car.jumpCooldownTicks <= 0 && crossedLip) {
      car.airborne = true
      car.airHeight = cityRamp.rise
      car.airVelocity = Math.max(3.1, Math.min(8.6, car.forward * 0.235))
    }
    if (car.airborne) {
      car.airHeight += car.airVelocity * step / meters
      car.airVelocity -= gravity * step
      if (car.airHeight <= 0 && car.airVelocity < 0) {
        car.airHeight = 0
        car.airVelocity = 0
        car.airborne = false
        car.jumpCooldownTicks = 300
      }
    } else if (car.jumpCooldownTicks > 0) {
      car.jumpCooldownTicks--
    }

    // Buildings, garage walls and the chain-link construction fence have
    // solid collision. The site gate and ramp approach are deliberately open.
    if (!car.airborne) {
      const collision = resolveCityCollision(car.x, car.z, car.yaw)
      if (collision.hit) {
        car.x = collision.x
        car.z = collision.z
        car.forward *= 0.54
        car.sideways *= 0.54
        car.yawRate *= 0.72
        car.impact = Math.max(car.impact, 1.7)
      }
    }
  }

  const velocity = Math.hypot(car.forward, car.sideways)"""
)
replace_once(
    "src/chase.ts",
    "  const center = new T.Vector3(car.x, lerp(roadCenter, centerTerrain, free), car.z)",
    "  const center = new T.Vector3(car.x, lerp(roadCenter, centerTerrain, free) + (car.airHeight ?? 0), car.z)"
)

replace_once(
    "src/chase.ts",
    """  const free = T.MathUtils.smoothstep(road.d, 8.5, 15)
  const roadLeft = roadProfile(car.s, lateral - halfTrack)""",
    """  const free = T.MathUtils.smoothstep(road.d, 8.5, 15)
  // Away from the surveyed loop, align the axle basis to the car itself.
  const vehicleRight = new T.Vector3(Math.cos(car.yaw), 0, Math.sin(car.yaw))
  const vehicleForward = new T.Vector3(Math.sin(car.yaw), 0, -Math.cos(car.yaw))
  right.lerp(vehicleRight, free).normalize()
  dir.lerp(vehicleForward, free).normalize()
  const roadLeft = roadProfile(car.s, lateral - halfTrack)"""
)
replace_once(
    "src/chase.ts",
    "    'cameraSurge'\n  ] as const)",
    "    'cameraSurge',\n    'airHeight'\n  ] as const)"
)

# Free Roam now begins on the city's boulevard, facing the construction
# district. The same button still leaves every race start unchanged.
replace_once(
    "src/main.ts",
    "import { selectedCircuit } from './circuits.ts'",
    "import { selectedCircuit } from './circuits.ts'\nimport { cityDistrictAt, citySpawn } from './city-layout.ts'"
)
replace_once(
    "src/main.ts",
    """function startDriving(recover = false, openWorld = false) {
  const track = selectedCircuit()
  const station = openWorld ? s : track.fullLap ? s : track.start
  freeRoam = openWorld
  if (mode !== 'drive') startStation = station
  change('drive')
  const fresh = spawn(station)""",
    """function startDriving(recover = false, openWorld = false) {
  const track = selectedCircuit()
  const cityPosition = openWorld ? { x: citySpawn.x, z: citySpawn.z } : undefined
  const station = openWorld ? nearby(citySpawn.x, citySpawn.z).s : track.fullLap ? s : track.start
  freeRoam = openWorld
  if (mode !== 'drive') startStation = station
  change('drive')
  const fresh = spawn(station, 'clockwise', cityPosition)
  if (openWorld) {
    fresh.yaw = citySpawn.yaw
    fresh.cameraYaw = citySpawn.yaw
    fresh.cameraYawRate = 0
    fresh.cameraGrade = 0
    fresh.grade = 0
    title.textContent = 'Kawamori City'
    subtitle.textContent = 'FREE ROAM · CITY & MOUNT FUJI'
  }"""
)
replace_once(
    "src/main.ts",
    """    const drift = driftLabel()
    readout(status, drift || ('FREE ROAM · ' + surface(s)))""",
    """    const drift = driftLabel()
    readout(status, car.airborne ? 'AIRBORNE · KAWAMORI LAUNCH RAMP' : drift || ('FREE ROAM · ' + cityDistrictAt(car.x, car.z)))"""
)

# Unit/content regressions for the added districts, physical ramp height and
# the site gate/building collision model.
append_test(
    "fuji-city.test.ts",
    """import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cityBuildings,
  cityDistrictAt,
  cityDistricts,
  cityGround,
  cityRamp,
  cityRampHeight,
  citySpawn,
  isConstructionZone,
  resolveCityCollision
} from '../src/city-layout.ts'

test('Kawamori has distinct, navigable districts beside the Fuji loop', () => {
  assert.ok(cityDistricts.length >= 4)
  assert.ok(cityBuildings.length >= 12)
  assert.match(cityDistrictAt(citySpawn.x, citySpawn.z), /KAWAMORI|FUJI/)
  assert.equal(cityDistrictAt(865, 620), 'HILLSIDE RESIDENCES')
  assert.equal(cityDistrictAt(950, 610), 'KAWAMORI CENTRAL')
  assert.equal(cityDistrictAt(1030, 620), 'MOTOR WORKS')
  assert.equal(cityDistrictAt(1030, 680), 'CONSTRUCTION SITE')
})

test('construction ramp is a graded surface with a distinct raised lip', () => {
  assert.equal(cityRampHeight(cityRamp.centerX, cityRamp.startZ), 0)
  assert.ok(cityRampHeight(cityRamp.centerX, (cityRamp.startZ + cityRamp.lipZ) * 0.5) > 2)
  assert.equal(cityRampHeight(cityRamp.centerX, cityRamp.lipZ), cityRamp.rise)
  assert.equal(cityRampHeight(cityRamp.centerX + cityRamp.halfWidth + 1, cityRamp.lipZ), 0)
  assert.ok(isConstructionZone(cityRamp.centerX, cityRamp.lipZ))
})

test('city grading blends into Fuji and urban walls stop the free-roam car', () => {
  assert.equal(cityGround(700, 500, 20), 20)
  assert.notEqual(cityGround(900, 620, 20), 20)
  const building = cityBuildings[0]
  const collision = resolveCityCollision(building.x, building.z, 0)
  assert.equal(collision.hit, true)
  assert.ok(Math.hypot(collision.x - building.x, collision.z - building.z) > 0.5)
  const gate = resolveCityCollision(citySpawn.x, citySpawn.z, citySpawn.yaw)
  assert.equal(gate.hit, false)
})
"""
)

# Browser smoke also confirms Free Roam starts in Kawamori City, rather
# than merely switching the body class while leaving the player on the loop.
browser_path = ROOT / "scripts/browser-smoke.mjs"
browser = browser_path.read_text(encoding="utf-8")
qa_anchor = """  check('Free Roam action is visible in the menu', await page.locator('#free-roam').isVisible())
  await page.screenshot({ path: 'browser-menu.png', fullPage: false })
  report.status = 'passed'"""
qa_insert = """  check('Free Roam action is visible in the menu', await page.locator('#free-roam').isVisible())
  await page.screenshot({ path: 'browser-menu.png', fullPage: false })
  await page.locator('#free-roam').click()
  await page.waitForFunction(() =>
    document.body.classList.contains('free-roam') &&
    document.querySelector('h1')?.textContent === 'Kawamori City' &&
    (document.querySelector('#status')?.textContent ?? '').includes('FREE ROAM'),
    null, { timeout: 90000 })
  check('Free Roam starts inside Kawamori City', await page.locator('h1').textContent().then(value => value === 'Kawamori City'))
  check('Free Roam launches without a race HUD', await page.locator('#status').textContent().then(value => value?.includes('FREE ROAM') ?? false))
  report.status = 'passed'"""
if browser.count(qa_anchor) != 1:
    raise SystemExit("scripts/browser-smoke.mjs: could not find the Free Roam browser check")
browser_path.write_text(browser.replace(qa_anchor, qa_insert, 1), encoding="utf-8")

print("Kawamori City districts, construction site and launch ramp integrated.")
