import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'

// 確認用の画面を撮る。例: node tools/shot.ts name '?hour=14&x=433'
const { chromium } = createRequire(import.meta.url)(
  '@playwright/test',
) as typeof import('@playwright/test')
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
try {
  mkdirSync('coverage/shots', { recursive: true })
  for (const [i, q] of queries.entries()) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 3000)))
    page.on('pageerror', (e) => console.log(String(e.stack).slice(0, 3000)))
    await page.goto(`http://localhost:${port}/lab.html${q}`)
    const from = Date.now()
    const ok = await page
      .waitForFunction(
        () => (window as unknown as { lab?: { ready: boolean } }).lab?.ready,
        undefined,
        { timeout: 90_000 },
      )
      .then(() => true)
      .catch(() => false)
    console.log(q, ok ? 'ready' : 'timeout', Date.now() - from, 'ms')
    const n = await page.evaluate(() => {
      const l = (window as unknown as { lab: { log: number[]; stage: { detail: unknown } } }).lab
      return { d: l.stage?.detail, last: l.log?.slice(-8).map((v) => Math.round(v)) }
    })
    console.log(JSON.stringify(n))
    await page.screenshot({ path: `coverage/shots/${name}${i || ''}.png` })
    await page.close()
  }
} finally {
  await browser.close()
  process.kill(-vite.pid!)
}
