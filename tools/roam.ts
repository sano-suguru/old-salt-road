import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import type { App } from '../src/app/app.ts'
import { roads } from '../src/world/chart.ts'
import type { Path } from '../src/world/space.ts'
import { usage } from './usage.ts'

usage(`例: node tools/roam.ts --minutes=60 --out=coverage/roam`)

// すべての道を歩きながら、画面の向き、拡大、画質を切り替え、例外と止まりを調べる。
declare global {
  interface Window {
    app: App
    gaps: number[]
  }
}
const option = (k: string, d: string) =>
  process.argv
    .slice(2)
    .find((a) => a.startsWith(`--${k}=`))
    ?.slice(k.length + 3) ?? d
const minutes = Number(option('minutes', '60')),
  out = option('out', 'coverage/roam'),
  gpu = process.argv.includes('--gpu'),
  port = 4199
mkdirSync(out, { recursive: true })
const vite = spawn(
  'npx',
  ['vite', '--mode', 'e2e', '--port', String(port), '--strictPort', '--bypass-lock'],
  { stdio: 'pipe', detached: true },
)
await new Promise<void>((done) =>
  vite.stdout.on('data', (d) => String(d).includes('Local') && done()),
)
const executablePath = process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH']
const browser = await chromium.launch({
  headless: !gpu,
  args: gpu ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(executablePath ? { executablePath } : {}),
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const faults: string[] = [],
  cdp = await page.context().newCDPSession(page)
await cdp.send('Performance.enable')
page.on('pageerror', (e) => faults.push(`例外 ${e.message}`))
page.on('console', (m) => {
  if (m.type() === 'error' || (/WebGL|GL_/.test(m.text()) && !m.text().includes('Performance')))
    faults.push(`記録 ${m.text()}`)
})
const keys = { x: ['KeyA', 'KeyD'], y: ['KeyW', 'KeyS'] } as const
let down: string[] = []
const hold = async (next: string[]) => {
  await Promise.all(down.filter((k) => !next.includes(k)).map((k) => page.keyboard.up(k)))
  await Promise.all(next.filter((k) => !down.includes(k)).map((k) => page.keyboard.down(k)))
  down = next
}
const press = (t: string) =>
  page
    .locator('.screen:not([inert])')
    .getByRole('button', { name: t, exact: true })
    .first()
    .click({ timeout: 90_000 })
try {
  await page.goto(`http://localhost:${port}/`)
  await press('世界を選ぶ')
  await press('ここで始める')
  await press('この人で始める')
  await page.waitForFunction(() => window.app.mode === 'play', undefined, { timeout: 120_000 })
  await page.evaluate(() => {
    const { game } = window.app.play!,
      h = game.state.hero
    // 倒れて画面が変わらないようにする。
    Object.defineProperty(h, 'hp', { get: () => 100, set() {} })
    window.gaps = []
    let last = 0
    const tick = (t: number) => {
      if (last) window.gaps.push(t - last)
      last = t
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  // 道の折れ点を、地域を結ぶ順にたどる。
  const legs = roads.map((r) => r.path)
  const from = Date.now(),
    seen = new Set<string>()
  let walked = 0,
    skipped = 0,
    leg = 0,
    at = 0,
    minute = 0,
    turns = 0
  const place = (p: { x: number; y: number }) =>
    page.evaluate(({ x, y }) => {
      const { game } = window.app.play!,
        h = game.state.hero
      Object.assign(h, { layer: 0, x, y, vx: 0, vy: 0 })
      h.z = game.space.ground(0, x, y)
      delete h.held
    }, p)
  await place(legs[0]![0]!)
  let still = 0
  /* oxlint-disable no-await-in-loop -- 操作は順に行う。 */
  while (Date.now() - from < minutes * 60_000) {
    const to = legs[leg]![at]!
    const s = await page.evaluate((goal) => {
      const { app } = window,
        { game } = app.play!,
        h = game.state.hero
      h.wounds = []
      Object.assign(h, { food: 90, drink: 90, warm: 90, tired: 10, breath: 100 })
      const path: Path[] =
        game.router.find(
          h,
          { layer: 0, ...goal, z: game.space.ground(0, goal.x, goal.y) },
          {
            r: 0.3,
            tall: 1.7,
            most: 6000,
            break: 2,
          },
        ) ?? []
      const next = path.find((p) => Math.hypot(p.x - h.x, p.y - h.y) > 0.6)
      return {
        x: h.x,
        y: h.y,
        mode: app.mode,
        left: Math.hypot(goal.x - h.x, goal.y - h.y),
        want: next ? Math.atan2(next.y - h.y, next.x - h.x) : undefined,
        yaw: app.scene.eye.angle,
        eye: `${app.scene.eye.dir}/${app.scene.eye.zoom}/${app.settings.light ? '軽量' : '通常'}`,
      }
    }, to)
    seen.add(s.eye)
    if (s.mode !== 'play') faults.push(`画面が ${s.mode} になった`)
    if (s.left < 4 || still > 24) {
      if (still > 24) {
        skipped++
        await place(to)
      }
      still = 0
      at++
      if (at >= legs[leg]!.length) {
        leg = (leg + 1) % legs.length
        at = 0
        await place(legs[leg]![0]!)
      }
      continue
    }
    const a = (s.want ?? 0) + s.yaw,
      next: string[] = ['ShiftLeft']
    if (Math.abs(Math.cos(a)) > 0.38) next.push(keys.x[Math.cos(a) > 0 ? 1 : 0])
    if (Math.abs(Math.sin(a)) > 0.38) next.push(keys.y[Math.sin(a) > 0 ? 1 : 0])
    await hold(next)
    await page.waitForTimeout(400)
    const step = await page.evaluate(({ x, y }) => {
      const h = window.app.play!.game.state.hero
      return Math.hypot(h.x - x, h.y - y)
    }, s)
    walked += step
    still = step < 0.15 ? still + 1 : 0
    // 24通りの組み合わせを、数秒ごとに順に切り替える。
    const turn = Math.floor((Date.now() - from) / 5000)
    if (turn > turns) {
      turns = turn
      await page.keyboard.press('KeyR')
      if (turn % 4 === 0) {
        const zoom = Math.floor(turn / 4) % 3
        await page.evaluate((z) => (window.app.scene.eye.zoom = z), zoom)
      }
      if (turn % 12 === 0)
        await page.evaluate(() => (window.app.settings.light = !window.app.settings.light))
    }
    const now = Math.floor((Date.now() - from) / 60_000)
    if (now > minute) {
      minute = now
      const m = await page.evaluate(() => {
        const list = window.gaps.toSorted((p, q) => p - q)
        window.gaps = []
        const gl = document.querySelector('canvas')!.getContext('webgl2')!
        return {
          p95: Math.round(list[Math.floor(list.length * 0.95)] ?? 0),
          most: Math.round(list.at(-1) ?? 0),
          fault: gl.getError(),
          lost: gl.isContextLost(),
        }
      })
      const { metrics } = await cdp.send('Performance.getMetrics'),
        heap = (metrics.find((v) => v.name === 'JSHeapUsedSize')?.value ?? 0) / 1e6
      if (m.fault || m.lost) faults.push(`WebGL ${m.fault} ${m.lost}`)
      if (minute % 5 === 0) await page.screenshot({ path: `${out}/${minute}.png` })
      console.log(
        `${minute}分 (${s.x.toFixed(0)}, ${s.y.toFixed(0)}) ${s.eye} 歩いた ${Math.round(walked)} m、間隔 p95 ${m.p95}・最大 ${m.most} ms、メモリー ${Math.round(heap)} MB、異常 ${faults.length}`,
      )
    }
  }
  /* oxlint-enable no-await-in-loop */
  await hold([])
  console.log(
    `${minutes}分で ${Math.round(walked)} m、切り替え ${seen.size}/24 通り、進めずに移した所 ${skipped}、異常 ${faults.length}`,
  )
  for (const f of new Set(faults)) console.log(f)
  process.exitCode = faults.length || seen.size < 24 ? 1 : 0
} finally {
  await browser.close()
  process.kill(-vite.pid!)
}
