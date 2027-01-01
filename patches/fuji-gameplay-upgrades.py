from pathlib import Path
import re
import sys

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "fuji-drift")

def replace_once(path_name, old, new):
    path = ROOT / path_name
    source = path.read_text(encoding="utf-8")
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"{path_name}: expected one anchor, found {count}: {old[:110]!r}")
    path.write_text(source.replace(old, new, 1), encoding="utf-8")

# Keep the Fuji GP as a full lap, but make the seven other events genuinely
# timed sections with their own start, distance and record.
segment_data = {
    "cedar-sprint": (1120, "TOUGE SPRINT · TECHNICAL", "Épingles rapides et transitions techniques dans le secteur des cèdres."),
    "lakefront-run": (930, "LAKESIDE SPRINT · FAST", "Un sprint rythmé le long du lac, avec une sortie rapide."),
    "village-drift": (760, "TECHNICAL ATTACK · COMPACT", "Un secteur court et serré autour du village."),
    "shrine-descent": (1340, "DOWNHILL TOUGE · TECHNICAL", "Une descente technique depuis les abords du sanctuaire."),
    "fuji-crest-run": (1080, "MOUNTAIN ATTACK · EXPERT", "Une attaque rapide sur les hauteurs du Fuji."),
    "cherry-lane-sprint": (1210, "LAKESIDE TOUGE · FAST", "Un sprint sinueux au-dessus du lac."),
    "upper-cedar-pass": (990, "FOREST SPRINT · AGILITY", "Un passage étroit dans la forêt de cèdres.")
}
circuits_path = ROOT / "src/circuits.ts"
circuits = circuits_path.read_text(encoding="utf-8")
blocks = re.split(r"(?=  \{\n    id: ')", circuits)
seen = set()
updated = []
for block in blocks:
    match = re.search(r"id: '([^']+)'", block)
    if not match:
        updated.append(block)
        continue
    track_id = match.group(1)
    if track_id == "north-shore":
        block, count = re.subn(r"distance: [^,\n]+,", "distance: length * meters,", block, count=1)
        if count != 1:
            raise SystemExit("north-shore distance anchor not found")
        block, count = re.subn(r"fullLap: false,", "fullLap: true,", block, count=1)
        if count != 1 and "fullLap: true," not in block:
            raise SystemExit("north-shore fullLap anchor not found")
    elif track_id in segment_data:
        distance, _, description = segment_data[track_id]
        block, count = re.subn(r"distance: [^,\n]+,", f"distance: {distance},", block, count=1)
        if count != 1:
            raise SystemExit(f"{track_id}: distance anchor not found")
        block, count = re.subn(r"fullLap: true,", "fullLap: false,", block, count=1)
        if count != 1:
            raise SystemExit(f"{track_id}: fullLap anchor not found")
        block, count = re.subn(r"description: '[^']*'", "description: '" + description + "'", block, count=1)
        if count != 1:
            raise SystemExit(f"{track_id}: description anchor not found")
        seen.add(track_id)
    updated.append(block)
if seen != set(segment_data):
    raise SystemExit("Missing circuit definitions: " + ", ".join(sorted(set(segment_data) - seen)))
circuits = "".join(updated)
if circuits.count("fullLap: true") != 1 or circuits.count("fullLap: false") != 7:
    raise SystemExit("Expected one full GP and seven timed sectors")
circuits_path.write_text(circuits, encoding="utf-8")

# The earlier Free Roam patch rewrote the legacy expectation to eight full
# laps. Restore the intended one-GP/seven-sprint test to match this format.
replace_once(
    "test/fuji-enhancements.test.ts",
    "Fuji event list exposes eight complete mountain laps",
    "Fuji event list exposes one full GP and seven timed sectors"
)
replace_once(
    "test/fuji-enhancements.test.ts",
    "assert.equal(circuits.filter(track => track.fullLap).length, circuits.length)",
    "assert.equal(circuits.filter(track => track.fullLap).length, 1)"
)
# The Free Roam regression used to require every event to be a full loop.
# Keep its distinct starts check, but assert one GP and seven timed sectors.
replace_once(
    "test/fuji-free-roam.test.ts",
    "all eight Fuji events are complete laps with distinct start sectors",
    "Fuji has one full GP and seven timed sectors with distinct starts"
)
replace_once(
    "test/fuji-free-roam.test.ts",
    "import { length, meters, nearby } from '../src/map.ts'",
    "import { nearby } from '../src/map.ts'"
)
replace_once(
    "test/fuji-free-roam.test.ts",
    "assert.ok(circuits.every(track => track.fullLap))",
    "assert.equal(circuits.filter(track => track.fullLap).length, 1)"
)
replace_once(
    "test/fuji-free-roam.test.ts",
    "assert.ok(circuits.every(track => Math.abs(track.distance - length * meters) < 0.001))",
    "assert.ok(circuits.every(track => Number.isFinite(track.distance) && track.distance > 0))"
)

# Make the event cards accurately describe the distance and format again.
menu_path = ROOT / "index.html"
menu = menu_path.read_text(encoding="utf-8")
replace_once(
    "index.html",
    "Eight ways to attack the mountain. Choose your line, then chase the cleanest run.",
    "Eight events: one complete Fuji GP and seven timed touge sectors."
)
for track_id, (distance, label, _) in segment_data.items():
    pattern = re.compile(
        r'(<button class="event-card"[^>]*data-circuit="' + re.escape(track_id) + r'"[^>]*>)(.*?)(</button>)',
        re.S
    )
    matches = list(pattern.finditer(menu))
    if len(matches) != 1:
        raise SystemExit(f"index.html: expected one event card for {track_id}, found {len(matches)}")
    start, end = matches[0].span(2)
    inner = menu[start:end]
    inner, labels = re.subn(r"<small>FULL LOOP[^<]*</small>", "<small>" + label + "</small>", inner, count=1)
    inner, distances = re.subn(r"<strong>3\.56\s*<small>KM</small></strong>",
                               f"<strong>{distance / 1000:.2f} <small>KM</small></strong>", inner, count=1)
    if labels != 1 or distances != 1:
        raise SystemExit(f"index.html: card content anchor missing for {track_id}")
    menu = menu[:start] + inner + menu[end:]
menu_path.write_text(menu, encoding="utf-8")

# City walls keep a realistic vehicle clearance, not a large invisible buffer.
replace_once("src/city-layout.ts",
             "const padding = 2.15 + 0.22 * Math.abs(Math.sin(yaw))",
             "const padding = 1.25 + 0.10 * Math.abs(Math.sin(yaw))")
replace_once("src/city-layout.ts",
             "resolveFence(px, pz, fence, 1.7)",
             "resolveFence(px, pz, fence, 1.18)")

# Flower planters stay soft: entering them adds rolling resistance only.
# These coordinates match the visible satsuki planters built in city.ts.
city_layout = ROOT / "src/city-layout.ts"
city_source = city_layout.read_text(encoding="utf-8")
if "export const cityFlowerBeds" in city_source:
    raise SystemExit("city flower slowdown already installed")
city_source += """

// Satsuki and flower beds are soft scenery, never solid collision volumes.
export const cityFlowerBeds: Array<{ x: number; z: number; radius: number }> = [
  { x: 842, z: 649, radius: 1.4 },
  { x: 900, z: 649, radius: 1.35 },
  { x: 961, z: 643, radius: 1.25 },
  { x: 977, z: 615, radius: 1.25 },
  { x: 980, z: 598, radius: 1.2 },
  { x: 844, z: 677, radius: 1.4 },
  { x: 899, z: 678, radius: 1.3 },
  { x: 929, z: 649, radius: 1.2 },
  { x: 966, z: 666, radius: 1.4 },
  { x: 980, z: 638, radius: 1.2 },
  { x: 991, z: 608, radius: 1.15 },
  { x: 954, z: 584, radius: 1.2 }
]

export function flowerSlowdown(x: number, z: number) {
  let strength = 0
  for (const bed of cityFlowerBeds) {
    const distance = Math.hypot(x - bed.x, z - bed.z)
    strength = Math.max(strength, 1 - smooth(distance, bed.radius * 0.45, bed.radius * 1.35))
  }
  return clamp(strength, 0, 1)
}
"""
city_layout.write_text(city_source, encoding="utf-8")

replace_once("src/city.ts",
             "    props.contact(x, z, size, size * 0.6, 0, 0.7)",
             "    // Flowers are soft scenery: no hard contact volume is registered here.")

replace_once("src/driving.ts",
             "import { cityRamp, resolveCityCollision } from './city-layout.ts'",
             "import { cityRamp, flowerSlowdown, resolveCityCollision } from './city-layout.ts'")
replace_once(
    "src/driving.ts",
    "  const drag = 0.34 + 0.0024 * u * u + verge * (1 + Math.abs(u) * 0.5) + plough",
    """  const flowers = freeRoam ? flowerSlowdown(car.x, car.z) : 0
  // Brushing a flower bed costs speed progressively; it never pushes or
  // rebounds the car and does not change tyre grip or steering.
  const plantDrag = flowers * (1.8 + Math.abs(u) * 0.28)
  const drag = 0.34 + 0.0024 * u * u + verge * (1 + Math.abs(u) * 0.5) + plough + plantDrag"""
)

# Add a real-time Three.js orbit preview to the garage card using the game's
# already-loaded, licensed R34 model. It is released when the menu closes.
map_menu = ROOT / "src/mapMenu.ts"
map_source = map_menu.read_text(encoding="utf-8")
replace_once("src/mapMenu.ts",
             "import { Vector2 } from 'three'",
             "import { loadAsset, models } from './sceneAssets.ts'\nimport { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'\nimport * as T from 'three'\nimport { Vector2 } from 'three'")
# replace_once edits the file on disk; reload it before applying the helper.
map_source = map_menu.read_text(encoding="utf-8")
helper = r"""
export function installGaragePreview(source: T.Object3D, root: HTMLElement, signal: AbortSignal) {
  const canvas = document.createElement('canvas')
  canvas.className = 'garage-3d-preview'
  canvas.setAttribute('aria-label', 'Aperçu 3D du véhicule')
  canvas.tabIndex = 0
  // The driving canvas is intentionally hidden while #map is open. Override
  // that page-level canvas rule only for this dedicated showroom canvas.
  Object.assign(canvas.style, {
    display: 'block',
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    zIndex: '1',
    touchAction: 'none',
    cursor: 'grab'
  })
  let renderer: T.WebGLRenderer
  try {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  } catch {
    return
  }
  root.classList.add('has-3d-preview')
  root.prepend(canvas)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35))
  renderer.setClearColor(0x06101c, 0)
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12

  const scene = new T.Scene()
  scene.add(new T.HemisphereLight(0xc8dcf4, 0x283241, 2.15))
  const key = new T.DirectionalLight(0xffedda, 3.1)
  key.position.set(4, 7, 5)
  scene.add(key)
  const fill = new T.DirectionalLight(0x63b9e8, 1.15)
  fill.position.set(-5, 3, -4)
  scene.add(fill)

  const model = source.clone(true)
  model.visible = true
  model.position.set(0, 0, 0)
  model.quaternion.identity()
  const bounds = new T.Box3().setFromObject(model)
  const size = bounds.getSize(new T.Vector3())
  const centre = bounds.getCenter(new T.Vector3())
  model.position.sub(centre)
  model.traverse(object => { object.visible = true })
  scene.add(model)

  const span = Math.max(size.x, size.y, size.z, 1)
  const distance = span * 2.35
  const camera = new T.PerspectiveCamera(31, 1, Math.max(0.01, span / 100), span * 30)
  let yaw = -0.68
  let tilt = 0.035
  let zoom = 1
  let dragging = false
  let lastX = 0
  let lastY = 0

  const resize = () => {
    const rect = root.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    renderer.setSize(Math.max(1, Math.round(rect.width)), Math.max(1, Math.round(rect.height)), false)
    camera.aspect = rect.width / rect.height
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(root)
  resize()

  canvas.addEventListener('pointerdown', event => {
    dragging = true
    lastX = event.clientX
    lastY = event.clientY
    canvas.setPointerCapture(event.pointerId)
    canvas.style.cursor = 'grabbing'
  }, { signal })
  canvas.addEventListener('pointermove', event => {
    if (!dragging) return
    yaw += (event.clientX - lastX) * 0.009
    tilt = Math.max(-0.3, Math.min(0.34, tilt + (event.clientY - lastY) * 0.004))
    lastX = event.clientX
    lastY = event.clientY
  }, { signal })
  const stopDrag = () => { dragging = false; canvas.style.cursor = 'grab' }
  canvas.addEventListener('pointerup', stopDrag, { signal })
  canvas.addEventListener('pointercancel', stopDrag, { signal })
  canvas.addEventListener('wheel', event => {
    event.preventDefault()
    zoom = Math.max(0.72, Math.min(1.48, zoom * (event.deltaY > 0 ? 1.08 : 0.92)))
  }, { signal, passive: false })

  renderer.setAnimationLoop(() => {
    const bounds = root.getBoundingClientRect()
    if (bounds.width < 2 || bounds.height < 2 || getComputedStyle(root).visibility === 'hidden') return
    if (!dragging) yaw += 0.0011
    model.rotation.set(tilt, yaw, 0)
    camera.position.set(distance * 1.12 * zoom, distance * 0.43 * zoom, distance * 1.72 * zoom)
    camera.lookAt(0, Math.max(0, size.y * 0.045), 0)
    renderer.render(scene, camera)
  })

  signal.addEventListener('abort', () => {
    renderer.setAnimationLoop(null)
    observer.disconnect()
    renderer.dispose()
    root.classList.remove('has-3d-preview')
    canvas.remove()
  }, { once: true })
}

let garageModelPromise: Promise<T.Object3D> | undefined
export async function loadGarageShowcase(root: HTMLElement, signal: AbortSignal) {
  if (root.querySelector('.garage-3d-preview')) return
  garageModelPromise ??= loadAsset(models.car, new GLTFLoader()).then(asset => asset.scene)
  const model = await garageModelPromise
  if (signal.aborted || !root.isConnected || root.querySelector('.garage-3d-preview')) return
  installGaragePreview(model, root, signal)
}
"""
anchor = "export function showMap(station: number, audio: ReturnType<typeof sound>) {"
if map_source.count(anchor) != 1:
    raise SystemExit("src/mapMenu.ts: showMap signature anchor missing")
map_source = map_source.replace(anchor, helper + "\nexport function showMap(station: number, audio: ReturnType<typeof sound>) {", 1)
promise_anchor = """  return new Promise<MapChoice>(resolve => {
    const events = new AbortController()
    const options = { signal: events.signal }"""
promise_insert = promise_anchor
if map_source.count(promise_anchor) != 1:
    raise SystemExit("src/mapMenu.ts: promise setup anchor missing")
map_source = map_source.replace(promise_anchor, promise_insert, 1)
import_anchor = "import * as T from 'three'\nimport { Vector2 } from 'three'"
if map_source.count(import_anchor) != 1:
    raise SystemExit("src/mapMenu.ts: explicit Three.js import anchor missing")
map_source = map_source.replace(
    import_anchor,
    "import { ACESFilmicToneMapping, Box3, DirectionalLight, HemisphereLight, Object3D, PerspectiveCamera, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from 'three'",
    1
)
map_source = map_source.replace("T.", "")
map_menu.write_text(map_source, encoding="utf-8")

replace_once(
    "src/main.ts",
    "loading.style.setProperty('--ready', String(.07 + .77 * fraction))",
    "loading.style.setProperty('--ready', String(fraction))"
)
replace_once(
    "src/main.ts",
    """const title = document.querySelector('h1')!,
  subtitle = document.querySelector('#subtitle')!""",
    """const title = document.querySelector('h1')!,
  subtitle = document.querySelector<HTMLElement>('#subtitle') ?? (() => {
    const element = document.createElement('div')
    element.id = 'subtitle'
    document.querySelector('#map')?.append(element)
    return element
  })()"""
)

replace_once(
    "src/start.ts",
    """  first = await menu
  preload.abort()
  document.body.append(loading)""",
    """  first = await menu
  preload.abort()
  if (first && !('key' in first) && 'action' in first && first.action === 'free-roam') {
    document.body.classList.add('free-roam')
    document.querySelector('h1')!.textContent = 'Kawamori City'
    document.querySelector<HTMLElement>('#subtitle')!.textContent = 'FREE ROAM · CITY & MOUNT FUJI'
    document.querySelector<HTMLElement>('#status')!.textContent = 'FREE ROAM · LOADING CITY'
  }
  document.body.append(loading)"""
)
replace_once(
    "src/start.ts",
    "const [{ showMap }, { sound }] = await Promise.all([import('./mapMenu.ts'), import('./sound.ts')])",
    "const [{ showMap, loadGarageShowcase }, { sound }] = await Promise.all([import('./mapMenu.ts'), import('./sound.ts')])"
)
replace_once(
    "src/start.ts",
    """const audio = sound()
let first: MapChoice | undefined""",
    """const audio = sound()
const garagePreviewEvents = new AbortController()
const showGarage = () => {
  const showroom = document.querySelector<HTMLElement>('.menu-showcase')
  if (showroom && !showroom.querySelector('.garage-3d-preview'))
    void loadGarageShowcase(showroom, garagePreviewEvents.signal)
}
document.querySelector<HTMLButtonElement>('[data-menu-tab="garage"]')?.addEventListener('click', showGarage, { signal: garagePreviewEvents.signal })
const releaseGaragePreview = () => garagePreviewEvents.abort()
document.querySelector<HTMLButtonElement>('#free-roam')?.addEventListener('click', releaseGaragePreview, { once: true })
document.querySelector<HTMLButtonElement>('#play')?.addEventListener('click', releaseGaragePreview, { once: true })
window.addEventListener('pagehide', releaseGaragePreview, { once: true })
let first: MapChoice | undefined"""
)

with (ROOT / "src/style.css").open("a", encoding="utf-8") as file:
    file.write("""

/* Interactive showroom preview: the original model and its full-quality materials. */
.menu-showcase { position: relative; overflow: hidden; }
.menu-showcase.has-3d-preview .showcase-image { opacity: 0; }
.garage-3d-preview {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
  cursor: grab;
  outline: none;
}
.menu-showcase .showcase-top,
.menu-showcase .showcase-car-title,
.menu-showcase .showcase-stats {
  position: relative;
  z-index: 2;
  pointer-events: none;
}
""")

# Automated regression tests for the physical boundaries, soft flowers and
# the genuinely different event distances.
test_source = """import assert from 'node:assert/strict'
import { test } from 'node:test'
import { circuits } from '../src/circuits.ts'
import { cityBuildings, flowerSlowdown, resolveCityCollision } from '../src/city-layout.ts'

test('Fuji has one full GP and seven separate timed touge sectors', () => {
  assert.equal(circuits.length, 8)
  assert.equal(new Set(circuits.map(track => track.id)).size, 8)
  assert.equal(circuits.filter(track => track.fullLap).length, 1)
  const distances = new Map(circuits.map(track => [track.id, track.distance]))
  assert.equal(distances.get('cedar-sprint'), 1120)
  assert.equal(distances.get('lakefront-run'), 930)
  assert.equal(distances.get('village-drift'), 760)
  assert.equal(distances.get('shrine-descent'), 1340)
  assert.equal(distances.get('fuji-crest-run'), 1080)
  assert.equal(distances.get('cherry-lane-sprint'), 1210)
  assert.equal(distances.get('upper-cedar-pass'), 990)
})

test('real building walls collide without a large invisible safety margin', () => {
  const building = cityBuildings[0]
  assert.equal(resolveCityCollision(building.x, building.z, building.yaw).hit, true)
  const edge = building.width * 0.5 + 1.5
  const outside = resolveCityCollision(
    building.x + Math.cos(building.yaw) * edge,
    building.z - Math.sin(building.yaw) * edge,
    building.yaw
  )
  assert.equal(outside.hit, false)
})

test('flower beds slow the car but do not become collision volumes', () => {
  assert.ok(flowerSlowdown(842, 649) > 0.95)
  assert.equal(resolveCityCollision(842, 649, 0).hit, false)
  assert.equal(flowerSlowdown(100, 100), 0)
})
"""
test_path = ROOT / "test" / "fuji-gameplay-upgrades.test.ts"
if test_path.exists():
    raise SystemExit("Refusing to overwrite test/fuji-gameplay-upgrades.test.ts")
test_path.write_text(test_source, encoding="utf-8")

# Verify the real 3D canvas exists and is sized when the garage tab opens.
browser_path = ROOT / "scripts" / "browser-smoke.mjs"
browser = browser_path.read_text(encoding="utf-8")
legacy_event_check = """  check('all eight event cards advertise complete 3.56 km loops',
    eventLabels.length === 8 && eventLabels.every(label => label.includes('FULL LOOP') && label.includes('3.56')))"""
updated_event_check = """  check('one full GP and seven timed touge sectors are advertised',
    eventLabels.length === 8 &&
    eventLabels.filter(label => label.includes('FULL LOOP') && label.includes('3.56')).length === 1 &&
    ['1.12', '0.93', '0.76', '1.34', '1.08', '1.21', '0.99'].every(distance =>
      eventLabels.some(label => label.includes(distance) && label.includes('KM') && !label.includes('FULL LOOP'))))"""
if browser.count(legacy_event_check) != 1:
    raise SystemExit("scripts/browser-smoke.mjs: legacy full-lap event assertion missing")
browser = browser.replace(legacy_event_check, updated_event_check, 1)
qa_anchor = """  check('garage tab opens', await page.locator('[data-menu-page="garage"]').evaluate(el => el.classList.contains('active')))
  await page.locator('[data-build="rally"]').click()"""
qa_insert = """  check('garage tab opens', await page.locator('[data-menu-page="garage"]').evaluate(el => el.classList.contains('active')))
  const preview = page.locator('.garage-3d-preview')
  await preview.waitFor({ state: 'attached', timeout: 30000 })
  const visibility = await preview.evaluate(el => {
    const chain = []
    let node = el
    while (node) {
      const css = getComputedStyle(node)
      const rect = node.getBoundingClientRect()
      chain.push({
        tag: node.tagName,
        id: node.id,
        className: typeof node.className === 'string' ? node.className : '',
        display: css.display,
        visibility: css.visibility,
        opacity: css.opacity,
        rect: [Math.round(rect.x), Math.round(rect.y), Math.round(rect.width), Math.round(rect.height)]
      })
      node = node.parentElement
    }
    return chain
  })
  report.previewVisibility = visibility
  if (!(await preview.isVisible()))
    throw new Error('Garage preview is attached but hidden: ' + JSON.stringify(visibility))
  check('interactive 3D vehicle preview is rendered',
    await preview.evaluate(el => el.width > 0 && el.height > 0))
  await page.locator('[data-build="rally"]').click()"""
if browser.count(qa_anchor) != 1:
    raise SystemExit("scripts/browser-smoke.mjs: garage preview QA anchor missing")
browser_path.write_text(browser.replace(qa_anchor, qa_insert, 1), encoding="utf-8")

print("Gameplay upgrades, accurate timed events, flower slowdown and garage 3D preview applied.")
