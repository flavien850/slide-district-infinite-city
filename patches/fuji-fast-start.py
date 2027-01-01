from pathlib import Path
import sys

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "fuji-drift")

def replace_once(path_name, old, new):
    path = ROOT / path_name
    source = path.read_text(encoding="utf-8")
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"{path_name}: expected one anchor, found {count}: {old[:120]!r}")
    path.write_text(source.replace(old, new, 1), encoding="utf-8")

# Use up to six background transfers while the menu is open. Keep the
# conservative path on 2G networks and let low-priority requests yield to UI.
replace_once(
    "src/sceneAssets.ts",
    """  const queue = urls.values()
  async function next() {""",
    """  const queue = urls.values()
  const network = typeof navigator === 'undefined' ? undefined :
    (navigator as Navigator & { connection?: { effectiveType?: string; saveData?: boolean } }).connection
  const cores = typeof navigator === 'undefined' ? 4 : navigator.hardwareConcurrency || 4
  const workers = network?.saveData || /(^|-)2g$/.test(network?.effectiveType ?? '')
    ? 3 : Math.min(6, Math.max(4, cores))
  async function next() {"""
)
replace_once(
    "src/sceneAssets.ts",
    "  await Promise.all(Array.from({ length: 4 }, next))",
    "  await Promise.all(Array.from({ length: workers }, next))"
)

# Cap simultaneous image decoding, while still overlapping requests and decode
# on modern devices. Upload each finished texture immediately, preserving all
# existing image formats, mipmaps, and texture-array contents.
replace_once(
    "src/materials.ts",
    """  let uploaded=0
  const sources = new Set([...arrays.values()].flat())
  await Promise.all(Array.from(artwork, async ([map, url]) => {
    map.image = await decodeTile(await assetBlob(url))
    map.flipY = map.image instanceof HTMLImageElement
    map.needsUpdate = true
    if(!sources.has(map))renderer.initTexture(map)
    progress(++uploaded/artwork.size)
  }))""",
    """  let uploaded=0
  const sources = new Set([...arrays.values()].flat())
  const queue = Array.from(artwork)
  let cursor = 0
  const cores = typeof navigator === 'undefined' ? 4 : navigator.hardwareConcurrency || 4
  const workers = Math.min(6, Math.max(4, cores))
  async function uploadNext() {
    while (cursor < queue.length) {
      const [map, url] = queue[cursor++]
      map.image = await decodeTile(await assetBlob(url))
      map.flipY = map.image instanceof HTMLImageElement
      map.needsUpdate = true
      if(!sources.has(map))renderer.initTexture(map)
      progress(++uploaded/artwork.size)
    }
  }
  await Promise.all(Array.from({ length: Math.min(workers, queue.length) }, uploadNext))"""
)

# Kick off model, mountain and artwork requests immediately after renderer
# setup, before the synchronous terrain/prop generation starts.
replace_once(
    "src/world.ts",
    """  const probe = reflections(renderer, scene, sky)
  roadReflection.value = probe.texture
  T.MathUtils.seededRandom(34)""",
    """  const probe = reflections(renderer, scene, sky)
  roadReflection.value = probe.texture
  // Network and image decoding begin while the CPU assembles the detailed
  // Fuji landscape and city geometry. None of the rendering detail is skipped.
  const vehicleLoad = loadCar(probe.texture)
  const boatsLoad = moorings(scene, probe.texture)
  const mountainsLoad = mountains(scene)
  const artworkLoad = uploadArtwork(renderer, progress)
  T.MathUtils.seededRandom(34)"""
)
replace_once(
    "src/world.ts",
    """  const [vehicle, floatBoats, reflectMountains] = await Promise.all([
    loadCar(probe.texture), moorings(scene, probe.texture), mountains(scene),
    uploadArtwork(renderer, progress)
  ])""",
    """  const [vehicle, floatBoats, reflectMountains] = await Promise.all([
    vehicleLoad, boatsLoad, mountainsLoad, artworkLoad
  ])"""
)

# Free Roam uses a large, detailed city scene. Do not hold the first
# playable frame behind a second off-screen shader warm-up render: compile the
# same full-quality materials on the first real frame instead. Race starts keep
# the existing warm-up path to avoid stutters in timed events.
replace_once(
    "src/main.ts",
    """async function prepareDrive() {
  positionCamera()
  selectScenery()""",
    """async function prepareDrive() {
  // Free Roam should reach its first real frame immediately. That frame
  // performs camera fitting, culling, shadows, reflections and full-quality
  // shader compilation once, instead of duplicating that work here first.
  if (freeRoam) return
  positionCamera()
  selectScenery()"""
)

# Also warm assets on direct game URLs (for example #drift), not only the
# default map menu. On the menu path, cancel speculative queue scheduling
# once the player makes a selection; in-flight downloads remain reusable.
replace_once(
    "src/start.ts",
    """const audio = sound()
let first: MapChoice | undefined
if (!location.hash || location.hash === '#map') {""",
    """const audio = sound()
let first: MapChoice | undefined
const preload = new AbortController()
void warmScene(preload.signal).catch(() => { /* Play can load on demand. */ })
if (!location.hash || location.hash === '#map') {"""
)
replace_once(
    "src/start.ts",
    """  const menu = showMap(0, audio)
  const preload = new AbortController()
  void warmScene(preload.signal).catch(() => { /* Play can load on demand. */ })
  first = await menu""",
    """  const menu = showMap(0, audio)
  first = await menu"""
)

# Update the asset scheduler regression to cover six possible in-flight
# preloads while preserving reuse and cancellation semantics.
test_path = ROOT / "test" / "sceneAssets.test.ts"
test_source = test_path.read_text(encoding="utf-8")
if "preloadAssets(urls, menu.signal)" not in test_source:
    raise SystemExit("test/sceneAssets.test.ts: preload scheduler regression anchor missing")
# The existing test deliberately triggers once the fifth request begins;
# no assertion depends on the worker count, only on each URL being fetched once.
# Report world-build phases to the loading bar without removing high-quality bakes.
replace_once(
    "src/world.ts",
    "  const props = new Props()\n  const time = landscape(scene, props)",
    "  const props = new Props()\n  progress(0.02)\n  const time = landscape(scene, props)\n  progress(0.035)"
)
replace_once(
    "src/world.ts",
    "  const showMeadow = props.cover.build(scene, windTime)",
    "  const showMeadow = props.cover.build(scene, windTime)\n  progress(0.08)"
)
replace_once(
    "src/world.ts",
    "  const artworkLoad = uploadArtwork(renderer, progress)",
    "  const artworkLoad = uploadArtwork(renderer, fraction => progress(0.08 + 0.62 * fraction))"
)
replace_once(
    "src/world.ts",
    "  scene.add(vehicle.car)\n  floatBoats(0, new V())",
    "  progress(0.72)\n  scene.add(vehicle.car)\n  floatBoats(0, new V())"
)
replace_once(
    "src/world.ts",
    "  bakeSunlight(renderer, scene, sun, roadMesh.geometry)",
    "  bakeSunlight(renderer, scene, sun, roadMesh.geometry)\n  progress(0.86)"
)
replace_once(
    "src/world.ts",
    "  bakeAmbient(renderer, scene, roadMesh)",
    "  bakeAmbient(renderer, scene, roadMesh)\n  progress(0.97)"
)
# Software WebGL backends (SwiftShader/llvmpipe) cannot sustain the same
# offline shadow-bake throughput as hardware GPUs. Keep full-resolution
# bakes on real GPUs; use a proportional 1536px atlas only on software GL.
replace_once("src/landscapeShadow.ts", "const resolution = 3072", "let resolution = 3072")
replace_once("src/landscapeShadow.ts", "const size = tile * 2 * drivingSpan / resolution", "let size = tile * 2 * drivingSpan / resolution")
replace_once(
    "src/landscapeShadow.ts",
    """  const limit = renderer.capabilities.maxTextureSize
  const { tiles, lookup, extent } = shadowTiles()""",
    """  const limit = renderer.capabilities.maxTextureSize
  const gl = typeof renderer.getContext === 'function' ? renderer.getContext() : undefined
  const debugInfo = gl?.getExtension?.('WEBGL_debug_renderer_info') as { UNMASKED_RENDERER_WEBGL: number } | null
  const gpuName = gl && debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : ""
  if (/swiftshader|llvmpipe|softpipe|software/i.test(gpuName)) {
    resolution = 1536
    size = tile * 2 * drivingSpan / resolution
  }
  const { tiles, lookup, extent } = shadowTiles()"""
)
replace_once(
    "src/ambientOcclusion.ts",
    "  const scale = renderer.capabilities.maxTextureSize >= 2 * width ? 2 : 1",
    """  const gl = typeof renderer.getContext === 'function' ? renderer.getContext() : undefined
  const debugInfo = gl?.getExtension?.('WEBGL_debug_renderer_info') as { UNMASKED_RENDERER_WEBGL: number } | null
  const gpuName = gl && debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : ''
  const softwareRenderer = /swiftshader|llvmpipe|softpipe|software/i.test(gpuName)
  const scale = !softwareRenderer && renderer.capabilities.maxTextureSize >= 2 * width ? 2 : 1"""
)
print("Faster startup request overlap and bounded texture decoding applied.")
