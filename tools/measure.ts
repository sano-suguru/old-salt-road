import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'
import type { App } from '../src/app/app.ts'
import type { spawn as spawnFoe } from '../src/sim/foes/spawn.ts'
import { usage } from './usage.ts'

usage(`例: node tools/measure.ts 村の昼 群れ --seconds=30 --size=1920x1080 --light --gpu`)

// 同じ場面でコマの間隔、更新、描画準備の時間を測る。
declare global {
  interface Window {
    app: App
    put: typeof spawnFoe
  }
}
type Spot = { x: number; y: number; hour: number; horde?: number; layer?: number }
const spots: Record<string, Spot> = {
  村の昼: { x: 433, y: 236, hour: 37 },
  村の夜: { x: 433, y: 236, hour: 46 },
  礼拝堂: { x: 455, y: 218, hour: 37 },
  群れ: { x: 433, y: 236, hour: 46, horde: 150 },
  森: { x: 1306, y: 372, hour: 37 },
  城塞: { x: 1195, y: 196, hour: 46 },
  都: { x: 958, y: 372, hour: 37 },
}
const args = process.argv.slice(2),
  names = args.filter((a) => !a.startsWith('--')),
  option = (k: string, d: string) =>
    args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d
const seconds = Number(option('seconds', '20')),
  [width = 1280, height = 720] = option('size', '1280x720').split('x').map(Number),
  light = args.includes('--light'),
  gpu = args.includes('--gpu'),
  port = 4198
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
const sum = (l: number[]) => {
  const s = l.toSorted((a, b) => a - b),
    at = (k: number) => s[Math.min(s.length - 1, Math.floor(s.length * k))] ?? 0
  return [s.reduce((a, b) => a + b, 0) / s.length, at(0.95), at(0.99)]
    .map((v) => Math.round(v * 10) / 10)
    .join('/')
}
async function run(name: string, spot: Spot) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => console.log('例外', e.message))
  await page.goto(`http://localhost:${port}/`)
  const press = (t: string) =>
    page
      .locator('.screen:not([inert])')
      .getByRole('button', { name: t, exact: true })
      .first()
      .click({ timeout: 90_000 })
  await press('世界を選ぶ')
  await press('ここで始める')
  await press('この人で始める')
  const playing = () =>
    page.waitForFunction(() => window.app.mode === 'play', undefined, { timeout: 120_000 })
  await playing()
  await page.addScriptTag({
    type: 'module',
    content: "import { spawn } from '/src/sim/foes/spawn.ts'; window.put = spawn",
  })
  await page.waitForFunction(() => !!window.put)
  await page.evaluate(
    ({ spot: s, light: l }) => {
      const { app } = window,
        { game } = app.play!,
        h = game.state.hero
      app.settings.light = l
      game.state.time = s.hour
      // 始めの浜から離れていく舟を、移った先まで描かない。
      delete game.state.ashore
      Object.assign(h, { layer: s.layer ?? 0, x: s.x, y: s.y, vx: 0, vy: 0 })
      h.z = game.space.ground(h.layer, h.x, h.y)
      // 測っている間に倒れて画面が変わらないようにする。
      Object.defineProperty(h, 'hp', { get: () => 100, set() {} })
      if (s.horde) {
        for (let i = 0; i < s.horde; i++) {
          const a = i * 2.4,
            r = 9 + (i % 24)
          const x = h.x + Math.cos(a) * r,
            y = h.y + Math.sin(a) * r
          window.put(game, i % 5 ? 'walker' : 'runner', {
            layer: 0,
            x,
            y,
            z: game.space.ground(0, x, y),
          })
        }
      }
    },
    { spot, light },
  )
  // 移った先の部品と地面が揃ってから測る。
  await page.waitForFunction(
    () => {
      const h = window.app.play!.game.state.hero
      return window.app.stage.ready(h.x, h.y)
    },
    undefined,
    { timeout: 180_000 },
  )
  await page.waitForTimeout(8000)
  const out = await page.evaluate(async (long) => {
    const play = window.app.play!,
      gaps: number[] = [],
      step: number[] = [],
      draw: number[] = []
    const advance = play.advance.bind(play),
      render = play.draw.bind(play)
    play.advance = (dt) => {
      const t = performance.now()
      advance(dt)
      step.push(performance.now() - t)
    }
    play.draw = (dt, now) => {
      const t = performance.now()
      render(dt, now)
      draw.push(performance.now() - t)
    }
    const from = performance.now()
    let last = 0
    await new Promise<void>((done) => {
      const go = (t: number) => {
        if (last) gaps.push(t - last)
        last = t
        if (performance.now() - from < long * 1000) requestAnimationFrame(go)
        else done()
      }
      requestAnimationFrame(go)
    })
    return { gaps, step, draw, active: play.game.state.active.length }
  }, seconds)
  console.log(
    `${name}${light ? '（軽量）' : ''} 間隔 ${sum(out.gaps)} ms、50 ms超 ${out.gaps.filter((v) => v > 50).length}/${out.gaps.length}、更新 ${sum(out.step)}、描画準備 ${sum(out.draw)}、動く敵 ${out.active}`,
  )
  await page.close()
}
try {
  console.log(`${width}×${height} ${browser.version()}、値は平均/p95/p99`)
  const list = Object.entries(spots).filter(([n]) => !names.length || names.includes(n))
  // 互いに時間を取り合わないように、1つずつ測る。
  await list.reduce((last, [n, s]) => last.then(() => run(n, s)), Promise.resolve())
} finally {
  await browser.close()
  process.kill(-vite.pid!)
}
