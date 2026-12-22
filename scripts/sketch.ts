import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { build } from 'vite'
import { visit, type Visit } from '../e2e/visit.ts'
import type { shoot } from '../e2e/sketch.ts'

declare global {
  interface Window {
    study: { shoot: typeof shoot }
  }
}
const start = performance.now()
const spec = visit(process.argv.slice(2), process.env.OSR_DRAFT === '1')
const result = await build({
  configFile: false,
  mode: 'e2e',
  logLevel: 'error',
  build: {
    lib: { entry: 'e2e/sketch.ts', name: 'study', formats: ['iife'] },
    write: false,
    minify: false,
  },
})
const bundle = Array.isArray(result) ? result[0] : result
if (
  !bundle ||
  !('output' in bundle) ||
  bundle.output.length !== 1 ||
  bundle.output[0]?.type !== 'chunk'
)
  throw Error('撮影用のコードがまとまらなかった')
const code = bundle.output[0].code
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
const browser = await chromium.launch(executablePath ? { executablePath } : {})
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: code })
  const pictures = await page.evaluate((s: Visit) => window.study.shoot(s), spec)
  if (pictures.length !== spec.targets.length * spec.angles.length * spec.scales.length)
    throw Error('枚数が合わない')
  await mkdir('coverage/sketch', { recursive: true })
  const dir = await mkdtemp('coverage/sketch/view-')
  const positions = await Promise.all(
    pictures.map(async ({ png, ...where }, i) => {
      const file = i + '-' + where.id + '-' + where.angle + '-' + where.k + '.png'
      await writeFile(join(dir, file), Buffer.from(png, 'base64'))
      return { ...where, file }
    }),
  )
  await writeFile(join(dir, 'positions.json'), JSON.stringify({ spec, positions }, null, 2))
  console.log(
    '確認用 ' +
      pictures.length +
      '枚　' +
      ((performance.now() - start) / 1000).toFixed(2) +
      '秒　' +
      dir,
  )
} finally {
  await browser.close()
}
