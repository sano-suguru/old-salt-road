import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { usage } from './usage.ts'

usage(`node tools/shot.ts 名前 [画面の問い合わせ…]
例: node tools/shot.ts name '?hour=14&x=433'
確認用の画面を撮る。`)

// 確認用の画面を撮る。
declare global {
  interface Window {
    lab?: { ready: boolean; log: number[]; stage: { detail: unknown } }
  }
}
const [name = 'lab', ...queries] = process.argv.slice(2)
const port = 4199
const vite = spawn(
  'npx',
  ['vite', '--mode', 'e2e', '--port', String(port), '--strictPort', '--bypass-lock'],
  { stdio: 'pipe', detached: true },
)
await new Promise<void>((done) =>
  vite.stdout.on('data', (d) => String(d).includes('Local') && done()),
)
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
async function shoot(q: string, i: number) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 3000)))
  page.on('pageerror', (e) => console.log(String(e.stack).slice(0, 3000)))
  await page.goto(`http://localhost:${port}/lab.html${q}`)
  const from = Date.now()
  const ok = await page
    .waitForFunction(() => window.lab?.ready, undefined, { timeout: 90_000 })
    .then(() => true)
    .catch(() => false)
  console.log(q, ok ? 'ready' : 'timeout', Date.now() - from, 'ms')
  const n = await page.evaluate(() => {
    const l = window.lab
    return { d: l?.stage.detail, last: l?.log.slice(-8).map((v) => Math.round(v)) }
  })
  console.log(JSON.stringify(n))
  await page.screenshot({ path: `coverage/shots/${name}${i || ''}.png` })
  await page.close()
}
try {
  mkdirSync('coverage/shots', { recursive: true })
  // 描画の時間を測るので、同時に開かず順に撮る。
  await queries.reduce((last, q, i) => last.then(() => shoot(q, i)), Promise.resolve())
} finally {
  await browser.close()
  process.kill(-vite.pid!)
}
