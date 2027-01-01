from pathlib import Path
import sys
ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "fuji-drift")

test_source = """import assert from 'node:assert/strict'
import { test } from 'node:test'
import { circuits } from '../src/circuits.ts'
import { vehicleSetups } from '../src/vehicleSetup.ts'

test('Fuji Drift offers eight distinct touge events', () => {
  assert.equal(circuits.length, 8)
  assert.equal(new Set(circuits.map(track => track.id)).size, 8)
  assert.ok(circuits.every(track => track.distance > 0 && track.start >= 0))
  assert.ok(circuits.some(track => track.id === 'fuji-crest-run'))
  assert.ok(circuits.some(track => track.id === 'shrine-descent'))
})

test('garage exposes seven R34 builds including rally and widebody aero', () => {
  assert.equal(vehicleSetups.length, 7)
  assert.equal(new Set(vehicleSetups.map(setup => setup.id)).size, 7)
  assert.ok(vehicleSetups.some(setup => setup.aero === 'rally'))
  assert.ok(vehicleSetups.some(setup => setup.aero === 'widebody'))
})
"""
(ROOT / "test/fuji-night-update.test.ts").write_text(test_source, encoding="utf-8")

# Refresh expectations in the earlier enhancement tests now that content has grown.
legacy_test = ROOT / "test/fuji-enhancements.test.ts"
legacy_source = legacy_test.read_text(encoding="utf-8")
legacy_source, circuits_count = legacy_source.replace("circuits.length, 4", "circuits.length, 8"), legacy_source.count("circuits.length, 4")
legacy_source, builds_count = legacy_source.replace("vehicleSetups.length, 4", "vehicleSetups.length, 7"), legacy_source.count("vehicleSetups.length, 4")
if circuits_count != 1 or builds_count != 1:
    raise SystemExit(f"Expected one legacy count assertion for each list; found {circuits_count} circuits and {builds_count} builds")
legacy_test.write_text(legacy_source, encoding="utf-8")

browser_test = """import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const server = spawn(process.execPath, [
  'node_modules/vite/bin/vite.js', 'preview',
  '--host', '127.0.0.1', '--port', '4173', '--strictPort'
], { stdio: 'ignore' })

let browser
let page
const report = {
  status: 'failed',
  checks: [],
  pageErrors: [],
  consoleErrors: [],
  failedRequests: []
}
const check = (name, passed) => {
  report.checks.push({ name, status: passed ? 'passed' : 'failed' })
  assert.ok(passed, name)
}

try {
  let ready = false
  for (let i = 0; i < 50; i++) {
    try {
      const response = await fetch('http://127.0.0.1:4173/')
      if (response.ok) { ready = true; break }
    } catch {}
    await delay(400)
  }
  check('vite preview starts', ready)

  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=swiftshader']
  })
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', error => report.pageErrors.push(error.stack || String(error)))
  page.on('console', message => {
    if (message.type() === 'error') report.consoleErrors.push(message.text())
  })
  page.on('requestfailed', request => report.failedRequests.push({
    url: request.url(), error: request.failure()?.errorText
  }))

  const response = await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' })
  check('page responds', !!response && response.ok())
  await page.locator('#menu-shell').waitFor({ state: 'visible', timeout: 60000 })
  check('main menu visible', await page.locator('#menu-shell').isVisible())
  check('eight event cards visible', await page.locator('[data-circuit]').count() === 8)
  check('seven garage builds visible', await page.locator('[data-build]').count() === 7)

  await page.locator('[data-menu-tab="garage"]').click()
  check('garage tab opens', await page.locator('[data-menu-page="garage"]').evaluate(el => el.classList.contains('active')))
  await page.locator('[data-build="rally"]').click()
  check('Rally Spec can be selected', await page.locator('[data-build="rally"]').evaluate(el => el.classList.contains('selected')))
  await page.locator('[data-build="widebody"]').click()
  check('Widebody GT can be selected', await page.locator('[data-build="widebody"]').evaluate(el => el.classList.contains('selected')))

  await page.locator('[data-menu-tab="events"]').click()
  await page.locator('[data-circuit="fuji-crest-run"]').click()
  check('new Fuji Crest event can be selected', await page.locator('[data-circuit="fuji-crest-run"]').evaluate(el => el.classList.contains('selected')))
  await page.locator('[data-circuit="upper-cedar-pass"]').click()
  check('new Upper Cedar event can be selected', await page.locator('[data-circuit="upper-cedar-pass"]').evaluate(el => el.classList.contains('selected')))

  await page.locator('[data-menu-tab="tuning"]').click()
  const tune = page.locator('[data-tune="power"]')
  await tune.evaluate(el => {
    el.value = '106'
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  check('tuning slider is interactive', await tune.inputValue() === '106')

  await page.locator('[data-menu-tab="events"]').click()
  await page.screenshot({ path: 'browser-menu.png', fullPage: false })
  report.status = 'passed'
} catch (error) {
  report.error = String(error?.stack || error)
  if (page) {
    try { await page.screenshot({ path: 'browser-menu-failed.png', fullPage: false }) } catch {}
  }
} finally {
  await writeFile('browser-report.json', JSON.stringify(report, null, 2))
  if (browser) await browser.close()
  server.kill('SIGTERM')
}

if (report.status !== 'passed') process.exitCode = 1
"""
(ROOT / "test/fuji-night-update.test.ts").write_text(test_source, encoding="utf-8")
(ROOT / "scripts/browser-smoke.mjs").write_text(browser_test, encoding="utf-8")
print("Fuji Night Touge tests created.")
