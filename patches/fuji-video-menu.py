from pathlib import Path
import sys

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "fuji-drift")

def replace_once(path_name, old, new):
    path = ROOT / path_name
    source = path.read_text(encoding="utf-8")
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"{path_name}: expected one anchor, found {count}: {old[:100]!r}")
    path.write_text(source.replace(old, new, 1), encoding="utf-8")

# Match the reference garage camera: larger three-quarter front view, still
# using the same loaded GLB and the existing orbit/zoom controls.
replace_once(
    "src/mapMenu.ts",
    "  let yaw = -0.68",
    "  let yaw = -0.96"
)
replace_once(
    "src/mapMenu.ts",
    "  const distance = span * 2.35",
    "  const distance = span * 1.62"
)

# Draw the real surveyed Fuji course over the aerial circuit preview.
route_helper = """
export function installVideoTrackRoute() {
  const showroom = document.querySelector<HTMLElement>('.menu-showcase')
  if (!showroom || showroom.querySelector('.video-track-route')) return
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.classList.add('video-track-route')
  svg.setAttribute('viewBox', `0 0 ${mapWidth} ${mapHeight}`)
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice')
  svg.setAttribute('aria-label', 'Tracé du circuit Fuji')
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline')
  line.setAttribute('points', course.map(p => p.x + ',' + p.y).join(' '))
  svg.append(line)
  showroom.append(svg)
}
"""
anchor = "export function showMap(station: number, audio: ReturnType<typeof sound>) {"
replace_once("src/mapMenu.ts", anchor, route_helper + "\n" + anchor)

# Add a distinct event identity, color palette, prize and recommended R34 for
# every race. The selected event drives the whole preview rather than sharing
# one generic violet screen.
from pathlib import Path
import sys

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "fuji-drift")
profile_source = """export type CircuitProfile = {
  theme: string
  accent: string
  secondary: string
  background: string
  tag: string
  title: string
  description: string
  distance: string
  difficulty: string
  prize: string
  car: string
  carSpec: string
  advice: string
}

export const circuitProfiles: Record<string, CircuitProfile> = {
  'north-shore': {
    theme: 'fuji', accent: '#a982ff', secondary: '#58bfff', background: '#081126',
    tag: 'GRAND PRIX · MOUNT FUJI', title: 'NORTH SHORE GP',
    description: 'La boucle complète : cèdres, lac et grands enchaînements.',
    distance: '3.56 KM', difficulty: 'EXPERT · 4/5', prize: '25 000 ¥',
    car: 'R34 WIDEBODY GT', carSpec: '655 HP · LARGE TRACK',
    advice: 'Appui et stabilité pour tenir le rythme sur toute la boucle.'
  },
  'cedar-sprint': {
    theme: 'cedar', accent: '#a9d879', secondary: '#e8c66c', background: '#102017',
    tag: 'FOREST ATTACK · TECHNIQUE', title: 'CEDAR SPRINT',
    description: 'Épingles serrées et changements d’appui au milieu des cèdres.',
    distance: '1.12 KM', difficulty: 'TECHNIQUE · 3/5', prize: '9 500 ¥',
    car: 'R34 RALLY SPEC', carSpec: '615 HP · GRAVEL CONTROL',
    advice: 'Motricité progressive et précision sur les surfaces meubles.'
  },
  'lakefront-run': {
    theme: 'lake', accent: '#61d8f3', secondary: '#648eff', background: '#071a2b',
    tag: 'LAKESIDE · HIGH SPEED', title: 'LAKEFRONT RUN',
    description: 'Un sprint rapide au bord de l’eau, avec des sorties à soigner.',
    distance: '0.93 KM', difficulty: 'RAPIDE · 2/5', prize: '8 500 ¥',
    car: 'R34 WIDEBODY GT', carSpec: '655 HP · LARGE TRACK',
    advice: 'Le châssis large aide à garder de la vitesse dans les courbes.'
  },
  'village-drift': {
    theme: 'village', accent: '#f27fbd', secondary: '#b67aff', background: '#210e25',
    tag: 'VILLAGE · DRIFT ZONE', title: 'VILLAGE DRIFT',
    description: 'Un secteur compact : petites transitions, ponts et virages serrés.',
    distance: '0.76 KM', difficulty: 'TECHNIQUE · 4/5', prize: '10 000 ¥',
    car: 'R34 MIDNIGHT RUNNER', carSpec: '645 HP · NIGHT DRIFT',
    advice: 'Direction vive et moteur réactif pour enchaîner les angles.'
  },
  'shrine-descent': {
    theme: 'shrine', accent: '#f0ad68', secondary: '#f4d18c', background: '#24140d',
    tag: 'SHRINE · DOWNHILL', title: 'SHRINE DESCENT',
    description: 'Une descente technique entre les arbres et les épingles du sanctuaire.',
    distance: '1.34 KM', difficulty: 'EXPERT · 4/5', prize: '13 000 ¥',
    car: 'R34 TOUGE CLUB', carSpec: '590 HP · PRECISION',
    advice: 'Un réglage progressif pour freiner tard sans perdre la ligne.'
  },
  'fuji-crest-run': {
    theme: 'crest', accent: '#8ecbff', secondary: '#d8edff', background: '#091a31',
    tag: 'MOUNTAIN ATTACK · ELITE', title: 'FUJI CREST RUN',
    description: 'Une attaque sur les hauteurs, avec virages aveugles et rythme soutenu.',
    distance: '1.08 KM', difficulty: 'EXPERT · 5/5', prize: '16 000 ¥',
    car: 'R34 WIDEBODY GT', carSpec: '655 HP · HIGH SPEED',
    advice: 'Stabilité à haute vitesse et gros appui pour les courbes exposées.'
  },
  'cherry-lane-sprint': {
    theme: 'cherry', accent: '#ff91c9', secondary: '#d5a0ff', background: '#260f25',
    tag: 'CHERRY LANE · FLOW', title: 'CHERRY LANE SPRINT',
    description: 'Un ruban sinueux au-dessus du lac, avec une sortie rapide.',
    distance: '1.21 KM', difficulty: 'RAPIDE · 3/5', prize: '11 500 ¥',
    car: 'R34 TOUGE CLUB', carSpec: '590 HP · PRECISION',
    advice: 'Agilité et relances propres pour garder le flow entre les virages.'
  },
  'upper-cedar-pass': {
    theme: 'upper-cedar', accent: '#7fd4a8', secondary: '#badf79', background: '#09231c',
    tag: 'UPPER CEDAR · FOREST', title: 'UPPER CEDAR PASS',
    description: 'Un passage étroit dans la forêt : trajectoires propres et peu de marge.',
    distance: '0.99 KM', difficulty: 'TECHNIQUE · 4/5', prize: '12 000 ¥',
    car: 'R34 RALLY SPEC', carSpec: '615 HP · AGILITY',
    advice: 'Une auto agile et progressive pour viser les cordes sans élargir.'
  }
}
"""
profile_path = ROOT / "src/circuitProfiles.ts"
if profile_path.exists():
    raise SystemExit("src/circuitProfiles.ts already exists")
profile_path.write_text(profile_source, encoding="utf-8")

test_source = """import assert from 'node:assert/strict'
import { test } from 'node:test'
import { circuits } from '../src/circuits.ts'
import { circuitProfiles } from '../src/circuitProfiles.ts'

test('every Fuji circuit has its own menu theme, reward and recommended R34', () => {
  const ids = circuits.map(track => track.id)
  assert.equal(ids.length, 8)
  assert.deepEqual(Object.keys(circuitProfiles).sort(), [...ids].sort())
  const profiles = Object.values(circuitProfiles)
  assert.equal(new Set(profiles.map(profile => profile.theme)).size, 8)
  assert.equal(new Set(profiles.map(profile => profile.prize)).size, 8)
  assert.ok(profiles.every(profile => profile.car.startsWith('R34 ')))
  assert.ok(profiles.every(profile => profile.distance && profile.difficulty && profile.advice))
})
"""
test_path = ROOT / "test" / "circuit-menu-themes.test.ts"
if test_path.exists():
    raise SystemExit("Refusing to overwrite test/circuit-menu-themes.test.ts")
test_path.write_text(test_source, encoding="utf-8")

replace_once(
    "src/start.ts",
    "import type { MapChoice } from './mapMenu.ts'",
    "import type { MapChoice } from './mapMenu.ts'\nimport { circuitProfiles } from './circuitProfiles.ts'"
)

# Wire the route overview and reference-style carousel arrows into the menu.
replace_once(
    "src/start.ts",
    "const [{ showMap, loadGarageShowcase }, { sound }] = await Promise.all([import('./mapMenu.ts'), import('./sound.ts')])",
    "const [{ showMap, loadGarageShowcase, installVideoTrackRoute }, { sound }] = await Promise.all([import('./mapMenu.ts'), import('./sound.ts')])"
)
replace_once(
    "src/start.ts",
    """const audio = sound()
const garagePreviewEvents = new AbortController()""",
    """const audio = sound()
installVideoTrackRoute()

function installVideoMenuArrows() {
  const nav = document.querySelector<HTMLElement>('.menu-tabs')
  if (!nav || nav.dataset.videoNavigation === 'ready') return
  nav.dataset.videoNavigation = 'ready'
  const makeArrow = (direction: number, label: string) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'menu-video-arrow'
    button.dataset.videoNav = direction < 0 ? 'previous' : 'next'
    button.setAttribute('aria-label', label)
    button.textContent = direction < 0 ? '‹' : '›'
    button.addEventListener('click', () => {
      const tabs = Array.from(nav.querySelectorAll<HTMLButtonElement>('[data-menu-tab]'))
      if (!tabs.length) return
      const current = tabs.findIndex(tab => tab.classList.contains('active'))
      const next = (Math.max(0, current) + direction + tabs.length) % tabs.length
      tabs[next].click()
      tabs[next].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
    })
    return button
  }
  nav.prepend(makeArrow(-1, 'Menu précédent'))
  nav.append(makeArrow(1, 'Menu suivant'))
}
installVideoMenuArrows()

function installCircuitProfiles() {
  const shell = document.querySelector<HTMLElement>('#menu-shell')
  if (!shell) return

  const panel = document.createElement('aside')
  panel.className = 'circuit-profile'
  panel.setAttribute('aria-live', 'polite')
  panel.innerHTML = `
    <div class="circuit-profile-heading">
      <span data-profile-tag></span>
      <span class="circuit-profile-index" data-profile-index>01 / 08</span>
    </div>
    <h2 data-profile-title></h2>
    <p class="circuit-profile-description" data-profile-description></p>
    <div class="circuit-profile-stats">
      <div><small>DISTANCE</small><strong data-profile-distance></strong></div>
      <div><small>DIFFICULTÉ</small><strong data-profile-difficulty></strong></div>
      <div class="circuit-profile-prize"><small>PRIME DE COURSE</small><strong data-profile-prize></strong></div>
    </div>
    <div class="circuit-profile-car">
      <div class="circuit-profile-car-mark">R34</div>
      <div class="circuit-profile-car-copy">
        <small>VOITURE CONSEILLÉE</small>
        <strong data-profile-car></strong>
        <span data-profile-car-spec></span>
      </div>
    </div>
    <p class="circuit-profile-advice" data-profile-advice></p>
  `
  shell.append(panel)

  const write = (selector: string, value: string) => {
    const node = panel.querySelector<HTMLElement>(selector)
    if (node) node.textContent = value
  }
  const applyCircuit = (id: string) => {
    const profile = circuitProfiles[id] ?? circuitProfiles['north-shore']
    if (!profile) return
    shell.dataset.selectedCircuit = id
    shell.dataset.circuitTheme = profile.theme
    shell.style.setProperty('--circuit-accent', profile.accent)
    shell.style.setProperty('--circuit-secondary', profile.secondary)
    shell.style.setProperty('--circuit-bg', profile.background)
    panel.dataset.theme = profile.theme
    write('[data-profile-tag]', profile.tag)
    write('[data-profile-title]', profile.title)
    write('[data-profile-description]', profile.description)
    write('[data-profile-distance]', profile.distance)
    write('[data-profile-difficulty]', profile.difficulty)
    write('[data-profile-prize]', profile.prize)
    write('[data-profile-car]', profile.car)
    write('[data-profile-car-spec]', profile.carSpec)
    write('[data-profile-advice]', profile.advice)
    const cards = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-circuit]'))
    const position = Math.max(0, cards.findIndex(card => card.dataset.circuit === id)) + 1
    write('[data-profile-index]', String(position).padStart(2, '0') + ' / ' + String(cards.length).padStart(2, '0'))
  }

  document.addEventListener('click', event => {
    const target = event.target instanceof Element
      ? event.target.closest<HTMLButtonElement>('[data-circuit]')
      : null
    const id = target?.dataset.circuit
    if (id && circuitProfiles[id]) applyCircuit(id)
  }, true)

  const initial = document.querySelector<HTMLButtonElement>('[data-circuit].selected')?.dataset.circuit
    ?? document.querySelector<HTMLButtonElement>('[data-circuit]')?.dataset.circuit
    ?? 'north-shore'
  applyCircuit(initial)
}
installCircuitProfiles()

const garagePreviewEvents = new AbortController()"""
)

# Start with the garage, which matches the reference recording.
replace_once(
    "src/start.ts",
    """document.querySelector<HTMLButtonElement>('[data-menu-tab="garage"]')?.addEventListener('click', showGarage, { signal: garagePreviewEvents.signal })
const releaseGaragePreview = () => garagePreviewEvents.abort()""",
    """const garageTab = document.querySelector<HTMLButtonElement>('[data-menu-tab="garage"]')
garageTab?.addEventListener('click', showGarage, { signal: garagePreviewEvents.signal })
if (garageTab && !garageTab.classList.contains('active')) garageTab.click()
else showGarage()
const releaseGaragePreview = () => garagePreviewEvents.abort()"""
)

# A hidden showroom canvas must stop drawing while the event overview is open.
replace_once(
    "src/mapMenu.ts",
    """    const bounds = root.getBoundingClientRect()
    if (bounds.width < 2 || bounds.height < 2 || getComputedStyle(root).visibility === 'hidden') return""",
    """    const bounds = root.getBoundingClientRect()
    if (bounds.width < 2 || bounds.height < 2 ||
        getComputedStyle(root).visibility === 'hidden' ||
        getComputedStyle(canvas).visibility === 'hidden') return"""
)

# More precise arc-length lookup and slightly denser road ribbon sampling
# remove the visible faceting at quick direction changes without changing
# the underlying racing line or its measured event distances.
replace_once(
    "src/map.ts",
    "route.arcLengthDivisions = 6000",
    "route.arcLengthDivisions = 12000"
)
replace_once(
    "src/road.ts",
    "  const n = Math.ceil(length)",
    "  const n = Math.ceil(length * 1.25)"
)

# A city spawn can be beyond the local route index. Never let a missing or
# non-finite nearest-road station reach tire rut sampling or suspension.
replace_once(
    "src/driving.ts",
    """export function drive(car: Car, input: Input, freeRoam = false) {
  const previousX = car.x, previousZ = car.z
  const road = freeRoam ? nearby(car.x, car.z) : undefined
  const station = freeRoam && road ? road.s : car.s
  const { dir, p, right } = frame(station)
  if (freeRoam && road) car.s = wrap(road.s)""",
    """export function drive(car: Car, input: Input, freeRoam = false) {
  if (!Number.isFinite(car.s)) car.s = 0
  const previousX = car.x, previousZ = car.z
  const road = freeRoam ? nearby(car.x, car.z) : undefined
  const station = freeRoam && road && Number.isFinite(road.s) ? wrap(road.s) : car.s
  const { dir, p, right } = frame(station)
  if (freeRoam && road && Number.isFinite(road.s)) car.s = wrap(road.s)"""
)
replace_once(
    "src/driving.ts",
    "  if (freeRoam) car.s = wrap(nearby(car.x, car.z).s)",
    """  if (freeRoam) {
    const nextRoad = nearby(car.x, car.z)
    if (Number.isFinite(nextRoad.s)) car.s = wrap(nextRoad.s)
  }"""
)
replace_once(
    "src/ruts.ts",
    """export function trafficLine(s: number) {
  if (s < 0 || s > length) s = wrap(s)
  return survey[Math.round(s * rows / length)]
}""",
    """export function trafficLine(s: number) {
  if (!Number.isFinite(s)) s = 0
  if (s < 0 || s > length) s = wrap(s)
  const index = Math.max(0, Math.min(rows, Math.round(s * rows / length)))
  return survey[index] ?? survey[0]
}"""
)
replace_once(
    "src/ruts.ts",
    """export function rutHeight(s: number, x: number) {
  if (s < 0 || s > length) s = wrap(s)""",
    """export function rutHeight(s: number, x: number) {
  if (!Number.isFinite(s)) s = 0
  if (!Number.isFinite(x)) x = 0
  if (s < 0 || s > length) s = wrap(s)"""
)
replace_once(
    "src/ruts.ts",
    """  const a = survey[i], b = survey[i + 1] ?? a""",
    """  const a = survey[i] ?? survey[0], b = survey[i + 1] ?? a"""
)

# Use a lighter reflection probe and a measured refresh cadence on software
# WebGL. Full-quality hardware rendering remains unchanged.
replace_once(
    "src/reflections.ts",
    """  const target = new T.WebGLCubeRenderTarget(256, {
    colorSpace: T.SRGBColorSpace, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter
  })""",
    """  const gl = renderer.getContext() as WebGL2RenderingContext & {
    getExtension?: (name: string) => { UNMASKED_RENDERER_WEBGL: number } | null
  }
  const debugInfo = typeof gl.getExtension === 'function'
    ? gl.getExtension('WEBGL_debug_renderer_info') : null
  const rendererName = debugInfo && typeof gl.getParameter === 'function'
    ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : ''
  const softwareRenderer = /swiftshader|llvmpipe|softpipe|software/i.test(rendererName)
  const target = new T.WebGLCubeRenderTarget(softwareRenderer ? 112 : 256, {
    colorSpace: T.SRGBColorSpace, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter
  })"""
)
replace_once(
    "src/reflections.ts",
    """  const origin = new T.Vector3(Infinity, 0, 0)
  // The replacement texture needs all six faces even when parked.""",
    """  const origin = new T.Vector3(Infinity, 0, 0)
  let lastRefresh = -Infinity
  // The replacement texture needs all six faces even when parked."""
)
replace_once(
    "src/reflections.ts",
    """    update(anchor: T.Object3D) {
      const distance = origin.distanceToSquared(anchor.position)""",
    """    update(anchor: T.Object3D) {
      const now = performance.now()
      // Software rasterizers spend much longer on each cube face. Keep the
      // previous valid reflection between refreshes instead of stalling drive.
      if (softwareRenderer && now - lastRefresh < 115) return
      lastRefresh = now
      const distance = origin.distanceToSquared(anchor.position)"""
)

# Use an adaptive resolution from the first frame and keep it when parked.
resolution_source = """// Keep the original quality adaptation on real GPUs. Software renderers use
// a conservative starting scale and adapt in short windows to avoid stutter.
export function renderScale(softwareRenderer = false) {
  if (softwareRenderer) {
    let scale = 0.62
    let elapsed = 0
    let frames = 0
    let headroom = 0
    return (dt: number, _moving: boolean) => {
      if (!Number.isFinite(dt) || dt <= 0) return scale
      elapsed += Math.min(dt, 0.25)
      frames++
      if (elapsed < 0.5) return scale
      const fps = frames / elapsed
      elapsed = frames = 0
      if (fps < 30) {
        scale = Math.max(0.42, scale - 0.12)
        headroom = 0
      } else if (fps < 40) {
        scale = Math.max(0.5, scale - 0.06)
        headroom = 0
      } else if (fps < 50) {
        scale = Math.min(scale, 0.62)
        headroom = 0
      } else if (fps > 57) {
        headroom++
        if (headroom >= 7 && scale < 1) {
          scale = Math.min(1, scale + 0.08)
          headroom = 0
        }
      } else {
        headroom = 0
      }
      return scale
    }
  }

  let scale = 1
  let elapsed = 0
  let frames = 0
  let headroom = 0
  let recovery = 6
  let sinceIncrease = Infinity
  let slow = 0
  let stalls = 0
  let stationary = 0
  let samples = 0
  return (dt: number, moving: boolean) => {
    if (!moving) {
      elapsed = frames = headroom = slow = stalls = 0
      if (dt > 0 && dt < 0.1) {
        stationary += dt
        samples++
        if (stationary >= 0.6) {
          const fps = samples / stationary
          if (fps < 50) scale = Math.min(scale, fps < 43 ? 0.7 : 0.85)
          stationary = samples = 0
        }
      }
      return 1
    }
    stationary = samples = 0
    if (dt <= 0) return scale
    stalls = dt > 0.1 ? stalls + 1 : 0
    if (stalls === 1) return scale
    elapsed += Math.min(dt, 0.2)
    frames++
    if (elapsed < 1) return scale
    const fps = frames / elapsed
    elapsed = frames = 0
    sinceIncrease++
    if (sinceIncrease > 20) recovery = 6
    headroom = fps > 58 ? headroom + 1 : 0
    slow = scale === 0.7 && fps < 46 ? slow + 1 : 0
    if ((fps < 56 && scale > 0.7) || slow >= 2) {
      if (sinceIncrease <= 5) recovery = Math.min(20, recovery * 2)
      scale = slow >= 2 ? 0.6 : fps < 43 || scale < 1 ? 0.7 : 0.85
    }
    if (scale < 1 && headroom >= recovery) {
      scale = scale === 0.6 ? 0.7 : scale === 0.7 ? 0.85 : 1
      sinceIncrease = 0
      headroom = 0
    }
    return scale
  }
}
"""
(ROOT / "src/resolution.ts").write_text(resolution_source, encoding="utf-8")

# Identify software WebGL once. It gets an early, stable scale and skips the
# expensive photographic post-process; hardware keeps the complete lens stack.
replace_once(
    "src/main.ts",
    """const quality = renderScale()
let scale = 1""",
    """const gl = renderer.getContext() as WebGL2RenderingContext
const debugInfo = gl.getExtension('WEBGL_debug_renderer_info') as { UNMASKED_RENDERER_WEBGL: number } | null
const rendererName = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : ''
const softwareRenderer = /swiftshader|llvmpipe|softpipe|software/i.test(rendererName)
const quality = renderScale(softwareRenderer)
let scale = softwareRenderer ? 0.62 : 1"""
)
replace_once(
    "src/main.ts",
    "  const floor = scale < 0.7 ? 640000 : 900000",
    "  const floor = scale < 0.7 ? 400000 : 900000"
)
replace_once(
    "src/main.ts",
    "  photograph(scene, camera, vehicle.car, dt, scale)",
    """  if (softwareRenderer) renderer.render(scene, camera)
  else photograph(scene, camera, vehicle.car, dt, scale)"""
)

# Keep the visual smoke test focused on actual UI behavior and allow the
# first expensive world frame to finish before measuring subsequent frames.
browser_path = ROOT / "scripts" / "browser-smoke.mjs"
browser = browser_path.read_text(encoding="utf-8")
anchor = """  await page.locator('#menu-shell').waitFor({ state: 'visible', timeout: 60000 })
  check('main menu visible', await page.locator('#menu-shell').isVisible())"""
insert = """  await page.locator('#menu-shell').waitFor({ state: 'visible', timeout: 60000 })
  check('main menu visible', await page.locator('#menu-shell').isVisible())
  check('active menu page is visible', await page.locator('[data-menu-page].active').isVisible())
  check('reference-style previous and next arrows exist',
    await page.locator('.menu-video-arrow[data-video-nav]').count() === 2)
  const tabBeforeArrow = await page.locator('[data-menu-tab].active').getAttribute('data-menu-tab')
  await page.locator('.menu-video-arrow[data-video-nav="next"]').click()
  const tabAfterArrow = await page.locator('[data-menu-tab].active').getAttribute('data-menu-tab')
  check('menu arrows switch tabs', !!tabBeforeArrow && !!tabAfterArrow && tabBeforeArrow !== tabAfterArrow)
  await page.locator('[data-menu-tab="events"]').click()"""
if browser.count(anchor) != 1:
    raise SystemExit("scripts/browser-smoke.mjs: menu navigation QA anchor missing")
browser = browser.replace(anchor, insert, 1)
browser = browser.replace(
    "  await delay(350)\n  const framesAfter",
    "  await delay(1800)\n  const framesAfter",
    1
)
if "await delay(1800)\n  const framesAfter" not in browser:
    raise SystemExit("scripts/browser-smoke.mjs: expected frame probe wait not found")
# Regression: the more precise road curve must keep the same eight event IDs.
test_source = """import assert from 'node:assert/strict'
import { test } from 'node:test'
import { route, length, nearby } from '../src/map.ts'
import { circuits } from '../src/circuits.ts'
import { trafficLine, rutHeight } from '../src/ruts.ts'
import { citySpawn } from '../src/city-layout.ts'

test('Fuji route uses a high-resolution smooth spline for the road and camera', () => {
  assert.ok(route.arcLengthDivisions >= 12000)
  assert.ok(length > 1000)
  assert.equal(circuits.length, 8)
  assert.equal(new Set(circuits.map(track => track.id)).size, 8)
  assert.ok(circuits.every(track => track.distance > 0))
})

test('Kawamori spawn resolves a finite Fuji road station for vehicle physics', () => {
  const road = nearby(citySpawn.x, citySpawn.z)
  assert.ok(Number.isFinite(road.d))
  assert.ok(Number.isFinite(road.s))
  assert.ok(Number.isFinite(trafficLine(road.s).line))
})

test('rut sampling safely recovers from a non-finite route station', () => {
  assert.ok(Number.isFinite(trafficLine(Number.NaN).line))
  assert.ok(Number.isFinite(rutHeight(Number.NaN, 0)))
})
"""
test_path = ROOT / "test" / "fuji-video-menu.test.ts"
if test_path.exists():
    raise SystemExit("Refusing to overwrite test/fuji-video-menu.test.ts")
test_path.write_text(test_source, encoding="utf-8")

css = r"""

/* Immersive garage/circuit selector inspired by the uploaded reference. */
#menu-shell {
  position: fixed !important;
  inset: 0 !important;
  display: block !important;
  width: 100vw;
  height: 100dvh;
  padding: 0 !important;
  overflow: hidden;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  z-index: 20;
}
.menu-logo,
.menu-season {
  position: absolute;
  z-index: 7;
  top: 20px;
}
.menu-logo { left: 28px; }
.menu-season { right: 30px; }
.menu-main {
  position: absolute !important;
  inset: 0 !important;
  display: block !important;
  width: 100%;
  height: 100%;
  padding: 0 !important;
  pointer-events: none;
}
.menu-showcase {
  position: absolute !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100dvh !important;
  min-height: 100dvh !important;
  margin: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  overflow: hidden;
  background:
    radial-gradient(ellipse at 50% 62%, rgba(35,51,78,.72), transparent 49%),
    radial-gradient(ellipse at 52% 108%, rgba(113,44,178,.26), transparent 40%),
    linear-gradient(180deg, #030811 0%, #101b2c 54%, #050912 100%) !important;
  pointer-events: none;
}
.menu-showcase::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 50% 80%, transparent 0 24%, rgba(3,8,17,.2) 53%, rgba(2,6,13,.78) 100%),
    linear-gradient(180deg, rgba(2,6,13,.34), transparent 24%, transparent 65%, rgba(2,6,13,.92));
}
.menu-showcase::after {
  background:
    linear-gradient(180deg, rgba(3,7,15,.35), transparent 24%, transparent 60%, rgba(3,7,15,.92)),
    linear-gradient(90deg, rgba(3,7,15,.18), transparent 45%, rgba(3,7,15,.18));
}
.menu-showcase .showcase-image { opacity: .16; }
.menu-showcase .garage-3d-preview {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  z-index: 1;
  pointer-events: auto;
}
.menu-showcase .showcase-top {
  position: absolute !important;
  top: 26px;
  left: 28px;
  right: 28px;
  z-index: 5;
  display: flex;
  justify-content: space-between;
  color: #d3e2f2;
  text-shadow: 0 2px 8px #000;
}
.showcase-car-title {
  position: absolute !important;
  left: 34px;
  bottom: 152px;
  z-index: 5;
  max-width: 46vw;
  pointer-events: none;
  text-shadow: 0 3px 14px #000;
}
.showcase-car-title small {
  color: #d27cff !important;
  letter-spacing: .22em;
}
.showcase-car-title b,
.showcase-car-title strong {
  font-size: clamp(24px, 3vw, 46px);
  font-style: italic;
}
.showcase-stats {
  position: absolute !important;
  right: 30px;
  bottom: 150px;
  z-index: 5;
  display: flex;
  gap: clamp(18px, 3vw, 44px);
  padding: 12px 18px;
  border: 1px solid rgba(202,177,255,.25);
  border-radius: 7px;
  background: rgba(4,8,18,.74) !important;
  backdrop-filter: blur(7px);
}
.menu-showcase:has(.video-track-route) .showcase-stats { display: none; }
.video-track-route {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 3;
  pointer-events: none;
  opacity: .94;
}
#menu-shell:not(:has([data-menu-page="events"].active)) .video-track-route {
  display: none;
}
.video-track-route polyline {
  fill: none;
  stroke: #f06bff;
  stroke-width: 5;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
  filter: drop-shadow(0 0 5px #ad42ff) drop-shadow(0 0 13px #f06bff);
}
#menu-shell:has([data-menu-page="events"].active) .menu-showcase {
  background:
    linear-gradient(180deg, rgba(3,7,15,.25), rgba(3,7,15,.08) 42%, rgba(3,7,15,.84)),
    url('../assets/north-shore.webp') center / cover no-repeat,
    #07111e !important;
}
#menu-shell:has([data-menu-page="events"].active) .menu-showcase .garage-3d-preview {
  visibility: hidden;
}
#menu-shell [data-menu-page] { display: none !important; }
#menu-shell [data-menu-page].active {
  position: absolute !important;
  left: 3vw;
  right: 3vw;
  bottom: 118px;
  z-index: 6;
  display: block !important;
  width: auto !important;
  max-height: min(38vh, 360px);
  overflow: visible;
  pointer-events: auto;
  padding: 12px 15px 8px;
  border: 1px solid rgba(189,156,255,.19);
  border-radius: 8px;
  background: linear-gradient(100deg, rgba(4,9,20,.78), rgba(4,9,20,.38) 65%, transparent);
  backdrop-filter: blur(6px);
}
#menu-shell [data-menu-page].active h2 {
  margin: 0 0 5px;
  font-size: clamp(19px, 2.1vw, 30px);
  font-style: italic;
  text-transform: uppercase;
  letter-spacing: .02em;
}
#menu-shell [data-menu-page].active .menu-lead { display: none; }
#menu-shell .event-list,
#menu-shell .build-list {
  display: flex !important;
  align-items: stretch;
  gap: 9px;
  overflow-x: auto;
  overflow-y: hidden;
  width: 100%;
  max-width: 100%;
  padding: 7px 3px 12px;
  scroll-snap-type: x mandatory;
  scrollbar-width: thin;
  scrollbar-color: #9c58f4 rgba(255,255,255,.08);
}
#menu-shell .event-card,
#menu-shell .build-card {
  flex: 0 0 clamp(175px, 19vw, 245px);
  min-height: 72px;
  scroll-snap-align: center;
  border: 1px solid rgba(184,158,226,.25);
  border-radius: 6px;
  background: linear-gradient(135deg, rgba(12,17,33,.93), rgba(8,10,22,.86));
  box-shadow: 0 5px 16px rgba(0,0,0,.24);
}
#menu-shell .event-card.selected,
#menu-shell .build-card.selected {
  border-color: rgba(208,122,255,.9);
  background: linear-gradient(115deg, rgba(116,40,180,.55), rgba(25,20,54,.96));
  box-shadow: inset 0 -3px #d47cff, 0 0 22px rgba(186,79,255,.27);
}
#menu-shell .event-card:hover,
#menu-shell .build-card:hover {
  border-color: rgba(218,150,255,.78);
  transform: translateY(-2px);
}
#menu-shell .event-index { color: #cf80ff; }
#menu-shell .event-card > strong { color: #f2dfff; }
#menu-shell .build-card b { color: #fff; }
#menu-shell .build-card small { color: #bbaccd; }
#menu-shell .menu-bottom {
  position: absolute !important;
  left: 28px;
  bottom: 94px;
  z-index: 8;
  border: 0;
  background: transparent;
  pointer-events: none;
}
#menu-shell .menu-bottom > * { pointer-events: auto; }
.menu-tabs {
  position: fixed !important;
  left: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  z-index: 10;
  display: flex !important;
  align-items: center;
  justify-content: center;
  gap: clamp(4px, 1.5vw, 22px);
  height: 78px;
  margin: 0 !important;
  padding: 8px clamp(8px, 3vw, 42px) 9px !important;
  border: 0 !important;
  background: linear-gradient(90deg, rgba(2,5,12,.95), rgba(9,8,19,.9) 50%, rgba(2,5,12,.95));
  box-shadow: 0 -12px 40px rgba(0,0,0,.36);
  pointer-events: auto;
}
.menu-tab {
  position: relative;
  flex: 0 1 190px;
  min-width: 82px !important;
  height: 58px !important;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 4px;
  color: #a7a5b7;
  font-size: clamp(10px, 1vw, 14px);
  font-style: italic;
  font-weight: 850;
  letter-spacing: .13em;
  text-transform: uppercase;
  background: transparent;
  transition: color .18s ease, background .18s ease, transform .18s ease;
}
.menu-tab small { display: none; }
.menu-tab.active {
  color: #fff;
  background: radial-gradient(ellipse at center, rgba(133,49,204,.68), rgba(75,28,130,.26) 62%, transparent 100%);
  text-shadow: 0 0 15px rgba(219,142,255,.65);
  transform: scale(1.05);
}
.menu-tab.active::after {
  content: '';
  position: absolute;
  left: 15%;
  right: 15%;
  bottom: 2px;
  height: 3px;
  border-radius: 4px;
  background: linear-gradient(90deg, transparent, #e06cff, #9b64ff, transparent);
  box-shadow: 0 0 13px #af5cff;
}
.menu-video-arrow {
  flex: 0 0 52px;
  min-width: 52px !important;
  height: 56px !important;
  border-radius: 4px;
  color: #fff;
  font: 800 43px/1 system-ui;
  text-shadow: 0 0 14px rgba(201,119,255,.45);
  background: rgba(255,255,255,.025);
}
.menu-video-arrow:hover { color: #e9b5ff; background: rgba(153,81,224,.22); }
#actions {
  position: fixed !important;
  left: auto !important;
  right: 28px !important;
  bottom: 92px !important;
  z-index: 12;
  display: flex;
  gap: 8px;
  pointer-events: auto;
}
#actions button {
  height: 48px;
  padding: 0 16px;
  border: 1px solid rgba(204,165,255,.34);
  border-radius: 5px;
  background: rgba(5,9,20,.84);
  color: #f7edff;
  font-size: 11px;
  font-weight: 850;
  letter-spacing: .1em;
  box-shadow: 0 5px 18px rgba(0,0,0,.3);
}
#actions #play {
  min-width: 180px;
  color: #fff;
  border-color: rgba(231,126,255,.75);
  background: linear-gradient(105deg, #8127bc, #5845cf);
  box-shadow: 0 0 24px rgba(160,77,255,.24);
}
#actions #free-roam { height: 48px; }
#actions #scores { min-width: 110px; }
@media (max-width: 760px) {
  .menu-logo { top: 12px; left: 12px; }
  .menu-season { top: 15px; right: 12px; }
  #menu-shell [data-menu-page].active {
    left: 8px;
    right: 8px;
    bottom: 112px;
    max-height: 34vh;
    padding: 6px;
  }
  #menu-shell .event-card,
  #menu-shell .build-card { flex-basis: 168px; min-height: 62px; }
  .menu-tabs { height: 66px; padding: 5px !important; gap: 2px; }
  .menu-tab { flex-basis: 105px; min-width: 0 !important; height: 50px !important; font-size: 8px; letter-spacing: .06em; }
  .menu-video-arrow { flex-basis: 32px; min-width: 32px !important; height: 48px !important; font-size: 31px; }
  .showcase-car-title { left: 12px; bottom: 180px; }
  .showcase-stats { display: none !important; }
  #actions { right: 8px !important; bottom: 73px !important; gap: 4px; }
  #actions button { height: 36px; padding: 0 8px; font-size: 8px; }
  #actions #play { min-width: 116px; }
  #actions #scores { min-width: 74px; }
  #menu-shell .menu-bottom { left: 8px; bottom: 74px; }
}
@media (max-width: 420px) {
  .menu-season { display: none; }
  .menu-tab { font-size: 7px; }
  .menu-video-arrow { flex-basis: 26px; min-width: 26px !important; }
}
"""
with (ROOT / "src/style.css").open("a", encoding="utf-8") as file:
    file.write(css)

print("Video-inspired full-screen garage/circuit menus and smoother rendering applied.")


# Add a low-frequency watchdog only as a fallback for browsers whose
# software WebGL compositor stops delivering RAF callbacks. Normal RAF frames
# reset the timestamp, so this timer stays idle on healthy 60 Hz renderers.
replace_once(
    "src/main.ts",
    """let freeRoamFrameId = 0
function stopFreeRoamFrames() {
  if (freeRoamFrameId) cancelAnimationFrame(freeRoamFrameId)
  freeRoamFrameId = 0
}""",
    """let freeRoamFrameId = 0
let freeRoamWatchdogId = 0
let lastFreeRoamFrameAt = 0
function stopFreeRoamFrames() {
  if (freeRoamFrameId) cancelAnimationFrame(freeRoamFrameId)
  if (freeRoamWatchdogId) window.clearInterval(freeRoamWatchdogId)
  freeRoamFrameId = 0
  freeRoamWatchdogId = 0
}"""
)
replace_once(
    "src/main.ts",
    """    freeRoamFrameId = requestAnimationFrame(tick)
    return
  }
  stopFreeRoamFrames()""",
    """    lastFreeRoamFrameAt = performance.now()
    freeRoamFrameId = requestAnimationFrame(tick)
    freeRoamWatchdogId = window.setInterval(() => {
      if (mode !== 'drive') {
        stopFreeRoamFrames()
        return
      }
      if (document.visibilityState !== 'visible') return
      const now = performance.now()
      // Only take over after RAF has been silent for 100 ms. Healthy browsers
      // keep using the normal frame loop; software GL gets a stable fallback.
      if (now - lastFreeRoamFrameAt < 100) return
      lastFreeRoamFrameAt = now
      document.body.dataset.fujiDebugRafWatchdogFrames =
        String((Number(document.body.dataset.fujiDebugRafWatchdogFrames) || 0) + 1)
      try {
        renderFrame(now)
      } catch (error) {
        document.body.dataset.fujiDebugRafWatchdogError = String(error)
        console.error('Free Roam watchdog render failed', error)
      }
    }, 16)
    return
  }
  stopFreeRoamFrames()"""
)
replace_once(
    "src/main.ts",
    """      freeRoamFrameId = 0
      document.body.dataset.fujiDebugRafTicks =""",
    """      freeRoamFrameId = 0
      lastFreeRoamFrameAt = performance.now()
      document.body.dataset.fujiDebugRafTicks ="""
)
replace_once(
    "scripts/browser-smoke.mjs",
    """  const rafState = await page.evaluate(() => ({
    ticks: Number(document.body.dataset.fujiDebugRafTicks || 0),
    mode: document.body.dataset.fujiDebugRafMode || '',
    freeRoam: document.body.dataset.fujiDebugRafFreeRoam || '',
    bodyClass: document.body.className,
    visibility: document.visibilityState
  }))""",
    """  const rafState = await page.evaluate(() => ({
    ticks: Number(document.body.dataset.fujiDebugRafTicks || 0),
    watchdogFrames: Number(document.body.dataset.fujiDebugRafWatchdogFrames || 0),
    watchdogError: document.body.dataset.fujiDebugRafWatchdogError || '',
    mode: document.body.dataset.fujiDebugRafMode || '',
    freeRoam: document.body.dataset.fujiDebugRafFreeRoam || '',
    bodyClass: document.body.className,
    visibility: document.visibilityState
  }))"""
)
replace_once(
    "scripts/browser-smoke.mjs",
    """  check('Free Roam renderer continues to render', framesAfter > framesBefore)
  check('Free Roam simulation continues to tick', simulationsAfter > simulationsBefore)""",
    """  check('Free Roam renderer continues to render', framesAfter > framesBefore)
  check('Free Roam watchdog has no render errors', !rafState.watchdogError)
  check('Free Roam simulation continues to tick', simulationsAfter > simulationsBefore)"""
)

# Keep the open-world RAF alive for the entire driving mode. The menu's
# free-roam flag may be reinitialized by a recovery path, but that must never
# terminate rendering while the actual mode remains "drive".
replace_once(
    "src/main.ts",
    """      freeRoamFrameId = 0
      if (mode !== 'drive' || !freeRoam) return
      renderFrame(now)
      freeRoamFrameId = requestAnimationFrame(tick)""",
    """      freeRoamFrameId = 0
      document.body.dataset.fujiDebugRafTicks =
        String((Number(document.body.dataset.fujiDebugRafTicks) || 0) + 1)
      document.body.dataset.fujiDebugRafMode = mode
      document.body.dataset.fujiDebugRafFreeRoam = String(freeRoam)
      // The class is set when the menu hands control to the open world and
      // is removed only when overview() closes driving. Recover a stale mode
      // flag from that authoritative UI state instead of killing the render loop.
      if (document.body.classList.contains('free-roam')) {
        freeRoam = true
        if (mode !== 'drive') {
          mode = 'drive'
          vehicle.car.visible = true
          document.body.classList.add('driving', 'chase')
          document.body.classList.remove('replay')
          fit()
        }
      }
      if (mode !== 'drive') return
      try {
        renderFrame(now)
      } finally {
        // Always queue the next browser frame after the current render attempt.
        // A single transient WebGL/render exception must not permanently stop
        // the Free Roam loop; uncaught errors still reach Chromium's QA report.
        if (mode === 'drive') {
          freeRoamFrameId = requestAnimationFrame(tick)
          document.body.dataset.fujiDebugRafScheduled =
            String((Number(document.body.dataset.fujiDebugRafScheduled) || 0) + 1)
        }
      }"""
)

# Circuit-specific reward, car recommendation and visual identity panel.
with (ROOT / "src/style.css").open("a", encoding="utf-8") as file:
    file.write("\n\n/* Each event changes the whole moodboard, while the active card stays violet. */\n#menu-shell {\n  --circuit-accent: #a982ff;\n  --circuit-secondary: #58bfff;\n  --circuit-bg: #081126;\n}\n#menu-shell:has([data-menu-page=\"events\"].active) .menu-showcase {\n  background:\n    linear-gradient(180deg, color-mix(in srgb, var(--circuit-bg), transparent 16%), rgba(3,7,15,.78)),\n    radial-gradient(ellipse at 73% 37%, color-mix(in srgb, var(--circuit-accent), transparent 48%), transparent 48%),\n    radial-gradient(ellipse at 22% 78%, color-mix(in srgb, var(--circuit-secondary), transparent 76%), transparent 56%),\n    url('../assets/north-shore.webp') center / cover no-repeat !important;\n  transition: background .38s ease, filter .38s ease;\n}\n#menu-shell .video-track-route polyline {\n  stroke: var(--circuit-accent);\n  filter: drop-shadow(0 0 5px var(--circuit-accent)) drop-shadow(0 0 15px var(--circuit-secondary));\n  transition: stroke .3s ease, filter .3s ease;\n}\n.circuit-profile {\n  position: fixed;\n  top: 104px;\n  right: 3.2vw;\n  z-index: 8;\n  width: min(390px, 34vw);\n  padding: 18px 20px 16px;\n  color: #f7f4ff;\n  border: 1px solid color-mix(in srgb, var(--circuit-accent), transparent 34%);\n  border-left: 3px solid var(--circuit-accent);\n  border-radius: 7px;\n  background:\n    radial-gradient(ellipse at 100% 0%, color-mix(in srgb, var(--circuit-accent), transparent 84%), transparent 65%),\n    linear-gradient(145deg, rgba(5,9,20,.96), rgba(7,11,24,.89));\n  box-shadow: 0 15px 44px rgba(0,0,0,.4), 0 0 24px color-mix(in srgb, var(--circuit-accent), transparent 87%);\n  backdrop-filter: blur(12px) saturate(135%);\n  pointer-events: none;\n  transition: border-color .25s ease, box-shadow .25s ease;\n}\n#menu-shell:not(:has([data-menu-page=\"events\"].active)) .circuit-profile { display: none; }\n.circuit-profile-heading {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  color: var(--circuit-accent);\n  font-size: 9px;\n  font-weight: 900;\n  letter-spacing: .16em;\n}\n.circuit-profile-index { color: #9da8bc; font-variant-numeric: tabular-nums; }\n.circuit-profile h2 {\n  margin: 8px 0 3px;\n  color: #fff;\n  font-size: clamp(20px, 2vw, 27px);\n  font-style: italic;\n  font-weight: 950;\n  letter-spacing: -.025em;\n}\n.circuit-profile-description {\n  margin: 0 0 14px;\n  color: #b6c1d2;\n  font-size: 11px;\n  line-height: 1.45;\n}\n.circuit-profile-stats {\n  display: grid;\n  grid-template-columns: .82fr 1fr 1.15fr;\n  gap: 8px;\n  padding: 11px 0;\n  border-top: 1px solid rgba(197,207,230,.16);\n  border-bottom: 1px solid rgba(197,207,230,.16);\n}\n.circuit-profile-stats > div { min-width: 0; display: flex; flex-direction: column; gap: 4px; }\n.circuit-profile-stats small,\n.circuit-profile-car-copy small {\n  color: #8795ad;\n  font-size: 8px;\n  font-weight: 850;\n  letter-spacing: .12em;\n}\n.circuit-profile-stats strong {\n  color: #f3f5ff;\n  font-size: 12px;\n  font-weight: 900;\n  font-variant-numeric: tabular-nums;\n}\n.circuit-profile-stats .circuit-profile-prize strong {\n  color: var(--circuit-accent);\n  text-shadow: 0 0 13px color-mix(in srgb, var(--circuit-accent), transparent 65%);\n  font-size: 16px;\n}\n.circuit-profile-car {\n  display: flex;\n  align-items: center;\n  gap: 11px;\n  margin-top: 13px;\n  padding: 10px 11px;\n  border-radius: 5px;\n  background: linear-gradient(100deg, color-mix(in srgb, var(--circuit-accent), transparent 90%), rgba(255,255,255,.025));\n}\n.circuit-profile-car-mark {\n  display: grid;\n  place-items: center;\n  flex: 0 0 43px;\n  height: 38px;\n  border: 1px solid color-mix(in srgb, var(--circuit-accent), transparent 48%);\n  border-radius: 4px;\n  color: var(--circuit-accent);\n  font-size: 15px;\n  font-style: italic;\n  font-weight: 950;\n  letter-spacing: -.06em;\n}\n.circuit-profile-car-copy { min-width: 0; display: flex; flex-direction: column; gap: 2px; }\n.circuit-profile-car-copy strong {\n  color: white;\n  font-size: 12px;\n  font-weight: 950;\n  letter-spacing: .035em;\n}\n.circuit-profile-car-copy span { color: #9eacc2; font-size: 8px; font-weight: 800; letter-spacing: .12em; }\n.circuit-profile-advice {\n  margin: 10px 0 0;\n  color: #c3cada;\n  font-size: 10px;\n  line-height: 1.45;\n}\n.circuit-profile-advice::before {\n  content: 'SETUP TIP  /  ';\n  color: var(--circuit-accent);\n  font-size: 8px;\n  font-weight: 900;\n  letter-spacing: .13em;\n}\n@media (max-width: 760px) {\n  .circuit-profile {\n    top: 72px;\n    right: 8px;\n    width: min(345px, calc(100vw - 16px));\n    padding: 11px 13px 10px;\n  }\n  .circuit-profile h2 { margin: 4px 0 2px; font-size: 19px; }\n  .circuit-profile-description { margin-bottom: 8px; font-size: 9px; }\n  .circuit-profile-stats { gap: 5px; padding: 7px 0; }\n  .circuit-profile-stats small,\n  .circuit-profile-car-copy small { font-size: 7px; }\n  .circuit-profile-stats strong { font-size: 10px; }\n  .circuit-profile-stats .circuit-profile-prize strong { font-size: 13px; }\n  .circuit-profile-car { margin-top: 8px; padding: 7px; }\n  .circuit-profile-car-mark { flex-basis: 34px; height: 31px; font-size: 12px; }\n  .circuit-profile-car-copy strong { font-size: 10px; }\n  .circuit-profile-advice { margin-top: 6px; font-size: 8px; }\n}\n@media (max-height: 720px) and (min-width: 761px) {\n  .circuit-profile { top: 82px; padding: 12px 15px; }\n  .circuit-profile-description { margin-bottom: 8px; }\n  .circuit-profile-car { margin-top: 8px; }\n  .circuit-profile-advice { margin-top: 6px; }\n}\n")

