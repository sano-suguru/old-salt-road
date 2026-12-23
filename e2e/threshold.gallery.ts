import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'
import type { Batch } from '../src/view/batch'
import type { House } from '../src/game/model'

declare global {
  interface Window {
    saveBuilding: (label: string, png: string) => Promise<void>
  }
}

// 戸に正対した外観と、操作中の室内とで実際に転送する屋根を検査する。
test('entrances', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  await page.exposeFunction('saveBuilding', (label: string, png: string) =>
    writeFile(info.outputPath(label + '.png'), Buffer.from(png, 'base64')),
  )
  const rows = await page.evaluate(
    async (filter) => {
      const { valley518 } = await import('../tests/valleyFixture.ts')
      const { visit, through } = await import('../tests/threshold.ts')
      const { altitude } = await import('../src/world/elevation.ts')
      const { start } = await import('../tests/journey.ts')
      const { compose } = await import('../src/view/scene.ts')
      const { pipeline } = await import('../src/view/pipeline.ts')
      const { readPixels } = await import('./frames.ts')
      const g = start(valley518(), 518, '従士')
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 360
      const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
      const render = pipeline(gl)
      let background: Batch
      const draw = compose((frame) => {
        if (frame.background) background = frame.background.batch
        render(frame)
      })
      // 切取で残る止まり場の梁を除き、高さ3.5 m以上で棟を覆う幅の面を探す。
      function upper(h: House) {
        const roof = altitude(g, h) + 3.5
        const a = background.data
        for (let i = 0; i < 28 * background.count; i += 28) {
          if (a[i + 2]! < roof) continue
          const x = a[i]!,
            y = a[i + 1]!
          const dx = a[i + 21]! - x,
            dy = a[i + 22]! - y
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) continue
          // 続き屋では隣の二階の壁が境に立つ。縁の0.4 mは数えない。
          if (
            Math.abs(x + dx / 2 - h.x) < h.w / 2 - 0.4 &&
            Math.abs(y + dy / 2 - h.y) < h.h / 2 - 0.4
          )
            return true
        }
        return false
      }
      // 344枚を一つの応答に詰めず、建物ごとに保存して転送中の画像を制限する。
      const pending: Promise<void>[] = []
      const results: { label: string; hidden: number; roof: boolean }[] = []
      function capture(label: string, angle: number, home?: House) {
        if (filter && !filter.test(label)) return
        draw(g, { x: g.player.x, y: g.player.y, k: 24, angle, alpha: 0, reveal: true, low: true })
        const pixels = readPixels(gl, 640, 360)
        // WebGLの下原点で主人公の足元から頭上まで。遮蔽時の市松色 (1, .83, .52) を数える。
        let hidden = 0
        for (let y = 176; y < 210; y++)
          for (let x = 300; x < 340; x++) {
            if ((pixels[y * 640 + x]! & 0xffffff) === 0x85d4ff) hidden++
          }
        results.push({
          label,
          hidden,
          roof: !home || upper(home) !== label.endsWith('-room'),
        })
        pending.push(window.saveBuilding(label, canvas.toDataURL().split(',')[1]!))
      }
      const patch = g.props.find((b) => b.house === 'D-h5' && b.name === '補修壁')!
      const watch = g.houses.find((b) => b.id === patch.house)!
      const sign = Math.sign(watch.y - patch.y)
      for (const [part, dx] of [
        ['patch', 0],
        ['wall', 1.75],
      ] as const) {
        Object.assign(g.player, {
          x: patch.x + dx - sign * 0.43,
          y: patch.y - sign * 0.75,
          floor: 0,
        })
        capture('D-h5-' + part, sign > 0 ? 30 : 210)
      }
      for (const h of g.houses) {
        visit(g, h, (label, angle) =>
          capture(label, angle, /-(front|rear|room)$/.test(label) ? h : undefined),
        )
        if (pending.length >= 12) {
          // oxlint-disable-next-line no-await-in-loop
          await Promise.all(pending.splice(0))
        }
      }
      for (const id of 'ABCDEF') through(g, id, capture)
      await Promise.all(pending)
      return results
    },
    process.env.OSR_ENTRY ? new RegExp(process.env.OSR_ENTRY) : null,
  )
  console.log(
    rows.length,
    rows.filter((p) => !p.roof),
    rows.toSorted((a, b) => b.hidden - a.hidden).slice(0, 12),
  )
  expect(rows.length).toBeGreaterThan(0)
  if (!process.env.OSR_ENTRY) expect(rows.length).toBe(326 + 16 + 1 + 2)
  for (const row of rows) {
    expect(row.roof, row.label).toBe(true)
    if (/^D-h5-(patch|wall)$/.test(row.label)) expect(row.hidden, row.label).toBeLessThan(35)
  }
})
