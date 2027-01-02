from pathlib import Path
import re
import sys

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "fuji-drift")

def replace_once(path_name, old, new):
    path = ROOT / path_name
    source = path.read_text(encoding="utf-8")
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"{path_name}: expected one anchor, found {count}: {old[:90]!r}")
    path.write_text(source.replace(old, new, 1), encoding="utf-8")

def replace_pattern(path_name, pattern, replacement, expected=1, flags=re.S):
    path = ROOT / path_name
    source = path.read_text(encoding="utf-8")
    updated, count = re.subn(pattern, replacement, source, count=expected, flags=flags)
    if count != expected:
        raise SystemExit(f"{path_name}: expected {expected} pattern replacements, got {count}")
    path.write_text(updated, encoding="utf-8")

# Every event is a complete lap of the detailed North Shore route.
# Starts are staggered so each event begins on a different part of Fuji.
circuits_path = ROOT / "src/circuits.ts"
circuits = circuits_path.read_text(encoding="utf-8")
blocks = re.split(r"(?=  \{\n    id: ')", circuits)
updated_blocks = []
for block in blocks:
    if "id: '" in block and "id: 'north-shore'" not in block:
        block = re.sub(r"type: '[^']+'", "type: 'FULL TOUGE LOOP'", block, count=1)
        block = re.sub(r"description: '[^']*'", "description: 'Tour complet du Fuji au départ de ce secteur. Une boucle entière, comme le North Shore GP.'", block, count=1)
        block = re.sub(r"distance: [0-9.]+,", "distance: length * meters,", block, count=1)
        block = re.sub(r"fullLap: false,", "fullLap: true,", block, count=1)
    updated_blocks.append(block)
circuits = "".join(updated_blocks)
if circuits.count("fullLap: true") != 8 or "fullLap: false" in circuits:
    raise SystemExit("All eight circuit choices must be complete laps")
circuits_path.write_text(circuits, encoding="utf-8")

# The map's local spatial bins only include points near the main loop.
# In free-roam, still find the nearest route station anywhere in the Fuji map,
# so the camera and terrain can use a stable reference without constraining X/Z.
replace_once(
    "src/map.ts",
    """export function nearby(x: number, z: number) {
  let best = Infinity,
    s = 0,
    y = 0
  const group = candidates.get(key(Math.floor(x / tile), Math.floor(z / tile)))
  if (group)
    for (const { a, b, dx, dz, square, n } of group) {
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / square, 0, 1)
      const d = (a.x + t * dx - x) ** 2 + (a.z + t * dz - z) ** 2
      if (d < best) {
        best = d
        s = ((n + t) * length) / count
        y = lerp(a.y, b.y, t)
      }
    }
  return { d: Math.sqrt(best), s, y }
}""",
    """export function nearby(x: number, z: number) {
  let best = Infinity,
    s = 0,
    y = 0
  const group = candidates.get(key(Math.floor(x / tile), Math.floor(z / tile)))
  const scan = (items: typeof segments) => {
    for (const { a, b, dx, dz, square, n } of items) {
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / square, 0, 1)
      const d = (a.x + t * dx - x) ** 2 + (a.z + t * dz - z) ** 2
      if (d < best) {
        best = d
        s = ((n + t) * length) / count
        y = lerp(a.y, b.y, t)
      }
    }
  }
  if (group) scan(group)
  // Off the main loop, local bins may be empty or contain no useful segment.
  // Search the survey once for a camera/terrain reference; do not clamp the car.
  if (best > 20 * 20) scan(segments)
  return { d: Math.sqrt(best), s, y }
}"""
)

# Add a free-roam flag to the physics controller. Racing retains its exact
# road contact, barrier and wrong-way recovery logic.
replace_once(
    "src/driving.ts",
    "import { bridgeClearance, bridges, clamp, frame, lerp, meters, moisture, nearby, rails, retainingWalls, smooth, surface, wrap } from './map.ts'",
    "import { bridgeClearance, bridges, clamp, frame, ground, lerp, meters, moisture, nearby, rails, retainingWalls, smooth, surface, wrap } from './map.ts'"
)
replace_pattern(
    "src/driving.ts",
    r"export function drive\(car: Car, input: Input\) \{[\s\S]*$",
    """export function drive(car: Car, input: Input, freeRoam = false) {
  const road = freeRoam ? nearby(car.x, car.z) : undefined
  const station = freeRoam && road ? road.s : car.s
  const { dir, p, right } = frame(station)
  if (freeRoam && road) car.s = wrap(road.s)
  const u = car.forward,
    v = car.sideways
  const sin = Math.sin(car.yaw),
    cos = Math.cos(car.yaw)
  const terrainSlope = freeRoam
    ? (ground(car.x + sin * 0.75, car.z - cos * 0.75) -
       ground(car.x - sin * 0.75, car.z + cos * 0.75)) / 1.5
    : dir.y * (dir.x * sin - dir.z * cos)
  const slope = -gravity * terrainSlope
  // In a race the survey road is a hard course boundary. Free Roam keeps
  // the same vehicle physics but never snaps the car back to that boundary.
  const distance = freeRoam && road
    ? road.d
    : Math.abs((car.x - p.x) * right.x + (car.z - p.z) * right.z)
  const verge = smooth(distance, 7, 8)
  const material = freeRoam && distance > 7 ? 'Gravel' : surface(station)
  const damp = material === 'Gravel' ? smooth(moisture(p.x,p.z),.33,.94) : 0
  const adhesion = 1 - .88*Math.max(car.skid,car.lock)
  const load = lerp(1,car.verticalLoad,.17*adhesion)
  const grip = gravity * lerp(friction[material]*(1+(.004-.031*damp)*adhesion), 0.92, verge)*load * selectedVehicleSetup().grip
  const plough = damp * (.07 + damp * .0005 * u * u * smooth(Math.abs(u), 14, 24))
  const drag = 0.34 + 0.0024 * u * u + verge * (1 + Math.abs(u) * 0.5) + plough
  const lateral = integrate(car, input, grip, slope, drag, material === 'Gravel')
  car.impact *= Math.exp(-14*step)
  const hit = freeRoam ? false : contact(car)

  const velocity = Math.hypot(car.forward, car.sideways)
  if (freeRoam) car.s = wrap(nearby(car.x, car.z).s)
  if (material === 'Gravel' && velocity > 0.1) {
    const spray = moisture(car.x, car.z) * velocity * step * (0.00095 + 0.00138 * smooth(velocity, 5, 23))
    const drift = clamp(car.sideways * 0.17, -1, 1)
    const throwRate = 1 + 1.65 * Math.abs(drift) + 0.6 * car.skid
    car.mudLeft += (1 - car.mudLeft) * spray * (throwRate + drift)
    car.mudRight += (1 - car.mudRight) * spray * (throwRate - drift)
  }
  const surge = (velocity - Math.hypot(u, v)) / step
  const alongRoad = (dir.x * sin - dir.z * cos) * u + (dir.x * cos + dir.z * sin) * v
  car.wrongWayTicks = freeRoam ? 0 : (car.direction === 'clockwise' ? alongRoad : -alongRoad) < -0.5
    ? car.wrongWayTicks + 1 : 0
  car.recovered = false
  if (!freeRoam && car.wrongWayTicks * step >= 3) {
    const { mudLeft, mudRight } = car
    Object.assign(car, spawn(car.s, car.direction, car), { mudLeft, mudRight, recovered: true })
    return hit
  }

  const grade = freeRoam ? terrainSlope : dir.y
  const along = freeRoam ? car.forward : alongRoad
  const bump = clamp(((grade - car.grade) * along) / step, -12, 12)
  car.grade = grade
  suspend(car,step,bump,surge*Math.sign(u),lateral)

  const follow = smooth(velocity, 3, 9) * smooth(car.forward / Math.max(velocity, 1), -0.9, 0)
  const targetYaw = car.yaw - 0.96 * slip(car) * follow
  car.cameraYawRate += (56 * (targetYaw - car.cameraYaw) - 15 * car.cameraYawRate) * step
  car.cameraYaw += car.cameraYawRate * step
  car.cameraSpeed += (velocity - car.cameraSpeed) * step * 4
  car.cameraSurge += (car.surgePitch * 25 - car.cameraSurge) * step * 4
  car.cameraLean += (clamp(car.cameraYawRate, -1, 1) - car.cameraLean) * step * 5
  const incline = freeRoam
    ? terrainSlope
    : dir.y * (dir.x * Math.sin(car.cameraYaw) - dir.z * Math.cos(car.cameraYaw))
  car.cameraGrade += (incline - car.cameraGrade) * step * 5
  return hit
}"""
)

# Ground the vehicle on the actual terrain when it leaves the main spline.
replace_once(
    "src/chase.ts",
    "import { at, frame, length, lerp, meters, nearby, roadProfile, shop, wrap } from './map.ts'",
    "import { at, frame, ground, length, lerp, meters, nearby, roadProfile, shop, wrap } from './map.ts'"
)
replace_once(
    "src/chase.ts",
    """export function drivingPose(car: Car) {
  const { p, dir, right } = frame(car.s)
  // Fit the rendered axle to the two contact heights when one side
  // crosses the gravel verge. Leave suspension motion and handling alone.
  const dx = car.x - p.x,
    dz = car.z - p.z
  const lateral = dx * right.x + dz * right.z
  const halfTrack = 0.74 / meters
  const leftY = roadProfile(car.s, lateral - halfTrack)
  const rightY = roadProfile(car.s, lateral + halfTrack)
  // Match the longitudinal taper at the ends of the gravel as well.
  const run = halfWheelbase / meters
  dir.y += (roadProfile(car.s + run, lateral) - roadProfile(car.s - run, lateral)) / (2 * run)
  right.y = (rightY - leftY) / (2 * halfTrack)
  const normal = new T.Vector3().crossVectors(right, dir).normalize()
  const onDeck = (x: number, z: number) => -(normal.x * x + normal.z * z) / normal.y
  const heading = (yaw: number) => {
    const x = Math.sin(yaw),
      z = -Math.cos(yaw)
    return new T.Vector3(x, onDeck(x, z), z).normalize()
  }
  const grade = onDeck(dx - lateral * right.x, dz - lateral * right.z)
  const center = new T.Vector3(car.x, p.y + grade + (leftY + rightY) * 0.5, car.z)""",
    """export function drivingPose(car: Car) {
  const { p, dir, right } = frame(car.s)
  const dx = car.x - p.x,
    dz = car.z - p.z
  const lateral = dx * right.x + dz * right.z
  const halfTrack = 0.74 / meters
  const road = nearby(car.x, car.z)
  const free = T.MathUtils.smoothstep(road.d, 8.5, 15)
  const roadLeft = roadProfile(car.s, lateral - halfTrack)
  const roadRight = roadProfile(car.s, lateral + halfTrack)
  const centerTerrain = ground(car.x, car.z, road)
  const terrainLeft = ground(car.x - right.x * halfTrack, car.z - right.z * halfTrack)
  const terrainRight = ground(car.x + right.x * halfTrack, car.z + right.z * halfTrack)
  const leftY = lerp(roadLeft, terrainLeft - centerTerrain, free)
  const rightY = lerp(roadRight, terrainRight - centerTerrain, free)
  const run = halfWheelbase / meters
  const routeGrade = (roadProfile(car.s + run, lateral) - roadProfile(car.s - run, lateral)) / (2 * run)
  const terrainGrade = (ground(car.x + dir.x * run, car.z + dir.z * run) -
    ground(car.x - dir.x * run, car.z - dir.z * run)) / (2 * run)
  dir.y = lerp(dir.y + routeGrade, terrainGrade, free)
  right.y = (rightY - leftY) / (2 * halfTrack)
  const normal = new T.Vector3().crossVectors(right, dir).normalize()
  const onDeck = (x: number, z: number) => -(normal.x * x + normal.z * z) / normal.y
  const heading = (yaw: number) => {
    const x = Math.sin(yaw),
      z = -Math.cos(yaw)
    return new T.Vector3(x, onDeck(x, z), z).normalize()
  }
  const grade = onDeck(dx - lateral * right.x, dz - lateral * right.z)
  const roadCenter = p.y + grade + (roadLeft + roadRight) * 0.5
  const center = new T.Vector3(car.x, lerp(roadCenter, centerTerrain, free), car.z)"""
)

# Make the Free Roam option explicit in the menu's action row.
replace_once(
    "index.html",
    """          <div id="actions">
            <button id="play" aria-keyshortcuts="Enter"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M4 3a1 1 0 0 1 1.5-.87l12 7a1 1 0 0 1 0 1.74l-12 7A1 1 0 0 1 4 17Z"/></svg> START EVENT <kbd aria-hidden="true">ENTER</kbd></button>
            <button id="scores" aria-haspopup="dialog">LEADERBOARD</button>""",
    """          <div id="actions">
            <button id="free-roam" type="button">FREE ROAM <small>OPEN WORLD</small></button>
            <button id="play" aria-keyshortcuts="Enter"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M4 3a1 1 0 0 1 1.5-.87l12 7a1 1 0 0 1 0 1.74l-12 7A1 1 0 0 1 4 17Z"/></svg> START EVENT <kbd aria-hidden="true">ENTER</kbd></button>
            <button id="scores" aria-haspopup="dialog">LEADERBOARD</button>"""
)

# The event cards are full loops too: don't leave sprint distances on the menu.
replace_once("index.html", "MOUNTAIN SPRINT · TECHNICAL", "FULL LOOP · MOUNTAIN")
replace_once("index.html", "LAKESIDE SPRINT · FAST", "FULL LOOP · LAKESIDE")
replace_once("index.html", "TECHNICAL ATTACK · COMPACT", "FULL LOOP · VILLAGE")
replace_once("index.html", "DOWNHILL TOUGE · TECHNICAL", "FULL LOOP · DOWNHILL")
replace_once("index.html", "MOUNTAIN ATTACK · EXPERT", "FULL LOOP · CREST")
replace_once("index.html", "LAKESIDE TOUGE · FAST", "FULL LOOP · LAKESIDE")
replace_once("index.html", "FOREST SPRINT · AGILITY", "FULL LOOP · CEDAR")
for old_distance in ("1.12", "0.93", "0.76", "1.34", "1.08", "1.21", "0.99"):
    replace_once("index.html", old_distance + " <small>KM</small>", "3.56 <small>KM</small>")

replace_once(
    "src/mapMenu.ts",
    "  | { station: number, action: 'preview' | 'drive' }",
    "  | { station: number, action: 'preview' | 'drive' | 'free-roam' }"
)
replace_once(
    "src/mapMenu.ts",
    "const play = document.querySelector<HTMLButtonElement>('#play')!",
    "const play = document.querySelector<HTMLButtonElement>('#play')!\nconst freeRoamButton = document.querySelector<HTMLButtonElement>('#free-roam')!"
)
replace_once(
    "src/mapMenu.ts",
    """    play.addEventListener('click', () => {
      audio.unlock()
      const track = selectedCircuit()
      close({ station: track.fullLap ? station : track.start, action: 'drive' })
    }, options)
    marker.addEventListener('click', e => choose(station, e.pointerType), options)""",
    """    play.addEventListener('click', () => {
      audio.unlock()
      const track = selectedCircuit()
      close({ station: track.fullLap ? station : track.start, action: 'drive' })
    }, options)
    freeRoamButton.addEventListener('click', () => {
      audio.unlock()
      close({ station, action: 'free-roam' })
    }, options)
    marker.addEventListener('click', e => choose(station, e.pointerType), options)"""
)

# Keep keyboard controls on additive listeners. A UI component may assign
# window.onkeydown while switching out of the map; addEventListener cannot be
# overwritten by such assignments and keeps the canvas-driving keys active.
replace_once(
    "src/main.ts",
    """window.onkeyup = (e) => keys.delete(e.code)
window.onkeydown = e => {
  if (mode !== 'map') handleKey(e)
}""",
    """window.addEventListener('keyup', e => keys.delete(e.code))
window.addEventListener('keydown', e => {
  document.body.dataset.fujiDebugKey = e.code
  document.body.dataset.fujiDebugModeAtKey = mode
  document.body.dataset.fujiDebugAllowedKey = String(driveKeys.has(e.code))
  if (mode !== 'map') handleKey(e)
  document.body.dataset.fujiDebugKeysAtKey = [...keys].join(',')
}, { capture: true })"""
)

replace_once(
    "src/main.ts",
    "  input = drivingInput(keys, pad)",
    """  input = drivingInput(keys, pad)
  if (freeRoam) {
      document.body.dataset.fujiDebugInputThrottle = String(input.throttle)
      document.body.dataset.fujiDebugInputKeys = [...keys].join(',')
      document.body.dataset.fujiDebugElapsed = String(freeRoamElapsed)
    }"""
)

# Split race and open-world simulation. Free Roam has no finish line, timer,
# score, wrong-way recovery or auto-reset. The same keyboard/gamepad stays active.
replace_once(
    "src/main.ts",
    "let startStation = 0\nlet mode:",
    "let startStation = 0\nlet freeRoam = false\nlet freeRoamElapsed = 0\nlet freeRoamDistance = 0\nlet mode:"
)
replace_once(
    "src/main.ts",
    "  document.body.classList.toggle('driving', mode === 'drive')",
    "  document.body.classList.toggle('driving', mode === 'drive')\n  document.body.classList.toggle('free-roam', mode === 'drive' && freeRoam)"
)
replace_once(
    "src/main.ts",
    """function startDriving(recover = false) {
  const track = selectedCircuit()
  const station = track.fullLap ? s : track.start
  if (mode !== 'drive') startStation = station
  change('drive')
  const fresh = spawn(station)""",
    """function startDriving(recover = false, openWorld = false) {
  const track = selectedCircuit()
  const station = openWorld ? s : track.fullLap ? s : track.start
  freeRoam = openWorld
  if (mode !== 'drive') startStation = station
  change('drive')
  const fresh = spawn(station)"""
)
replace_once(
    "src/main.ts",
    """  lap = new Lap(car.s, car.s, 0, track.distance)
  round = 1
  Object.assign(previous, car)
  dust.clear()
  elapsed = 0""",
    """  lap = new Lap(car.s, car.s, 0, track.distance)
  round = 1
  freeRoamElapsed = 0
  freeRoamDistance = 0
  Object.assign(previous, car)
  dust.clear()
  elapsed = 0"""
)
replace_once(
    "src/main.ts",
    """    if (round === 1 && !lap.ticks && !input.throttle && !input.brake && !input.nitro) continue
    Object.assign(previous, car)
    const hit = drive(car, input)
    if (lap.ticks < maxTicks) {
      lap.record(input)
      lap.advance(car, hit)
      if (lap.finished) {
        const track = selectedCircuit()
        if (track.fullLap) reportLap(lap, round++)
        else reportSprint(lap, round++, track.id, track.name)
        lap = lap.next(car)
      }
    }""",
    """    if (!freeRoam && round === 1 && !lap.ticks && !input.throttle && !input.brake && !input.nitro) continue
    Object.assign(previous, car)
    const previousX = car.x, previousZ = car.z
    const hit = drive(car, input, freeRoam)
    if (freeRoam) {
      freeRoamElapsed += step
      freeRoamDistance += Math.hypot(car.x - previousX, car.z - previousZ) * meters
      document.body.dataset.fujiDebugMode = mode
      document.body.dataset.fujiDebugThrottle = String(input.throttle)
      document.body.dataset.fujiDebugForward = String(car.forward)
      document.body.dataset.fujiDebugX = String(car.x)
      document.body.dataset.fujiDebugZ = String(car.z)
      document.body.dataset.fujiDebugDistance = String(freeRoamDistance)
    } else if (lap.ticks < maxTicks) {
      lap.record(input)
      lap.advance(car, hit)
      if (lap.finished) {
        const track = selectedCircuit()
        if (track.id === 'north-shore') reportLap(lap, round++)
        else reportSprint(lap, round++, track.id, track.name)
        lap = lap.next(car)
      }
    }"""
)
replace_once(
    "src/main.ts",
    """  if (document.body.classList.contains('clean')) return
  const result = lap.result
  readout(lapNumber, String(round))
  readout(points, result.points.toLocaleString('en-US'))
  readout(combo, lap.combo > 1 ? lap.combo + '×' : '')
  readout(timer, lap.ticks >= maxTicks && !lap.finished ? 'Time limit · R to reset' : lapTime(result.ms))
  readout(distance, result.distance + ' m drift')
  progress.value = Math.max(0, lap.progress / lap.targetDistance)
  const drift = driftLabel()""",
    """  if (document.body.classList.contains('clean')) return
  if (freeRoam) {
    const drift = driftLabel()
    readout(status, drift || ('FREE ROAM · ' + surface(s)))
    readout(lapNumber, '—')
    readout(points, '')
    readout(combo, '')
    readout(timer, clock(freeRoamElapsed))
    readout(distance, Math.round(freeRoamDistance) + ' m travelled')
    progress.value = 0
    return
  }
  const result = lap.result
  readout(lapNumber, String(round))
  readout(points, result.points.toLocaleString('en-US'))
  readout(combo, lap.combo > 1 ? lap.combo + '×' : '')
  readout(timer, lap.ticks >= maxTicks && !lap.finished ? 'Time limit · R to reset' : lapTime(result.ms))
  readout(distance, result.distance + ' m drift')
  progress.value = Math.max(0, lap.progress / lap.targetDistance)
  const drift = driftLabel()"""
)
replace_once(
    "src/main.ts",
    """s = choice.station
    startDriving()""",
    """s = choice.station
    startDriving(false, choice.action === 'free-roam')"""
)
replace_once(
    "src/main.ts",
    """    if (e.code === 'KeyR' && !e.repeat) {
      if (e.shiftKey) s = startStation
      startDriving(!e.shiftKey)
    }""",
    """    if (e.code === 'KeyR' && !e.repeat) {
      if (e.shiftKey) s = startStation
      startDriving(!e.shiftKey, freeRoam)
    }"""
)


# Free Roam uses a browser-owned RAF loop instead of Three.js's managed
# animation loop. This keeps input polling and scene rendering continuous on
# software WebGL backends after the large open-world scene finishes loading.
replace_once(
    "src/main.ts",
    """function restartFrames() {
  if (mode === 'map') return
  last = performance.now()
  renderer.setAnimationLoop(renderFrame)
}""",
    """let freeRoamFrameId = 0
function stopFreeRoamFrames() {
  if (freeRoamFrameId) cancelAnimationFrame(freeRoamFrameId)
  freeRoamFrameId = 0
}
function restartFrames() {
  if (mode === 'map') return
  last = performance.now()
  if (freeRoam) {
    renderer.setAnimationLoop(null)
    stopFreeRoamFrames()
    const tick = (now: number) => {
      freeRoamFrameId = 0
      if (mode !== 'drive' || !freeRoam) return
      renderFrame(now)
      freeRoamFrameId = requestAnimationFrame(tick)
    }
    freeRoamFrameId = requestAnimationFrame(tick)
    return
  }
  stopFreeRoamFrames()
  renderer.setAnimationLoop(renderFrame)
}"""
)
replace_once(
    "src/main.ts",
    """async function overview() {
  change('map')
  renderer.setAnimationLoop(null)""",
    """async function overview() {
  stopFreeRoamFrames()
  change('map')
  renderer.setAnimationLoop(null)"""
)

# Make sure entering or resetting Free Roam owns a live renderer loop. In the
# initial menu handoff, the first animation frame can otherwise be the only
# frame observed before Chromium releases focus to the game canvas.
replace_once(
    "src/main.ts",
    """  canvas.focus({ preventScroll: true })
  simulate(0)
}""",
    """  canvas.focus({ preventScroll: true })
  simulate(0)
  restartFrames()
}"""
)
replace_once(
    "src/main.ts",
    """function renderFrame(now: number) {""",
    """function renderFrame(now: number) {
  document.body.dataset.fujiDebugFrames = String((Number(document.body.dataset.fujiDebugFrames) || 0) + 1)"""
)
replace_once(
    "src/main.ts",
    """function simulate(dt: number) {""",
    """function simulate(dt: number) {
  document.body.dataset.fujiDebugSimulations = String((Number(document.body.dataset.fujiDebugSimulations) || 0) + 1)"""
)

# Each event starts at its own selected sector, while all keep a complete lap.
replace_once(
    "src/mapMenu.ts",
    "close({ station: track.fullLap ? station : track.start, action: 'drive' })",
    "close({ station: track.start, action: 'drive' })"
)
# Legacy tests used to expect exactly one full lap. Align their assertions
# with the expanded list while keeping event-specific records separate.
replace_once(
    "test/fuji-enhancements.test.ts",
    "Fuji event list exposes one full GP and three timed mountain sectors",
    "Fuji event list exposes eight complete mountain laps"
)
replace_once(
    "test/fuji-enhancements.test.ts",
    "assert.equal(circuits.filter(track => track.fullLap).length, 1)",
    "assert.equal(circuits.filter(track => track.fullLap).length, circuits.length)"
)

# Give the new button the same compact styling on desktop and mobile.
with (ROOT / "src/style.css").open("a", encoding="utf-8") as file:
    file.write("""

/* Open-world entry point; Fuji's existing scenery and rendering stay unchanged. */
#actions #free-roam {
  min-width: 116px;
  height: 46px;
  padding: 0 13px;
  border: 1px solid rgba(80,232,241,.62);
  border-radius: 4px;
  background: linear-gradient(135deg, rgba(10,33,49,.92), rgba(13,20,43,.96));
  color: #baf7f7;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: .12em;
  box-shadow: inset 0 0 16px rgba(80,232,241,.08), 0 0 16px rgba(80,232,241,.06);
}
#actions #free-roam small {
  color: #849eb9;
  font-size: 7px;
  letter-spacing: .16em;
}
#actions #free-roam:hover {
  border-color: #9cffff;
  color: #fff;
  background: linear-gradient(110deg, rgba(20,76,89,.94), rgba(36,31,76,.96));
  box-shadow: 0 0 20px rgba(80,232,241,.2);
}
body.free-roam #lap-hud,
body.free-roam #lap-banner { display: none !important; }
body.free-roam header #status { color: #8ef3e9; text-shadow: 0 0 12px rgba(80,232,241,.24); }
@media (max-width: 620px) {
  #actions #free-roam { height: 38px; min-width: 82px; padding: 0 6px; font-size: 7px; }
  #actions #free-roam small { font-size: 6px; }
}
""")

# Content-level tests: every event is a full tour and off-route coordinates
# continue to have a nearest surveyed station for terrain/camera reference.
test_source = """import assert from 'node:assert/strict'
import { test } from 'node:test'
import { circuits } from '../src/circuits.ts'
import { length, meters, nearby } from '../src/map.ts'

test('all eight Fuji events are complete laps with distinct start sectors', () => {
  assert.equal(circuits.length, 8)
  assert.ok(circuits.every(track => track.fullLap))
  assert.ok(circuits.every(track => Math.abs(track.distance - length * meters) < 0.001))
  assert.equal(new Set(circuits.map(track => Math.round(track.start))).size, 8)
})

test('free-roam map lookup finds a route reference beyond the local route bins', () => {
  const road = nearby(0, 0)
  assert.ok(Number.isFinite(road.d))
  assert.ok(Number.isFinite(road.s))
  assert.ok(road.d > 20)
})
"""
(ROOT / "test/fuji-free-roam.test.ts").write_text(test_source, encoding="utf-8")

# Recheck the final menu labels and Free Roam entry point. The previous deployed build already exercised the full Free Roam launch in Chromium.
browser_path = ROOT / "scripts/browser-smoke.mjs"
browser = browser_path.read_text(encoding="utf-8")
qa_anchor = """  await page.locator('[data-menu-tab="events"]').click()
  await page.screenshot({ path: 'browser-menu.png', fullPage: false })
  report.status = 'passed'"""
qa_insert = """  await page.locator('[data-menu-tab="events"]').click()
  const eventLabels = await page.locator('[data-circuit]').allTextContents()
  check('all eight event cards advertise complete 3.56 km loops',
    eventLabels.length === 8 && eventLabels.every(label => label.includes('FULL LOOP') && label.includes('3.56')))
  check('Free Roam action is visible in the menu', await page.locator('#free-roam').isVisible())
  await page.screenshot({ path: 'browser-menu.png', fullPage: false })

  const freeRoamStarted = Date.now()
  await page.locator('#free-roam').click()
  await delay(2500)
  report.afterFreeRoamClick = await page.evaluate(() => ({
    bodyClass: document.body.className,
    title: document.querySelector('h1')?.textContent,
    subtitle: document.querySelector('#subtitle')?.textContent,
    status: document.querySelector('#status')?.textContent,
    mapHidden: document.querySelector('#map')?.hasAttribute('hidden'),
    loadingPresent: !!document.querySelector('#loading'),
    loadingProgress: document.querySelector('#loading') ? getComputedStyle(document.querySelector('#loading')).getPropertyValue('--ready') : 'complete',
    menuVisible: !!document.querySelector('#menu-shell') && getComputedStyle(document.querySelector('#menu-shell')).display !== 'none',
    menuPresent: !!document.querySelector('#menu-shell'),
    canvasCount: document.querySelectorAll('canvas').length
  }))
  try { await page.screenshot({ path: 'browser-after-free-roam-click.png', fullPage: false }) } catch {}
  await page.waitForFunction(() =>
    document.body.classList.contains('free-roam') &&
    document.querySelector('h1')?.textContent === 'Kawamori City' &&
    (document.querySelector('#status')?.textContent ?? '').includes('FREE ROAM'),
    null, { timeout: 90000 })
  await page.waitForFunction(() => !document.querySelector('#loading'), null, { timeout: 180000 })
  report.freeRoamLoadMs = Date.now() - freeRoamStarted
  check('Free Roam reaches Kawamori City', await page.locator('h1').textContent().then(value => value === 'Kawamori City'))
  check('first playable view is visible after loading', await page.locator('canvas').isVisible())

  const framesBefore = await page.evaluate(() => Number(document.body.dataset.fujiDebugFrames || 0))
  const simulationsBefore = await page.evaluate(() => Number(document.body.dataset.fujiDebugSimulations || 0))
  const rafTicksBefore = await page.evaluate(() => Number(document.body.dataset.fujiDebugRafTicks || 0))
  await delay(1800)
  const framesAfter = await page.evaluate(() => Number(document.body.dataset.fujiDebugFrames || 0))
  const simulationsAfter = await page.evaluate(() => Number(document.body.dataset.fujiDebugSimulations || 0))
  const rafState = await page.evaluate(() => ({
    ticks: Number(document.body.dataset.fujiDebugRafTicks || 0),
    mode: document.body.dataset.fujiDebugRafMode || '',
    freeRoam: document.body.dataset.fujiDebugRafFreeRoam || '',
    bodyClass: document.body.className,
    visibility: document.visibilityState
  }))
  report.freeRoamFrameProbe = { framesBefore, framesAfter, simulationsBefore, simulationsAfter, rafTicksBefore, rafState }
  check('Free Roam renderer continues to render', framesAfter > framesBefore)
  check('Free Roam simulation continues to tick', simulationsAfter > simulationsBefore)

  await page.locator('canvas').focus()
  report.freeRoamKeyboardFocus = await page.evaluate(() => ({
    tag: document.activeElement?.tagName,
    className: document.activeElement instanceof HTMLElement ? document.activeElement.className : ''
  }))
  await page.evaluate(() => window.addEventListener('keydown', event => {
    document.body.dataset.fujiQaLastKey = event.code
  }, { once: true }))
  const before = Number((await page.locator('#lap-distance').textContent()).match(/\\d+/)?.[0] ?? 0)
  await page.keyboard.down('w')
  await delay(180)
  report.freeRoamDuringDrive = await page.evaluate(() => ({
    lastKey: document.body.dataset.fujiQaLastKey,
    gameKey: document.body.dataset.fujiDebugKey,
    modeAtKey: document.body.dataset.fujiDebugModeAtKey,
    allowedKey: document.body.dataset.fujiDebugAllowedKey,
    keysAtKey: document.body.dataset.fujiDebugKeysAtKey,
    inputKeys: document.body.dataset.fujiDebugInputKeys,
    inputThrottle: document.body.dataset.fujiDebugInputThrottle,
    elapsed: document.body.dataset.fujiDebugElapsed,
    mode: document.body.dataset.fujiDebugMode,
    throttle: document.body.dataset.fujiDebugThrottle,
    forward: document.body.dataset.fujiDebugForward,
    x: document.body.dataset.fujiDebugX,
    z: document.body.dataset.fujiDebugZ,
    distance: document.body.dataset.fujiDebugDistance
  }))
  await delay(2400)
  await page.keyboard.up('w')
  await delay(350)
  const after = Number((await page.locator('#lap-distance').textContent()).match(/\\d+/)?.[0] ?? 0)
  report.freeRoamAfterDrive = await page.evaluate(() => ({
    mode: document.body.dataset.fujiDebugMode,
    throttle: document.body.dataset.fujiDebugThrottle,
    forward: document.body.dataset.fujiDebugForward,
    x: document.body.dataset.fujiDebugX,
    z: document.body.dataset.fujiDebugZ,
    distance: document.body.dataset.fujiDebugDistance
  }))
  check('W key reaches the game input layer', report.freeRoamDuringDrive?.throttle === '1')
  check('car accelerates and moves in Free Roam', after > before)
  check('no uncaught JavaScript errors during city drive', report.pageErrors.length === 0)
  try {
    await page.locator('canvas').screenshot({ path: 'browser-city.png', timeout: 12000 })
    report.cityScreenshot = 'captured'
  } catch (error) {
    report.cityScreenshotError = String(error)
  }
  report.status = 'passed'"""
if browser.count(qa_anchor) != 1:
    raise SystemExit("scripts/browser-smoke.mjs: could not find unique final QA anchor")
browser_path.write_text(browser.replace(qa_anchor, qa_insert, 1), encoding="utf-8")

print("Fuji full-lap circuits and Free Roam update applied.")
